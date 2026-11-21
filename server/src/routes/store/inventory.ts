import { Router } from 'express'
import { z } from 'zod'
import { withRls, one, many, audit, nextDocNumber } from '../../db/transaction.js'
import { AppError } from '../../errors.js'
import { sendData, validateBody, validatedBody } from '../../http.js'
import { optionalText, uuidSchema } from '../../lib/validation.js'

export const storeInventoryRouter = Router()

// -----------------------------------------------------------------------------
// 1. Current Stock Levels (Aggregated by Product and Warehouse)
// -----------------------------------------------------------------------------
storeInventoryRouter.get('/', async (req, res) => {
  const auth = req.auth!

  const stock = await withRls(auth, async (client) => {
    let sql = `
      select 
        p.id as product_id,
        p.code as product_code,
        p.name as product_name,
        p.code as product_sku,
        p.uom as uom,
        coalesce(p.standard_price, 0) as cost_price,
        coalesce(p.standard_price, 0) as selling_price,
        w.id as warehouse_id,
        w.name as warehouse_name,
        coalesce(sum(case when sm.movement_type in ('inward', 'transfer_in') then sm.quantity else 0 end), 0) as total_inward,
        coalesce(sum(case when sm.movement_type in ('outward', 'transfer_out') then sm.quantity else 0 end), 0) as total_outward,
        coalesce(sum(case 
          when sm.movement_type in ('inward', 'transfer_in') then sm.quantity
          when sm.movement_type in ('outward', 'transfer_out') then -sm.quantity
          when sm.movement_type = 'adjustment' then sm.quantity
          else 0 
        end), 0) as on_hand_quantity
      from erp.products p
      cross join erp.warehouses w
      left join erp.stock_movements sm 
        on sm.product_id = p.id 
       and sm.warehouse_id = w.id 
       and sm.org_id = p.org_id
      where p.org_id = $1
    `
    const params: any[] = [auth.orgId]

    if (!auth.isAdmin && auth.warehouseId) {
      params.push(auth.warehouseId)
      sql += ` and w.id = $${params.length}`
    }

    sql += ` group by p.id, p.code, p.name, p.uom, p.standard_price, w.id, w.name`
    sql += ` order by p.name asc limit 150`
    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, stock)
})

// -----------------------------------------------------------------------------
// 2. Product Batches / Lot Traceability
// -----------------------------------------------------------------------------
storeInventoryRouter.get('/batches', async (req, res) => {
  const auth = req.auth!

  const batches = await withRls(auth, async (client) => {
    let sql = `
      select 
        b.*,
        p.name as product_name,
        p.code as product_code,
        p.category as product_category,
        coalesce(p.track_expiry, false) as track_expiry,
        p.uom as uom,
        w.name as warehouse_name,
        (b.expiry_date - current_date)::int as days_until_expiry
      from erp.product_batches b
      join erp.products p on p.id = b.product_id
      join erp.warehouses w on w.id = b.warehouse_id
      where b.org_id = $1
    `
    const params: any[] = [auth.orgId]

    if (!auth.isAdmin && auth.warehouseId) {
      params.push(auth.warehouseId)
      sql += ` and b.warehouse_id = $${params.length}`
    }

    sql += ` order by b.created_at desc limit 100`
    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, batches)
})

// -----------------------------------------------------------------------------
// 2a. Near-Expiry & Expired Batches (FEFO Monitoring & 90-Day Warning)
// -----------------------------------------------------------------------------
storeInventoryRouter.get('/batches/near-expiry', async (req, res) => {
  const auth = req.auth!
  const days = req.query.days ? parseInt(String(req.query.days), 10) : 90

  const batches = await withRls(auth, async (client) => {
    return many(
      client,
      `select * from erp.get_near_expiry_batches($1, $2)`,
      [auth.orgId, days]
    )
  }, { readOnly: true })

  sendData(res, batches)
})

// -----------------------------------------------------------------------------
// 2b. Batch Detail Audit Trail (Movements, Inward, Dispatches)
// -----------------------------------------------------------------------------
storeInventoryRouter.get('/batches/:batchId/audit', async (req, res) => {
  const auth = req.auth!
  const batchId = uuidSchema.parse(req.params.batchId)

  const result = await withRls(auth, async (client) => {
    const batch = await one<any>(
      client,
      `select 
         b.*,
         p.code as product_code,
         p.name as product_name,
         p.category as product_category,
         coalesce(p.track_expiry, false) as track_expiry,
         p.uom,
         w.name as warehouse_name,
         (b.expiry_date - current_date)::int as days_until_expiry
       from erp.product_batches b
       join erp.products p on p.id = b.product_id
       join erp.warehouses w on w.id = b.warehouse_id
       where b.id = $1 and b.org_id = $2`,
      [batchId, auth.orgId]
    )
    if (!batch) throw AppError.notFound('Batch not found')

    const movements = await many<any>(
      client,
      `select sm.*, u.name as performed_by_name
       from erp.stock_movements sm
       left join erp.users u on u.id = sm.created_by
       where sm.product_id = $1 and sm.warehouse_id = $2 and sm.org_id = $3
       order by sm.occurred_at desc limit 50`,
      [batch.product_id, batch.warehouse_id, auth.orgId]
    )

    return { batch, movements }
  }, { readOnly: true })

  sendData(res, result)
})

// -----------------------------------------------------------------------------
// 2c. FEFO / FIFO Auto-Allocation Engine
// -----------------------------------------------------------------------------
const allocateBatchSchema = z.object({
  warehouseId: uuidSchema,
  productId: uuidSchema,
  quantity: z.number().positive('Quantity must be greater than 0'),
})

storeInventoryRouter.post('/allocate', validateBody(allocateBatchSchema), async (req, res) => {
  const auth = req.auth!
  const body = validatedBody<z.infer<typeof allocateBatchSchema>>(req)

  const allocations = await withRls(auth, async (client) => {
    return many(
      client,
      `select * from erp.allocate_product_batches($1, $2, $3, $4)`,
      [auth.orgId, body.warehouseId, body.productId, body.quantity]
    )
  }, { readOnly: true })

  sendData(res, allocations)
})

// -----------------------------------------------------------------------------
// 2d. Per-Product Expiry Tracking Flag Toggle
// -----------------------------------------------------------------------------
const trackExpirySchema = z.object({
  trackExpiry: z.boolean(),
})

storeInventoryRouter.patch('/products/:productId/track-expiry', validateBody(trackExpirySchema), async (req, res) => {
  const auth = req.auth!
  const productId = uuidSchema.parse(req.params.productId)
  const body = validatedBody<z.infer<typeof trackExpirySchema>>(req)

  const updated = await withRls(auth, async (client) => {
    const prod = await one<any>(
      client,
      `update erp.products 
       set track_expiry = $1, updated_at = now() 
       where id = $2 and org_id = $3 
       returning id, code, name, category, track_expiry`,
      [body.trackExpiry, productId, auth.orgId]
    )
    if (!prod) throw AppError.notFound('Product not found')

    await audit(
      client,
      'product.track_expiry_update',
      'product',
      productId,
      `Updated track_expiry to ${body.trackExpiry} for product ${prod.code} (${prod.name})`,
      null,
      { code: prod.code, trackExpiry: body.trackExpiry }
    )

    return prod
  })

  sendData(res, updated)
})

// -----------------------------------------------------------------------------
// 3. Stock Movements Audit Ledger
// -----------------------------------------------------------------------------
storeInventoryRouter.get('/movements', async (req, res) => {
  const auth = req.auth!

  const movements = await withRls(auth, async (client) => {
    let sql = `
      select 
        sm.*,
        p.name as product_name,
        p.code as product_code,
        p.code as product_sku,
        p.uom as uom,
        w.name as warehouse_name,
        u.name as performed_by_name
      from erp.stock_movements sm
      join erp.products p on p.id = sm.product_id
      left join erp.warehouses w on w.id = sm.warehouse_id
      left join erp.users u on u.id = sm.created_by
      where sm.org_id = $1
    `
    const params: any[] = [auth.orgId]

    if (!auth.isAdmin && auth.warehouseId) {
      params.push(auth.warehouseId)
      sql += ` and sm.warehouse_id = $${params.length}`
    }

    sql += ` order by sm.occurred_at desc limit 150`
    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, movements)
})

// -----------------------------------------------------------------------------
// 4. Stock Adjustments (Cycle Count Reconciliation)
// -----------------------------------------------------------------------------
storeInventoryRouter.get('/adjustments', async (req, res) => {
  const auth = req.auth!

  const adjustments = await withRls(auth, async (client) => {
    let sql = `
      select 
        adj.*,
        p.name as product_name,
        p.code as product_code,
        p.code as product_sku,
        p.uom as uom,
        w.name as warehouse_name,
        u1.name as adjusted_by_name,
        u2.name as approved_by_name
      from erp.inventory_adjustments adj
      join erp.products p on p.id = adj.product_id
      join erp.warehouses w on w.id = adj.warehouse_id
      left join erp.users u1 on u1.id = adj.adjusted_by
      left join erp.users u2 on u2.id = adj.approved_by
      where adj.org_id = $1
    `
    const params: any[] = [auth.orgId]

    if (!auth.isAdmin && auth.warehouseId) {
      params.push(auth.warehouseId)
      sql += ` and adj.warehouse_id = $${params.length}`
    }

    sql += ` order by adj.created_at desc limit 50`
    return many(client, sql, params)
  }, { readOnly: true })

  sendData(res, adjustments)
})

const createAdjustmentSchema = z.object({
  warehouseId: uuidSchema,
  productId: uuidSchema,
  batchNumber: optionalText(),
  adjustmentType: z.enum(['shrinkage', 'damage', 'surplus', 'expiry', 'cycle_count']),
  varianceQuantity: z.number().refine((v) => v !== 0, 'Variance quantity cannot be 0'),
  unitCost: z.number().nonnegative().default(0),
  reason: z.string().trim().min(3, 'A clear reason for the adjustment is required'),
})

storeInventoryRouter.post('/adjustments', validateBody(createAdjustmentSchema), async (req, res) => {
  const auth = req.auth!
  const body = validatedBody<z.infer<typeof createAdjustmentSchema>>(req)

  const result = await withRls(auth, async (client) => {
    const adjNumber = await nextDocNumber(client, auth.orgId, 'adjustment')
    const financialImpact = Math.abs(body.varianceQuantity) * body.unitCost

    // 1. Record stock adjustment
    const adjustment = await one<any>(
      client,
      `insert into erp.inventory_adjustments (
        org_id, adjustment_number, warehouse_id, product_id, batch_number,
        adjustment_type, variance_quantity, unit_cost, financial_impact,
        reason, status, adjusted_by
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'approved', $11)
      returning *`,
      [
        auth.orgId,
        adjNumber,
        body.warehouseId,
        body.productId,
        body.batchNumber || null,
        body.adjustmentType,
        body.varianceQuantity,
        body.unitCost,
        financialImpact,
        body.reason,
        auth.userId,
      ]
    )

    // 2. Post immutable stock movement
    await client.query(
      `insert into erp.stock_movements (
        org_id, product_id, warehouse_id, movement_type, quantity, reference_type, reference_id, created_by
      ) values ($1, $2, $3, 'adjustment', $4, 'adjustment', $5, $6)`,
      [auth.orgId, body.productId, body.warehouseId, body.varianceQuantity, adjustment.id, auth.userId]
    )

    await audit(
      client,
      'inventory.adjust',
      'inventory_adjustment',
      adjustment.id,
      `Stock adjustment ${adjNumber} applied: ${body.varianceQuantity > 0 ? '+' : ''}${body.varianceQuantity} units (${body.adjustmentType})`,
      null,
      { adjNumber, varianceQuantity: body.varianceQuantity, reason: body.reason }
    )

    return adjustment
  })

  sendData(res, result, 201)
})
