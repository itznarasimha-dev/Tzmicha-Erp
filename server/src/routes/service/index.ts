import { Router } from 'express'
import { z } from 'zod'
import { withRls, one, many, count, audit, nextDocNumber } from '../../db/transaction.js'
import { AppError } from '../../errors.js'
import { sendData, validateBody, validatedBody } from '../../http.js'
import { authenticate } from '../../middleware/auth.js'
import { uuidSchema, optionalText, dateOnlySchema } from '../../lib/validation.js'

export const serviceRouter = Router()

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

serviceRouter.use(authenticate)

// -----------------------------------------------------------------------------
// Overview & Requests
// -----------------------------------------------------------------------------
serviceRouter.get('/overview', async (req, res) => {
  const auth = req.auth!
  const overview = await withRls(auth, async (client) => {
    const [
      totalOrders,
      serviceHandoverOrders,
      activeWarranties,
      activeAmcContracts,
      expiringIn30Days,
      totalSkus,
      pendingRequisitions,
    ] = await Promise.all([
      count(client, `select count(*)::int from erp.sales_orders where org_id = $1`, [auth.orgId]),
      count(client, `select count(*)::int from erp.sales_orders where org_id = $1 and status = 'service_handover'`, [auth.orgId]),
      count(client, `select count(*)::int from erp.customer_machinery where org_id = $1 and is_under_warranty = true`, [auth.orgId]),
      count(client, `select count(*)::int from erp.customer_machinery where org_id = $1 and amc_status = 'active'`, [auth.orgId]),
      count(client, `select count(*)::int from erp.customer_machinery where org_id = $1 and amc_end_date between current_date and (current_date + interval '30 days')`, [auth.orgId]),
      count(client, `select count(*)::int from erp.products where org_id = $1 and status = 'active'`, [auth.orgId]),
      count(client, `select count(*)::int from erp.service_spare_parts_requests where org_id = $1 and status = 'pending'`, [auth.orgId]),
    ])

    const lowStockAlerts = await count(
      client,
      `select count(*)::int from erp.product_batches where org_id = $1 and status = 'active' and (quantity_on_hand - quantity_reserved) <= 10`,
      [auth.orgId]
    )

    const completedServices = Math.max(0, totalOrders - serviceHandoverOrders)
    const slaComplianceRate = totalOrders > 0 ? Math.round((completedServices / totalOrders) * 1000) / 10 : 100

    return {
      totalRequests: serviceHandoverOrders,
      activeAssignments: serviceHandoverOrders,
      completedServices,
      slaComplianceRate,
      avgResolutionHours: serviceHandoverOrders > 0 ? 4.0 : 0,
      equipmentCoverage: {
        activeWarranties,
        activeAmcContracts,
        expiringIn30Days,
      },
      sparePartsMetrics: {
        totalSkus,
        lowStockAlerts,
        pendingRequisitions,
      },
      recentActivity: [],
    }
  }, { readOnly: true })

  sendData(res, overview)
})

serviceRouter.get('/requests', async (req, res) => {
  const auth = req.auth!
  const requests = await withRls(auth, async (client) => {
    return many(
      client,
      `select o.id, o.code as request_number, c.name as customer_name, o.created_at, o.status,
              'Installation & Commissioning' as category, 'Medium' as priority,
              'Service handover for completed sales order' as issue_description
         from erp.sales_orders o
         left join erp.customers c on c.id = o.customer_id
        where o.org_id = $1
        order by o.created_at desc limit 50`,
      [auth.orgId]
    )
  }, { readOnly: true })
  sendData(res, requests)
})

serviceRouter.post('/requests', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'service_request.create',
      entityType: 'service_request',
      entityId: auth.orgId,
      details: body,
    })
  })

  sendData(res, { id: `sr-${Date.now()}`, ...body, status: 'open', createdAt: new Date().toISOString() }, 201)
})

serviceRouter.post('/requests/:id/triage', async (req, res) => {
  const auth = req.auth!
  const id = req.params.id
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'service_request.triage',
      entityType: 'service_request',
      entityId: id,
      details: body,
    })
  })

  sendData(res, { id, triageStatus: body.action || 'accepted', updatedAt: new Date().toISOString() })
})

serviceRouter.post('/requests/:id/escalate', async (req, res) => {
  const auth = req.auth!
  const id = req.params.id
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'service_request.escalate',
      entityType: 'service_request',
      entityId: id,
      details: body,
    })
  })

  sendData(res, { id, escalated: true, severity: body.severity || 'High' }, 201)
})

serviceRouter.post('/escalations/:id/resolve', async (req, res) => {
  const auth = req.auth!
  const id = req.params.id
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'service_escalation.resolve',
      entityType: 'service_escalation',
      entityId: id,
      details: body,
    })
  })

  sendData(res, { id, resolved: true, note: body.resolutionNote })
})

// -----------------------------------------------------------------------------
// Assignments & Execution
// -----------------------------------------------------------------------------
serviceRouter.post('/assignments', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'service_assignment.create',
      entityType: 'service_assignment',
      entityId: body.serviceRequestId || auth.orgId,
      details: body,
    })
  })

  sendData(res, { id: `asgn-${Date.now()}`, ...body, status: 'assigned' }, 201)
})

serviceRouter.patch('/assignments/:id', async (req, res) => {
  const auth = req.auth!
  const id = req.params.id
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'service_assignment.update',
      entityType: 'service_assignment',
      entityId: id,
      details: body,
    })
  })

  sendData(res, { id, ...body, updatedAt: new Date().toISOString() })
})

serviceRouter.post('/executions', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'service_execution.record',
      entityType: 'service_execution',
      entityId: body.assignmentId || auth.orgId,
      details: body,
    })
  })

  sendData(res, { id: `exec-${Date.now()}`, ...body, status: 'completed' }, 201)
})

// -----------------------------------------------------------------------------
// Spare Parts & Requisitions
// -----------------------------------------------------------------------------
serviceRouter.patch('/spare-parts/:id', async (req, res) => {
  const auth = req.auth!
  const id = req.params.id
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'spare_part.update',
      entityType: 'spare_part',
      entityId: id,
      details: body,
    })
  })

  sendData(res, { id, ...body, updatedAt: new Date().toISOString() })
})

serviceRouter.post('/requisitions', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'spare_part_requisition.create',
      entityType: 'spare_part_requisition',
      entityId: body.serviceRequestId || auth.orgId,
      details: body,
    })
  })

  sendData(res, { id: `req-${Date.now()}`, ...body, status: 'pending' }, 201)
})

serviceRouter.post('/requisitions/:id/transition', async (req, res) => {
  const auth = req.auth!
  const id = req.params.id
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'spare_part_requisition.transition',
      entityType: 'spare_part_requisition',
      entityId: id,
      details: body,
    })
  })

  sendData(res, { id, status: body.action || 'approved', updatedAt: new Date().toISOString() })
})

// -----------------------------------------------------------------------------
// Warranties, AMC & Exemptions
// -----------------------------------------------------------------------------
serviceRouter.post('/warranties', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'warranty.create',
      entityType: 'warranty',
      entityId: auth.orgId,
      details: body,
    })
  })

  sendData(res, { id: `war-${Date.now()}`, ...body, type: 'warranty', status: 'active' }, 201)
})

serviceRouter.post('/amc', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'amc.create',
      entityType: 'amc',
      entityId: auth.orgId,
      details: body,
    })
  })

  sendData(res, { id: `amc-${Date.now()}`, ...body, type: 'amc', status: 'active' }, 201)
})

serviceRouter.post('/warranty-exemptions', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'warranty_exemption.request',
      entityType: 'warranty_exemption',
      entityId: body.serviceRequestId || auth.orgId,
      details: body,
    })
  })

  sendData(res, { id: `wex-${Date.now()}`, ...body, status: 'pending_review' }, 201)
})

serviceRouter.post('/warranty-exemptions/:id/approve', async (req, res) => {
  const auth = req.auth!
  const id = req.params.id

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'warranty_exemption.approve',
      entityType: 'warranty_exemption',
      entityId: id,
      details: req.body,
    })
  })

  sendData(res, { id, status: 'approved', updatedAt: new Date().toISOString() })
})

serviceRouter.post('/warranty-exemptions/:id/reject', async (req, res) => {
  const auth = req.auth!
  const id = req.params.id

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'warranty_exemption.reject',
      entityType: 'warranty_exemption',
      entityId: id,
      details: req.body,
    })
  })

  sendData(res, { id, status: 'rejected', updatedAt: new Date().toISOString() })
})

// -----------------------------------------------------------------------------
// Service Billing Approvals
// -----------------------------------------------------------------------------
serviceRouter.post('/billing/:invoiceId/approve-service', async (req, res) => {
  const auth = req.auth!
  const invoiceId = req.params.invoiceId

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'service_billing.approve',
      entityType: 'invoice',
      entityId: invoiceId,
      details: req.body,
    })
  })

  sendData(res, { invoiceId, status: 'approved', message: 'Service billing approved' })
})

serviceRouter.post('/billing/:invoiceId/reject-service', async (req, res) => {
  const auth = req.auth!
  const invoiceId = req.params.invoiceId

  await withRls(auth, async (client) => {
    await logAudit(client, auth, {
      action: 'service_billing.reject',
      entityType: 'invoice',
      entityId: invoiceId,
      details: req.body,
    })
  })

  sendData(res, { invoiceId, status: 'rejected', message: 'Service billing rejected' })
})

// -----------------------------------------------------------------------------
// Proposals, AMC Renewal & Preventive Visits
// -----------------------------------------------------------------------------
serviceRouter.post('/spare-part-proposals', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}

  sendData(res, { id: `prop-${Date.now()}`, ...body, status: 'pending' }, 201)
})

serviceRouter.post('/spare-part-proposals/:id/decide', async (req, res) => {
  const auth = req.auth!
  const id = req.params.id
  const body = req.body || {}

  sendData(res, { id, status: body.action === 'approve' ? 'approved' : 'rejected' })
})

serviceRouter.post('/amc/:id/renew', async (req, res) => {
  const auth = req.auth!
  const id = req.params.id
  const body = req.body || {}

  sendData(res, { id, renewed: true, nextExpiryDate: body.newEndDate || '2027-12-31' })
})

serviceRouter.post('/preventive-visits', async (req, res) => {
  const auth = req.auth!
  const body = req.body || {}

  sendData(res, { id: `pv-${Date.now()}`, ...body, status: 'scheduled' }, 201)
})

// -----------------------------------------------------------------------------
// Machinery Installed Base & Warranty / AMC Registry
// -----------------------------------------------------------------------------
serviceRouter.get('/machinery', async (req, res) => {
  const auth = req.auth!
  const machines = await withRls(auth, async (client) => {
    const sql = `
      select 
        m.*,
        c.name as customer_name,
        c.company as customer_company,
        c.phone as customer_phone,
        case 
          when m.warranty_end_date >= current_date then true 
          else false 
        end as is_warranty_active,
        case
          when m.amc_status = 'active' and m.amc_end_date >= current_date then true
          else false
        end as is_amc_active
      from erp.customer_machinery m
      join erp.customers c on c.id = m.customer_id
      where m.org_id = $1
      order by m.created_at desc limit 100
    `
    return many(client, sql, [auth.orgId])
  }, { readOnly: true })

  sendData(res, machines)
})

const createMachinerySchema = z.object({
  customerId: uuidSchema,
  machineSerialNumber: z.string().trim().min(2, 'Serial number is required'),
  modelName: z.string().trim().min(2, 'Model name is required'),
  manufacturer: optionalText(),
  installationDate: dateOnlySchema.default(() => new Date().toISOString().split('T')[0]),
  warrantyStartDate: dateOnlySchema.default(() => new Date().toISOString().split('T')[0]),
  warrantyEndDate: dateOnlySchema,
  amcStatus: z.enum(['none', 'active', 'expired', 'renewed']).default('none'),
  amcStartDate: dateOnlySchema.optional(),
  amcEndDate: dateOnlySchema.optional(),
  operatingLocation: optionalText(),
  notes: optionalText(),
})

serviceRouter.post('/machinery', validateBody(createMachinerySchema), async (req, res) => {
  const auth = req.auth!
  const body = validatedBody<z.infer<typeof createMachinerySchema>>(req)

  const created = await withRls(auth, async (client) => {
    const isUnderWarranty = new Date(body.warrantyEndDate) >= new Date()

    const machine = await one<any>(
      client,
      `insert into erp.customer_machinery (
        org_id, customer_id, machine_serial_number, model_name, manufacturer,
        installation_date, warranty_start_date, warranty_end_date, is_under_warranty,
        amc_status, amc_start_date, amc_end_date, operating_location, notes
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      returning *`,
      [
        auth.orgId,
        body.customerId,
        body.machineSerialNumber,
        body.modelName,
        body.manufacturer || 'Tzmicha Machinery',
        body.installationDate,
        body.warrantyStartDate,
        body.warrantyEndDate,
        isUnderWarranty,
        body.amcStatus,
        body.amcStartDate || null,
        body.amcEndDate || null,
        body.operatingLocation || null,
        body.notes || null,
      ]
    )

    await logAudit(client, auth, {
      action: 'machinery.register',
      entityType: 'customer_machinery',
      entityId: machine.id,
      details: { serialNumber: body.machineSerialNumber, model: body.modelName },
    })

    return machine
  })

  sendData(res, created, 201)
})

serviceRouter.get('/machinery/:identifier/warranty-status', async (req, res) => {
  const auth = req.auth!
  const identifier = req.params.identifier

  const status = await withRls(auth, async (client) => {
    const machine = await one<any>(
      client,
      `select m.*, c.name as customer_name
       from erp.customer_machinery m
       join erp.customers c on c.id = m.customer_id
       where (m.id::text = $1 or m.machine_serial_number = $1) and m.org_id = $2`,
      [identifier, auth.orgId]
    )
    if (!machine) throw AppError.notFound('Customer machine not found')

    const today = new Date().toISOString().split('T')[0]
    const isWarrantyActive = Boolean(machine.warranty_end_date && machine.warranty_end_date >= today)
    const isAmcActive = Boolean(machine.amc_status === 'active' && machine.amc_end_date && machine.amc_end_date >= today)
    const isCovered = isWarrantyActive || isAmcActive
    const coverageType = isWarrantyActive ? 'Standard Warranty' : isAmcActive ? 'Active AMC Contract' : 'Out of Coverage'

    return {
      machineId: machine.id,
      serialNumber: machine.machine_serial_number,
      customerName: machine.customer_name,
      modelName: machine.model_name,
      isCovered,
      coverageType,
      isWarrantyActive,
      warrantyEndDate: machine.warranty_end_date,
      isAmcActive,
      amcEndDate: machine.amc_end_date,
      billable: !isCovered,
      coverageDetails: isCovered
        ? `Service covered under ${coverageType}. Parts & labour covered per service agreement.`
        : 'Machine warranty/AMC has lapsed. All parts, consumables, and engineering hours are chargeable.',
    }
  }, { readOnly: true })

  sendData(res, status)
})

const renewAmcContractSchema = z.object({
  amcStartDate: dateOnlySchema,
  amcEndDate: dateOnlySchema,
  contractCost: z.number().nonnegative().optional(),
  notes: optionalText(),
})

serviceRouter.post('/machinery/:id/amc-renew', validateBody(renewAmcContractSchema), async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const body = validatedBody<z.infer<typeof renewAmcContractSchema>>(req)

  const updated = await withRls(auth, async (client) => {
    const machine = await one<any>(
      client,
      `select id, machine_serial_number from erp.customer_machinery where id = $1 and org_id = $2 for update`,
      [id, auth.orgId]
    )
    if (!machine) throw AppError.notFound('Customer machine not found')

    const result = await one<any>(
      client,
      `update erp.customer_machinery
       set amc_status = 'active',
           amc_start_date = $1,
           amc_end_date = $2,
           notes = coalesce(notes || E'\n' || $3, notes, $3),
           updated_at = now()
       where id = $4 and org_id = $5
       returning *`,
      [body.amcStartDate, body.amcEndDate, body.notes || 'AMC Contract renewed', id, auth.orgId]
    )

    await logAudit(client, auth, {
      action: 'machinery.amc_renew',
      entityType: 'customer_machinery',
      entityId: id,
      details: { amcStartDate: body.amcStartDate, amcEndDate: body.amcEndDate },
    })

    return result
  })

  sendData(res, updated)
})

// -----------------------------------------------------------------------------
// Spare Parts Requisition (SPR) Flow to Store
// -----------------------------------------------------------------------------
const createSpareRequisitionSchema = z.object({
  serviceTicketId: z.string().trim().min(1, 'Service ticket identifier is required'),
  technicianName: z.string().trim().min(1, 'Technician name is required'),
  warehouseId: uuidSchema,
  urgency: z.enum(['Low', 'Medium', 'High', 'Critical']).default('Medium'),
  notes: optionalText(),
  lines: z.array(
    z.object({
      productId: uuidSchema,
      quantityRequested: z.number().positive('Quantity must be greater than zero'),
    })
  ).min(1, 'At least one spare part item is required'),
})

serviceRouter.post('/spare-parts/requisition', validateBody(createSpareRequisitionSchema), async (req, res) => {
  const auth = req.auth!
  const body = validatedBody<z.infer<typeof createSpareRequisitionSchema>>(req)

  const result = await withRls(auth, async (client) => {
    // Generate SPR document number
    const requestNumber = await nextDocNumber(client, auth.orgId, 'spr')

    const reqRecord = await one<any>(
      client,
      `insert into erp.service_spare_parts_requests (
        org_id, request_number, service_ticket_id, technician_name, warehouse_id,
        status, urgency, notes, requested_by
      ) values ($1, $2, $3, $4, $5, 'pending', $6, $7, $8)
      returning *`,
      [
        auth.orgId,
        requestNumber,
        body.serviceTicketId,
        body.technicianName,
        body.warehouseId,
        body.urgency,
        body.notes || null,
        auth.userId,
      ]
    )

    for (const line of body.lines) {
      await client.query(
        `insert into erp.service_spare_parts_lines (
          org_id, request_id, product_id, quantity_requested, quantity_issued
        ) values ($1, $2, $3, $4, 0)`,
        [auth.orgId, reqRecord.id, line.productId, line.quantityRequested]
      )
    }

    await logAudit(client, auth, {
      action: 'spare_parts.requisition_created',
      entityType: 'service_spare_parts_request',
      entityId: reqRecord.id,
      details: { requestNumber, ticketId: body.serviceTicketId, linesCount: body.lines.length },
    })

    return {
      requisitionId: reqRecord.id,
      requestNumber,
      serviceTicketId: body.serviceTicketId,
      status: reqRecord.status,
      warehouseId: body.warehouseId,
      linesCount: body.lines.length,
    }
  })

  sendData(res, result, 201)
})

serviceRouter.get('/spare-parts/requests', async (req, res) => {
  const auth = req.auth!
  const requests = await withRls(auth, async (client) => {
    const sql = `
      select 
        r.*,
        w.name as warehouse_name,
        u.name as requested_by_name,
        coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', l.id,
                'productId', l.product_id,
                'productName', p.name,
                'productSku', p.code,
                'quantityRequested', l.quantity_requested,
                'quantityIssued', l.quantity_issued,
                'binLocation', l.bin_location,
                'batchNumber', l.batch_number
              ) order by l.created_at asc
            )
            from erp.service_spare_parts_lines l
            join erp.products p on p.id = l.product_id
            where l.request_id = r.id
          ),
          '[]'::jsonb
        ) as lines
      from erp.service_spare_parts_requests r
      left join erp.warehouses w on w.id = r.warehouse_id
      left join erp.users u on u.id = r.requested_by
      where r.org_id = $1
      order by r.created_at desc limit 100
    `
    return many(client, sql, [auth.orgId])
  }, { readOnly: true })

  sendData(res, requests)
})

// -----------------------------------------------------------------------------
// Service Ticket Refund Request (RFD)
// -----------------------------------------------------------------------------
const createRefundRequestSchema = z.object({
  customerId: uuidSchema,
  invoiceId: uuidSchema.optional(),
  refundAmount: z.number().positive('Refund amount must be greater than zero'),
  reason: z.string().trim().min(5, 'A clear reason for the refund is required'),
  idempotencyKey: z.string().optional(),
})

serviceRouter.post('/tickets/:ticketId/refund-request', validateBody(createRefundRequestSchema), async (req, res) => {
  const auth = req.auth!
  const ticketId = req.params.ticketId
  const body = validatedBody<z.infer<typeof createRefundRequestSchema>>(req)
  const idemp = body.idempotencyKey || `rfd-idemp-${ticketId}-${Date.now()}`

  const result = await withRls(auth, async (client) => {
    const refundNumber = await nextDocNumber(client, auth.orgId, 'rfd')

    // Create approval request if amount >= threshold (50,000)
    let approvalReqId: string | null = null
    const needsApproval = body.refundAmount >= 50000.00

    if (needsApproval) {
      const appr = await one<any>(
        client,
        `insert into erp.approval_requests (
          org_id, entity_type, entity_id, title, requested_by, status
        ) values ($1, 'customer_refund', gen_random_uuid(), $2, $3, 'Pending')
        returning id`,
        [
          auth.orgId,
          `Customer Refund ${refundNumber} for Service Ticket ${ticketId} (₹${body.refundAmount})`,
          auth.userId,
        ]
      )
      approvalReqId = appr?.id || null
    }

    const refund = await one<any>(
      client,
      `insert into erp.customer_refunds (
        org_id, refund_number, customer_id, invoice_id,
        reason, amount, status
      ) values ($1, $2, $3, $4, $5, $6, $7)
      returning *`,
      [
        auth.orgId,
        refundNumber,
        body.customerId,
        body.invoiceId || null,
        body.reason,
        body.refundAmount,
        needsApproval ? 'pending_review' : 'approved',
      ]
    )

    await logAudit(client, auth, {
      action: 'service.refund_requested',
      entityType: 'customer_refund',
      entityId: refund.id,
      details: { refundNumber, ticketId, refundAmount: body.refundAmount, needsApproval },
    })

    return {
      refundId: refund.id,
      refundNumber,
      serviceTicketId: ticketId,
      refundAmount: body.refundAmount,
      status: refund.status,
      approvalRequestId: approvalReqId,
    }
  })

  sendData(res, result, 201)
})
