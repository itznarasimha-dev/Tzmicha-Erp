import type { NextFunction, Request, Response } from 'express'
import { queryAsOwner } from '../db/pool.js'

export async function enforceApiQuota(req: Request, res: Response, next: NextFunction): Promise<void> {
  const auth = req.auth
  // Only enforce on authenticated tenant traffic
  if (!auth?.orgId) {
    return next()
  }

  // Skip health and me checks
  if (req.path === '/health' || req.path.endsWith('/health')) {
    return next()
  }

  try {
    // 1. Get plan quota and increment today's request count atomically
    const rows = await queryAsOwner<{ request_count: number; daily_api_quota: number }>(`
      with plan_info as (
        select coalesce(p.daily_api_quota, 10000) as daily_api_quota
        from erp.organizations o
        left join erp.subscription_plans p on p.code = o.plan_code
        where o.id = $1
      ),
      usage_inc as (
        insert into erp.organization_api_usage (org_id, usage_date, request_count)
        values ($1, current_date, 1)
        on conflict (org_id, usage_date)
        do update set request_count = erp.organization_api_usage.request_count + 1, updated_at = now()
        returning request_count
      )
      select u.request_count, p.daily_api_quota
      from usage_inc u, plan_info p
    `, [auth.orgId])

    if (rows && rows.length > 0) {
      const { request_count, daily_api_quota } = rows[0]
      const remaining = Math.max(0, daily_api_quota - request_count)

      res.setHeader('X-RateLimit-Limit', String(daily_api_quota))
      res.setHeader('X-RateLimit-Remaining', String(remaining))

      if (request_count > daily_api_quota) {
        res.status(429).json({
          error: {
            code: 'quota_exceeded',
            message: `Daily API quota of ${daily_api_quota} requests exceeded for your organization (${auth.org.name}). Please upgrade your subscription plan to increase limits.`,
            limit: daily_api_quota,
            used: request_count,
            reset: 'Midnight UTC',
          },
        })
        return
      }
    }
    next()
  } catch (error) {
    // Non-blocking fallback on tracking error to avoid halting operations
    next()
  }
}
