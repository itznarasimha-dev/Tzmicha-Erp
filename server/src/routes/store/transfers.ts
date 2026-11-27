import { Router } from 'express'
import { z } from 'zod'
import { withRls, one, many, audit, nextDocNumber } from '../../db/transaction.js'
import { AppError } from '../../errors.js'
import { sendData, validateBody, validatedBody } from '../../http.js'
import { optionalText, uuidSchema } from '../../lib/validation.js'

export const storeTransfersRouter = Router()

// -----------------------------------------------------------------------------
// 1. List Stock Transfers
// -----------------------------------------------------------------------------
storeTransfersRouter.get('/', async (req, res) => {
  const auth = req.auth!

  const transfers = await withRls(auth, async (client) => {
    let sql = `
      select 
        t.*,
        sw.name as source_warehouse_name,
        sw.code as source_warehouse_code,
        dw.name as destination_warehouse_name,
        dw.code as destination_warehouse_code,
        u1.name as requested_by_name,
        u2.name as dispatched_by_name,
        u3.name as received_by_name,
        coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', tl.id,
                'productId', tl.product_id,
                'productName', p.name,
                'productSku', p.code,
                'requestedQty', tl.requested_qty,
                'dispatchedQty', tl.dispatched_qty,
                'receivedQty', tl.received_qty,
                'batchNumber', tl.batch_number
              )
            )
            from erp.stock_transfer_lines tl
            join erp.products p on p.id = tl.product_id
            where tl.transfer_id = t.id
          ),
          '[]'::jsonb
        ) as lines
      from erp.stock_transfers t
      left join erp.warehouses sw on sw.id = t.source_warehouse_id
      left join erp.warehouses dw on dw.id = t.destination_warehouse_id
      left join erp.users u1 on u1.id = t.requested_by
      left join erp.users u2 on u2.id = t.dispatched_by
      left join erp.users u3 on u3.id = t.received_by
      where t.org_id = $1
    `
    const params: any[] = [auth.orgId]

    if (!auth.isAdmin && auth.warehouseId) {
      params.push(auth.warehouseId)
      sql += ` and (t.source_warehouse_id = $${params.length} or t.destination_warehouse_id = $${params.length})`
    }

    sql += ` order by t.created_at desc limit 100`
    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, transfers)
})

// -----------------------------------------------------------------------------
// 2. Create Transfer Request
// -----------------------------------------------------------------------------
const transferLineSchema = z.object({
  productId: uuidSchema,
  requestedQty: z.number().positive('Quantity must be positive'),
  batchNumber: optionalText(),
})

const createTransferSchema = z.object({
  sourceWarehouseId: uuidSchema,
  destinationWarehouseId: uuidSchema,
  priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).default('Medium'),
  carrierName: optionalText(),
  notes: optionalText(),
  lines: z.array(transferLineSchema).min(1, 'At least one line is required for a stock transfer'),
})

storeTransfersRouter.post('/', validateBody(createTransferSchema), async (req, res) => {
  const auth = req.auth!
  const body = validatedBody<z.infer<typeof createTransferSchema>>(req)

  if (body.sourceWarehouseId === body.destinationWarehouseId) {
    throw AppError.badRequest('Source and destination warehouses must be different')
  }

  const result = await withRls(auth, async (client) => {
    const transferNumber = await nextDocNumber(client, auth.orgId, 'transfer')

    const transfer = await one<any>(
      client,
      `insert into erp.stock_transfers (
        org_id, transfer_number, source_warehouse_id, destination_warehouse_id,
        status, priority, carrier_name, notes, requested_by
      ) values ($1, $2, $3, $4, 'requested', $5, $6, $7, $8)
      returning *`,
      [
        auth.orgId,
        transferNumber,
        body.sourceWarehouseId,
        body.destinationWarehouseId,
        body.priority,
        body.carrierName || null,
        body.notes || null,
        auth.userId,
      ]
    )

    for (const line of body.lines) {
      await client.query(
        `insert into erp.stock_transfer_lines (
          org_id, transfer_id, product_id, batch_number, requested_qty
        ) values ($1, $2, $3, $4, $5)`,
        [auth.orgId, transfer.id, line.productId, line.batchNumber || null, line.requestedQty]
      )
    }

    await audit(
      client,
      'stock_transfer.create',
      'stock_transfer',
      transfer.id,
      `Transfer ${transferNumber} created from ${body.sourceWarehouseId} to ${body.destinationWarehouseId}`,
      null,
      { transferNumber, linesCount: body.lines.length }
    )

    return transfer
  })

  sendData(res, result, 201)
})

// -----------------------------------------------------------------------------
// 3. Dispatch Transfer (Outward from Source Warehouse -> In Transit)
// -----------------------------------------------------------------------------
const dispatchTransferSchema = z.object({
  carrierName: optionalText(),
  vehicleNumber: optionalText(),
  trackingNumber: optionalText(),
})

storeTransfersRouter.post('/:id/dispatch', validateBody(dispatchTransferSchema), async (req, res) => {
  const auth = req.auth!
  const transferId = uuidSchema.parse(req.params.id)
  const body = validatedBody<z.infer<typeof dispatchTransferSchema>>(req)

  const result = await withRls(auth, async (client) => {
    const transfer = await one<any>(
      client,
      `select * from erp.stock_transfers where id = $1 and org_id = $2 for update`,
      [transferId, auth.orgId]
    )
    if (!transfer) throw AppError.notFound('Transfer order not found')

    if (transfer.status === 'in_transit' || transfer.status === 'completed') {
      throw AppError.badRequest('This transfer has already been dispatched')
    }

    const lines = await many<any>(
      client,
      `select * from erp.stock_transfer_lines where transfer_id = $1 and org_id = $2`,
      [transferId, auth.orgId]
    )

    // Log outward movements for source warehouse
    for (const line of lines) {
      const qty = Number(line.requested_qty)
      await client.query(
        `insert into erp.stock_movements (
          org_id, product_id, warehouse_id, movement_type, quantity,
          reference_type, reference_id, created_by
        ) values ($1, $2, $3, 'transfer_out', $4, 'transfer', $5, $6)`,
        [auth.orgId, line.product_id, transfer.source_warehouse_id, qty, transferId, auth.userId]
      )

      await client.query(
        `update erp.stock_transfer_lines
         set dispatched_qty = $1
         where id = $2 and org_id = $3`,
        [qty, line.id, auth.orgId]
      )
    }

    const trackingNumber = body.trackingNumber || `TRF-TRK-${Math.floor(100000 + Math.random() * 900000)}`

    const updated = await one<any>(
      client,
      `update erp.stock_transfers
       set status = 'in_transit',
           carrier_name = coalesce($1, carrier_name),
           vehicle_number = coalesce($2, vehicle_number),
           tracking_number = $3,
           dispatched_by = $4,
           dispatched_at = now(),
           updated_at = now()
       where id = $5 and org_id = $6
       returning *`,
      [body.carrierName || null, body.vehicleNumber || null, trackingNumber, auth.userId, transferId, auth.orgId]
    )

    await audit(
      client,
      'stock_transfer.dispatch',
      'stock_transfer',
      transferId,
      `Transfer ${transfer.transfer_number} dispatched (Tracking: ${trackingNumber})`,
      null,
      { transferNumber: transfer.transfer_number, status: 'in_transit' }
    )

    return updated
  })

  sendData(res, result)
})

// -----------------------------------------------------------------------------
// 4. Receive Transfer at Destination Warehouse -> Completed
// -----------------------------------------------------------------------------
storeTransfersRouter.post('/:id/receive', async (req, res) => {
  const auth = req.auth!
  const transferId = uuidSchema.parse(req.params.id)

  const result = await withRls(auth, async (client) => {
    const transfer = await one<any>(
      client,
      `select * from erp.stock_transfers where id = $1 and org_id = $2 for update`,
      [transferId, auth.orgId]
    )
    if (!transfer) throw AppError.notFound('Transfer order not found')

    if (transfer.status === 'completed') {
      throw AppError.badRequest('This transfer has already been completed')
    }

    const lines = await many<any>(
      client,
      `select * from erp.stock_transfer_lines where transfer_id = $1 and org_id = $2`,
      [transferId, auth.orgId]
    )

    // Log inward movements for destination warehouse
    for (const line of lines) {
      const qty = Number(line.dispatched_qty || line.requested_qty)
      await client.query(
        `insert into erp.stock_movements (
          org_id, product_id, warehouse_id, movement_type, quantity,
          reference_type, reference_id, created_by
        ) values ($1, $2, $3, 'transfer_in', $4, 'transfer', $5, $6)`,
        [auth.orgId, line.product_id, transfer.destination_warehouse_id, qty, transferId, auth.userId]
      )

      await client.query(
        `update erp.stock_transfer_lines
         set received_qty = $1
         where id = $2 and org_id = $3`,
        [qty, line.id, auth.orgId]
      )
    }

    const updated = await one<any>(
      client,
      `update erp.stock_transfers
       set status = 'completed',
           received_by = $1,
           received_at = now(),
           updated_at = now()
       where id = $2 and org_id = $3
       returning *`,
      [auth.userId, transferId, auth.orgId]
    )

    await audit(
      client,
      'stock_transfer.receive',
      'stock_transfer',
      transferId,
      `Transfer ${transfer.transfer_number} received at destination warehouse`,
      null,
      { transferNumber: transfer.transfer_number, status: 'completed' }
    )

    return updated
  })

  sendData(res, result)
})
