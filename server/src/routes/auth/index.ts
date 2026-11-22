import { Router } from 'express'
import { z } from 'zod'
import { queryAsOwner } from '../../db/pool.js'
import { withRls, one } from '../../db/transaction.js'
import { AppError } from '../../errors.js'
import { sendData, validateBody, validatedBody } from '../../http.js'
import { optionalText, uuidSchema } from '../../lib/validation.js'
import { authenticate } from '../../middleware/auth.js'

export const authRouter = Router()

// Common disposable email domains
const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  '10minutemail.com',
  'guerrillamail.com',
  'throwawaymail.com',
  'yopmail.com',
  'trashmail.com',
])

// -----------------------------------------------------------------------------
// 1. Live Team ID Availability Check (Public, Fast)
// -----------------------------------------------------------------------------
authRouter.get('/check-team-id', async (req, res) => {
  const raw = String(req.query.teamId || '').trim().toUpperCase()
  const clean = raw.replace(/[^A-Z0-9_-]/g, '')

  if (!clean || clean.length < 3) {
    sendData(res, {
      available: false,
      teamId: clean,
      message: 'Team ID must be at least 3 alphanumeric characters',
    })
    return
  }

  const existing = await queryAsOwner<{ id: string }>(
    `select id from erp.organizations where upper(team_id) = $1 limit 1`,
    [clean]
  )

  const available = existing.length === 0
  sendData(res, {
    available,
    teamId: clean,
    message: available ? 'Team ID is available!' : `Team ID "${clean}" is already taken.`,
  })
})

// -----------------------------------------------------------------------------
// 2. Organization Registration & Atomic Provisioning
// -----------------------------------------------------------------------------
const registerOrgSchema = z.object({
  teamId: z.string().trim().min(3).max(30),
  companyName: z.string().trim().min(2).max(100),
  legalName: optionalText(150),
  taxGstNumber: optionalText(20),
  plan: z.enum(['Standard', 'Professional', 'Enterprise']).default('Professional'),
  adminName: z.string().trim().min(2).max(100),
  adminEmail: z.string().trim().email(),
  adminPhone: optionalText(25),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  currency: z.string().trim().default('INR'),
  termsAccepted: z.boolean().refine((val) => val === true, 'You must accept the terms and conditions'),
})

authRouter.post('/register-organization', validateBody(registerOrgSchema), async (req, res) => {
  const body = validatedBody<z.infer<typeof registerOrgSchema>>(req)

  // 1. Check disposable email
  const domain = body.adminEmail.split('@')[1]?.toLowerCase()
  if (domain && DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    throw AppError.badRequest('Registration with temporary or disposable email addresses is not permitted.')
  }

  // 2. Format GSTIN check if provided
  if (body.taxGstNumber) {
    const gstClean = body.taxGstNumber.trim().toUpperCase()
    const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
    if (!gstRegex.test(gstClean)) {
      throw AppError.badRequest('Invalid GSTIN format. Expected 15-character Indian GST format (e.g. 07AAACA1234F1Z5).')
    }
  }

  // 3. Provision Organization in one atomic transaction
  try {
    const rows = await queryAsOwner<{ org_id: string; admin_user_id: string; verification_token: string }>(
      `select * from erp.provision_organization($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        body.teamId,
        body.companyName,
        body.legalName || body.companyName,
        body.taxGstNumber || null,
        body.plan,
        body.adminName,
        body.adminEmail,
        body.adminPhone || '+91 98000 00000',
        body.currency,
      ]
    )

    if (!rows || rows.length === 0) {
      throw AppError.internal('Organization provisioning failed to return identifiers.')
    }

    const { org_id, admin_user_id, verification_token } = rows[0]

    sendData(
      res,
      {
        organizationId: org_id,
        teamId: body.teamId.trim().toUpperCase(),
        adminUserId: admin_user_id,
        verificationToken: verification_token,
        verificationUrl: `/verify-email?token=${verification_token}`,
        message: 'Organization provisioned successfully. Please verify your administrator email to finalize setup.',
      },
      201
    )
  } catch (error: any) {
    const msg = error?.message || 'Provisioning failed'
    if (msg.includes('already registered') || msg.includes('already associated')) {
      throw AppError.conflict(msg)
    }
    throw AppError.badRequest(msg)
  }
})

// -----------------------------------------------------------------------------
// 3. Email Verification Handler
// -----------------------------------------------------------------------------
const verifyEmailSchema = z.object({
  token: z.string().trim().min(16),
})

authRouter.post('/verify-email', validateBody(verifyEmailSchema), async (req, res) => {
  const body = validatedBody<z.infer<typeof verifyEmailSchema>>(req)

  const invitation = await queryAsOwner<{ id: string; org_id: string; email: string; expires_at: Date; used_at: Date | null }>(
    `select id, org_id, email, expires_at, used_at
     from erp.organization_invitations
     where token = $1 and token_type = 'email_verification'
     limit 1`,
    [body.token]
  )

  if (!invitation || invitation.length === 0) {
    throw AppError.notFound('Invalid or expired verification token.')
  }

  const record = invitation[0]
  if (record.used_at) {
    throw AppError.badRequest('This verification link has already been used.')
  }

  if (new Date(record.expires_at) < new Date()) {
    throw AppError.badRequest('This verification link has expired. Please request a new verification email.')
  }

  // Mark token used
  await queryAsOwner(
    `update erp.organization_invitations set used_at = now() where id = $1`,
    [record.id]
  )

  // Update org status if pending
  await queryAsOwner(
    `update erp.organizations set status = 'active' where id = $1 and status = 'pending_verification'`,
    [record.org_id]
  )

  sendData(res, {
    verified: true,
    email: record.email,
    message: 'Email verified successfully. You may now log in to your executive account.',
  })
})

// -----------------------------------------------------------------------------
// 4. Setup Wizard Status & Progress (Authenticated)
// -----------------------------------------------------------------------------
authRouter.get('/setup-status', authenticate, async (req, res) => {
  const auth = req.auth!

  const result = await withRls(auth, async (client) => {
    return one<any>(
      client,
      `select 
         o.id,
         o.team_id,
         o.name,
         o.plan_code,
         o.setup_progress,
         (select count(*)::int from erp.company_profiles where org_id = o.id) as profiles_count,
         (select count(*)::int from erp.warehouses where org_id = o.id) as warehouses_count,
         (select count(*)::int from erp.regions where org_id = o.id) as regions_count,
         (select count(*)::int from erp.users where org_id = o.id) as users_count,
         (select count(*)::int from erp.bank_accounts where org_id = o.id) as bank_accounts_count
       from erp.organizations o
       where o.id = $1`,
      [auth.orgId]
    )
  }, { readOnly: true })

  sendData(res, result)
})

const updateSetupSchema = z.object({
  step: z.enum(['profile', 'warehouse', 'regions', 'staff', 'bank', 'complete']),
  completed: z.boolean().default(false),
  metadata: z.record(z.any()).optional(),
})

authRouter.post('/setup-wizard', authenticate, validateBody(updateSetupSchema), async (req, res) => {
  const auth = req.auth!
  const body = validatedBody<z.infer<typeof updateSetupSchema>>(req)

  const updated = await withRls(auth, async (client) => {
    const current = await one<{ setup_progress: any }>(
      client,
      `select setup_progress from erp.organizations where id = $1 for update`,
      [auth.orgId]
    )
    const existingProgress = current?.setup_progress || {}
    const newProgress = {
      ...existingProgress,
      step: body.step,
      completed: body.completed,
      lastUpdated: new Date().toISOString(),
      ...(body.metadata ? { [body.step]: body.metadata } : {}),
    }

    return one<any>(
      client,
      `update erp.organizations set setup_progress = $1, updated_at = now() where id = $2 returning setup_progress`,
      [JSON.stringify(newProgress), auth.orgId]
    )
  })

  sendData(res, updated)
})
