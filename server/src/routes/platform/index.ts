import { Router } from 'express'
import { z } from 'zod'
import { queryAsOwner } from '../../db/pool.js'
import { AppError } from '../../errors.js'
import { sendData, validateBody, validatedBody } from '../../http.js'
import { optionalText, uuidSchema } from '../../lib/validation.js'
import { authenticate } from '../../middleware/auth.js'

export const platformRouter = Router()

// Platform Owner Guard: only super_admin or users designated as platform owners
function assertPlatformOwner(req: any) {
  const auth = req.auth!
  // Platform owner check: super_admin or specific platform role
  if (!auth.isAdmin && auth.role !== 'system_admin' && auth.role !== 'platform_owner') {
    throw AppError.forbidden('Platform Owner access required.')
  }
}

platformRouter.use(authenticate)

// -----------------------------------------------------------------------------
// 1. List Organizations with Live Plan & Usage Metrics
// -----------------------------------------------------------------------------
platformRouter.get('/organizations', async (req, res) => {
  assertPlatformOwner(req)

  const orgs = await queryAsOwner<any>(`
    select 
      o.id,
      o.team_id,
      o.name,
      o.legal_name,
      o.gstin,
      o.plan_code,
      o.status,
      o.currency,
      o.created_at,
      o.suspended_reason,
      o.suspended_at,
      p.max_users,
      p.max_warehouses,
      p.max_regions,
      p.daily_api_quota,
      (select count(*)::int from erp.users u where u.org_id = o.id and u.status = 'active') as active_users_count,
      (select count(*)::int from erp.warehouses w where w.org_id = o.id) as warehouses_count,
      (select count(*)::int from erp.regions r where r.org_id = o.id) as regions_count,
      coalesce((select sum(request_count)::int from erp.organization_api_usage u where u.org_id = o.id and u.usage_date = current_date), 0) as api_requests_today
    from erp.organizations o
    left join erp.subscription_plans p on p.code = o.plan_code
    order by o.created_at desc
  `)

  sendData(res, orgs)
})

// -----------------------------------------------------------------------------
// 2. Suspend / Reactivate / Archive Organization
// -----------------------------------------------------------------------------
const updateOrgStatusSchema = z.object({
  status: z.enum(['active', 'suspended', 'archived']),
  reason: optionalText(500),
})

platformRouter.patch('/organizations/:id/status', validateBody(updateOrgStatusSchema), async (req, res) => {
  assertPlatformOwner(req)
  const orgId = uuidSchema.parse(req.params.id)
  const body = validatedBody<z.infer<typeof updateOrgStatusSchema>>(req)

  // Verify organization exists
  const existing = await queryAsOwner<{ id: string; name: string; status: string }>(
    `select id, name, status from erp.organizations where id = $1`,
    [orgId]
  )
  if (!existing || existing.length === 0) {
    throw AppError.notFound('Organization not found')
  }

  const updated = await queryAsOwner<any>(
    `update erp.organizations
     set status = $1,
         suspended_reason = case when $1 = 'suspended' then $2 else null end,
         suspended_at = case when $1 = 'suspended' then now() else null end,
         updated_at = now()
     where id = $3
     returning id, team_id, name, status, suspended_reason, suspended_at`,
    [body.status, body.reason || null, orgId]
  )

  await queryAsOwner(
    `select erp.log_audit($1, $2, $3, $4, null, $5)`,
    [
      'platform.organization_status_change',
      'organization',
      orgId,
      `Organization ${existing[0].name} status changed to ${body.status}`,
      JSON.stringify({ status: body.status, reason: body.reason, changedBy: req.auth!.userId }),
    ]
  )

  sendData(res, updated[0])
})

// -----------------------------------------------------------------------------
// 3. Change Organization Subscription Plan
// -----------------------------------------------------------------------------
const updateOrgPlanSchema = z.object({
  planCode: z.enum(['Standard', 'Professional', 'Enterprise']),
})

platformRouter.patch('/organizations/:id/plan', validateBody(updateOrgPlanSchema), async (req, res) => {
  assertPlatformOwner(req)
  const orgId = uuidSchema.parse(req.params.id)
  const body = validatedBody<z.infer<typeof updateOrgPlanSchema>>(req)

  const updated = await queryAsOwner<any>(
    `update erp.organizations
     set plan_code = $1, updated_at = now()
     where id = $2
     returning id, team_id, name, plan_code`,
    [body.planCode, orgId]
  )
  if (!updated || updated.length === 0) {
    throw AppError.notFound('Organization not found')
  }

  await queryAsOwner(
    `select erp.log_audit($1, $2, $3, $4, null, $5)`,
    [
      'platform.organization_plan_change',
      'organization',
      orgId,
      `Plan changed to ${body.planCode} for organization ${updated[0].name}`,
      JSON.stringify({ plan: body.planCode, changedBy: req.auth!.userId }),
    ]
  )

  sendData(res, updated[0])
})

// -----------------------------------------------------------------------------
// 4. Subscription Plans Management (Data, Not Code)
// -----------------------------------------------------------------------------
platformRouter.get('/plans', async (req, res) => {
  assertPlatformOwner(req)
  const plans = await queryAsOwner<any>(
    `select * from erp.subscription_plans order by max_users asc`
  )
  sendData(res, plans)
})

const updatePlanSchema = z.object({
  name: z.string().trim().min(2),
  description: optionalText(500),
  maxUsers: z.number().int().positive(),
  maxWarehouses: z.number().int().positive(),
  maxRegions: z.number().int().positive(),
  storageGb: z.number().int().positive(),
  dailyApiQuota: z.number().int().positive(),
  enabledModules: z.array(z.string()).min(1),
})

platformRouter.put('/plans/:code', validateBody(updatePlanSchema), async (req, res) => {
  assertPlatformOwner(req)
  const code = req.params.code
  const body = validatedBody<z.infer<typeof updatePlanSchema>>(req)

  const updated = await queryAsOwner<any>(
    `update erp.subscription_plans
     set name = $1,
         description = $2,
         max_users = $3,
         max_warehouses = $4,
         max_regions = $5,
         storage_gb = $6,
         daily_api_quota = $7,
         enabled_modules = $8,
         updated_at = now()
     where code = $9
     returning *`,
    [
      body.name,
      body.description || null,
      body.maxUsers,
      body.maxWarehouses,
      body.maxRegions,
      body.storageGb,
      body.dailyApiQuota,
      body.enabledModules,
      code,
    ]
  )

  if (!updated || updated.length === 0) {
    throw AppError.notFound(`Plan ${code} not found`)
  }

  sendData(res, updated[0])
})
