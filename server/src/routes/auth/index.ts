import crypto from 'node:crypto'
import { Router } from 'express'
import { SignJWT } from 'jose'
import { z } from 'zod'
import { getConfig } from '../../config.js'
import { queryAsOwner } from '../../db/pool.js'
import { withRls, one } from '../../db/transaction.js'
import { AppError } from '../../errors.js'
import { sendData, validateBody, validatedBody } from '../../http.js'
import { LOCKOUT_DURATION_MS, LOCKOUT_THRESHOLD, validatePasswordComplexity } from '../../lib/auth-security.js'
import { hashPassword, verifyPassword } from '../../lib/passwords.js'
import { optionalText } from '../../lib/validation.js'
import { authenticate, invalidateIdentityCache } from '../../middleware/auth.js'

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

    // Persist salted cryptographic password hash for DB authentication and ensure HR profile exists
    const passwordHash = hashPassword(body.password)
    await queryAsOwner(
      `update erp.users set password_hash = $1, sub_role = 'admin', updated_at = now() where id = $2`,
      [passwordHash, admin_user_id]
    )

    const nameParts = body.adminName.trim().split(/\s+/)
    const firstName = nameParts[0] || body.adminName.trim()
    const lastName = nameParts.slice(1).join(' ') || 'Admin'
    await queryAsOwner(
      `insert into erp.hr_employees (org_id, user_id, first_name, last_name, phone, work_location)
       select $1, $2, $3, $4, $5, 'Headquarters'
       where not exists (select 1 from erp.hr_employees where user_id = $2)`,
      [org_id, admin_user_id, firstName, lastName, body.adminPhone || '+91 98000 00000']
    )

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

// -----------------------------------------------------------------------------
// 5. Database-Backed Login (Salted Scrypt + Account Lockout + Session Ledger)
// -----------------------------------------------------------------------------
const loginSchema = z.object({
  teamId: z.string().trim().min(2).max(40).optional(),
  email: z.string().trim().email('Please provide a valid corporate email address'),
  password: z.string().min(1, 'Password is required'),
})

interface LoginUserRow {
  id: string
  org_id: string
  auth_user_id: string | null
  employee_code: string
  name: string
  email: string
  phone: string | null
  avatar_url: string | null
  status: string
  password_hash: string | null
  sub_role: string | null
  region_id: string | null
  warehouse_id: string | null
  role_code: string
  role_name: string
  role_tier: number
  org_team_id: string
  org_name: string
  org_legal_name: string | null
  org_plan_code: string
  org_currency: string
  org_timezone: string
  org_active: boolean
  org_status: string | null
  hr_employee_id: string | null
  failed_login_attempts: number | null
  locked_until: Date | null
  permissions: string[] | null
}

authRouter.post('/login', validateBody(loginSchema), async (req, res) => {
  const body = validatedBody<z.infer<typeof loginSchema>>(req)
  const config = getConfig()

  if (!config.SUPABASE_JWT_SECRET) {
    throw AppError.internal('Authentication signing key is not configured on server')
  }

  const cleanEmail = body.email.trim().toLowerCase()
  const cleanTeam = body.teamId?.trim().toUpperCase() || null

  const rows = await queryAsOwner<LoginUserRow>(
    `select
        u.id, u.org_id, u.auth_user_id, u.employee_code, u.name, u.email,
        u.phone, u.avatar_url, u.status, u.password_hash, u.sub_role,
        u.region_id, u.warehouse_id,
        r.code as role_code, r.name as role_name, r.tier as role_tier,
        o.team_id as org_team_id, o.name as org_name, o.legal_name as org_legal_name,
        o.plan_code as org_plan_code, o.currency as org_currency, o.timezone as org_timezone,
        o.is_active as org_active, coalesce(o.status, 'active') as org_status,
        e.id as hr_employee_id,
        usp.failed_login_attempts, usp.locked_until,
        coalesce(array(
          select rp.permission_code from erp.role_permissions rp where rp.role_id = r.id
        ), '{}'::text[]) as permissions
     from erp.users u
     join erp.roles r on r.id = u.role_id
     join erp.organizations o on o.id = u.org_id
     left join erp.hr_employees e on e.user_id = u.id and e.deleted_at is null
     left join erp.user_security_profiles usp on usp.user_id = u.id
     where lower(u.email) = $1
       and ($2::text is null or upper(o.team_id) = $2::text)
     limit 1`,
    [cleanEmail, cleanTeam],
  )

  const user = rows[0]
  if (!user) {
    throw AppError.unauthorized('Invalid Team ID, email address, or password.')
  }

  if (user.org_status === 'suspended' || user.org_status === 'archived' || !user.org_active) {
    throw AppError.forbidden('This organization workspace is inactive or suspended.')
  }

  if (user.status !== 'active') {
    throw AppError.forbidden(`Your account is ${user.status}. Contact your administrator.`)
  }

  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    throw AppError.forbidden('Account is temporarily locked due to repeated failed login attempts. Please try again later.')
  }

  const valid = verifyPassword(body.password, user.password_hash)
  if (!valid) {
    const nextAttempts = (user.failed_login_attempts ?? 0) + 1
    const lockedUntil =
      nextAttempts >= LOCKOUT_THRESHOLD ? new Date(Date.now() + LOCKOUT_DURATION_MS) : null
    await queryAsOwner(
      `insert into erp.user_security_profiles (org_id, user_id, failed_login_attempts, locked_until)
       values ($1, $2, $3, $4)
       on conflict (user_id) do update
       set failed_login_attempts = $3, locked_until = $4, updated_at = now()`,
      [user.org_id, user.id, nextAttempts, lockedUntil],
    )
    throw AppError.unauthorized('Invalid Team ID, email address, or password.')
  }

  // Reset failed attempt counters on valid authentication
  await queryAsOwner(
    `insert into erp.user_security_profiles (org_id, user_id, failed_login_attempts, locked_until)
     values ($1, $2, 0, null)
     on conflict (user_id) do update
     set failed_login_attempts = 0, locked_until = null, updated_at = now()`,
    [user.org_id, user.id],
  )

  // Issue session record and cryptographic JWT
  const rawSessionSecret = crypto.randomUUID()
  const tokenHash = crypto.createHash('sha256').update(rawSessionSecret).digest('hex')
  const sessRows = await queryAsOwner<{ id: string }>(
    `insert into erp.user_sessions (org_id, user_id, token_hash, ip_address, user_agent)
     values ($1, $2, $3, $4, $5)
     returning id`,
    [
      user.org_id,
      user.id,
      tokenHash,
      req.ip || null,
      String(req.header('user-agent') || '').slice(0, 250) || null,
    ],
  )
  const sessionId = sessRows[0].id
  const subject = user.auth_user_id || user.id

  const secret = new TextEncoder().encode(config.SUPABASE_JWT_SECRET)
  let jwt = new SignJWT({
    sub: subject,
    sid: sessionId,
    org_id: user.org_id,
    role: user.role_code,
    email: user.email,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setAudience(config.SUPABASE_JWT_AUDIENCE)
    .setExpirationTime('8h')

  if (config.SUPABASE_URL) {
    jwt = jwt.setIssuer(`${config.SUPABASE_URL}/auth/v1`)
  }

  const accessToken = await jwt.sign(secret)
  invalidateIdentityCache(subject)

  sendData(res, {
    token: accessToken,
    user: {
      id: user.id,
      authUserId: subject,
      employeeId: user.employee_code,
      employeeCode: user.employee_code,
      hrEmployeeId: user.hr_employee_id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      avatar: user.avatar_url || '',
      role: user.role_code,
      roleName: user.role_name,
      roleTier: user.role_tier,
      subRole: user.sub_role,
      regionId: user.region_id || 'all',
      warehouseId: user.warehouse_id || null,
      organizationId: user.org_id,
      teamId: user.org_team_id,
      status: user.status,
      permissions: user.permissions ?? [],
    },
    organization: {
      id: user.org_id,
      teamId: user.org_team_id,
      name: user.org_name,
      legalName: user.org_legal_name,
      plan: user.org_plan_code,
      currency: user.org_currency,
      timezone: user.org_timezone,
    },
  })
})

authRouter.post('/logout', authenticate, async (req, res) => {
  const auth = req.auth!
  if (auth.sessionId) {
    await queryAsOwner(
      `update erp.user_sessions
       set revoked_at = now(), revocation_reason = 'user_logout'
       where id = $1 and user_id = $2`,
      [auth.sessionId, auth.userId],
    )
  } else {
    await queryAsOwner(
      `update erp.user_sessions
       set revoked_at = now(), revocation_reason = 'user_logout'
       where user_id = $1 and revoked_at is null`,
      [auth.userId],
    )
  }
  invalidateIdentityCache(auth.authUserId)
  invalidateIdentityCache(auth.userId)
  sendData(res, { signedOut: true })
})

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(10, 'New password must be at least 10 characters'),
})

authRouter.post('/change-password', authenticate, validateBody(changePasswordSchema), async (req, res) => {
  const auth = req.auth!
  const body = validatedBody<z.infer<typeof changePasswordSchema>>(req)

  const policyCheck = validatePasswordComplexity(body.newPassword)
  if (!policyCheck.valid) {
    throw AppError.badRequest(policyCheck.errors.join(' '))
  }

  const rows = await queryAsOwner<{ password_hash: string | null }>(
    `select password_hash from erp.users where id = $1 limit 1`,
    [auth.userId],
  )
  const existing = rows[0]
  if (!existing || !verifyPassword(body.currentPassword, existing.password_hash)) {
    throw AppError.unauthorized('Current password is incorrect')
  }

  const nextHash = hashPassword(body.newPassword)
  await queryAsOwner(
    `update erp.users set password_hash = $1, updated_at = now() where id = $2`,
    [nextHash, auth.userId],
  )
  await queryAsOwner(
    `update erp.user_security_profiles set password_changed_at = now(), updated_at = now() where user_id = $1`,
    [auth.userId],
  )

  sendData(res, { changed: true, message: 'Password updated successfully.' })
})
