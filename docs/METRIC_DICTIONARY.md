# TOTALLY ERP — MASTER METRIC DICTIONARY & UNIFIED KPI FORMULAS

This document defines the single source of truth for business and operational metrics across all 7 roles (Admin, Sales, Store Keeper, Marketing, Finance, Service, HR) in Totally ERP. Every metric has exactly **one canonical name**, **one underlying SQL formula**, **one source table/ledger**, and **one defined refresh trigger**.

---

## 1. Finance & Treasury Metrics

| Canonical Metric Name | Display Label | Source Table(s) | Exact SQL Calculation | Refresh Trigger | Parity Roles |
|---|---|---|---|---|---|
| `total_invoiced_gross` | Total Gross Invoiced | `erp.invoices` | `coalesce(sum(total_amount), 0) where status != 'cancelled'` | Invoice generated / updated | Finance, Admin |
| `total_collected_amount` | Total Collections | `erp.payments` | `coalesce(sum(amount), 0)` | Payment receipt posted | Finance, Admin |
| `outstanding_receivables` | Outstanding Receivables | `erp.invoices`, `erp.payments` | `sum(i.total_amount) - sum(p.amount) where i.status in ('sent', 'partially_paid')` | Payment posted or Invoice posted | Finance, Admin, Sales (Customer Ledger) |
| `overdue_receivables` | Overdue Receivables (>30d) | `erp.invoices` | `sum(total_amount - paid_amount) where status in ('sent', 'partially_paid') and due_date < current_date` | Daily cron / On Load | Finance, Admin |
| `pending_disbursements` | Pending Payout Queue | `erp.finance_payout_queue` | `coalesce(sum(amount), 0) where status = 'pending_disbursement'` | Payout enqueued / disbursed | Finance, Admin |
| `disbursed_payouts_mtd` | Payouts Disbursed (MTD) | `erp.finance_payout_queue` | `coalesce(sum(amount), 0) where status = 'disbursed' and date_trunc('month', disbursed_at) = date_trunc('month', current_date)` | Bank UTR recorded | Finance, Admin |

---

## 2. Sales & Commercial Metrics

| Canonical Metric Name | Display Label | Source Table(s) | Exact SQL Calculation | Refresh Trigger | Parity Roles |
|---|---|---|---|---|---|
| `gross_bookings_mtd` | Sales Bookings (MTD) | `erp.sales_orders` | `coalesce(sum(total_amount), 0) where status not in ('draft', 'cancelled') and date_trunc('month', order_date) = date_trunc('month', current_date)` | Sales order confirmed | Sales, Admin |
| `credit_held_orders_count` | Orders on Credit Hold | `erp.sales_orders` | `count(*) where is_credit_held = true and status not in ('cancelled', 'delivered')` | Order creation / Credit check | Sales, Finance, Admin |
| `active_quotations_count` | Active Quotations | `erp.quotations` | `count(*) where status in ('sent', 'under_review') and valid_until >= current_date` | Quotation status change | Sales, Admin |
| `lead_conversion_rate` | Lead Conversion % | `erp.leads` | `(count(*) filter (where status = 'won')::numeric / nullif(count(*), 0) * 100)` | Lead won / lost | Sales, Marketing, Admin |

---

## 3. Store, Warehouse & Inventory Metrics

| Canonical Metric Name | Display Label | Source Table(s) | Exact SQL Calculation | Refresh Trigger | Parity Roles |
|---|---|---|---|---|---|
| `on_hand_stock_units` | Total On-Hand Physical Stock | `erp.stock_movements` | `coalesce(sum(case when movement_type in ('inward', 'transfer_in') then quantity when movement_type in ('outward', 'transfer_out') then -quantity when movement_type = 'adjustment' then quantity else 0 end), 0)` | Stock movement posted | Store Keeper, Admin |
| `net_available_stock` | Net Available (Unreserved) | `erp.product_batches` | `coalesce(sum(quantity_on_hand - quantity_reserved), 0) where status = 'active'` | Order reserved / Dispatched | Store Keeper, Sales, Admin |
| `inventory_landed_valuation`| Total Inventory Value | `erp.product_batches`, `erp.goods_receipt_lines` | `coalesce(sum(b.quantity_on_hand * coalesce(grl.final_unit_landed_cost, p.standard_price)), 0)` | GRN posted / Landed charge | Store Keeper, Finance, Admin |
| `dispatch_queue_pending` | Dispatches Awaiting Picking | `erp.sales_orders` | `count(*) where status in ('confirmed', 'approved', 'reserved', 'picking')` | Order confirmed / Picked | Store Keeper, Sales, Admin |
| `near_expiry_batches_count`| Batches Expiring in <= 90d | `erp.product_batches` | `count(*) where status = 'active' and quantity_on_hand > 0 and expiry_date <= (current_date + interval '90 days')::date` | Daily / Batch update | Store Keeper, Admin |

---

## 4. Procurement & Supplier Metrics

| Canonical Metric Name | Display Label | Source Table(s) | Exact SQL Calculation | Refresh Trigger | Parity Roles |
|---|---|---|---|---|---|
| `open_po_count` | Open Purchase Orders | `erp.purchase_orders` | `count(*) where status in ('approved', 'issued', 'partially_received')` | PO status update | Store Keeper, Finance, Admin |
| `unmatched_bills_variance`| 3-Way Match Variances | `erp.supplier_bills` | `count(*) where status = 'variance_flagged'` | Bill 3-way match run | Finance, Store Keeper, Admin |
| `active_discrepancy_cases` | Active Supplier Claims | `erp.supplier_discrepancy_cases` | `count(*) where status in ('Open', 'Supplier Notified', 'Supplier Confirmed')` | Discrepancy logged / closed | Store Keeper, Admin |

---

## 5. Field Service & Asset Metrics

| Canonical Metric Name | Display Label | Source Table(s) | Exact SQL Calculation | Refresh Trigger | Parity Roles |
|---|---|---|---|---|---|
| `active_machinery_base` | Active Customer Machinery | `erp.customer_machinery`| `count(*) where status = 'active'` | Machinery commissioned | Service, Admin |
| `amc_active_contracts` | Active AMC Contracts | `erp.customer_machinery`| `count(*) where amc_status = 'active' and amc_end_date >= current_date` | AMC renewed / expired | Service, Finance, Admin |
| `spares_requisitions_open` | Open Spares Requests (SPR)| `erp.service_spare_parts_requests`| `count(*) where status in ('draft', 'submitted', 'approved')` | SPR submitted / fulfilled | Service, Store Keeper, Admin |
| `pending_refunds_count` | Customer Refunds Pending | `erp.customer_refunds` | `count(*) where status = 'pending_review'` | Refund claimed / approved | Service, Finance, Admin |

---

## 6. Marketing & Lead Metrics

| Canonical Metric Name | Display Label | Source Table(s) | Exact SQL Calculation | Refresh Trigger | Parity Roles |
|---|---|---|---|---|---|
| `active_campaigns_count` | Active Marketing Campaigns | `erp.marketing_campaigns` | `count(*) where status = 'active'` | Campaign launch / end | Marketing, Admin |
| `total_pipeline_mql` | Active Marketing Leads (MQL) | `erp.leads` | `count(*) where status in ('new', 'contacted', 'qualified')` | Lead status update | Marketing, Sales, Admin |
| `campaign_expense_payouts`| Campaign Vendor Liabilities | `erp.finance_payout_queue` | `coalesce(sum(amount), 0) where source_type = 'mkt_expense' and status = 'pending_disbursement'` | Expense approved / paid | Marketing, Finance, Admin |

---

## 7. HR & Payroll Metrics

| Canonical Metric Name | Display Label | Source Table(s) | Exact SQL Calculation | Refresh Trigger | Parity Roles |
|---|---|---|---|---|---|
| `active_headcount` | Active Employees | `erp.employees` (or `erp.users`) | `count(*) where status = 'active'` | Employee onboarding / exit | HR, Admin |
| `pending_leave_requests` | Leave Requests Pending | `erp.leave_requests` | `count(*) where status = 'pending'` | Leave submitted / decided | HR, Admin |
| `pending_payroll_payouts` | Unpaid Payroll Batches | `erp.finance_payout_queue` | `coalesce(sum(amount), 0) where source_type = 'hr_payroll' and status = 'pending_disbursement'` | Payroll run / disbursed | HR, Finance, Admin |

---

## 8. Data Health & Invariant Audit Rules

The Admin Data Health Engine runs periodic and on-demand integrity scans across all ledgers. Any violation is flagged with actionable remediation:

1. **INV-001 (Orphan Invoices)**: Invoices where `sales_order_id` is populated but does not resolve to an existing `erp.sales_orders` record.
2. **INV-002 (Illegal Stock Reservation on Credit Hold)**: Sales orders where `is_credit_held = true` AND `stock_reserved = true`. (Strict invariant: No physical stock may remain reserved while under financial credit hold).
3. **INV-003 (Unanchored Stock Ledger Entries)**: `erp.stock_movements` rows where `reference_type` is null or `reference_id` is null.
4. **INV-004 (Negative or Over-Reserved Batch Inventory)**: `erp.product_batches` where `quantity_on_hand < 0` OR `quantity_reserved > quantity_on_hand`.
5. **INV-005 (Disbursed Payouts Missing Bank Reference)**: `erp.finance_payout_queue` where `status = 'disbursed'` but `payment_reference` is null or empty.
6. **INV-006 (Service Tickets Missing Machine Identity)**: `erp.service_tickets` where warranty or contract status is claimed without a foreign key to `customer_machinery`.
7. **INV-007 (Unsettled 3-Way Match Variances)**: `erp.supplier_bills` with status `'variance_flagged'` exceeding 14 calendar days without a credit note or adjustment.
