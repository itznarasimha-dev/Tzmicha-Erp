# Totally ERP: Cross-Role Operating Flows, System Architecture & Phase 1 Audit Report

> **Document Status**: Phase 1 Audit & Conflict Report (Finalized with User Decisions)  
> **Target Release**: Production Enterprise Cross-Role Parity  
> **Target Branch**: `feat/cross-role-operating-flow`  
> **Decisions Finalized**: Roles = Option A (7 roles), Discounts = Option A (8/12/15/20), Configurable `approval_limits`, `track_expiry = FALSE` for industrial chemicals, Font = Inter (subsequent PR).

---

## 1. Operating Flows with Code/DB Status (EXISTS / PARTIAL / MISSING)

### Flow 1: Lead-to-Cash (Marketing $\rightarrow$ Sales $\rightarrow$ Store Keeper $\rightarrow$ Finance)
```mermaid
sequenceDiagram
    autonumber
    actor MKT as Marketing Exec
    actor SAL as Sales Exec
    actor ADM as Sales Mgr / Admin
    actor STO as Store Keeper
    actor FIN as Finance
    actor CUS as Customer

    MKT->>MKT: Captures dealer / project prospect via Field App [EXISTS]
    MKT->>SAL: Qualifies & transfers lead (SQL handoff) [EXISTS]
    SAL->>SAL: Formulates Quotation (QT-2026-XXXXX) [EXISTS]
    alt Discount <= Self-Approval Limit (8% Junior, 12% Senior)
        SAL->>SAL: Self-approves Quotation [EXISTS in UI/Context]
    else Discount > Self-Approval Limit
        SAL->>ADM: Auto-routes to Approval Engine (Stage: manager/admin) [PARTIAL]
        ADM->>SAL: Approves discount with audited memo [PARTIAL]
    end
    SAL->>CUS: Issues formal PDF proposal with pricing & validity [EXISTS]
    CUS->>SAL: Confirms purchase & issues Purchase Order [EXISTS]
    SAL->>SAL: Converts Quotation into Sales Order (SO-2026-XXXXX) [EXISTS]
    SAL->>FIN: Real-time credit limit & overdue balance check [PARTIAL]
    alt Overdue Invoices > 45 days or Exceeds Credit Limit
        SAL->>ADM: Credit Freeze Triggered -> Requests Admin Credit Override [PARTIAL]
        ADM->>SAL: Overrides Credit Freeze with mandatory justification [PARTIAL]
    end
    Note over SAL,STO: Order status -> 'confirmed'. Stock reserved in erp.stock_reservations [PARTIAL]
    SAL->>STO: SO arrives in Store Keeper "Orders Awaiting Fulfilment" Queue [EXISTS]
    STO->>STO: Allocates physical batches/lots & prints barcode pick-list [EXISTS]
    STO->>STO: Packs consignment & verifies weights/cartons [EXISTS]
    STO->>STO: Enters Transporter, Vehicle No, LR/Docket No & e-Way Bill [EXISTS]
    STO->>STO: Clicks "Confirm Outward Dispatch" (Generates DSP-2026-XXXXX) [EXISTS]
    Note over STO: Atomic stock deduction: movement_type = 'outward' in erp.stock_movements [EXISTS]
    STO->>FIN: Dispatch completion triggers Tax Invoice generation [PARTIAL]
    FIN->>FIN: Drafts Tax Invoice (INV-2026-XXXXX) with CGST+SGST / IGST [EXISTS]
    FIN->>CUS: Delivers Tax Invoice & e-Way Bill [EXISTS]
    CUS->>FIN: Remits payment via NEFT / RTGS / Cheque [EXISTS]
    FIN->>FIN: Records Payment Voucher (RCP-2026-XXXXX) & updates AR Ledger [EXISTS]
    Note over FIN: Double-entry: Debit Bank Account (1020), Credit Accounts Receivable (1050) [EXISTS]
```

#### Step-by-Step Code & Database Status:
1. **Prospect Capture**: `EXISTS` — DB table `erp.marketing_leads` (`020_marketing_leads.sql`), UI in `src/features/marketing/pages/MarketingDashboard.tsx` & `src/features/field-marketing/DealerProspectDirectory.tsx`.
2. **Lead Qualification & SQL Transfer**: `EXISTS` — Trigger function `erp.mkt_lead_conversion()` in `033_business_rules.sql` and API route `/api/marketing/leads/:id/convert` in `server/src/routes/marketing/leads.ts`.
3. **Quotation Formulation**: `EXISTS` — DB table `erp.quotations` in `001_erp_foundation.sql`, UI in `src/features/sales/pages/QuotationsPage.jsx` and `CreateQuotationModal.jsx`.
4. **Tiered Discount Validation**: `PARTIAL` — Evaluated in `SalesContext.jsx` and `SalesDiscountMatrix.tsx`, but backend DB trigger in `033_business_rules.sql` currently checks `erp.mkt_discounts` only; needs binding to unified `erp.approval_limits`.
5. **Quotation-to-Order Conversion**: `EXISTS` — UI in `CreateOrderModal.jsx`, backend table `erp.sales_orders` in `001_erp_foundation.sql`, endpoint `POST /api/sales/orders` in `server/src/routes/sales.ts`.
6. **Credit Limit & Overdue Freeze**: `PARTIAL` — Implemented in frontend `SalesContext.jsx` credit checks; missing automated SQL check on `POST /api/sales/orders` to block insertion without override token.
7. **Stock Reservation**: `PARTIAL` — Table `erp.stock_reservations` defined in `001_erp_foundation.sql`; active reservation locking on order confirmation needs transaction tie-in.
8. **Store Picking & Outward Dispatch**: `EXISTS` — Backend routes in `server/src/routes/store/dispatches.ts`, UI in `OrdersAwaitingFulfilmentTab.tsx`, `PickingPackingTab.tsx`, and `DispatchLogisticsTab.tsx`. Generates immutable `erp.stock_movements` record (`movement_type = 'outward'`).
9. **Dispatch-to-Invoice Auto-Draft**: `PARTIAL` — Finance views can create invoices from orders (`FinanceInvoicesQuotationsView.tsx`), but automatic async draft generation on dispatch event needs hook wiring.
10. **Tax Invoicing & GST Split**: `EXISTS` — Table `erp.invoices` in `001_erp_foundation.sql`, supports CGST/SGST vs IGST calculation.
11. **Payment Voucher & AR Ledger**: `EXISTS` — Tables `erp.customer_payments` and `erp.payment_allocations` in `001_erp_foundation.sql` and triggers in `033_business_rules.sql`.

---

### Flow 2: Procure-to-Pay & Discrepancy Flow (Finance/Admin $\rightarrow$ Store $\rightarrow$ Discrepancy $\rightarrow$ Finance $\rightarrow$ Supplier)
```mermaid
sequenceDiagram
    autonumber
    actor FIN as Finance / Admin
    actor SUP as Supplier
    actor STO as Store Keeper
    actor QC as QC Chemist / Inspector
    actor ADM as Executive Admin

    FIN->>FIN: Generates Purchase Order (PO-2026-XXXXX) [EXISTS]
    alt PO Total > Approval Limit (₹5,00,000)
        FIN->>ADM: Dual Executive Sign-off required [PARTIAL]
        ADM->>FIN: Approves high-value PO [PARTIAL]
    end
    FIN->>SUP: Issues PO to Supplier [EXISTS]
    SUP->>STO: Shipment arrives at warehouse gate [EXISTS]
    STO->>STO: Gate entry (Vehicle No, Transporter, Supplier Invoice No) [EXISTS]
    STO->>STO: Unloads & counts physical packages (Records Received Qty) [EXISTS]
    STO->>QC: Sends sample lots to Quality Control inspection [EXISTS]
    QC->>STO: QC Release: records Accepted Qty, Damaged Qty, Rejected Qty [EXISTS]
    STO->>STO: Generates Goods Receipt Note (GRN-2026-XXXXX) [EXISTS]
    Note over STO: Accepted Qty moves to sellable inventory. Damaged/Rejected moves to Quarantine [EXISTS]
    alt Shortage or Damage Detected (Received != Ordered or Damaged > 0)
        STO->>STO: Automatically opens Discrepancy Case (DISC-2026-XXXXX) [MISSING in DB/API]
        STO->>FIN: Discrepancy Case alerts Procurement, Finance & Admin [MISSING in DB/API]
        FIN->>SUP: Formal Notice sent with unloading photos & inspection report [MISSING in DB/API]
        alt Resolution A: Supplier Sends Replacement
            SUP->>STO: Replacement delivery arrives -> Store receives under same case [MISSING]
        else Resolution B: Return-to-Vendor (RTV)
            STO->>SUP: Generates Gate Pass & Return Challan (RTV-2026-XXXXX) [MISSING]
            FIN->>SUP: Issues Debit Note (DRN-2026-XXXXX) [PARTIAL]
        else Resolution C: Supplier Issues Credit Note
            SUP->>FIN: Issues Credit Note (CRN) reducing vendor balance [PARTIAL]
        else Resolution D: Scrap / Write-Off
            FIN->>ADM: Write-off approval request (> ₹10,000 threshold) [PARTIAL]
            ADM->>FIN: Authorizes write-off to Scrap Loss Expense (5040) [PARTIAL]
        end
    end
    SUP->>FIN: Submits Vendor Tax Invoice [EXISTS]
    FIN->>FIN: 3-Way Match check (PO vs GRN vs Vendor Bill) [EXISTS in UI]
    Note over FIN: Verification enforces: Billed Qty <= GRN Accepted Qty (Discrepancy amount held) [PARTIAL]
    FIN->>FIN: Approves bill for payment (Voucher VBL-2026-XXXXX) [EXISTS]
    FIN->>SUP: Disburses payment (Bank Transfer / RTGS) [EXISTS]
```

#### Step-by-Step Code & Database Status:
1. **Purchase Order Creation**: `EXISTS` — DB table `erp.purchase_orders` in `037_supplier_orders_and_store_grn.sql`, UI in `src/features/admin/CreatePurchaseOrderModal.tsx`.
2. **PO Approval Gate**: `PARTIAL` — Code checks value in frontend; needs database trigger verifying `erp.approval_limits` for PO > ₹5,00,000.
3. **Store Gate Inward & QC Unloading**: `EXISTS` — DB table `erp.inward_receipts` in `037_supplier_orders_and_store_grn.sql`, UI in `ReceivingCentre.tsx`.
4. **Discrepancy Case Management (`DISC-`)**: `MISSING` — Currently only an ephemeral UI alert in `useErpStore.ts` (`receivingDiscrepancies`). Needs dedicated table `erp.supplier_discrepancy_cases` with status tracking, communications log, and SLA timer.
5. **Return-to-Vendor (RTV)**: `MISSING` — Needs table `erp.supplier_returns` with gate pass generation and outward movement type `rtv`.
6. **Supplier Debit Note**: `PARTIAL` — Finance views display debit notes, but lacks automated tie to discrepancy cases.
7. **3-Way Matching**: `PARTIAL` — `FinanceSuppliersPayablesView.tsx` renders PO vs GRN vs Bill visually, but backend lacks strict validator preventing bill approval when billed quantity exceeds accepted quantity.
8. **Vendor Bill Payment**: `EXISTS` — Tables `erp.supplier_bills` and `erp.supplier_payments` in `035_finance_and_notifications.sql`.

---

### Flow 3: Field Service, Warranty & Spare Parts Requisition
```mermaid
sequenceDiagram
    autonumber
    actor CUS as Customer
    actor SVC as Service Coordinator
    actor ENG as Service Engineer
    actor STO as Store Keeper
    actor FIN as Finance

    CUS->>SVC: Reports equipment breakdown (e.g. Paint Dispenser pump failure) [EXISTS]
    SVC->>SVC: Creates Service Ticket (SR-2026-XXXXX) [EXISTS in UI, DB in 039]
    SVC->>SVC: Checks Machine Serial No in Installed Base (Warranty / AMC / Billable) [PARTIAL]
    SVC->>ENG: Assigns field engineer & schedules appointment [EXISTS in UI]
    ENG->>CUS: Arrives on site, performs diagnostic checklist [EXISTS in UI]
    alt Replacement Spare Parts Required
        ENG->>STO: Raises Spare Parts Requisition (SPR-2026-XXXXX) [EXISTS]
        STO->>STO: Verifies on-hand parts stock (seals, motor valves, nozzles) [EXISTS]
        STO->>STO: Issues parts: movement_type = 'outward', ref_doc = SPR-2026-XXXXX [EXISTS]
        STO->>ENG: Delivers parts to engineer [EXISTS]
        Note over STO,ENG: Inventory decremented. Cost tagged to Service Ticket [EXISTS]
    end
    ENG->>CUS: Installs parts, tests equipment & captures digital signature [EXISTS in UI]
    ENG->>SVC: Submits Job Sheet & resolution report [EXISTS in UI]
    alt Ticket is Under Warranty or Active AMC
        SVC->>SVC: Closes ticket with zero customer charge (Cost booked to Warranty Expense) [EXISTS]
    else Ticket is Billable (Out of Warranty)
        SVC->>FIN: Submits billable job (Labor hours + Parts consumed + Travel) [PARTIAL]
        FIN->>CUS: Issues Service Tax Invoice (SINV-2026-XXXXX) [EXISTS]
        CUS->>FIN: Pays service invoice [EXISTS]
    end
```

#### Step-by-Step Code & Database Status:
1. **Service Ticket Intake (`SR-`)**: `PARTIAL` — UI in `ServiceRequests.tsx`; table `erp.service_requests` defined in `039_store_operations_and_dispatch.sql`.
2. **Customer Machinery Installed Base**: `PARTIAL` — Rendered in `ServiceHistory.tsx`; needs formal table `erp.customer_machinery` linking machine serial number, model, warranty start/end, and AMC status.
3. **Spare Parts Requisition (`SPR-`)**: `EXISTS` — Backend routes in `server/src/routes/store/service-spares.ts`, table `erp.service_spare_parts_requests` in `039_store_operations_and_dispatch.sql`, UI in `SpareParts.tsx`.
4. **Customer Refund Request**: `PARTIAL` — UI in `FinanceRefundsClaimsView.tsx`; needs generic table `erp.customer_refunds` connected to `erp.approval_limits` (Finance $\le$ ₹50,000, Admin $>$ ₹50,000).
5. **Service Invoicing**: `EXISTS` — Supported by `erp.invoices` with `invoice_type = 'service'`.

---

### Flow 4: HR Employee Lifecycle & Payroll Disbursement
```mermaid
sequenceDiagram
    autonumber
    actor EMP as Employee
    actor HR as HR Specialist / Manager
    actor FIN as Finance Manager
    actor ADM as Executive Admin
    actor BNK as Corporate Bank

    EMP->>HR: Biometric fingerprint clock / Mobile GPS check-in logged daily [EXISTS]
    HR->>HR: Monthly Attendance Register closed (Present, Late, Leaves, LOP Days) [EXISTS]
    HR->>HR: Runs Payroll Calculator for Month (Basic + HRA + Special - PF - ESI - TDS - LOP) [EXISTS]
    HR->>HR: Generates Payroll Run Batch (PAY-2026-MM) [EXISTS]
    HR->>FIN: Submits Payroll Run Batch for Financial Authorization [EXISTS]
    alt Total Payroll > Sanctioned Budget or Variance > 5%
        FIN->>ADM: Routes to Executive Admin for authorization [PARTIAL]
        ADM->>FIN: Approves Payroll Run [EXISTS]
    end
    FIN->>FIN: Signs off with Step-Up Re-Authentication (Password / MFA OTP) [EXISTS]
    FIN->>BNK: Transmits batch payment instruction (Corporate NetBanking NACH/RTGS) [EXISTS]
    BNK->>EMP: Credits individual employee bank accounts [EXISTS]
    FIN->>FIN: Posts Journal Entry to General Ledger [EXISTS]
    HR->>EMP: Releases encrypted PDF Salary Slips to employee portal [EXISTS]
```

#### Step-by-Step Code & Database Status:
1. **Biometric & GPS Attendance**: `EXISTS` — Table `erp.hr_attendance` in `011_hr_attendance_leave.sql`, API in `server/src/routes/hr/attendance.ts`, UI in `Attendance.tsx`.
2. **Monthly Payroll Run Calculation**: `EXISTS` — Tables `erp.hr_payroll_runs`, `erp.hr_payslips` in `012_hr_payroll.sql`, API in `server/src/routes/hr/payroll.ts`, UI in `Payroll.tsx`.
3. **Finance Payroll Payout & Step-Up Auth**: `EXISTS` — Table `erp.finance_payout_queues` in `038_payouts_approvals_and_store_charges.sql`, UI in `FinancePayrollAttendanceView.tsx`.
4. **General Ledger Posting**: `EXISTS` — Table `erp.general_ledger_entries` in `035_finance_and_notifications.sql`.

---

## 2. Complete Admin Oversight Matrix (All 69 Role Pages)

This matrix establishes exact parity requirements between every role page and its corresponding Executive Admin oversight view.

| # | Role & Page Name | Role Route | Matching Admin Page | Admin Route | Columns Match? | KPI Formula Match? | Active Data Source | Required Parity Fix |
| :- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **SALES (16 Pages)** |
| 1 | Sales Dashboard | `/sales/dashboard` | Executive Dashboard | `/admin/dashboard` | Partial | Discrepancy | SalesContext vs useErpStore | Bind both to `/api/metrics/sales`. Admin shows company-wide, Sales shows territory. |
| 2 | Products & Stock | `/sales/products` | Product Master & Stock | `/admin/products`, `/admin/stock` | Filtered (Cost hidden) | Yes | `erp.products`, `erp.product_batches` | Parity by design: Sales role hides `actualCost` and `actualLandedCost`. |
| 3 | Customers Directory | `/sales/customers` | Customers Directory | `/admin/customers` | Yes | Yes | `erp.customers` | Admin adds multi-region filter; Sales scopes to assigned accounts. |
| 4 | Marketing Leads | `/sales/leads` | Field Marketing | `/admin/field-marketing` | Partial | Yes | `erp.marketing_leads` | Surfaced identically; Admin view adds assigned sales rep column. |
| 5 | Quotations | `/sales/quotations` | Quotations Management | `/admin/quotations` | Yes | Yes | `erp.quotations` | Admin view includes discount approval stage and override action. |
| 6 | Sales Orders | `/sales/orders` | Admin Orders View | `/admin/orders` | Yes | Yes | `erp.sales_orders` | Full parity; Admin shows all regions with warehouse filter. |
| 7 | Sales Pipeline | `/sales/pipeline` | Executive Dashboard (Pipeline tab) | `/admin/dashboard` | Missing in Admin | Discrepancy | SalesContext kanban | Add Kanban Pipeline drill-down tab to `/admin/orders`. |
| 8 | Dispatch & Logistics | `/sales/dispatch` | Admin Orders (Dispatches tab) | `/admin/orders` | Missing in Admin | N/A | Local store state | Add "Customer Dispatches" tab under `/admin/orders`. |
| 9 | Invoices & Payments | `/sales/invoices` | Admin Invoices View | `/admin/invoices` | Yes | Yes | `erp.invoices` | Full parity; Sales hides GL journal vouchers; Admin shows full audit. |
| 10| Returns & RMA | `/sales/returns` | Admin Orders (Returns tab) | `/admin/orders` | Missing in Admin | N/A | Local context | Add "Customer Returns & RMA" tab under `/admin/orders`. |
| 11| Targets & Reports | `/sales/reports` | Targets & Commissions | `/admin/targets`, `/admin/sales-performance` | Partial | Discrepancy | SalesContext vs useErpStore | Standardize: Target Attainment % = `(Paid Invoices / Target) * 100`. |
| 12| Team Schedule | `/sales/team-schedule` | Activity Tracking (Schedule tab) | `/admin/activity` | Missing in Admin | N/A | Sales calendar | Add "Field Visit Schedule" view under `/admin/activity`. |
| 13| Attendance | `/sales/attendance` | Attendance & Leave View | `/admin/attendance` | Yes | Yes | `erp.hr_attendance` | Full parity: Sales shows personal punches; Admin shows team master. |
| 14| Work Updates | `/sales/work-updates` | Activity Tracking View | `/admin/activity` | Yes | Yes | `erp.user_activity_logs` | Full parity: Admin shows company-wide activity feed. |
| 15| Expenses | `/sales/expenses` | Field Expenses Settlement | `/admin/expenses` | Yes | Yes | `erp.expense_claims` | Shared approval queue; rep submits, Admin/Finance signs off. |
| 16| Queries & Chat | `/sales/queries` | Admin Queries View | `/admin/queries` | Yes | Yes | `erp.role_queries` | Real-time shared thread across all roles. |
| **STORE KEEPER (8 Workspaces)** |
| 17| Overview Command | `/store-manager/overview` | Admin Stock Overview | `/admin/stock` | Partial | Yes | Store warehouse vs global | Add "Warehouse Control Tower" metrics card row on `/admin/stock`. |
| 18| Receiving Centre | `/store-manager/receiving` | Inward Receiving View | `/admin/inward-receipts` | Yes | Yes | `erp.inward_receipts` | Admin adds supplier ratings and purchase order variance flags. |
| 19| Inventory & Traceability| `/store-manager/inventory` | Admin Stock Overview | `/admin/stock` | Yes | Yes | `erp.product_batches` | Store displays bin addresses; Admin displays aggregate financial valuation. |
| 20| Production Materials | `/store-manager/production-materials`| Admin Stock (BOM tab) | `/admin/stock` | Missing in Admin | N/A | Store BOM staging | Add "Production BOM & Raw Material Staging" tab to `/admin/stock`. |
| 21| Finished Goods & QC | `/store-manager/finished-goods` | Admin Stock (QC Holds tab) | `/admin/stock` | Missing in Admin | N/A | Store QC inspection | Add "Quarantine & QC Releases" tab to `/admin/stock`. |
| 22| Transfers & Count | `/store-manager/transfers` | Transfers & Audits View | `/admin/transfers-audits` | Yes | Yes | `erp.stock_transfers` | Full parity; Store executes; Admin investigates in-transit variances. |
| 23| Fulfilment & Returns | `/store-manager/sales-fulfilment` | Admin Orders (Fulfilment tab) | `/admin/orders` | Partial | Yes | `erp.customer_dispatches` | Add dedicated "Fulfilment Queue" tab in `/admin/orders`. |
| 24| Tasks & Reports | `/store-manager/tasks` | Activity Tracking View | `/admin/activity` | Yes | Yes | `erp.user_activity_logs` | Admin aggregates operational handoffs across all warehouses. |
| **MARKETING (6 Workspaces)** |
| 25| Marketing Dashboard | `/marketing/dashboard` | Field Marketing View | `/admin/field-marketing` | Partial | Discrepancy | MarketingContext vs useErpStore | Standardize MQL $\rightarrow$ SQL conversion rate formula across both. |
| 26| Field Visits Planner | `/marketing/visits` | Field Marketing View | `/admin/field-marketing` | Yes | Yes | `erp.mkt_field_visits` | Admin view adds interactive GPS map check-in visualization. |
| 27| Dealer Directory | `/marketing/dealers` | Customers Directory | `/admin/customers` | Discrepancy | N/A | Marketing table vs customers | **Unify Identity**: Onboarded dealers reside in `erp.customers` (`is_dealer = true`). |
| 28| Market Surveys | `/marketing/surveys` | Field Marketing View | `/admin/field-marketing` | Yes | Yes | `erp.mkt_surveys` | Admin view displays competitor pricing charts extracted from surveys. |
| 29| Marketing Wallet | `/marketing/wallet` | Field Expenses Settlement | `/admin/expenses` | Yes | Yes | `erp.wallet_transactions` | Marketing logs TA/DA; Admin/Finance approves batch reimbursement. |
| 30| Marketing Targets | `/marketing/targets` | Targets Management | `/admin/targets` | Yes | Yes | `erp.marketing_targets` | Admin sets quarterly dealer onboarding and lead volume targets. |
| **FINANCE (12 Workspaces)** |
| 31| Finance Dashboard | `/finance/dashboard` | Executive Dashboard | `/admin/dashboard` | Partial | Discrepancy | GL cashflow vs gross orders | Admin shows net invoiced revenue alongside gross booked sales. |
| 32| Company Profiles | `/finance/companies` | Organizations Overview | `/admin/organizations` | Yes | Yes | `erp.company_profiles` | Finance sets bank accounts & GSTINs; Admin manages tenant SaaS plan. |
| 33| Receivables & Payments| `/finance/receivables` | Customer Credit Ledger | `/admin/customer-credit` | Yes | Yes | `erp.invoices`, payments | Aging buckets (0-30, 31-60, 61-90, 90+) calculate identically. |
| 34| Payables & Suppliers | `/finance/payables` | Admin Suppliers View | `/admin/suppliers` | Yes | Yes | `erp.supplier_bills` | 3-way matching view (PO vs GRN vs Bill) surfaced on both pages. |
| 35| Invoices & Billing | `/finance/invoices` | Admin Invoices View | `/admin/invoices` | Yes | Yes | `erp.invoices` | Full parity: Both support e-Invoice IRN status, PDF generation, and cancellation. |
| 36| Refunds & Claims | `/finance/refunds` | Approvals View (Refunds tab) | `/admin/approvals` | Missing in Admin | N/A | Local finance state | Add "Customer Refunds & Service Claims" queue to `/admin/approvals`. |
| 37| Payroll & Attendance | `/finance/payroll` | Attendance & Leave View | `/admin/attendance` | Partial (Salary hidden) | Yes | `erp.hr_payroll_runs` | Restrict gross salary figures to Finance and Admin only; sync attendance days. |
| 38| Incentives & Commissions| `/finance/incentives` | Sales Performance View | `/admin/sales-performance` | Yes | Yes | `erp.sales_commissions` | Commission formula: calculated strictly on collected payments, never unbilled bookings. |
| 39| Employee Expenses | `/finance/expenses` | Field Expenses Settlement | `/admin/expenses` | Yes | Yes | `erp.expense_claims` | Both share identical payout approval and disbursement queue. |
| 40| Delivery Costs | `/finance/delivery-costs` | Transfers & Audits (Freight tab) | `/admin/transfers-audits` | Missing in Admin | N/A | Transporter freight bills | Add "Freight & Logistics Cost Audit" tab under `/admin/transfers-audits`. |
| 41| Budget Requests | `/finance/budget-requests` | Approvals View (Budgets tab) | `/admin/approvals` | Yes | Yes | `erp.approval_requests` | Departmental budgets > ₹1,00,000 route to Admin approval. |
| 42| General Ledger & Reports| `/finance/general-ledger` | Audit Logs & Dashboard | `/admin/audit-logs`, `/admin/dashboard` | Missing in Admin | N/A | `erp.general_ledger_entries`| Add high-level P&L and Balance Sheet summary tab to `/admin/dashboard`. |
| **SERVICE (13 Pages)** |
| 43| Service Dashboard | `/service/dashboard` | Executive Dashboard | `/admin/dashboard` | Missing in Admin | N/A | Local service context | Add Service KPI card row to `/admin/dashboard` (Open Tickets, Breached SLAs). |
| 44| Service Requests | `/service/service-requests` | Activity Tracking (Tickets tab) | `/admin/activity` | Missing in Admin | N/A | `erp.service_requests` | Add "Service Tickets & Maintenance" tab to `/admin/activity`. |
| 45| Work Assignment | `/service/work-assignment` | Activity Tracking (Workload) | `/admin/activity` | Missing in Admin | N/A | Dispatcher calendar | Expose technician workload view to Admin. |
| 46| Service Execution | `/service/service-execution` | N/A (Mobile Tech Portal) | N/A | N/A | N/A | Mobile job checklist | Retain on mobile/technician portal only. |
| 47| Spare Parts Requisitions| `/service/spare-parts` | Stock Overview (Service tab) | `/admin/stock` | Partial | Yes | `erp.service_spare_parts_requests`| Add "Service Spare Parts Issued" tab under `/admin/stock`. |
| 48| Warranty & AMC | `/service/warranty-amc` | Customer Credit (Warranty tab)| `/admin/customer-credit` | Missing in Admin | N/A | `erp.customer_warranties` | Add "Warranty & AMC Contracts" tab under `/admin/customer-credit`. |
| 49| Service Billing | `/service/service-billing` | Admin Invoices View | `/admin/invoices` | Yes | Yes | `erp.invoices` | Service invoices carry `invoice_type = 'service'` and link to ticket ID. |
| 50| Service History | `/service/service-history` | Customers Directory (Machines)| `/admin/customers` | Missing in Admin | N/A | Machine serial history | Add "Customer Machinery Installed Base" tab to `/admin/customers`. |
| 51| Service Customers | `/service/customers` | Customers Directory | `/admin/customers` | Yes | Yes | `erp.customers` | Link customer's machines, open tickets, and warranty status in customer modal. |
| 52| My Schedule | `/service/action-plan/my-schedule`| Activity Tracking View | `/admin/activity` | Yes | Yes | `erp.hr_attendance` | Field engineer GPS punches feed into central HR attendance. |
| 53| Team Schedule | `/service/action-plan/team-schedule`| Activity Tracking View | `/admin/activity` | Yes | Yes | `erp.hr_attendance` | Technician field calendar visible to Admin dispatcher. |
| 54| Attendance | `/service/action-plan/attendance` | Attendance & Leave View | `/admin/attendance` | Yes | Yes | `erp.hr_attendance` | Full parity: Service technician clock-ins sync to central HR attendance. |
| 55| Service Reports | `/service/reports` | Executive Dashboard | `/admin/dashboard` | Missing in Admin | N/A | FTFR & MTTR calculations | Expose FTFR (First Time Fix Rate) widget on Executive Dashboard. |
| **HUMAN RESOURCES (14 Workspaces)** |
| 56| HR Dashboard | `/hr` | Executive Dashboard | `/admin/dashboard` | Partial | Yes | HR store vs useErpStore | Add "Headcount & Active Staff" metric card to `/admin/dashboard`. |
| 57| Employee Directory | `/hr/employees` | User Management View | `/admin/users` | Discrepancy | Yes | `erp.hr_employees` vs `erp.users` | **Unify Identity**: Link `erp.users` and `erp.hr_employees` 1-to-1 (`employee_code`). |
| 58| Attendance Register | `/hr/attendance` | Attendance & Leave View | `/admin/attendance` | Yes | Yes | `erp.hr_attendance` | Full parity: Both show biometric punches, late marks, and overtime. |
| 59| Leave Management | `/hr/leave` | Attendance & Leave View | `/admin/attendance` | Yes | Yes | `erp.hr_leave_applications` | Full parity: Leaves approved by HR Manager or Admin reflect immediately in both. |
| 60| Recruitment Pipeline | `/hr/recruitment` | User Management (Hiring tab) | `/admin/users` | Missing in Admin | N/A | ATS candidate pipeline | Add "Open Requisitions & Hiring" widget in Admin HR view. |
| 61| Onboarding Workflows | `/hr/onboarding` | User Management (Provisioning)| `/admin/users` | Partial | N/A | Onboarding checklists | Completing onboarding auto-provisions user account in `erp.users`. |
| 62| Performance Reviews | `/hr/performance` | Sales Performance View | `/admin/sales-performance` | Yes | Yes | `erp.hr_performance_reviews`| Performance reviews linked with sales quota attainment metrics. |
| 63| Payroll Processing | `/hr/payroll` | Approvals View (Payroll tab) | `/admin/approvals` | Missing in Admin | Yes | `erp.hr_payroll_runs` | Add "Payroll Batches Approval" tab under `/admin/approvals`. |
| 64| Contracts & Letters | `/hr/contracts` | Audit Logs (Contracts tab) | `/admin/audit-logs` | Missing in Admin | N/A | `erp.hr_contracts` | Add "Employment Contracts & NDAs" tab under `/admin/audit-logs`. |
| 65| Daily Payments | `/hr/payments` | Field Expenses Settlement | `/admin/expenses` | Yes | Yes | `erp.hr_daily_payments` | Daily contractor/labor wages route to Finance payout queue. |
| 66| HR Expenses | `/hr/expenses` | Field Expenses Settlement | `/admin/expenses` | Yes | Yes | `erp.expense_claims` | Shared queue across Sales, Marketing, Store, and HR. |
| 67| Requests & Grievances | `/hr/requests` | Admin Helpdesk View | `/admin/queries` | Yes | Yes | `erp.hr_employee_requests` | Internal staff requests (transfers, bonafide letters) unified with query engine. |
| 68| Offboarding & Exit | `/hr/offboarding` | User Management View | `/admin/users` | Partial | N/A | Exit clearances | Completing exit clearance automatically sets `erp.users.status = 'suspended'`. |
| 69| HR Settings | `/hr/settings` | Attendance & Leave (Rules) | `/admin/attendance` | Yes | Yes | Holiday calendars & rules | Policy edits by Admin automatically update HR Leave calculator. |

---

## 3. Discrepancies & Cross-Role Conflicts (Unlisted in Initial Report)

### Conflict A: Customer Types Standardization
- **Sales Context**: Customer types are stored as arbitrary strings (`'Tier 1 Dealer'`, `'Industrial OEM'`, `'Commercial Paint Contractor'`, `'Direct Client'`).
- **Service Portal**: Classifies customers as `'Industrial Plant'`, `'Retail Customer'`, `'Government / Institutional'`.
- **Marketing Portal**: Classifies prospects as `'Retail Paint Shop'`, `'Hardware Store'`, `'Civil Contractor'`, `'Interior Designer'`.
- **Database Schema**: `erp.customers.customer_type` is an unconstrained text column.
- **Harmonized Standard for Phase 2**: Standardize to canonical enum:
  - `dealer`: Channel partner / retail paint store.
  - `distributor`: Regional stockist / wholesaler.
  - `contractor`: Commercial painting contractor / civil builder.
  - `oem`: Industrial original equipment manufacturer (e.g. steel fabricators, automotive chassis).
  - `direct_retail`: Individual direct consumer.
  *(Legacy descriptive labels are preserved in a new additive column `custom_type_label`).*

### Conflict B: GST / Tax Computation (Lump Sum vs Intra/Inter-State Split)
- **Sales Representation**: Sales Quotations and Sales Orders compute and display tax as a single lump-sum figure (`totalTax = subtotal * 0.18`).
- **Finance & Statutory Representation**: Tax Invoices must strictly split tax based on the first two digits of the 15-digit GSTIN:
  - **Intra-State Sale** (Customer GSTIN State == Company Billing Entity State): 
    $$\text{CGST} = \text{Taxable Value} \times 9\% \quad \text{and} \quad \text{SGST} = \text{Taxable Value} \times 9\%$$
  - **Inter-State Sale** (Customer GSTIN State != Company Billing Entity State): 
    $$\text{IGST} = \text{Taxable Value} \times 18\%$$
- **Harmonized Standard for Phase 2**:
  A single shared tax utility `calculateGstSplit(taxableAmount, hsnRate, sellerGstin, buyerGstin)` will be used across Sales, Store, and Finance. Sales orders will store explicit `cgst_amount`, `sgst_amount`, and `igst_amount` columns so invoices draft with 100% tax accuracy.

### Conflict C: Inconsistent Field Naming & Keys Across Roles
| Entity | Key in Sales UI | Key in Store UI | Key in Finance UI | Key in Database | Universal Standard Key |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Sales Order Number** | `orderNumber` | `orderNumber` | `soNumber` | `order_number` | `order_number` (`SO-YYYY-XXXXX`) |
| **Quotation Number** | `quoteNumber` | N/A | `quotationNo` | `quote_number` | `quote_number` (`QT-YYYY-XXXXX`) |
| **Invoice Number** | `invoiceNumber`| N/A | `invoiceNumber` | `invoice_number`| `invoice_number` (`INV-YYYY-XXXXX`) |
| **Dispatch Challan** | `deliveryChallan`| `dispatchId` | `waybillNumber` | `dispatch_number`| `dispatch_number` (`DSP-YYYY-XXXXX`) |
| **Batch / Lot** | `batchNumber` | `batchNumber` | `batchNo` | `batch_number` | `batch_number` (`LOT-YYYY-XXXXX`) |
| **Customer ID** | `customerId` | `clientId` | `partyId` | `customer_id` | `customer_id` (`CUS-YYYY-XXXXX`) |
| **Supplier ID** | N/A | `supplierId` | `vendorId` | `supplier_id` | `supplier_id` (`SUP-YYYY-XXXXX`) |
| **Gross Total** | `grandTotal` | `totalAmount` | `totalInvoice` | `total_amount` | `total_amount` (numeric 14,2) |

---

## 4. Local State & Mock-Data Audit (Migration to Real API)

To satisfy the user rule that *"every number on every page comes from live backend data"*, the audit identified the following local state repositories that must be converted to API calls:

| State Repository | File Location | Entities Stored In-Memory | Pages Affected | Migration Plan to Backend API |
| :--- | :--- | :--- | :--- | :--- |
| `SalesContext.jsx` | `src/features/sales/context/SalesContext.jsx` | Quotations, Orders, Customers, Dispatches, Sales Invoices | All 16 Sales pages | Connect to `server/src/routes/sales.ts`. Replace local `useState` with API queries. |
| `useErpStore.ts` | `src/store/useErpStore.ts` | Products, Batches, Inward Receipts, Customers, Sales Orders | Admin, Store Manager, Finance | Replace `SEED_*` initial state with hydration from `/api/products`, `/api/store/*`, `/api/admin/*`. |
| `seed.ts` | `src/mock-data/seed.ts` | 9 Batches, 10 Products, Customers, Warehouses, Users | Referenced by `useErpStore.ts` | Move to standalone dev script `scripts/seed-dev.ts` with guard: `if (process.env.NODE_ENV === 'production') throw Error('Forbidden in production')`. |
| `mockData.js` | `src/features/sales/data/mockData.js` | Historical deals, Rep commission rates, Visits | Sales Dashboard & Reports | Replace with `/api/metrics/sales` and `/api/sales/commissions`. |
| `DemoDataContext.tsx`| `src/features/marketing/context/DemoDataContext.tsx` | Marketing campaigns, Field surveys, Wallet logs | Marketing Workspaces | Already wired to fallback mode; enforce live API when `VITE_API_URL` is configured. |
| `HR Store` | `src/features/hr/store/` | Leaves, Employees, Payroll runs | HR Portal | Already integrated with `/api/hr/*` routes. Enforce API mode globally. |

---

## 5. Metric Dictionary: Booked Sales vs Net Invoiced Revenue

To eliminate contradictory revenue figures across executive dashboards, the following metric formulas are strictly separated:

### Metric A: Booked Sales (Gross Order Intake)
- **Definition**: The total contractual value of sales orders confirmed by customers in a given time period, regardless of whether they have been dispatched, invoiced, or paid.
- **SQL Formula**:
  $$\text{Booked Sales} = \sum \text{so.total\_amount}$$
  *Where*: `so.status IN ('confirmed', 'processing', 'dispatched', 'delivered')` AND `so.deleted_at IS NULL` AND `so.order_date BETWEEN :start AND :end`.
- **Pages displaying Booked Sales**:
  - `/sales/dashboard` ("Monthly Order Booking Achievement")
  - `/sales/reports` ("Sales Rep Target vs Bookings")
  - `/admin/orders` ("Total Sales Order Volume")
  - `/admin/sales-performance` ("Rep Sales Quota Progress")

### Metric B: Net Invoiced Revenue (Statutory Recognized Revenue)
- **Definition**: Statutory B2B sales revenue recognized upon shipment issuance, net of customer credit notes and returns, excluding GST tax liabilities.
- **SQL Formula**:
  $$\text{Net Revenue} = \sum (\text{inv.total\_amount} - \text{inv.tax\_amount}) - \sum (\text{cn.total\_amount} - \text{cn.tax\_amount})$$
  *Where*: `inv.status IN ('issued', 'partially_paid', 'paid')` AND `inv.deleted_at IS NULL` AND `inv.issue_date BETWEEN :start AND :end`.
- **Pages displaying Net Invoiced Revenue**:
  - `/admin/dashboard` ("Executive Operating Revenue")
  - `/finance/dashboard` ("Gross Recognized Sales")
  - `/finance/reports` ("Statutory Profit & Loss - Line 1 Revenue")
  - `/finance/incentives` ("Commissionable Revenue Base")

### Metric C: Cash Collections (Realized Liquidity)
- **Definition**: Actual funds cleared in company bank accounts against invoices.
- **SQL Formula**:
  $$\text{Collections} = \sum \text{rcp.amount} \quad \text{where } \text{rcp.status} = \text{'cleared'}$$
- **Pages displaying Collections**:
  - `/finance/receivables` ("Realized Collections MTD")
  - `/finance/dashboard` ("Cash Inflow")
  - `/admin/customer-credit` ("Receipts Posted")

---

## 6. Real Typography Configuration Audit

The actual configuration files in the repository reveal why previous reports noted discrepancy:

### `src/index.css` (Lines 8–12):
```css
:root {
  --font-sans: 'Chillax', 'Plus Jakarta Sans', 'Satoshi', 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --font-display: 'Chillax', 'Plus Jakarta Sans', 'Satoshi', 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
```

### `tailwind.config.js` (Lines 101–105):
```javascript
fontFamily: {
  sans: ['"Chillax"', '"Plus Jakarta Sans"', 'Satoshi', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
  display: ['"Chillax"', '"Plus Jakarta Sans"', 'Satoshi', 'Inter', 'sans-serif'],
  mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
}
```

### Finding:
`Inter` is imported from Google Fonts, but because `Chillax` and `Plus Jakarta Sans` are prepended in the font family arrays, browsers resolve headings and body text using `Chillax` first. As decided in Decision 5, **Inter will be made the sole primary font in a dedicated follow-up PR**.

---

## 7. Product Expiry & Batch Shelf-Life Audit (Seed Batches)

Inspection of all 9 current batches in `src/mock-data/seed.ts` (as evaluated on 2026-11-20):

| Batch Number | Product SKU | Product Name | Warehouse | Available Qty | Mfg Date | Expiry Date | Days Left | Current Status | Future `track_expiry` Plan |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`B-2607-08`** | `SLT-TGR-020` | TitanGrip PU Sealant Pro | `wh-north-01` | 18 Cartons | 2026-07-01 | 2026-12-15 | **25 Days** | **EXPIRING_IN_90_DAYS** | Preserved read-only; switch allocation to FIFO. |
| `B-2610-01` | `PRM-EPX-500` | UltraCoat Epoxy Primer 500 | `wh-north-01` | 95 Drums | 2026-08-10 | 2027-08-10 | 263 Days | ACTIVE | Preserved read-only; switch allocation to FIFO. |
| `B-2610-02` | `PRM-EPX-500` | UltraCoat Epoxy Primer 500 | `wh-north-01` | 80 Drums | 2026-09-15 | 2027-09-15 | 299 Days | ACTIVE | Preserved read-only; switch allocation to FIFO. |
| `B-2609-12` | `ADH-PBD-100` | PolyBond Industrial Adhesive Plus | `wh-north-01` | 120 Drums | 2026-09-01 | 2027-09-01 | 285 Days | ACTIVE | Preserved read-only; switch allocation to FIFO. |
| `B-2609-44` | `WPF-HSD-050` | HydroShield Slurry Membrane 2K | `wh-north-01` | 340 Buckets | 2026-08-20 | 2027-08-20 | 273 Days | ACTIVE | Preserved read-only; switch allocation to FIFO. |
| `B-2610-88` | `HDN-DCR-025` | DuraCrete Rapid Floor Hardener | `wh-north-01` | 60 Bags | 2026-09-28 | 2027-09-28 | 312 Days | ACTIVE | Preserved read-only; switch allocation to FIFO. |
| `B-2610-W1` | `PRM-EPX-500` | UltraCoat Epoxy Primer 500 | `wh-west-01` | 110 Drums | 2026-10-01 | 2027-10-01 | 315 Days | ACTIVE | Preserved read-only; switch allocation to FIFO. |
| `B-2609-W4` | `WPF-HSD-050` | HydroShield Slurry Membrane 2K | `wh-west-01` | 210 Buckets | 2026-09-10 | 2027-09-10 | 294 Days | ACTIVE | Preserved read-only; switch allocation to FIFO. |
| `B-2609-S1` | `PRM-EPX-500` | UltraCoat Epoxy Primer 500 | `wh-south-01` | 55 Drums | 2026-09-05 | 2027-09-05 | 289 Days | ACTIVE | Preserved read-only; switch allocation to FIFO. |

### Summary of Expiry Audit:
- **Expired Batches**: 0 batches.
- **Expiring within 90 Days**: Exactly **1 batch** (`B-2607-08`, TitanGrip PU Sealant Pro, 18 units, expiring 15 Dec 2026).
- **All other 8 batches**: Expire late in 2027 (> 260 days remaining).
- **Compliance with User Mandate**: When `track_expiry = FALSE` is added, this existing data remains permanently stored in the database and visible in batch detail cards, but will not trigger mandatory FEFO routing for industrial adhesives/coatings.

---

## 8. Phase 2 Implementation Plan: Universal Numbering & Identity

Phase 2 will be executed strictly in dry-run mode until you reply `APPLY`:

1. **Additive Migration (`040_universal_numbering_and_approvals.sql`)**:
   - `erp.document_sequences`: Transaction-safe gapless sequence generator function `erp.next_document_number(p_org_id, p_doc_type, p_financial_year)`.
   - `erp.approval_limits`: Unified configurable approval table seeded with active thresholds (Decision 3).
   - `erp.products`: Additive column `track_expiry BOOLEAN NOT NULL DEFAULT FALSE`.
   - `erp.customers`: Additive column `legacy_ref TEXT`, `is_dealer BOOLEAN NOT NULL DEFAULT FALSE`.
   - `erp.supplier_discrepancy_cases`: New table for shortage/damage tracking (`DISC-`).
   - `erp.supplier_returns`: New table for Return-to-Vendor gate passes (`RTV-`).
   - `erp.customer_refunds`: New table for service & sales customer refunds (`RFD-`).
2. **Universal Document Chain Component (`<DocumentChainPanel />`)**:
   - Reusable component displaying breadcrumb parent/child chain:
     `Lead (LEA-) -> Quotation (QT-) -> Order (SO-) -> Dispatch (DSP-) -> Invoice (INV-) -> Payment (RCP-)`
3. **Idempotency & Maker-Checker Guards**:
   - Enforce row locks (`FOR UPDATE`) and idempotency keys on all creation, approval, and payout actions.
   - Self-approval block: raise exception if `approver_user_id == requester_user_id`.
   - Split-request protection: compute cumulative daily/monthly requests per user against limit.
