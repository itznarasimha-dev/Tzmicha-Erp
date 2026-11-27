import { Router } from 'express'
import { z } from 'zod'
import { withRls, one, many, count, audit, nextDocNumber } from '../../db/transaction.js'
import { AppError } from '../../errors.js'
import { sendData, validateBody, validatedBody } from '../../http.js'
import { authenticate } from '../../middleware/auth.js'
import { optionalText, uuidSchema, dateOnlySchema } from '../../lib/validation.js'
import { storeChargesRouter } from './charges.js'
import { storeDispatchesRouter } from './dispatches.js'
import { storeTransfersRouter } from './transfers.js'
import { storeServiceSparesRouter } from './service-spares.js'
import { storeInventoryRouter } from './inventory.js'
import { storeOverviewRouter } from './overview.js'
import { storeTasksRouter } from './tasks.js'
import { storeExpensesRouter } from './expenses.js'
import { storeReturnsRouter } from './returns.js'
import { storeFilesRouter } from './files.js'

export const storeRouter = Router()

storeRouter.use(authenticate)
storeRouter.use('/charges', storeChargesRouter)
storeRouter.use('/dispatches', storeDispatchesRouter)
storeRouter.use('/transfers', storeTransfersRouter)
storeRouter.use('/service-spares', storeServiceSparesRouter)
storeRouter.use('/inventory', storeInventoryRouter)
storeRouter.use('/overview', storeOverviewRouter)
storeRouter.use('/tasks', storeTasksRouter)
storeRouter.use('/expenses', storeExpensesRouter)
storeRouter.use('/returns', storeReturnsRouter)
storeRouter.use('/files', storeFilesRouter)

/**
 * Helper to enforce Store Manager region isolation.
 * Admins can access all regions. Store managers with an assigned regionId
 * are restricted strictly to records for their region (403 for unauthorized).
 */
function verifyRegionScoping(auth: any, recordRegionId: string | null) {
  if (auth.isAdmin) return
  if (auth.regionId && recordRegionId && auth.regionId !== recordRegionId) {
    throw AppError.forbidden('Access denied: You are only authorized to manage store operations for your assigned region')
  }
}

function verifyWarehouseScoping(auth: any, orderWarehouseId: string | null) {
  return verifyRegionScoping(auth, orderWarehouseId)
}

// -----------------------------------------------------------------------------
// 1. Incoming Purchase Orders (Scoped to Store Manager's Assigned Warehouse)
// -----------------------------------------------------------------------------
storeRouter.get(['/incoming-orders', '/purchase-orders'], async (req, res) => {
  const auth = req.auth!
  const statusFilter = req.query.status ? String(req.query.status) : null

  const orders = await withRls(auth, async (client) => {
    let sql = `
      select 
        po.id,
        po.code as po_number,
        po.status,
        po.order_date,
        po.expected_arrival_date,
        case 
          when po.expected_arrival_date < current_date and po.status not in ('received', 'completed', 'cancelled') 
          then true else false 
        end as is_overdue,
        po.id as purchase_order_id,
        po.transporter_name,
        po.vehicle_number,
        po.lr_number,
        po.notes,
        po.warehouse_id,
        w.name as warehouse_name,
        w.code as warehouse_code,
        s.id as supplier_id,
        s.name as supplier_name,
        s.gstin as supplier_gstin,
        coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', pol.id,
                'productId', pol.product_id,
                'productName', p.name,
                'productSku', p.code,
                'unit', coalesce(p.uom, 'Nos'),
                'orderedQuantity', pol.quantity,
                'receivedQuantity', pol.received_quantity,
                'outstandingQuantity', greatest(0, pol.quantity - pol.received_quantity)
              ) order by pol.created_at asc
            )
            from erp.purchase_order_lines pol
            join erp.products p on p.id = pol.product_id
            where pol.purchase_order_id = po.id
          ),
          '[]'::jsonb
        ) as lines
      from erp.purchase_orders po
      left join erp.warehouses w on w.id = po.warehouse_id
      left join erp.suppliers s on s.id = po.supplier_id
      where po.org_id = $1
    `
    const params: any[] = [auth.orgId]

    // Store manager warehouse scoping
    if (!auth.isAdmin && auth.warehouseId) {
      params.push(auth.warehouseId)
      sql += ` and (po.warehouse_id = $${params.length} or po.warehouse_id is null)`
    }

    if (statusFilter && statusFilter !== 'all') {
      params.push(statusFilter)
      sql += ` and po.status = $${params.length}`
    }

    sql += ` order by po.expected_arrival_date asc nulls last, po.created_at desc limit 100`

    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, orders)
})

// -----------------------------------------------------------------------------
// 2. Acknowledge Incoming Order
// -----------------------------------------------------------------------------
storeRouter.post('/incoming-orders/:id/acknowledge', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)

  const updated = await withRls(auth, async (client) => {
    const po = await one<any>(
      client,
      `select id, code, status, warehouse_id from erp.purchase_orders where id = $1 and org_id = $2 for update`,
      [id, auth.orgId]
    )
    if (!po) throw AppError.notFound('Purchase Order not found')
    verifyWarehouseScoping(auth, po.warehouse_id)

    if (po.status === 'cancelled') {
      throw AppError.badRequest('Cannot acknowledge a cancelled purchase order')
    }

    const order = await one<any>(
      client,
      `update erp.purchase_orders
       set status = case when status in ('draft', 'sent') then 'acknowledged' else status end,
           acknowledged_at = coalesce(acknowledged_at, now()),
           acknowledged_by = coalesce(acknowledged_by, $1),
           updated_at = now()
       where id = $2 and org_id = $3
       returning *`,
      [auth.userId, id, auth.orgId]
    )

    await audit(
      client,
      'po.acknowledge',
      'purchase_order',
      id,
      `Order ${po.code} acknowledged by store manager ${auth.name}`,
      null,
      { poNumber: po.code, status: order.status }
    )

    return order
  })

  sendData(res, updated)
})

// -----------------------------------------------------------------------------
// 3. Update Expected Arrival Date (ETA) with Mandatory History Log
// -----------------------------------------------------------------------------
const updateEtaSchema = z.object({
  expectedArrivalDate: dateOnlySchema,
  reason: z.string().trim().min(3, 'A clear reason for the ETA change is mandatory'),
})

storeRouter.post('/incoming-orders/:id/update-eta', validateBody(updateEtaSchema), async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const { expectedArrivalDate, reason } = validatedBody<z.infer<typeof updateEtaSchema>>(req)

  const result = await withRls(auth, async (client) => {
    const po = await one<any>(
      client,
      `select id, code, expected_arrival_date, warehouse_id from erp.purchase_orders where id = $1 and org_id = $2 for update`,
      [id, auth.orgId]
    )
    if (!po) throw AppError.notFound('Purchase Order not found')
    verifyWarehouseScoping(auth, po.warehouse_id)

    const oldDate = po.expected_arrival_date ? String(po.expected_arrival_date).split('T')[0] : null

    // Insert into ETA history
    await client.query(
      `insert into erp.po_eta_history (
        org_id, purchase_order_id, old_date, new_date, reason, changed_by
      ) values ($1, $2, $3, $4, $5, $6)`,
      [auth.orgId, id, oldDate, expectedArrivalDate, reason, auth.userId]
    )

    // Update PO
    const updated = await one<any>(
      client,
      `update erp.purchase_orders
       set expected_arrival_date = $1, updated_at = now()
       where id = $2 and org_id = $3
       returning id, code, expected_arrival_date, updated_at`,
      [expectedArrivalDate, id, auth.orgId]
    )

    await audit(
      client,
      'po.eta_change',
      'purchase_order',
      id,
      `ETA for ${po.code} updated from ${oldDate || 'N/A'} to ${expectedArrivalDate}: ${reason}`,
      null,
      { oldDate, newDate: expectedArrivalDate, reason }
    )

    return { ...updated, oldDate, reason }
  })

  sendData(res, result)
})

// -----------------------------------------------------------------------------
// 4. Goods Receipt Note (GRN) Creation & Stock Movements
// -----------------------------------------------------------------------------
const grnLineSchema = z.object({
  poLineId: uuidSchema,
  productId: uuidSchema,
  orderedQuantity: z.number().nonnegative(),
  receivedQuantity: z.number().nonnegative(),
  acceptedQuantity: z.number().nonnegative(),
  shortageQuantity: z.number().nonnegative().default(0),
  damagedQuantity: z.number().nonnegative().default(0),
  excessQuantity: z.number().nonnegative().default(0),
  batchNumber: optionalText(),
  expiryDate: z.string().optional(),
  storageLocation: optionalText(),
  unitCost: z.number().nonnegative().default(0),
})

const createGrnSchema = z.object({
  deliveryChallanNumber: optionalText(),
  transporterName: optionalText(),
  vehicleNumber: optionalText(),
  lrNumber: optionalText(),
  notes: optionalText(),
  lines: z.array(grnLineSchema).min(1, 'At least one line item is required for goods receipt'),
})

storeRouter.post('/incoming-orders/:id/grn', validateBody(createGrnSchema), async (req, res) => {
  const auth = req.auth!
  const poId = uuidSchema.parse(req.params.id)
  const body = validatedBody<z.infer<typeof createGrnSchema>>(req)

  const result = await withRls(auth, async (client) => {
    // 1. Fetch & lock PO
    const po = await one<any>(
      client,
      `select id, code, warehouse_id, status from erp.purchase_orders where id = $1 and org_id = $2 for update`,
      [poId, auth.orgId]
    )
    if (!po) throw AppError.notFound('Purchase Order not found')
    verifyWarehouseScoping(auth, po.warehouse_id)

    if (po.status === 'received' || po.status === 'completed') {
      throw AppError.badRequest('This purchase order has already been fully received')
    }

    const warehouseId = po.warehouse_id || auth.warehouseId
    if (!warehouseId) {
      throw AppError.badRequest('Destination warehouse is required before receiving goods')
    }

    // 2. Generate GRN code
    const grnNumber = await nextDocNumber(client, auth.orgId, 'grn')

    // 3. Create GRN Header
    const grn = await one<any>(
      client,
      `insert into erp.goods_receipt_notes (
        org_id, grn_number, purchase_order_id, warehouse_id,
        supplier_delivery_ref, transporter_name, vehicle_number, lr_number,
        received_by, notes, status
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'verified')
      returning *`,
      [
        auth.orgId,
        grnNumber,
        poId,
        warehouseId,
        body.deliveryChallanNumber || null,
        body.transporterName || null,
        body.vehicleNumber || null,
        body.lrNumber || null,
        auth.userId,
        body.notes || null,
      ]
    )

    let totalAccepted = 0
    let totalDiscrepancies = 0

    // 4. Process each received line
    for (const line of body.lines) {
      const accepted = Number(line.acceptedQuantity || 0)
      const shortage = Number(line.shortageQuantity || 0)
      const damaged = Number(line.damagedQuantity || 0)
      const excess = Number(line.excessQuantity || 0)

      // Post immutable stock movement for accepted physical items
      let stockMovementId: string | null = null
      if (accepted > 0) {
        const sm = await one<{ id: string }>(
          client,
          `insert into erp.stock_movements (
            org_id, product_id, warehouse_id, movement_type, quantity, reference_type, reference_id, created_by
          ) values ($1, $2, $3, 'inward', $4, 'grn', $5, $6)
          returning id`,
          [auth.orgId, line.productId, warehouseId, accepted, grn.id, auth.userId]
        )
        stockMovementId = sm?.id || null
        totalAccepted += accepted
      }

      // Record GRN Line
      await client.query(
        `insert into erp.goods_receipt_lines (
          org_id, grn_id, po_line_id, product_id, ordered_quantity, received_quantity,
          accepted_quantity, shortage_quantity, damaged_quantity, excess_quantity,
          batch_number, expiry_date, storage_location, unit_cost, stock_movement_id
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::date, $13, $14, $15)`,
        [
          auth.orgId,
          grn.id,
          line.poLineId,
          line.productId,
          line.orderedQuantity,
          line.receivedQuantity,
          accepted,
          shortage,
          damaged,
          excess,
          line.batchNumber || null,
          line.expiryDate || null,
          line.storageLocation || null,
          line.unitCost || 0,
          stockMovementId,
        ]
      )

      // Update PO line received quantity
      if (accepted > 0) {
        await client.query(
          `update erp.purchase_order_lines
           set received_quantity = received_quantity + $1
           where id = $2 and purchase_order_id = $3 and org_id = $4`,
          [accepted, line.poLineId, poId, auth.orgId]
        )
      }

      // Record Discrepancy if shortage or damage occurred
      if (shortage > 0 || damaged > 0 || excess > 0) {
        const discType = shortage > 0 ? 'shortage' : damaged > 0 ? 'damaged' : 'excess'
        const varianceQty = shortage > 0 ? shortage : damaged > 0 ? damaged : excess
        const discNumber = await nextDocNumber(client, auth.orgId, 'discrepancy')

        await client.query(
          `insert into erp.receiving_discrepancies (
            org_id, discrepancy_number, grn_id, purchase_order_id, product_id,
            discrepancy_type, variance_quantity, financial_value, status, reported_by, notes
          ) values ($1, $2, $3, $4, $5, $6, $7, $8, 'pending_review', $9, $10)`,
          [
            auth.orgId,
            discNumber,
            grn.id,
            poId,
            line.productId,
            discType,
            varianceQty,
            varianceQty * line.unitCost,
            auth.userId,
            `GRN ${grnNumber} - ${discType.toUpperCase()} of ${varianceQty} units`,
          ]
        )
        totalDiscrepancies++
      }
    }

    // 5. Update PO Status
    const poLines = await many<any>(
      client,
      `select quantity, received_quantity from erp.purchase_order_lines where purchase_order_id = $1 and org_id = $2`,
      [poId, auth.orgId]
    )

    const isFullyReceived = poLines.every((l) => Number(l.received_quantity) >= Number(l.quantity))
    const newStatus = isFullyReceived ? 'received' : 'partially_received'

    await client.query(
      `update erp.purchase_orders
       set status = $1, updated_at = now()
       where id = $2 and org_id = $3`,
      [newStatus, poId, auth.orgId]
    )

    await audit(
      client,
      'grn.create',
      'goods_receipt_note',
      grn.id,
      `GRN ${grnNumber} recorded for PO ${po.code} (${totalAccepted} units accepted, status ${newStatus})`,
      null,
      { grnNumber, poCode: po.code, newStatus, totalAccepted, totalDiscrepancies }
    )

    return {
      grnId: grn.id,
      grnNumber,
      poStatus: newStatus,
      totalAccepted,
      discrepanciesFlagged: totalDiscrepancies,
    }
  })

  sendData(res, result, 201)
})

// -----------------------------------------------------------------------------
// 5. Receiving Discrepancies Register
// -----------------------------------------------------------------------------
storeRouter.get('/discrepancies', async (req, res) => {
  const auth = req.auth!

  const discrepancies = await withRls(auth, async (client) => {
    let sql = `
      select 
        d.*,
        p.name as product_name,
        p.code as product_sku,
        po.code as po_number,
        grn.grn_number,
        s.name as supplier_name
      from erp.receiving_discrepancies d
      join erp.products p on p.id = d.product_id
      join erp.purchase_orders po on po.id = d.purchase_order_id
      join erp.goods_receipt_notes grn on grn.id = d.grn_id
      left join erp.suppliers s on s.id = po.supplier_id
      where d.org_id = $1
    `
    const params: any[] = [auth.orgId]

    if (!auth.isAdmin && auth.warehouseId) {
      params.push(auth.warehouseId)
      sql += ` and grn.warehouse_id = $${params.length}`
    }

    sql += ` order by d.created_at desc limit 100`
    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, discrepancies)
})

// -----------------------------------------------------------------------------
// 6. 3-Way Matching Calculation (PO vs GRN vs Supplier Bill)
// -----------------------------------------------------------------------------
storeRouter.get('/3-way-match/:id', async (req, res) => {
  const auth = req.auth!
  const poId = uuidSchema.parse(req.params.id)

  const matchData = await withRls(auth, async (client) => {
    const po = await one<any>(
      client,
      `select id, code, total_amount, status, billed_amount from erp.purchase_orders where id = $1 and org_id = $2`,
      [poId, auth.orgId]
    )
    if (!po) throw AppError.notFound('Purchase Order not found')

    const lines = await many<any>(
      client,
      `select 
         pol.id,
         p.name as product_name,
         p.code as product_sku,
         pol.quantity as ordered_qty,
         pol.received_quantity as received_qty,
         pol.unit_price,
         (pol.quantity * pol.unit_price) as po_value,
         (pol.received_quantity * pol.unit_price) as received_value
       from erp.purchase_order_lines pol
       join erp.products p on p.id = pol.product_id
       where pol.purchase_order_id = $1 and pol.org_id = $2`,
      [poId, auth.orgId]
    )

    const totalOrderedQty = lines.reduce((acc, l) => acc + Number(l.ordered_qty), 0)
    const totalReceivedQty = lines.reduce((acc, l) => acc + Number(l.received_qty), 0)
    const totalPoValue = lines.reduce((acc, l) => acc + Number(l.po_value), 0)
    const totalReceivedValue = lines.reduce((acc, l) => acc + Number(l.received_value), 0)

    let matchStatus = 'matched'
    if (totalReceivedQty === 0) matchStatus = 'unmatched'
    else if (totalReceivedQty < totalOrderedQty) matchStatus = 'partially_matched'
    else if (Number(po.billed_amount) > totalReceivedValue) matchStatus = 'price_variance'

    return {
      poNumber: po.code,
      poStatus: po.status,
      matchStatus,
      summary: {
        totalOrderedQty,
        totalReceivedQty,
        totalPoValue,
        totalReceivedValue,
        billedAmount: Number(po.billed_amount || 0),
        varianceAmount: Math.abs(totalReceivedValue - Number(po.billed_amount || 0)),
      },
      lines,
    }
  }, { readOnly: true })

  sendData(res, matchData)
})

// -----------------------------------------------------------------------------
// 7. Goods Receipt Notes Register (GRNs with Lines & Details)
// -----------------------------------------------------------------------------
storeRouter.get('/grns', async (req, res) => {
  const auth = req.auth!

  const grns = await withRls(auth, async (client) => {
    let sql = `
      select 
        g.id,
        g.grn_number,
        g.purchase_order_id,
        po.code as po_number,
        g.warehouse_id,
        w.name as warehouse_name,
        s.id as supplier_id,
        s.name as supplier_name,
        g.supplier_delivery_ref,
        g.transporter_name,
        g.vehicle_number,
        g.lr_number,
        g.received_at,
        g.status,
        g.notes,
        coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', gl.id,
                'productId', gl.product_id,
                'productName', p.name,
                'productSku', p.code,
                'orderedQuantity', gl.ordered_quantity,
                'receivedQuantity', gl.received_quantity,
                'acceptedQuantity', gl.accepted_quantity,
                'shortageQuantity', gl.shortage_quantity,
                'damagedQuantity', gl.damaged_quantity,
                'batchNumber', gl.batch_number,
                'expiryDate', gl.expiry_date,
                'storageLocation', gl.storage_location,
                'unitCost', gl.unit_cost
              ) order by gl.created_at asc
            )
            from erp.goods_receipt_lines gl
            join erp.products p on p.id = gl.product_id
            where gl.grn_id = g.id
          ),
          '[]'::jsonb
        ) as lines
      from erp.goods_receipt_notes g
      join erp.purchase_orders po on po.id = g.purchase_order_id
      left join erp.warehouses w on w.id = g.warehouse_id
      left join erp.suppliers s on s.id = po.supplier_id
      where g.org_id = $1
    `
    const params: any[] = [auth.orgId]

    if (!auth.isAdmin && auth.warehouseId) {
      params.push(auth.warehouseId)
      sql += ` and g.warehouse_id = $${params.length}`
    }

    sql += ` order by g.received_at desc limit 100`
    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, grns)
})

// -----------------------------------------------------------------------------
// 8. Supplier Discrepancy Cases Lifecycle
// -----------------------------------------------------------------------------
const createDiscrepancyCaseSchema = z.object({
  poId: uuidSchema.optional(),
  grnId: uuidSchema.optional(),
  supplierId: uuidSchema,
  shortageQuantity: z.number().nonnegative().default(0),
  damagedQuantity: z.number().nonnegative().default(0),
  rejectedQuantity: z.number().nonnegative().default(0),
  estimatedClaimAmt: z.number().nonnegative().default(0),
  resolutionType: z.enum(['replacement', 'return_to_vendor', 'credit_note', 'price_discount', 'write_off']).optional(),
  notes: optionalText(),
})

storeRouter.get('/supplier-discrepancies', async (req, res) => {
  const auth = req.auth!

  const cases = await withRls(auth, async (client) => {
    const sql = `
      select 
        c.*,
        s.name as supplier_name,
        po.code as po_number,
        grn.grn_number,
        coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', m.id,
                'senderType', m.sender_type,
                'senderName', m.sender_name,
                'messageBody', m.message_body,
                'isInternal', m.is_internal_note,
                'createdAt', m.created_at
              ) order by m.created_at asc
            )
            from erp.supplier_discrepancy_messages m
            where m.case_id = c.id
          ),
          '[]'::jsonb
        ) as messages
      from erp.supplier_discrepancy_cases c
      join erp.suppliers s on s.id = c.supplier_id
      left join erp.purchase_orders po on po.id = c.po_id
      left join erp.goods_receipt_notes grn on grn.id = c.grn_id
      where c.org_id = $1
      order by c.created_at desc limit 100
    `
    return many(client, sql, [auth.orgId])
  }, { readOnly: true })

  sendData(res, cases)
})

storeRouter.post('/supplier-discrepancies', validateBody(createDiscrepancyCaseSchema), async (req, res) => {
  const auth = req.auth!
  const body = validatedBody<z.infer<typeof createDiscrepancyCaseSchema>>(req)

  const created = await withRls(auth, async (client) => {
    const caseNumber = await nextDocNumber(client, auth.orgId, 'disc')

    const newCase = await one<any>(
      client,
      `insert into erp.supplier_discrepancy_cases (
        org_id, case_number, po_id, grn_id, supplier_id,
        shortage_quantity, damaged_quantity, rejected_quantity,
        estimated_claim_amt, resolution_type, created_by
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      returning *`,
      [
        auth.orgId,
        caseNumber,
        body.poId || null,
        body.grnId || null,
        body.supplierId,
        body.shortageQuantity,
        body.damagedQuantity,
        body.rejectedQuantity,
        body.estimatedClaimAmt,
        body.resolutionType || null,
        auth.userId,
      ]
    )

    if (body.notes) {
      await client.query(
        `insert into erp.supplier_discrepancy_messages (
          org_id, case_id, sender_type, sender_user_id, sender_name, message_body, is_internal_note
        ) values ($1, $2, 'internal_user', $3, $4, $5, true)`,
        [auth.orgId, newCase.id, auth.userId, auth.name, body.notes]
      )
    }

    await audit(
      client,
      'discrepancy.create',
      'supplier_discrepancy_case',
      newCase.id,
      `Discrepancy case ${caseNumber} logged for claim ₹${body.estimatedClaimAmt}`,
      null,
      { caseNumber, supplierId: body.supplierId, estimatedClaim: body.estimatedClaimAmt }
    )

    return newCase
  })

  sendData(res, created, 201)
})

const patchDiscrepancySchema = z.object({
  status: z.enum(['Open', 'Supplier Notified', 'Supplier Confirmed', 'Replacement Pending', 'Return Pending', 'Credit Note Received', 'Resolved', 'Written Off']).optional(),
  agreedSettlementAmt: z.number().nonnegative().optional(),
  resolutionType: z.enum(['replacement', 'return_to_vendor', 'credit_note', 'price_discount', 'write_off']).optional(),
})

storeRouter.patch('/supplier-discrepancies/:id', validateBody(patchDiscrepancySchema), async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)
  const body = validatedBody<z.infer<typeof patchDiscrepancySchema>>(req)

  const updated = await withRls(auth, async (client) => {
    const existing = await one<any>(
      client,
      `select id, case_number from erp.supplier_discrepancy_cases where id = $1 and org_id = $2 for update`,
      [id, auth.orgId]
    )
    if (!existing) throw AppError.notFound('Discrepancy case not found')

    const isResolved = body.status === 'Resolved' || body.status === 'Written Off'

    const result = await one<any>(
      client,
      `update erp.supplier_discrepancy_cases
       set status = coalesce($1, status),
           agreed_settlement_amt = coalesce($2, agreed_settlement_amt),
           resolution_type = coalesce($3, resolution_type),
           resolved_at = case when $4::boolean then now() else resolved_at end,
           updated_at = now()
       where id = $5 and org_id = $6
       returning *`,
      [
        body.status || null,
        body.agreedSettlementAmt !== undefined ? body.agreedSettlementAmt : null,
        body.resolutionType || null,
        isResolved,
        id,
        auth.orgId,
      ]
    )

    await audit(
      client,
      'discrepancy.update',
      'supplier_discrepancy_case',
      id,
      `Discrepancy ${existing.case_number} updated to status ${result.status}`,
      null,
      { status: result.status, agreedSettlement: result.agreed_settlement_amt }
    )

    return result
  })

  sendData(res, updated)
})

// -----------------------------------------------------------------------------
// 9. Supplier Return-to-Vendor (RTV) & Gate Pass
// -----------------------------------------------------------------------------
const createReturnSchema = z.object({
  caseId: uuidSchema.optional(),
  poId: uuidSchema.optional(),
  supplierId: uuidSchema,
  warehouseId: uuidSchema,
  transporterName: optionalText(),
  vehicleNumber: optionalText(),
  lrDocketNumber: optionalText(),
  totalPackages: z.number().int().positive().default(1),
  grossWeightKg: z.number().nonnegative().optional(),
  reason: optionalText(),
  lines: z.array(z.object({
    productId: uuidSchema,
    quantity: z.number().positive(),
    unitCost: z.number().nonnegative().default(0),
    batchNumber: optionalText(),
    reason: optionalText(),
  })).min(1, 'At least one return line is required'),
})

storeRouter.get('/supplier-returns', async (req, res) => {
  const auth = req.auth!

  const returns = await withRls(auth, async (client) => {
    let sql = `
      select 
        r.*,
        s.name as supplier_name,
        w.name as warehouse_name,
        c.case_number,
        po.code as po_number,
        coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', rl.id,
                'productId', rl.product_id,
                'productName', p.name,
                'productSku', p.code,
                'quantity', rl.quantity,
                'unitCost', rl.unit_cost,
                'batchNumber', rl.batch_number,
                'reason', rl.reason
              ) order by rl.created_at asc
            )
            from erp.supplier_return_lines rl
            join erp.products p on p.id = rl.product_id
            where rl.rtv_id = r.id
          ),
          '[]'::jsonb
        ) as lines
      from erp.supplier_returns r
      join erp.suppliers s on s.id = r.supplier_id
      join erp.warehouses w on w.id = r.warehouse_id
      left join erp.supplier_discrepancy_cases c on c.id = r.case_id
      left join erp.purchase_orders po on po.id = r.po_id
      where r.org_id = $1
    `
    const params: any[] = [auth.orgId]
    if (!auth.isAdmin && auth.warehouseId) {
      params.push(auth.warehouseId)
      sql += ` and r.warehouse_id = $${params.length}`
    }
    sql += ` order by r.created_at desc limit 100`
    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, returns)
})

storeRouter.post('/supplier-returns', validateBody(createReturnSchema), async (req, res) => {
  const auth = req.auth!
  const body = validatedBody<z.infer<typeof createReturnSchema>>(req)

  const created = await withRls(auth, async (client) => {
    verifyWarehouseScoping(auth, body.warehouseId)

    const rtvNumber = await nextDocNumber(client, auth.orgId, 'rtv')
    const gatePassNumber = `GP-${rtvNumber.replace('RTV-', '')}`

    const rtv = await one<any>(
      client,
      `insert into erp.supplier_returns (
        org_id, rtv_number, case_id, po_id, supplier_id, warehouse_id,
        gate_pass_number, transporter_name, vehicle_number, lr_docket_number,
        total_packages, gross_weight_kg, reason, status
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'draft')
      returning *`,
      [
        auth.orgId,
        rtvNumber,
        body.caseId || null,
        body.poId || null,
        body.supplierId,
        body.warehouseId,
        gatePassNumber,
        body.transporterName || null,
        body.vehicleNumber || null,
        body.lrDocketNumber || null,
        body.totalPackages,
        body.grossWeightKg || null,
        body.reason || null,
      ]
    )

    for (const line of body.lines) {
      await client.query(
        `insert into erp.supplier_return_lines (
          org_id, rtv_id, product_id, quantity, unit_cost, batch_number, reason
        ) values ($1, $2, $3, $4, $5, $6, $7)`,
        [
          auth.orgId,
          rtv.id,
          line.productId,
          line.quantity,
          line.unitCost,
          line.batchNumber || null,
          line.reason || null,
        ]
      )
    }

    await audit(
      client,
      'rtv.create',
      'supplier_return',
      rtv.id,
      `Return to vendor ${rtvNumber} created with Gate Pass ${gatePassNumber}`,
      null,
      { rtvNumber, gatePassNumber, supplierId: body.supplierId, totalPackages: body.totalPackages }
    )

    return rtv
  })

  sendData(res, created, 201)
})

storeRouter.post('/supplier-returns/:id/dispatch', async (req, res) => {
  const auth = req.auth!
  const id = uuidSchema.parse(req.params.id)

  const dispatched = await withRls(auth, async (client) => {
    const rtv = await one<any>(
      client,
      `select id, rtv_number, warehouse_id, status from erp.supplier_returns where id = $1 and org_id = $2 for update`,
      [id, auth.orgId]
    )
    if (!rtv) throw AppError.notFound('Supplier return not found')
    verifyWarehouseScoping(auth, rtv.warehouse_id)

    if (rtv.status === 'dispatched' || rtv.status === 'delivered') {
      throw AppError.badRequest('This return has already been dispatched')
    }

    // Fetch lines to post outward stock movements
    const lines = await many<any>(
      client,
      `select id, product_id, quantity from erp.supplier_return_lines where rtv_id = $1 and org_id = $2`,
      [id, auth.orgId]
    )

    for (const line of lines) {
      const sm = await one<{ id: string }>(
        client,
        `insert into erp.stock_movements (
          org_id, product_id, warehouse_id, movement_type, quantity, reference_type, reference_id, created_by
        ) values ($1, $2, $3, 'outward', $4, 'rtv', $5, $6)
        returning id`,
        [auth.orgId, line.product_id, rtv.warehouse_id, line.quantity, id, auth.userId]
      )

      await client.query(
        `update erp.supplier_return_lines set stock_movement_id = $1 where id = $2 and org_id = $3`,
        [sm?.id || null, line.id, auth.orgId]
      )
    }

    const updated = await one<any>(
      client,
      `update erp.supplier_returns
       set status = 'dispatched',
           dispatched_at = now(),
           authorized_by = coalesce(authorized_by, $1),
           updated_at = now()
       where id = $2 and org_id = $3
       returning *`,
      [auth.userId, id, auth.orgId]
    )

    await audit(
      client,
      'rtv.dispatch',
      'supplier_return',
      id,
      `Return ${rtv.rtv_number} dispatched from warehouse ${rtv.warehouse_id}`,
      null,
      { rtvNumber: rtv.rtv_number, dispatchedAt: updated.dispatched_at }
    )

    return updated
  })

  sendData(res, dispatched)
})

// -----------------------------------------------------------------------------
// 10. Supplier Bills & 3-Way Match Validation
// -----------------------------------------------------------------------------
const createBillSchema = z.object({
  billNumber: z.string().trim().min(1, 'Bill number is required'),
  supplierId: uuidSchema,
  purchaseOrderId: uuidSchema,
  grnId: uuidSchema.optional(),
  billDate: dateOnlySchema.default(() => new Date().toISOString().split('T')[0]),
  dueDate: dateOnlySchema,
  subtotal: z.number().nonnegative(),
  taxAmount: z.number().nonnegative().default(0),
  totalAmount: z.number().positive('Total bill amount must be greater than zero'),
  notes: optionalText(),
})

storeRouter.post('/bills', validateBody(createBillSchema), async (req, res) => {
  const auth = req.auth!
  const body = validatedBody<z.infer<typeof createBillSchema>>(req)

  const createdBill = await withRls(auth, async (client) => {
    // 1. Fetch PO lines and GRN received values to calculate 3-way match
    const po = await one<any>(
      client,
      `select id, code, total_amount, billed_amount from erp.purchase_orders where id = $1 and org_id = $2 for update`,
      [body.purchaseOrderId, auth.orgId]
    )
    if (!po) throw AppError.notFound('Purchase Order not found')

    const grnLines = await many<any>(
      client,
      `select sum(gl.accepted_quantity * gl.unit_cost) as total_accepted_val
       from erp.goods_receipt_lines gl
       join erp.goods_receipt_notes grn on grn.id = gl.grn_id
       where grn.purchase_order_id = $1 and grn.org_id = $2`,
      [body.purchaseOrderId, auth.orgId]
    )

    const acceptedVal = Number(grnLines[0]?.total_accepted_val || 0)
    const billTotal = Number(body.totalAmount)
    const variance = billTotal - acceptedVal
    const isMatched = Math.abs(variance) < 1.00 // within 1 rupee rounding tolerance

    const billStatus = isMatched ? 'matched' : 'variance_flagged'

    const bill = await one<any>(
      client,
      `insert into erp.supplier_bills (
        org_id, bill_number, supplier_id, purchase_order_id, grn_id,
        bill_date, due_date, subtotal, tax_amount, total_amount,
        status, match_variance, created_by
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      returning *`,
      [
        auth.orgId,
        body.billNumber,
        body.supplierId,
        body.purchaseOrderId,
        body.grnId || null,
        body.billDate,
        body.dueDate,
        body.subtotal,
        body.taxAmount,
        billTotal,
        billStatus,
        variance,
        auth.userId,
      ]
    )

    // Update PO billed_amount
    await client.query(
      `update erp.purchase_orders
       set billed_amount = billed_amount + $1, updated_at = now()
       where id = $2 and org_id = $3`,
      [billTotal, body.purchaseOrderId, auth.orgId]
    )

    await audit(
      client,
      'bill.create',
      'supplier_bill',
      bill.id,
      `Supplier bill ${body.billNumber} logged (Match status: ${billStatus}, Variance: ₹${variance})`,
      null,
      { billNumber: body.billNumber, matchStatus: billStatus, variance, poNumber: po.code }
    )

    return {
      bill,
      threeWayMatch: {
        poNumber: po.code,
        poTotal: Number(po.total_amount),
        grnAcceptedValue: acceptedVal,
        billTotal,
        variance,
        matchStatus: billStatus,
      },
    }
  })

  sendData(res, createdBill, 201)
})

