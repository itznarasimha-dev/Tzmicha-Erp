import { Router } from 'express'
import { z } from 'zod'
import { withRls, one, many, count, audit, nextDocNumber } from '../../db/transaction.js'
import { AppError } from '../../errors.js'
import {
  paginated,
  parsePagination,
  sendData,
  validateBody,
  validateQuery,
  validatedBody,
  validatedQuery,
} from '../../http.js'
import { authenticate, requirePermission } from '../../middleware/auth.js'
import { optionalText, optionalUuid, uuidSchema } from '../../lib/validation.js'
import { findReplay, readIdempotencyKey } from '../../lib/idempotency.js'

import { mapAssignment, mapLead } from '../../mappers/marketing.js'
import {
  addLeadNotificationOnce,
  LEAD_FROM,
  LEAD_SELECT,
  logLeadActivity,
  resolveActiveSalesUser,
} from '../marketing/shared.js'

export const salesRouter = Router()

async function logAudit(
  client: any,
  auth: any,
  entry: { action: string; entityType: string; entityId: string | null; details?: any }
) {
  await audit(
    client,
    entry.action,
    entry.entityType,
    entry.entityId,
    `Action ${entry.action} by ${auth.name}`,
    null,
    entry.details ?? null
  )
}

salesRouter.use(authenticate)

// -----------------------------------------------------------------------------
// Customers
// -----------------------------------------------------------------------------
salesRouter.get('/customers', requirePermission('sales.customer.read', 'sales.read'), async (req, res) => {
  const auth = req.auth!
  const q = req.query.q ? String(req.query.q).trim() : ''

  const customers = await withRls(auth, async (client) => {
    let sql = `select * from erp.customers where org_id = $1`
    const params: any[] = [auth.orgId]
    if (q) {
      params.push(`%${q}%`)
      sql += ` and (name ilike $2 or company ilike $2 or phone ilike $2 or email ilike $2)`
    }
    sql += ` order by name asc limit 100`
    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, customers)
})

salesRouter.post('/customers', requirePermission('sales.customer.create', 'sales.create'), async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}

  const created = await withRls(auth, async (client) => {
    const code = body.code || `CUST-${Date.now().toString().slice(-6)}`
    const customer = await one<{ id: string; code: string; name: string }>(
      client,
      `insert into erp.customers (org_id, code, name, company, phone, email, gstin, address, city, state, credit_limit, status)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, coalesce($11, 0), coalesce($12, 'active'))
       returning *`,
      [
        auth.orgId,
        code,
        body.name || 'Unnamed Customer',
        body.company || body.businessName || null,
        body.phone || null,
        body.email || null,
        body.gstin || null,
        body.address || body.billingAddress || null,
        body.city || null,
        body.state || null,
        body.creditLimit || 0,
        body.status || 'active',
      ]
    )
    if (!customer) throw new AppError(500, 'internal_error', 'Failed to create customer')
    await logAudit(client, auth, {
      action: 'customer.create',
      entityType: 'customer',
      entityId: customer.id,
      details: { code: customer.code, name: customer.name },
    })
    return customer
  })

  sendData(res, created, 201)
})

salesRouter.patch('/customers/:id', requirePermission('sales.customer.update', 'sales.update'), async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const body = req.body || {}

  const updated = await withRls(auth, async (client) => {
    const customer = await one(
      client,
      `update erp.customers
          set name = coalesce($3, name),
              company = coalesce($4, company),
              phone = coalesce($5, phone),
              email = coalesce($6, email),
              gstin = coalesce($7, gstin),
              address = coalesce($8, address),
              credit_limit = coalesce($9, credit_limit),
              status = coalesce($10, status),
              updated_at = now()
        where id = $1 and org_id = $2
        returning *`,
      [
        id,
        auth.orgId,
        body.name,
        body.company || body.businessName,
        body.phone,
        body.email,
        body.gstin,
        body.address,
        body.creditLimit,
        body.status,
      ]
    )
    return customer
  })

  sendData(res, updated)
})

salesRouter.patch('/customers/:id/credit', requirePermission('sales.customer.update', 'sales.update'), async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const creditLimit = Number(req.body.creditLimit ?? 0)

  const updated = await withRls(auth, async (client) => {
    const customer = await one<{ id: string }>(
      client,
      `update erp.customers
          set credit_limit = $3,
              updated_at = now()
        where id = $1 and org_id = $2
        returning *`,
      [id, auth.orgId, creditLimit]
    )
    if (!customer) throw AppError.notFound('Customer not found')
    await logAudit(client, auth, {
      action: 'customer.credit_limit_update',
      entityType: 'customer',
      entityId: id,
      details: { creditLimit },
    })
    return customer
  })

  sendData(res, updated)
})

// -----------------------------------------------------------------------------
// Products & Inventory Summary
// Leads & Opportunities (Sales Bridge)
//
// A Marketing lead keeps ONE identity (`erp.mkt_leads.id`) from creation to
// conversion. Sales never creates a parallel lead: the handover adds a row to
// `erp.mkt_lead_assignments` and flips the lead status to `Sent to Sales`. The
// list below returns the canonical lead plus its current assignment so the
// Sales Manager sees exactly the lead Marketing sent.
// -----------------------------------------------------------------------------

async function withCurrentAssignments(client: any, orgId: string, rows: any[]) {
  if (!rows.length) return []
  const ids = rows.map((row) => row.id)
  const assignments = await many<any>(
    client,
    `select a.*, u.name as sales_rep_name
       from erp.mkt_lead_assignments a
       left join erp.users u on u.id = a.sales_rep_id
      where a.org_id = $1 and a.is_current and a.lead_id = any($2::uuid[])`,
    [orgId, ids]
  )
  const currentByLead = new Map(assignments.map((assignment) => [assignment.lead_id, assignment]))
  return rows.map((row) => ({
    ...mapLead(row),
    assignment: currentByLead.has(row.id) ? mapAssignment(currentByLead.get(row.id)) : null,
  }))
}

salesRouter.get('/leads', requirePermission('sales.lead.read', 'sales.read'), async (req, res) => {
  const auth = req.auth!
  const leads = await withRls(auth, async (client) => {
    const rows = await many<any>(
      client,
      `select ${LEAD_SELECT} ${LEAD_FROM}
        where l.org_id = $1
        order by l.created_at desc`,
      [auth.orgId]
    )
    return withCurrentAssignments(client, auth.orgId, rows)
  }, { readOnly: true })
  sendData(res, leads)
})

salesRouter.get('/leads/:id', requirePermission('sales.lead.read', 'sales.read'), async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const lead = await withRls(auth, async (client) => {
    const rows = await many<any>(
      client,
      `select ${LEAD_SELECT} ${LEAD_FROM} where l.org_id = $1 and l.id = $2`,
      [auth.orgId, id]
    )
    const [mapped] = await withCurrentAssignments(client, auth.orgId, rows)
    return mapped ?? null
  }, { readOnly: true })
  if (!lead) throw AppError.notFound('Lead not found')
  sendData(res, lead)
})

salesRouter.post('/leads', requirePermission('sales.lead.update', 'sales.create'), async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}
  const lead = await withRls(auth, async (client) => {
    const code = body.code || `LEAD-${Date.now().toString().slice(-6)}`
    const row = await one<{ id: string; code: string }>(
      client,
      `insert into erp.mkt_leads
         (org_id, code, name, company, phone, whatsapp, email, city, state, address,
          product_text, status, priority, notes, generated_by, created_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
               $11, coalesce($12, 'New'), coalesce($13, 'Medium'), $14, $15, $15)
       returning *`,
      [
        auth.orgId,
        code,
        body.name || body.customerName || 'Inbound Lead',
        body.company || body.companyName || body.customerName || null,
        body.phone || body.mobile || null,
        body.whatsapp || null,
        body.email || null,
        body.city || null,
        body.state || null,
        body.address || null,
        body.product || body.interestedProduct || null,
        body.status || 'New',
        body.priority || 'Medium',
        body.notes || null,
        auth.userId,
      ]
    )
    if (!row) throw new AppError(500, 'internal_error', 'Failed to create lead')
    await logLeadActivity(client, row.id, 'Created', `Lead created by ${auth.name}`, {
      id: auth.userId,
      name: auth.name,
    })
    return row
  })
  sendData(res, lead, 201)
})

salesRouter.patch('/leads/:id/decide', requirePermission('sales.lead.update'), async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const { action, reason, assignedToId } = req.body || {}
  if (action !== 'accept' && action !== 'reject') {
    throw AppError.badRequest('action must be accept or reject')
  }

  const updated = await withRls(auth, async (client) => {
    const nextStatus = action === 'accept' ? 'Qualified' : 'Rejected'
    const assignee = assignedToId ? await resolveActiveSalesUser(client, assignedToId, 'Assignee') : null
    const row = await one(
      client,
      `update erp.mkt_leads
          set status = $3,
              assigned_to = coalesce($4, assigned_to),
              notes = case
                        when $5::text is null then notes
                        else coalesce(notes || ' | ', '') || $5
                      end,
              updated_at = now()
        where id = $1 and org_id = $2
        returning *`,
      [id, auth.orgId, nextStatus, assignee?.id ?? null, reason || null]
    )
    if (!row) throw AppError.notFound('Lead not found')
    await logLeadActivity(
      client,
      id,
      action === 'accept' ? 'Accepted' : 'Rejected',
      `${action === 'accept' ? 'Sales accepted' : 'Sales rejected'} the lead${
        reason ? ` — ${reason}` : ''
      }`,
      { id: auth.userId, name: auth.name }
    )
    await audit(
      client,
      `sales.lead.${action === 'accept' ? 'accepted' : 'rejected'}`,
      'mkt_leads',
      id,
      reason || null,
      null,
      { action, assignedToId: assignee?.id ?? null }
    )
    return row
  })
  sendData(res, updated)
})

/**
 * Sales Manager assigns the handed-over lead to an active Sales employee.
 * This is an assignment change, not a new lead: the original lead id is kept.
 */
salesRouter.post('/leads/:id/assign', requirePermission('sales.lead.update', 'sales.lead.assign'), async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const body = req.body || {}
  if (!body.salesRepId) throw AppError.badRequest('salesRepId is required')

  const assignment = await withRls(auth, async (client) => {
    const lead = await one<{
      id: string
      status: string
      converted: boolean
      name: string
      generated_by: string | null
      created_by: string | null
    }>(
      client,
      `select id, status, converted, name, generated_by, created_by
         from erp.mkt_leads
        where id = $1 and org_id = $2
        for update`,
      [id, auth.orgId]
    )
    if (!lead) throw AppError.notFound('Lead not found')
    if (lead.converted) throw AppError.conflict('This lead is already converted')
    if (lead.status === 'Rejected' || lead.status === 'Lost') {
      throw AppError.conflict('A rejected or lost lead cannot be assigned')
    }

    const rep = await resolveActiveSalesUser(client, body.salesRepId, 'Sales representative')
    const manager = body.salesManagerId
      ? await resolveActiveSalesUser(client, body.salesManagerId, 'Sales manager')
      : null

    await client.query(
      `update erp.mkt_lead_assignments
          set is_current = false, updated_at = now()
        where lead_id = $1 and is_current`,
      [id]
    )
    const row = await one<{ id: string }>(
      client,
      `insert into erp.mkt_lead_assignments (
         org_id, lead_id, sales_rep_id, sales_manager_id, assigned_by,
         expected_first_contact, handoff_note, requirement_summary, sales_status,
         handover_history, is_current
       ) values (
         erp.current_org_id(), $1, $2, $3, erp.current_user_id(), $4, $5, $6, 'Assigned',
         jsonb_build_array(jsonb_build_object(
           'type', 'Assignment', 'fromDepartment', 'Sales', 'toDepartment', 'Sales',
           'at', now(), 'by', erp.current_user_id(), 'byName', $7, 'salesRepId', $2
         )), true
       ) returning id`,
      [
        id,
        rep.id,
        manager?.id ?? null,
        body.expectedFirstContact || null,
        body.handoffNote || body.notes || null,
        body.requirementSummary || null,
        auth.name,
      ]
    )
    if (!row) throw AppError.badRequest('Could not create the sales assignment')

    await client.query(
      `update erp.mkt_leads
          set status = case when status in ('Converted','Rejected','Lost') then status
                            else 'Sent to Sales' end,
              assigned_to = $2,
              updated_at = now()
        where id = $1`,
      [id, rep.id]
    )

    await logLeadActivity(
      client,
      id,
      'Assigned',
      `Assigned to ${rep.name}${body.handoffNote ? ` — ${body.handoffNote}` : ''}`,
      { id: auth.userId, name: auth.name }
    )
    await audit(client, 'sales.lead.assigned', 'mkt_leads', id, `Assigned to ${rep.name}`, null, {
      salesRepId: rep.id,
      salesManagerId: manager?.id ?? null,
    })

    await addLeadNotificationOnce(client, {
      leadId: id,
      event: `sales.assignment.${id}`,
      title: 'Marketing lead assigned to you',
      message: `${lead.name} was assigned to you by ${auth.name}. Open the assigned lead to record progress.`,
      userId: rep.id,
      actionUrl: `/sales/marketing-leads?lead=${id}`,
      metadata: { leadId: id, salesRepId: rep.id, assignedBy: auth.userId },
    })

    const marketingUserIds = Array.from(
      new Set([lead.generated_by, lead.created_by].filter((value): value is string => Boolean(value))),
    )
    for (const userId of marketingUserIds) {
      await addLeadNotificationOnce(client, {
        leadId: id,
        event: `sales.assignment.marketing.${id}`,
        title: 'Marketing lead assigned in Sales',
        message: `${lead.name} was assigned to ${rep.name} in Sales.`,
        userId,
        actionUrl: `/marketing/workspace/handovers?lead=${id}`,
        metadata: { leadId: id, salesRepId: rep.id, assignedBy: auth.userId },
      })
    }

    const full = await one(
      client,
      `select a.*, u.name as sales_rep_name
         from erp.mkt_lead_assignments a
         left join erp.users u on u.id = a.sales_rep_id
        where a.id = $1`,
      [row.id]
    )
    return mapAssignment(full!)
  })
  sendData(res, assignment, 201)
})

/**
 * Assigned Sales employee updates status / remarks / follow-up. Writes to the
 * current assignment and the canonical lead, logs activity, and notifies the
 * Marketing owner. No duplicate lead is created.
 */
salesRouter.patch('/leads/:id/status', requirePermission('sales.lead.update', 'sales.lead.assign'), async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const body = req.body || {}
  const SALES_STATUSES = ['Assigned', 'Contacted', 'Meeting Scheduled', 'Proposal Sent', 'Negotiation', 'Won', 'Lost'] as const
  if (!SALES_STATUSES.includes(body.status)) {
    throw AppError.badRequest(`status must be one of: ${SALES_STATUSES.join(', ')}`)
  }
  const LEAD_STATUS_BY_SALES_STATUS: Record<string, string> = {
    Assigned: 'Sent to Sales',
    Contacted: 'Contacted',
    'Meeting Scheduled': 'Interested',
    'Proposal Sent': 'Interested',
    Negotiation: 'Follow-up Required',
    Won: 'Converted',
    Lost: 'Lost',
  }
  const nextLeadStatus = LEAD_STATUS_BY_SALES_STATUS[body.status] ?? null

  const result = await withRls(auth, async (client) => {
    const lead = await one<{ id: string; status: string; name: string; generated_by: string | null; created_by: string | null }>(
      client,
      `select id, status, name, generated_by, created_by
         from erp.mkt_leads
        where id = $1 and org_id = $2
        for update`,
      [id, auth.orgId]
    )
    if (!lead) throw AppError.notFound('Lead not found')

    const assignment = await one<{ id: string; sales_rep_id: string }>(
      client,
      `select id, sales_rep_id from erp.mkt_lead_assignments where lead_id = $1 and is_current`,
      [id]
    )
    const mayUpdateAnyAssignment =
      auth.isAdmin || auth.role === 'manager' || auth.permissions.has('sales.lead.assign')
    if (assignment && assignment.sales_rep_id !== auth.userId && !mayUpdateAnyAssignment) {
      throw AppError.forbidden('You can only update leads assigned to you')
    }

    if (assignment) {
      await client.query(
        `update erp.mkt_lead_assignments
            set sales_status = $2,
                next_action = coalesce($3, next_action),
                next_follow_up = coalesce($4::timestamptz, next_follow_up),
                last_contact = case
                  when $2 in ('Contacted','Meeting Scheduled','Proposal Sent','Negotiation')
                  then now() else last_contact end,
                updated_at = now()
          where id = $1`,
        [assignment.id, body.status, body.nextAction || null, body.nextFollowUp || null]
      )
    }

    await client.query(
      `update erp.mkt_leads
          set status = case
                         when $3::text is null then status
                         when $3::text = 'Converted' and customer_id is null then status
                         else $3::text
                       end,
              notes = case
                        when $4::text is null then notes
                        else coalesce(notes || ' | ', '') || $4
                      end,
              next_action = coalesce($5, next_action),
              next_follow_up = coalesce($6::timestamptz, next_follow_up),
              last_contact = case
                               when $2 in ('Contacted','Meeting Scheduled','Proposal Sent','Negotiation')
                               then now() else last_contact end,
              updated_at = now()
        where id = $1 and org_id = $7`,
      [
        id,
        body.status,
        nextLeadStatus,
        body.notes || null,
        body.nextAction || null,
        body.nextFollowUp || null,
        auth.orgId,
      ]
    )

    await logLeadActivity(
      client,
      id,
      'Sales Status',
      `Sales status: ${body.status}${body.notes ? ` — ${body.notes}` : ''}`,
      { id: auth.userId, name: auth.name }
    )
    await audit(client, 'sales.lead.status_update', 'mkt_leads', id, `Sales status ${body.status}`, null, {
      status: body.status,
      leadStatus: nextLeadStatus,
    })

    const marketingUserIds = Array.from(
      new Set([lead.generated_by, lead.created_by].filter((value): value is string => Boolean(value))),
    )
    for (const userId of marketingUserIds) {
      await addLeadNotificationOnce(client, {
        leadId: id,
        event: `sales.status.${body.status}.${id}`,
        title: 'Sales updated a marketing lead',
        message: `${lead.name} — ${body.status}${body.notes ? `: ${body.notes}` : ''}`,
        userId,
        actionUrl: `/marketing/workspace/handovers?lead=${id}`,
        metadata: { leadId: id, status: body.status, leadStatus: nextLeadStatus, updatedBy: auth.userId },
      })
    }

    return { id, status: body.status, leadStatus: nextLeadStatus, assignmentId: assignment?.id ?? null }
  })
  sendData(res, result)
})

salesRouter.get('/opportunities', async (req, res) => {
  const auth = req.auth!
  const opportunities = await withRls(auth, async (client) => {
    return many(
      client,
      `select q.*, c.name as customer_name
         from erp.quotations q
         left join erp.customers c on c.id = q.customer_id
        where q.org_id = $1
        order by q.created_at desc limit 100`,
      [auth.orgId]
    )
  }, { readOnly: true })
  sendData(res, opportunities)
})

salesRouter.post('/opportunities', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}
  const opp = await withRls(auth, async (client) => {
    const code = `OPP-${Date.now().toString().slice(-6)}`
    return one(
      client,
      `insert into erp.quotations (org_id, code, customer_id, sales_user_id, status, total_amount)
       values ($1, $2, $3, $4, coalesce($5, 'Draft'), coalesce($6, 0))
       returning *`,
      [auth.orgId, code, body.partyId || body.customerId || null, auth.userId, body.stage || 'Draft', body.estimatedValue || 0]
    )
  })
  sendData(res, opp, 201)
})

salesRouter.patch('/opportunities/:id/stage', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const { stage } = req.body || {}
  const updated = await withRls(auth, async (client) => {
    return one(
      client,
      `update erp.quotations set status = $3, updated_at = now() where id = $1 and org_id = $2 returning *`,
      [id, auth.orgId, stage || 'Draft']
    )
  })
  sendData(res, updated)
})

salesRouter.get('/followups', requirePermission('sales.lead.read', 'sales.read'), async (req, res) => {
  const auth = req.auth!
  const followups = await withRls(auth, async (client) => {
    const rows = await many<any>(
      client,
      `select f.*, l.name as lead_name, l.code as lead_code
         from erp.mkt_lead_follow_ups f
         left join erp.mkt_leads l on l.id = f.lead_id
        where f.org_id = $1
        order by f.due_at desc
        limit 100`,
      [auth.orgId]
    )
    return rows.map((row) => ({
      id: row.id,
      leadId: row.lead_id,
      leadCode: row.lead_code ?? null,
      leadName: row.lead_name ?? '',
      customerId: row.lead_id,
      dueAt: row.due_at,
      method: row.method,
      reason: row.reason,
      reminder: row.reminder ?? '',
      status: row.status,
      notes: row.reason,
      latestResponse: row.latest_response ?? null,
      createdAt: row.created_at,
    }))
  }, { readOnly: true })
  sendData(res, followups)
})

salesRouter.post('/followups', requirePermission('sales.lead.update', 'sales.lead.followup'), async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}
  const leadId = uuidSchema.parse(body.leadId ?? body.partyId ?? body.opportunityId)
  const dueAt = body.dueAt ?? body.dueDate ?? null
  if (!dueAt) throw AppError.badRequest('dueAt is required')
  const method = body.method ?? 'Call'
  if (!['Call', 'WhatsApp', 'Email', 'Meeting', 'Visit', 'Other'].includes(method)) {
    throw AppError.badRequest('Invalid follow-up method')
  }
  const reason = String(body.reason ?? body.notes ?? body.subject ?? '').trim()
  if (reason.length < 3) throw AppError.badRequest('A follow-up reason is required')

  const followup = await withRls(auth, async (client) => {
    const lead = await one<{ id: string; generated_by: string | null; created_by: string | null; name: string }>(
      client,
      'select id, generated_by, created_by, name from erp.mkt_leads where id = $1 and org_id = $2',
      [leadId, auth.orgId]
    )
    if (!lead) throw AppError.notFound('Lead not found')

    const row = await one<any>(
      client,
      `insert into erp.mkt_lead_follow_ups (
         org_id, lead_id, due_at, method, reason, reminder, status,
         created_by, created_by_name, latest_response, new_requirements,
         concerns, agreed_next_steps, updated_at
       ) values (
         erp.current_org_id(), $1, $2::timestamptz, $3, $4, $5, 'Scheduled',
         erp.current_user_id(), $6, $7, $8, $9, $10, now()
       ) returning *`,
      [
        leadId,
        dueAt,
        method,
        reason,
        body.reminder ?? null,
        auth.name,
        body.latestResponse ?? body.customerResponse ?? null,
        body.newRequirements ?? null,
        body.concerns ?? null,
        body.agreedNextSteps ?? null,
      ]
    )

    await logLeadActivity(
      client,
      leadId,
      'Follow-up Scheduled',
      `Follow-up scheduled for ${dueAt} — ${reason}`,
      { id: auth.userId, name: auth.name },
    )

    const marketingUserIds = Array.from(
      new Set([lead.generated_by, lead.created_by].filter((value): value is string => Boolean(value))),
    )
    for (const userId of marketingUserIds) {
      await addLeadNotificationOnce(client, {
        leadId,
        event: `sales.followup.${row!.id}`,
        title: 'Sales scheduled a follow-up',
        message: `${lead.name} — ${reason}`,
        userId,
        actionUrl: `/marketing/workspace/handovers?lead=${leadId}`,
        metadata: { leadId, followUpId: row!.id, dueAt, updatedBy: auth.userId },
      })
    }
    return row
  })
  sendData(res, followup, 201)
})

// -----------------------------------------------------------------------------

// -----------------------------------------------------------------------------
// Quotations
// -----------------------------------------------------------------------------
salesRouter.get('/quotations', async (req, res) => {
  const auth = req.auth!
  const quotes = await withRls(auth, async (client) => {
    return many(
      client,
      `select q.*, c.name as customer_name, c.company as customer_company
         from erp.quotations q
         left join erp.customers c on c.id = q.customer_id
        where q.org_id = $1
        order by q.created_at desc limit 100`,
      [auth.orgId]
    )
  }, { readOnly: true })
  sendData(res, quotes)
})

salesRouter.post('/quotations', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}
  const code = body.code || `QT-${Date.now().toString().slice(-6)}`

  const created = await withRls(auth, async (client) => {
    const q = await one<{ id: string; code: string; total_amount: number }>(
      client,
      `insert into erp.quotations (org_id, code, customer_id, sales_user_id, status, valid_until, total_amount)
       values ($1, $2, $3, $4, coalesce($5, 'draft'), $6, coalesce($7, 0))
       returning *`,
      [
        auth.orgId,
        code,
        body.partyId || body.customerId || null,
        auth.userId,
        body.status || 'draft',
        body.validUntil || null,
        body.totalAmount || body.grandTotal || 0,
      ]
    )
    if (!q) throw new AppError(500, 'internal_error', 'Failed to create quotation')
    await logAudit(client, auth, {
      action: 'quotation.create',
      entityType: 'quotation',
      entityId: q.id,
      details: { code: q.code, totalAmount: q.total_amount },
    })
    return q
  })

  sendData(res, created, 201)
})

salesRouter.patch('/quotations/:id', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const body = req.body || {}

  const updated = await withRls(auth, async (client) => {
    return one(
      client,
      `update erp.quotations
          set valid_until = coalesce($3, valid_until),
              status = coalesce($4, status),
              total_amount = coalesce($5, total_amount),
              updated_at = now()
        where id = $1 and org_id = $2
        returning *`,
      [id, auth.orgId, body.validUntil || null, body.status || null, body.totalAmount ?? body.grandTotal ?? null]
    )
  })

  sendData(res, updated)
})

salesRouter.post('/quotations/:id/approve', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)

  const updated = await withRls(auth, async (client) => {
    const q = await one<{ id: string; code: string }>(
      client,
      `update erp.quotations set status = 'approved', updated_at = now() where id = $1 and org_id = $2 returning *`,
      [id, auth.orgId]
    )
    if (!q) throw AppError.notFound('Quotation not found')
    await logAudit(client, auth, {
      action: 'quotation.approve',
      entityType: 'quotation',
      entityId: id,
      details: { code: q.code },
    })
    return q
  })

  sendData(res, updated)
})

salesRouter.post('/quotations/:id/reject', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)

  const updated = await withRls(auth, async (client) => {
    const q = await one<{ id: string; code: string }>(
      client,
      `update erp.quotations set status = 'rejected', updated_at = now() where id = $1 and org_id = $2 returning *`,
      [id, auth.orgId]
    )
    if (!q) throw AppError.notFound('Quotation not found')
    await logAudit(client, auth, {
      action: 'quotation.reject',
      entityType: 'quotation',
      entityId: id,
      details: { code: q.code },
    })
    return q
  })

  sendData(res, updated)
})

// -----------------------------------------------------------------------------
// Sales Orders
// -----------------------------------------------------------------------------
salesRouter.get('/orders', async (req, res) => {
  const auth = req.auth!
  const orders = await withRls(auth, async (client) => {
    return many(
      client,
      `select o.*, c.name as customer_name, c.company as customer_company
         from erp.sales_orders o
         left join erp.customers c on c.id = o.customer_id
        where o.org_id = $1
        order by o.created_at desc limit 100`,
      [auth.orgId]
    )
  }, { readOnly: true })
  sendData(res, orders)
})

salesRouter.post('/orders', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}
  const customerId = body.partyId || body.customerId || null
  const totalAmount = Number(body.totalAmount || 0)

  const created = await withRls(auth, async (client) => {
    const code = body.code || (await nextDocNumber(client, auth.orgId, 'so'))

    // Credit limit check
    let isCreditHeld = false
    let creditHoldReason: string | null = null
    let orderStatus = body.status || 'confirmed'

    if (customerId) {
      const cust = await one<{ credit_limit: number; status: string }>(
        client,
        `select credit_limit, status from erp.customers where id = $1 and org_id = $2`,
        [customerId, auth.orgId]
      )

      if (cust) {
        if (cust.status === 'on_hold') {
          isCreditHeld = true
          creditHoldReason = 'Customer account is on credit hold'
          orderStatus = 'credit_hold'
        } else if (Number(cust.credit_limit) > 0) {
          // Check outstanding invoices + current order amount
          const outstanding = await one<{ total: string }>(
            client,
            `select coalesce(sum(total_amount), 0) as total
             from erp.invoices
             where customer_id = $1 and org_id = $2 and status in ('issued', 'partially_paid', 'overdue')`,
            [customerId, auth.orgId]
          )
          const totalExposure = Number(outstanding?.total || 0) + totalAmount
          if (totalExposure > Number(cust.credit_limit)) {
            isCreditHeld = true
            creditHoldReason = `Credit limit exceeded (Exposure: ₹${totalExposure.toFixed(2)} vs Limit: ₹${Number(cust.credit_limit).toFixed(2)})`
            orderStatus = 'credit_hold'
          }
        }
      }
    }

    const order = await one<{ id: string; code: string; total_amount: number }>(
      client,
      `insert into erp.sales_orders (
        org_id, code, customer_id, quotation_id, sales_user_id, status,
        discount_percent, total_amount, is_credit_held, credit_hold_reason
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      returning *`,
      [
        auth.orgId,
        code,
        customerId,
        body.quotationId || null,
        auth.userId,
        orderStatus,
        body.discountPercent || 0,
        totalAmount,
        isCreditHeld,
        creditHoldReason,
      ]
    )
    if (!order) throw new AppError(500, 'internal_error', 'Failed to create sales order')
    await logAudit(client, auth, {
      action: 'sales_order.create',
      entityType: 'sales_order',
      entityId: order.id,
      details: { code: order.code, totalAmount: order.total_amount, isCreditHeld, creditHoldReason },
    })
    return order
  })

  sendData(res, created, 201)
})

salesRouter.post('/orders/:id/reserve-stock', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)

  const updated = await withRls(auth, async (client) => {
    const order = await one<any>(
      client,
      `select id, code, status, is_credit_held from erp.sales_orders where id = $1 and org_id = $2 for update`,
      [id, auth.orgId]
    )
    if (!order) throw AppError.notFound('Sales order not found')
    if (order.is_credit_held) {
      throw AppError.badRequest('Cannot reserve stock for an order on credit hold')
    }

    const result = await one<any>(
      client,
      `update erp.sales_orders
       set stock_reserved = true,
           reserved_at = now(),
           status = 'reserved',
           updated_at = now()
       where id = $1 and org_id = $2
       returning *`,
      [id, auth.orgId]
    )

    await logAudit(client, auth, {
      action: 'sales_order.reserve_stock',
      entityType: 'sales_order',
      entityId: id,
      details: { code: order.code },
    })

    return result
  })

  sendData(res, updated)
})

salesRouter.post('/orders/:id/release-credit-hold', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)

  const updated = await withRls(auth, async (client) => {
    const order = await one<any>(
      client,
      `select id, code, is_credit_held from erp.sales_orders where id = $1 and org_id = $2 for update`,
      [id, auth.orgId]
    )
    if (!order) throw AppError.notFound('Sales order not found')

    const result = await one<any>(
      client,
      `update erp.sales_orders
       set is_credit_held = false,
           credit_hold_reason = null,
           status = 'confirmed',
           updated_at = now()
       where id = $1 and org_id = $2
       returning *`,
      [id, auth.orgId]
    )

    await logAudit(client, auth, {
      action: 'sales_order.release_credit_hold',
      entityType: 'sales_order',
      entityId: id,
      details: { code: order.code, releasedBy: auth.name },
    })

    return result
  })

  sendData(res, updated)
})

salesRouter.post('/orders/:id/cancel', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const { reason } = req.body || {}

  const updated = await withRls(auth, async (client) => {
    const o = await one<{ id: string; code: string }>(
      client,
      `update erp.sales_orders set status = 'cancelled', updated_at = now() where id = $1 and org_id = $2 returning *`,
      [id, auth.orgId]
    )
    if (!o) throw AppError.notFound('Sales order not found')
    await logAudit(client, auth, {
      action: 'sales_order.cancel',
      entityType: 'sales_order',
      entityId: id,
      details: { code: o.code, reason },
    })
    return o
  })

  sendData(res, updated)
})

salesRouter.post('/orders/:id/approve-discount', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)

  const updated = await withRls(auth, async (client) => {
    const o = await one<{ id: string; code: string }>(
      client,
      `update erp.sales_orders set status = 'approved', updated_at = now() where id = $1 and org_id = $2 returning *`,
      [id, auth.orgId]
    )
    if (!o) throw AppError.notFound('Sales order not found')
    await logAudit(client, auth, {
      action: 'sales_order.approve_discount',
      entityType: 'sales_order',
      entityId: id,
      details: { code: o.code },
    })
    return o
  })

  sendData(res, updated)
})

salesRouter.post('/orders/:id/reject-discount', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)

  const updated = await withRls(auth, async (client) => {
    const o = await one<{ id: string; code: string }>(
      client,
      `update erp.sales_orders set status = 'discount_rejected', updated_at = now() where id = $1 and org_id = $2 returning *`,
      [id, auth.orgId]
    )
    if (!o) throw AppError.notFound('Sales order not found')
    await logAudit(client, auth, {
      action: 'sales_order.reject_discount',
      entityType: 'sales_order',
      entityId: id,
      details: { code: o.code },
    })
    return o
  })

  sendData(res, updated)
})

salesRouter.post('/orders/:id/dispatch', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const body = req.body || {}

  const updated = await withRls(auth, async (client) => {
    const o = await one<{ id: string; code: string }>(
      client,
      `update erp.sales_orders set status = 'dispatched', updated_at = now() where id = $1 and org_id = $2 returning *`,
      [id, auth.orgId]
    )
    if (!o) throw AppError.notFound('Sales order not found')
    await logAudit(client, auth, {
      action: 'sales_order.dispatch',
      entityType: 'sales_order',
      entityId: id,
      details: { code: o.code, carrier: body.carrierName, tracking: body.trackingNumber },
    })
    return o
  })

  sendData(res, updated, 201)
})

salesRouter.post('/orders/:id/handover-service', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const body = req.body || {}

  const updated = await withRls(auth, async (client) => {
    const o = await one<{ id: string; code: string }>(
      client,
      `update erp.sales_orders set status = 'service_handover', updated_at = now() where id = $1 and org_id = $2 returning *`,
      [id, auth.orgId]
    )
    if (!o) throw AppError.notFound('Sales order not found')
    await logAudit(client, auth, {
      action: 'sales_order.handover_service',
      entityType: 'sales_order',
      entityId: id,
      details: { code: o.code, category: body.category, serial: body.serialNumber },
    })
    return o
  })

  sendData(res, updated, 201)
})

salesRouter.get('/dispatches', async (req, res) => {
  const auth = req.auth!
  const dispatches = await withRls(auth, async (client) => {
    const orders = await many(
      client,
      `select o.*, c.name as customer_name from erp.sales_orders o
         left join erp.customers c on c.id = o.customer_id
        where o.org_id = $1 and o.status = 'dispatched'
        order by o.updated_at desc limit 50`,
      [auth.orgId]
    )
    return { dispatches: orders, returns: [] }
  }, { readOnly: true })
  sendData(res, dispatches)
})

salesRouter.post('/returns', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'customer_return.create',
      entityType: 'customer_return',
      entityId: body.salesOrderId || auth.orgId,
      details: body,
    })
  })

  sendData(res, { ok: true, message: 'Return recorded successfully' }, 201)
})
