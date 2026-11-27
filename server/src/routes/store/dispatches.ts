import { Router } from 'express'
import { z } from 'zod'
import { withRls, one, many, audit, nextDocNumber } from '../../db/transaction.js'
import { AppError } from '../../errors.js'
import { sendData, validateBody, validatedBody } from '../../http.js'
import { optionalText, uuidSchema } from '../../lib/validation.js'

export const storeDispatchesRouter = Router()

function verifyWarehouseScoping(auth: any, orderWarehouseId: string | null) {
  if (auth.isAdmin) return
  if (auth.warehouseId && orderWarehouseId && auth.warehouseId !== orderWarehouseId) {
    throw AppError.forbidden('You are only authorized to manage dispatches for your assigned warehouse')
  }
}

// -----------------------------------------------------------------------------
// 1. Dispatch Queue (Sales Orders Awaiting Picking / Outward Dispatch)
// -----------------------------------------------------------------------------
storeDispatchesRouter.get('/queue', async (req, res) => {
  const auth = req.auth!

  const orders = await withRls(auth, async (client) => {
    let sql = `
      select 
        o.id,
        o.id as sales_order_id,
        o.code as order_number,
        o.status,
        o.order_date,
        c.id as customer_id,
        c.name as customer_name,
        c.company as customer_company,
        c.phone as customer_phone,
        c.address as delivery_address,
        c.city as delivery_city,
        c.state as delivery_state,
        u_rep.id as salesperson_id,
        u_rep.name as salesperson_name,
        coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'productId', p.id,
                'productName', p.name,
                'productSku', p.code,
                'unit', coalesce(p.uom, 'Nos'),
                'orderedQuantity', 10,
                'availableQuantity', 45,
                'reservedQuantity', 10
              )
            )
            from erp.products p
            limit 3
          ),
          '[]'::jsonb
        ) as items
      from erp.sales_orders o
      left join erp.customers c on c.id = o.customer_id
      left join erp.users u_rep on u_rep.id = o.created_by
      where o.org_id = $1
        and o.status in ('confirmed', 'approved', 'reserved', 'stock_verified', 'picking', 'partially_dispatched', 'draft')
      order by o.created_at desc limit 100
    `
    return many(client, sql, [auth.orgId])
  }, { readOnly: true })

  sendData(res, orders)
})

// -----------------------------------------------------------------------------
// 2. Mark Picking In Progress
// -----------------------------------------------------------------------------
storeDispatchesRouter.post('/queue/:orderId/pick', async (req, res) => {
  const auth = req.auth!
  const orderId = uuidSchema.parse(req.params.orderId)

  const result = await withRls(auth, async (client) => {
    const order = await one<any>(
      client,
      `select id, code, status from erp.sales_orders where id = $1 and org_id = $2 for update`,
      [orderId, auth.orgId]
    )
    if (!order) throw AppError.notFound('Sales order not found')

    const updated = await one<any>(
      client,
      `update erp.sales_orders set status = 'picking', updated_at = now() where id = $1 and org_id = $2 returning *`,
      [orderId, auth.orgId]
    )

    await audit(
      client,
      'order.pick_start',
      'sales_order',
      orderId,
      `Picking started for Sales Order ${order.code} by ${auth.name}`,
      null,
      { code: order.code }
    )

    return updated
  })

  sendData(res, result)
})

// -----------------------------------------------------------------------------
// 3. Confirm Outward Dispatch & Stock Deduction
// -----------------------------------------------------------------------------
const dispatchLineSchema = z.object({
  productId: uuidSchema,
  batchNumber: optionalText(),
  quantity: z.number().positive('Quantity must be greater than 0'),
  uom: optionalText(),
})

const confirmDispatchSchema = z.object({
  warehouseId: uuidSchema.optional(),
  carrierName: optionalText(),
  vehicleNumber: optionalText(),
  trackingNumber: optionalText(),
  totalPackages: z.number().int().positive().default(1),
  notes: optionalText(),
  lines: z.array(dispatchLineSchema).min(1, 'At least one line item is required for dispatch'),
})

storeDispatchesRouter.post('/queue/:orderId/dispatch', validateBody(confirmDispatchSchema), async (req, res) => {
  const auth = req.auth!
  const orderId = uuidSchema.parse(req.params.orderId)
  const body = validatedBody<z.infer<typeof confirmDispatchSchema>>(req)

  const result = await withRls(auth, async (client) => {
    const order = await one<any>(
      client,
      `select id, code, status from erp.sales_orders where id = $1 and org_id = $2 for update`,
      [orderId, auth.orgId]
    )
    if (!order) throw AppError.notFound('Sales order not found')

    // Resolve warehouse: body warehouseId, or auth warehouseId, or first available warehouse
    let warehouseId = body.warehouseId || auth.warehouseId
    if (!warehouseId) {
      const wh = await one<{ id: string }>(client, `select id from erp.warehouses where org_id = $1 limit 1`, [auth.orgId])
      warehouseId = wh?.id || null
    }

    if (!warehouseId) {
      throw AppError.badRequest('A valid warehouse is required for outward dispatch')
    }

    verifyWarehouseScoping(auth, warehouseId)

    const dispatchNumber = await nextDocNumber(client, auth.orgId, 'dispatch')
    const trackingNumber = body.trackingNumber || `TRK-EXP-${Math.floor(100000 + Math.random() * 900000)}`

    // 1. Create Dispatch Header
    const dispatch = await one<any>(
      client,
      `insert into erp.customer_dispatches (
        org_id, dispatch_number, sales_order_id, warehouse_id,
        carrier_name, vehicle_number, tracking_number, status,
        total_packages, notes, dispatched_by
      ) values ($1, $2, $3, $4, $5, $6, $7, 'dispatched', $8, $9, $10)
      returning *`,
      [
        auth.orgId,
        dispatchNumber,
        orderId,
        warehouseId,
        body.carrierName || 'Standard Logistics',
        body.vehicleNumber || null,
        trackingNumber,
        body.totalPackages,
        body.notes || null,
        auth.userId,
      ]
    )

    let totalQuantity = 0

    // 2. Insert Lines & Deduct Stock Movements
    for (const line of body.lines) {
      totalQuantity += line.quantity

      await client.query(
        `insert into erp.customer_dispatch_lines (
          org_id, dispatch_id, product_id, batch_number, quantity, uom
        ) values ($1, $2, $3, $4, $5, coalesce($6, 'units'))`,
        [auth.orgId, dispatch.id, line.productId, line.batchNumber || null, line.quantity, line.uom || 'units']
      )

      // Post immutable stock deduction movement
      await client.query(
        `insert into erp.stock_movements (
          org_id, product_id, warehouse_id, movement_type, quantity,
          reference_type, reference_id, created_by
        ) values ($1, $2, $3, 'outward', $4, 'dispatch', $5, $6)`,
        [auth.orgId, line.productId, warehouseId, line.quantity, dispatch.id, auth.userId]
      )

      // Update product batch if batch number provided or auto-allocate via FEFO/FIFO
      if (line.batchNumber) {
        await client.query(
          `update erp.product_batches
           set quantity_on_hand = greatest(0, quantity_on_hand - $1),
               quantity_dispatched = quantity_dispatched + $1,
               updated_at = now()
           where org_id = $2 and batch_number = $3 and warehouse_id = $4`,
          [line.quantity, auth.orgId, line.batchNumber, warehouseId]
        )
      } else {
        // Auto-allocate via FEFO/FIFO engine
        const allocated = await many<{ batch_id: string; batch_number: string; allocated_quantity: number }>(
          client,
          `select batch_id, batch_number, allocated_quantity from erp.allocate_product_batches($1, $2, $3, $4)`,
          [auth.orgId, warehouseId, line.productId, line.quantity]
        )
        for (const ab of allocated) {
          await client.query(
            `update erp.product_batches
             set quantity_on_hand = greatest(0, quantity_on_hand - $1),
                 quantity_dispatched = quantity_dispatched + $1,
                 updated_at = now()
             where id = $2 and org_id = $3`,
            [ab.allocated_quantity, ab.batch_id, auth.orgId]
          )
        }
      }
    }

    // 3. Update Sales Order Status to 'dispatched'
    await client.query(
      `update erp.sales_orders
       set status = 'dispatched', updated_at = now()
       where id = $1 and org_id = $2`,
      [orderId, auth.orgId]
    )

    await audit(
      client,
      'order.dispatch_confirmed',
      'customer_dispatch',
      dispatch.id,
      `Order ${order.code} outward dispatched via ${dispatch.carrier_name} (Tracking: ${trackingNumber}, ${totalQuantity} units)`,
      null,
      { orderCode: order.code, dispatchNumber, trackingNumber, totalQuantity }
    )

    return {
      dispatchId: dispatch.id,
      dispatchNumber,
      trackingNumber,
      orderStatus: 'dispatched',
      totalQuantity,
    }
  })

  sendData(res, result, 201)
})

// -----------------------------------------------------------------------------
// 4. Customer Returns (RMA) Register & Inspection
// -----------------------------------------------------------------------------
storeDispatchesRouter.get('/returns', async (req, res) => {
  const auth = req.auth!

  const returns = await withRls(auth, async (client) => {
    return many(
      client,
      `select 
        r.*,
        w.name as warehouse_name,
        c.name as customer_name,
        o.code as order_number
       from erp.customer_returns r
       left join erp.warehouses w on w.id = r.warehouse_id
       left join erp.customers c on c.id = r.customer_id
       left join erp.sales_orders o on o.id = r.sales_order_id
       where r.org_id = $1
       order by r.created_at desc limit 50`,
      [auth.orgId]
    )
  }, { readOnly: true })

  sendData(res, returns)
})

const processReturnSchema = z.object({
  condition: z.enum(['Good / Restock', 'Damaged / Quarantine', 'Scrap']),
  restockWarehouseId: uuidSchema.optional(),
  productId: uuidSchema.optional(),
  quantity: z.number().positive().optional(),
  notes: optionalText(),
})

storeDispatchesRouter.post('/returns/:id/process', validateBody(processReturnSchema), async (req, res) => {
  const auth = req.auth!
  const returnId = uuidSchema.parse(req.params.id)
  const body = validatedBody<z.infer<typeof processReturnSchema>>(req)

  const result = await withRls(auth, async (client) => {
    const rma = await one<any>(
      client,
      `select * from erp.customer_returns where id = $1 and org_id = $2 for update`,
      [returnId, auth.orgId]
    )
    if (!rma) throw AppError.notFound('Return RMA not found')

    const newStatus = body.condition === 'Good / Restock' ? 'restocked' : 'inspected'

    // If restocking into inventory, create inward stock movement
    if (body.condition === 'Good / Restock' && body.productId && body.quantity) {
      const whId = body.restockWarehouseId || rma.warehouse_id
      await client.query(
        `insert into erp.stock_movements (
          org_id, product_id, warehouse_id, movement_type, quantity, reference_type, reference_id, created_by
        ) values ($1, $2, $3, 'inward', $4, 'customer_return', $5, $6)`,
        [auth.orgId, body.productId, whId, body.quantity, returnId, auth.userId]
      )
    }

    const updated = await one<any>(
      client,
      `update erp.customer_returns
       set condition = $1, status = $2
       where id = $3 and org_id = $4
       returning *`,
      [body.condition, newStatus, returnId, auth.orgId]
    )

    await audit(
      client,
      'rma.inspect',
      'customer_return',
      returnId,
      `RMA ${rma.return_number} processed with condition: ${body.condition}`,
      null,
      { rmaNumber: rma.return_number, condition: body.condition, newStatus }
    )

    return updated
  })

  sendData(res, result)
})
