import { Router } from 'express'
import { withRls, count, many } from '../../db/transaction.js'
import { sendData } from '../../http.js'

export const storeOverviewRouter = Router()

storeOverviewRouter.get('/', async (req, res) => {
  const auth = req.auth!

  const overview = await withRls(auth, async (client) => {
    // 1. Pending incoming POs
    const pendingIncoming = await count(
      client,
      `select count(*)::int from erp.purchase_orders 
       where org_id = $1 and status not in ('received', 'completed', 'cancelled')`,
      [auth.orgId]
    )

    // 2. Overdue incoming POs
    const overdueIncoming = await count(
      client,
      `select count(*)::int from erp.purchase_orders 
       where org_id = $1 
         and expected_arrival_date < current_date 
         and status not in ('received', 'completed', 'cancelled')`,
      [auth.orgId]
    )

    // 3. Open discrepancies
    const openDiscrepancies = await count(
      client,
      `select count(*)::int from erp.receiving_discrepancies 
       where org_id = $1 and status = 'pending_review'`,
      [auth.orgId]
    )

    // 4. Pending sales order dispatches
    const pendingDispatches = await count(
      client,
      `select count(*)::int from erp.sales_orders 
       where org_id = $1 and status in ('confirmed', 'approved', 'reserved', 'stock_verified', 'picking')`,
      [auth.orgId]
    )

    // 5. Active transit transfers
    const activeTransfers = await count(
      client,
      `select count(*)::int from erp.stock_transfers 
       where org_id = $1 and status in ('requested', 'in_transit')`,
      [auth.orgId]
    )

    // 6. Pending service parts requests
    const pendingServiceRequests = await count(
      client,
      `select count(*)::int from erp.service_spare_parts_requests 
       where org_id = $1 and status = 'pending'`,
      [auth.orgId]
    )

    // 7. Recent activity events
    const recentEvents = await many<any>(
      client,
      `select action, entity_type, entity_id, message, created_at
       from erp.audit_logs
       where org_id = $1 
         and entity_type in ('purchase_order', 'goods_receipt_note', 'customer_dispatch', 'stock_transfer', 'inventory_adjustment')
       order by created_at desc limit 10`,
      [auth.orgId]
    )

    return {
      metrics: {
        pendingIncoming,
        overdueIncoming,
        openDiscrepancies,
        pendingDispatches,
        activeTransfers,
        pendingServiceRequests,
        warehouseCount: 3,
        systemHealth: 'optimal',
      },
      recentEvents,
      updatedAt: new Date().toISOString(),
    }
  }, { readOnly: true })

  sendData(res, overview)
})
