import { Router } from 'express'
import { withRls, many, count } from '../../db/transaction.js'
import { sendData } from '../../http.js'
import { authenticate } from '../../middleware/auth.js'

export const exceptionsRouter = Router()

exceptionsRouter.use(authenticate)

// -----------------------------------------------------------------------------
// GET /api/finance/exceptions - Cross-Role Exceptions & Operational Anomaly Center
// -----------------------------------------------------------------------------
exceptionsRouter.get('/', async (req, res) => {
  const auth = req.auth!

  const result = await withRls(auth, async (client) => {
    // 1. Orders on Credit Hold
    const creditHeldOrders = await many<any>(
      client,
      `select o.id, o.code as order_number, o.order_date, o.total_amount, o.credit_hold_reason,
              c.name as customer_name, c.company as customer_company, c.credit_limit
       from erp.sales_orders o
       join erp.customers c on c.id = o.customer_id
       where o.org_id = $1 and (o.is_credit_held = true or o.status = 'credit_hold')
       order by o.created_at desc limit 25`,
      [auth.orgId]
    )

    // 2. Open Receiving Discrepancy Cases
    const openDiscrepancies = await many<any>(
      client,
      `select c.id, c.case_number, c.status, c.shortage_quantity, c.damaged_quantity,
              c.estimated_claim_amt, c.resolution_type, s.name as supplier_name, po.code as po_number
       from erp.supplier_discrepancy_cases c
       join erp.suppliers s on s.id = c.supplier_id
       left join erp.purchase_orders po on po.id = c.po_id
       where c.org_id = $1 and c.status not in ('Resolved', 'Written Off')
       order by c.created_at desc limit 25`,
      [auth.orgId]
    )

    // 3. 3-Way Match Variances
    const matchVariances = await many<any>(
      client,
      `select b.id, b.bill_number, b.bill_date, b.total_amount, b.match_variance, b.status,
              s.name as supplier_name, po.code as po_number
       from erp.supplier_bills b
       join erp.suppliers s on s.id = b.supplier_id
       join erp.purchase_orders po on po.id = b.purchase_order_id
       where b.org_id = $1 and b.status = 'variance_flagged'
       order by b.created_at desc limit 25`,
      [auth.orgId]
    )

    // 4. Pending Finance Payout Queue
    const pendingPayouts = await many<any>(
      client,
      `select p.id, p.payout_number, p.source_type, p.source_ref, p.beneficiary_name, p.amount, p.status, p.created_at
       from erp.finance_payout_queue p
       where p.org_id = $1 and p.status = 'pending_disbursement'
       order by p.created_at asc limit 25`,
      [auth.orgId]
    )

    // 5. Overdue Customer Receivables
    const overdueReceivables = await many<any>(
      client,
      `select inv.id, inv.code as invoice_number, inv.issue_date, inv.due_date, inv.total_amount,
              c.name as customer_name, (current_date - inv.due_date) as days_overdue
       from erp.invoices inv
       join erp.customers c on c.id = inv.customer_id
       where inv.org_id = $1 and inv.status in ('issued', 'partially_paid') and inv.due_date < current_date
       order by inv.due_date asc limit 25`,
      [auth.orgId]
    )

    return {
      summary: {
        creditHoldOrdersCount: creditHeldOrders.length,
        openDiscrepanciesCount: openDiscrepancies.length,
        matchVariancesCount: matchVariances.length,
        pendingPayoutsCount: pendingPayouts.length,
        overdueReceivablesCount: overdueReceivables.length,
        totalPendingPayoutValue: pendingPayouts.reduce((s, p) => s + Number(p.amount), 0),
        totalOverdueReceivableValue: overdueReceivables.reduce((s, r) => s + Number(r.total_amount), 0),
      },
      items: {
        creditHeldOrders,
        openDiscrepancies,
        matchVariances,
        pendingPayouts,
        overdueReceivables,
      },
    }
  }, { readOnly: true })

  sendData(res, result)
})
