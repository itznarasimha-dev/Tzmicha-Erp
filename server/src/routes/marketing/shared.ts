import type { PoolClient } from 'pg'
import { one } from '../../db/transaction.js'
import { AppError } from '../../errors.js'

export interface OrgUserRow {
  id: string
  name: string
  email: string
  status: string
  department_id: string | null
  department_code: string | null
  department_name: string | null
  designation_code: string | null
  designation_name: string | null
  role_code: string
}

const ORG_USER_SELECT = `
  select u.id, u.name, u.email, u.status, u.department_id,
         d.code as department_code, d.name as department_name,
         ds.code as designation_code, ds.name as designation_name,
         r.code as role_code
    from erp.users u
    join erp.roles r on r.id = u.role_id
    left join erp.departments d on d.id = u.department_id
    left join erp.designations ds on ds.id = u.designation_id
`

/** Resolve a user inside the caller's organization (never trusts the body). */
export async function orgUser(client: PoolClient, userId: string, label = 'User'): Promise<OrgUserRow> {
  const row = await one<OrgUserRow>(
    client,
    `${ORG_USER_SELECT} where u.id = $1 and u.org_id = erp.current_org_id()`,
    [userId],
  )
  if (!row) throw AppError.badRequest(`${label} does not belong to this organization`)
  return row
}

export async function activeOrgUser(
  client: PoolClient,
  userId: string,
  label = 'User',
): Promise<OrgUserRow> {
  const row = await orgUser(client, userId, label)
  if (row.status !== 'active') throw AppError.badRequest(`${label} is not an active user`)
  return row
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Resolve a Sales person by any stable identifier the frontend already holds:
 * the ERP user id, the HR employee id, the employee code, or the email.
 * This keeps handover working across the HR directory and the user table
 * without ever creating a duplicate person.
 */
export async function resolveOrgUser(
  client: PoolClient,
  identifier: string,
  label = 'User',
): Promise<OrgUserRow> {
  const value = identifier.trim()
  const asUuid = UUID_PATTERN.test(value) ? value : null
  const row = await one<OrgUserRow>(
    client,
    `${ORG_USER_SELECT}
      where u.org_id = erp.current_org_id()
        and (
          ($1::uuid is not null and u.id = $1::uuid)
          or u.employee_code = $2
          or lower(u.email) = lower($2)
          or (
            $1::uuid is not null
            and exists (
              select 1
                from erp.hr_employees e
               where e.user_id = u.id
                 and e.id = $1::uuid
                 and e.deleted_at is null
            )
          )
        )
      limit 1`,
    [asUuid, value],
  )
  if (!row) throw AppError.badRequest(`${label} does not belong to this organization`)
  return row
}

export async function resolveActiveOrgUser(
  client: PoolClient,
  identifier: string,
  label = 'User',
): Promise<OrgUserRow> {
  const row = await resolveOrgUser(client, identifier, label)
  if (row.status !== 'active') throw AppError.badRequest(`${label} is not an active user`)
  return row
}

const SALES_ROLE_CODES = new Set(['sales', 'manager'])
const SALES_DEPARTMENT_CODES = new Set(['SLS', 'SALES'])
const SALES_DESIGNATION_CODES = new Set(['SLS-COO', 'SLS-MGR', 'SLS-JNR', 'SLS-SR'])
const SALES_DESIGNATION_NAMES = new Set(['Coordinator', 'Manager', 'Junior', 'Senior'])

/**
 * Assignment must target a real, active Sales employee. Department and
 * designation are verified independently from the system role so a permission
 * change cannot silently reassign department ownership. Codes are checked
 * first because seeded departments can carry legacy display names.
 */
export function assertSalesRecipient(user: OrgUserRow, label = 'Sales representative'): OrgUserRow {
  if (user.status !== 'active') throw AppError.badRequest(`${label} is not an active user`)
  const salesDepartment =
    (user.department_code && SALES_DEPARTMENT_CODES.has(user.department_code)) ||
    user.department_name === 'Sales'
  if (!salesDepartment) throw AppError.badRequest(`${label} is not in the Sales department`)
  if (!SALES_ROLE_CODES.has(user.role_code)) throw AppError.badRequest(`${label} does not have a Sales role`)
  const salesDesignation =
    (user.designation_code && SALES_DESIGNATION_CODES.has(user.designation_code)) ||
    (user.designation_name && SALES_DESIGNATION_NAMES.has(user.designation_name))
  if (!salesDesignation) throw AppError.badRequest(`${label} does not have an approved Sales designation`)
  return user
}

export async function resolveActiveSalesUser(
  client: PoolClient,
  identifier: string,
  label = 'Sales representative',
): Promise<OrgUserRow> {
  return assertSalesRecipient(await resolveOrgUser(client, identifier, label), label)
}

export async function findSalesManagerUser(client: PoolClient): Promise<OrgUserRow | null> {
  return one<OrgUserRow>(
    client,
    `${ORG_USER_SELECT}
      where u.org_id = erp.current_org_id()
        and u.status = 'active'
        and (d.code in ('SLS', 'SALES') or d.name = 'Sales')
        and (r.code = 'manager' or ds.code = 'SLS-MGR' or ds.name = 'Manager')
      order by case when r.code = 'manager' then 0 else 1 end, u.name
      limit 1`,
  )
}

export interface LeadNotificationInput {
  leadId: string
  event: string
  title: string
  message: string
  userId?: string | null
  recipientRole?: string | null
  actionUrl?: string | null
  type?: 'info' | 'warning' | 'success' | 'alert' | 'error'
  metadata?: Record<string, unknown>
}

/** Persistent, recipient-specific notification with duplicate protection. */
export async function addLeadNotificationOnce(client: PoolClient, input: LeadNotificationInput) {
  if (!input.userId && !input.recipientRole) return null
  const metadata = JSON.stringify({ ...(input.metadata ?? {}), event: input.event, leadId: input.leadId })
  return one<{ id: string }>(
    client,
    `insert into erp.notifications
       (org_id, user_id, recipient_role, title, message, type, action_url, metadata)
     select erp.current_org_id(), $1::uuid, $2, $3, $4, $5, $6, $7::jsonb
      where not exists (
        select 1 from erp.notifications
         where org_id = erp.current_org_id()
           and user_id is not distinct from $1::uuid
           and recipient_role is not distinct from $2
           and metadata->>'event' = $8
           and metadata->>'leadId' = $9
      )
     returning id`,
    [
      input.userId ?? null,
      input.recipientRole ?? null,
      input.title,
      input.message,
      input.type ?? 'info',
      input.actionUrl ?? null,
      metadata,
      input.event,
      input.leadId,
    ],
  )
}

export async function notifySalesManagerOfHandover(
  client: PoolClient,
  input: {
    leadId: string
    leadName: string
    actor: { id: string; name: string }
    manager?: OrgUserRow | null
  },
): Promise<void> {
  const manager = input.manager ?? (await findSalesManagerUser(client))
  await addLeadNotificationOnce(client, {
    leadId: input.leadId,
    event: `marketing.handover.${input.leadId}`,
    title: 'Marketing lead sent to Sales',
    message: `${input.leadName} was handed over by ${input.actor.name}. Review it in Marketing Inbound Leads.`,
    userId: manager?.id ?? null,
    recipientRole: manager ? null : 'manager',
    actionUrl: `/sales/marketing-leads?lead=${input.leadId}`,
    metadata: {
      leadId: input.leadId,
      sourceDepartment: 'Marketing',
      destinationDepartment: 'Sales',
      transferredBy: input.actor.id,
      transferredByName: input.actor.name,
      salesManagerId: manager?.id ?? null,
    },
  })
}

export async function logLeadActivity(
  client: PoolClient,
  leadId: string,
  activityType: string,
  summary: string,
  actor: { id: string; name: string },
  occurredAt?: string | null,
): Promise<void> {
  await client.query(
    `insert into erp.mkt_lead_activities
       (org_id, lead_id, activity_type, summary, actor_user_id, actor_name, occurred_at)
     values (erp.current_org_id(), $1, $2, $3, $4, $5, coalesce($6::timestamptz, now()))`,
    [leadId, activityType, summary.slice(0, 1000), actor.id, actor.name, occurredAt ?? null],
  )
}

/** Shared column list + joins for a fully populated lead row. */
export const LEAD_SELECT = `
  l.*,
  s.name as source_name,
  s.category as source_category_name,
  c.name as campaign_name,
  a.name as assigned_to_name,
  g.name as generated_by_name
`

export const LEAD_FROM = `
  from erp.mkt_leads l
  left join erp.mkt_lead_sources s on s.id = l.source_id
  left join erp.mkt_campaigns c on c.id = l.campaign_id
  left join erp.users a on a.id = l.assigned_to
  left join erp.users g on g.id = l.generated_by
`

export async function findLeadRow(client: PoolClient, leadId: string) {
  return one(client, `select ${LEAD_SELECT} ${LEAD_FROM} where l.id = $1`, [leadId])
}
