import type { PoolClient } from 'pg'
import { one } from '../db/transaction.js'
import { AppError } from '../errors.js'

export interface PlanLimits {
  code: string
  name: string
  maxUsers: number
  maxWarehouses: number
  maxRegions: number
  storageGb: number
  dailyApiQuota: number
  enabledModules: string[]
}

export interface PlanUsageReport {
  plan: PlanLimits
  usage: {
    users: number
    warehouses: number
    regions: number
    storageGb: number
    apiCallsToday: number
  }
  percentages: {
    users: number
    warehouses: number
    regions: number
    storageGb: number
    apiCalls: number
  }
  warnings: {
    nearLimit: boolean
    atLimit: boolean
    messages: string[]
  }
}

/**
 * Fetch plan configuration for an organization.
 */
export async function getOrgPlanLimits(client: PoolClient, orgId: string, forUpdate = false): Promise<PlanLimits> {
  const query = `
    select 
      p.code,
      p.name,
      p.max_users as "maxUsers",
      p.max_warehouses as "maxWarehouses",
      p.max_regions as "maxRegions",
      p.storage_gb as "storageGb",
      p.daily_api_quota as "dailyApiQuota",
      p.enabled_modules as "enabledModules"
    from erp.organizations o
    join erp.subscription_plans p on p.code = o.plan_code
    where o.id = $1
    ${forUpdate ? 'for update of o' : ''}
  `
  const plan = await one<PlanLimits>(client, query, [orgId])
  if (!plan) {
    // Fallback default Standard plan
    return {
      code: 'Standard',
      name: 'Standard Plan',
      maxUsers: 10,
      maxWarehouses: 2,
      maxRegions: 5,
      storageGb: 25,
      dailyApiQuota: 10000,
      enabledModules: ['sales', 'store', 'finance', 'hr'],
    }
  }
  return plan
}

/**
 * Enforce active + invited user seat limits with an atomic row lock.
 */
export async function enforceUserLimit(client: PoolClient, orgId: string): Promise<void> {
  const plan = await getOrgPlanLimits(client, orgId, true)
  if (plan.maxUsers >= 999999) return // Unlimited tier

  const row = await one<{ total: number }>(
    client,
    `select count(*)::int as total 
     from erp.users 
     where org_id = $1 and status in ('active', 'invited')`,
    [orgId]
  )
  const currentUsers = row?.total || 0

  if (currentUsers >= plan.maxUsers) {
    throw AppError.forbidden(
      `Your ${plan.name} allows ${plan.maxUsers} users; you have ${currentUsers}. Upgrade your plan or deactivate an active user to release a seat.`
    )
  }
}

/**
 * Enforce warehouse limits with an atomic row lock.
 */
export async function enforceWarehouseLimit(client: PoolClient, orgId: string): Promise<void> {
  const plan = await getOrgPlanLimits(client, orgId, true)
  if (plan.maxWarehouses >= 999999) return

  const row = await one<{ total: number }>(
    client,
    `select count(*)::int as total 
     from erp.warehouses 
     where org_id = $1 and status != 'archived'`,
    [orgId]
  )
  const currentWarehouses = row?.total || 0

  if (currentWarehouses >= plan.maxWarehouses) {
    throw AppError.forbidden(
      `Your ${plan.name} allows ${plan.maxWarehouses} warehouses; you have ${currentWarehouses}. Upgrade your plan or archive an existing warehouse.`
    )
  }
}

/**
 * Enforce region limits with an atomic row lock.
 */
export async function enforceRegionLimit(client: PoolClient, orgId: string): Promise<void> {
  const plan = await getOrgPlanLimits(client, orgId, true)
  if (plan.maxRegions >= 999999) return

  const row = await one<{ total: number }>(
    client,
    `select count(*)::int as total 
     from erp.regions 
     where org_id = $1 and is_active = true`,
    [orgId]
  )
  const currentRegions = row?.total || 0

  if (currentRegions >= plan.maxRegions) {
    throw AppError.forbidden(
      `Your ${plan.name} allows ${plan.maxRegions} regions; you have ${currentRegions}. Upgrade your plan or deactivate an existing territory.`
    )
  }
}

/**
 * Fetch detailed usage report for Admin dashboard and subscription meters.
 */
export async function getPlanUsageReport(client: PoolClient, orgId: string): Promise<PlanUsageReport> {
  const plan = await getOrgPlanLimits(client, orgId, false)

  const usersRow = await one<{ total: number }>(
    client,
    `select count(*)::int as total from erp.users where org_id = $1 and status in ('active', 'invited')`,
    [orgId]
  )
  const whRow = await one<{ total: number }>(
    client,
    `select count(*)::int as total from erp.warehouses where org_id = $1 and status != 'archived'`,
    [orgId]
  )
  const regRow = await one<{ total: number }>(
    client,
    `select count(*)::int as total from erp.regions where org_id = $1 and is_active = true`,
    [orgId]
  )
  const apiRow = await one<{ total: number }>(
    client,
    `select coalesce(sum(request_count), 0)::int as total from erp.organization_api_usage where org_id = $1 and usage_date = current_date`,
    [orgId]
  )

  const users = usersRow?.total || 0
  const warehouses = whRow?.total || 0
  const regions = regRow?.total || 0
  const apiCallsToday = apiRow?.total || 0
  const storageGb = 2 // Baseline file storage usage estimate

  const uPct = Math.min(100, Math.round((users / plan.maxUsers) * 100))
  const wPct = Math.min(100, Math.round((warehouses / plan.maxWarehouses) * 100))
  const rPct = Math.min(100, Math.round((regions / plan.maxRegions) * 100))
  const sPct = Math.min(100, Math.round((storageGb / plan.storageGb) * 100))
  const aPct = Math.min(100, Math.round((apiCallsToday / plan.dailyApiQuota) * 100))

  const messages: string[] = []
  if (uPct >= 100) messages.push(`Active user limit reached (${users}/${plan.maxUsers})`)
  else if (uPct >= 80) messages.push(`Active users nearing limit (${users}/${plan.maxUsers}, ${uPct}%)`)

  if (wPct >= 100) messages.push(`Warehouse limit reached (${warehouses}/${plan.maxWarehouses})`)
  else if (wPct >= 80) messages.push(`Warehouses nearing limit (${warehouses}/${plan.maxWarehouses}, ${wPct}%)`)

  if (rPct >= 100) messages.push(`Territory limit reached (${regions}/${plan.maxRegions})`)
  else if (rPct >= 80) messages.push(`Territories nearing limit (${regions}/${plan.maxRegions}, ${rPct}%)`)

  if (aPct >= 100) messages.push(`Daily API quota reached (${apiCallsToday}/${plan.dailyApiQuota})`)
  else if (aPct >= 80) messages.push(`Daily API quota nearing limit (${apiCallsToday}/${plan.dailyApiQuota}, ${aPct}%)`)

  return {
    plan,
    usage: {
      users,
      warehouses,
      regions,
      storageGb,
      apiCallsToday,
    },
    percentages: {
      users: uPct,
      warehouses: wPct,
      regions: rPct,
      storageGb: sPct,
      apiCalls: aPct,
    },
    warnings: {
      nearLimit: uPct >= 80 || wPct >= 80 || rPct >= 80 || aPct >= 80,
      atLimit: uPct >= 100 || wPct >= 100 || rPct >= 100 || aPct >= 100,
      messages,
    },
  }
}
