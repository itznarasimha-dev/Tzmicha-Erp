# Totally ERP: Cross-Role Operating Flows, System Architecture & Phase 1 Audit Report

> **Document Status**: Phase 1 Audit & Conflict Report (Read-Only Inspection)  
> **Release Target**: Production Enterprise Unification  
> **Applicable Roles**: Executive Administrator (`admin`), Sales (`sales`), Store Keeper / Warehouse Manager (`store_manager`), Field & Digital Marketing (`marketing`), Finance & Accounts (`finance`), Field Service (`service`), Human Resources (`hr`).

---

## 1. System Operating Flows & Cross-Role Lifecycle (Mermaid Diagrams)

### Flow 1: Lead-to-Cash (Marketing $\rightarrow$ Sales $\rightarrow$ Store Keeper $\rightarrow$ Finance)
This sequence governs customer acquisition, commercial negotiation, stock reservation, warehouse fulfillment, tax invoicing, and collection reconciliation.

```mermaid
sequenceDiagram
    autonumber
    actor MKT as Marketing Exec
    actor SAL as Sales Exec
    actor ADM as Sales Mgr / Admin
    actor STO as Store Keeper
    actor FIN as Finance
    actor CUS as Customer

    MKT->>MKT: Captures dealer / project prospect via Field App
    MKT->>SAL: Qualifies & transfers lead (SQL handoff)
    SAL->>SAL: Formulates Quotation (QT-2026-XXXXX)
    alt Discount <= Self-Approval Limit (e.g. 8% Junior, 12% Senior)
        SAL->>SAL: Self-approves Quotation
    else Discount > Self-Approval Limit
        SAL->>ADM: Auto-routes to Approval Engine (Stage: manager/admin)
        ADM->>SAL: Approves discount with audited memo
    end
    SAL->>CUS: Issues formal PDF proposal with pricing & validity
    CUS->>SAL: Confirms purchase & issues Purchase Order
    SAL->>SAL: Converts Quotation into Sales Order (SO-2026-XXXXX)
    SAL->>FIN: Real-time credit limit & overdue balance check
    alt Overdue Invoices > 45 days or Exceeds Credit Limit
        SAL->>ADM: Credit Freeze Triggered -> Requests Admin Credit Override
        ADM->>SAL: Overrides Credit Freeze with mandatory justification
    end
    Note over SAL,STO: Order status -> 'confirmed'. Stock immediately reserved in erp.stock_reservations
    SAL->>STO: SO arrives in Store Keeper "Orders Awaiting Fulfilment" Queue
    STO->>STO: Allocates physical batches/lots & prints barcode pick-list
    STO->>STO: Packs consignment & verifies weights/cartons
    STO->>STO: Enters Transporter, Vehicle No, LR/Docket No & e-Way Bill
    STO->>STO: Clicks "Confirm Outward Dispatch" (Generates DSP-2026-XXXXX)
    Note over STO: Atomic stock deduction: movement_type = 'outward' in erp.stock_movements
    STO->>FIN: Dispatch completion triggers Tax Invoice generation
    FIN->>FIN: Drafts Tax Invoice (INV-2026-XXXXX) with CGST+SGST / IGST
    FIN->>CUS: Delivers Tax Invoice & e-Way Bill
    CUS->>FIN: Remits payment via NEFT / RTGS / Cheque
    FIN->>FIN: Records Payment Voucher (RCP-2026-XXXXX) & updates AR Ledger
    Note over FIN: Double-entry: Debit Bank Account (1020), Credit Accounts Receivable (1050)
```

---

### Flow 2: Procure-to-Pay & Discrepancy Flow (Finance/Admin $\rightarrow$ Store $\rightarrow$ Discrepancy Claim $\rightarrow$ Finance $\rightarrow$ Supplier)
This sequence governs raw material and finished goods purchasing, gate receiving, lab QC, shortage/damage tracking, supplier debit notes, and 3-way matching.

```mermaid
sequenceDiagram
    autonumber
    actor FIN as Finance / Admin
    actor SUP as Supplier
    actor STO as Store Keeper
    actor QC as QC Chemist / Inspector
    actor ADM as Executive Admin

    FIN->>FIN: Generates Purchase Order (PO-2026-XXXXX)
    alt PO Total > Approval Limit (₹5,00,000)
        FIN->>ADM: Dual Executive Sign-off required
        ADM->>FIN: Approves high-value PO
    end
    FIN->>SUP: Issues PO to Supplier
    SUP->>STO: Shipment arrives at warehouse gate
    STO->>STO: Gate entry (Vehicle No, Transporter, Supplier Invoice No)
    STO->>STO: Unloads & counts physical packages (Records Received Qty)
    STO->>QC: Sends sample lots to Quality Control inspection
    QC->>STO: QC Release: records Accepted Qty, Damaged Qty, Rejected Qty
    STO->>STO: Generates Goods Receipt Note (GRN-2026-XXXXX)
    Note over STO: Accepted Qty moves to sellable inventory. Damaged/Rejected moves to Quarantine
    alt Shortage or Damage Detected (Received != Ordered or Damaged > 0)
        STO->>STO: Automatically opens Discrepancy Case (DISC-2026-XXXXX)
        STO->>FIN: Discrepancy Case alerts Procurement, Finance & Admin
        FIN->>SUP: Formal Notice sent with unloading photos & inspection report
        alt Resolution A: Supplier Sends Replacement
            SUP->>STO: Replacement delivery arrives -> Store receives under same case
        else Resolution B: Return-to-Vendor (RTV)
            STO->>SUP: Generates Gate Pass & Return Challan (RTV-2026-XXXXX)
            FIN->>SUP: Issues Debit Note (DRN-2026-XXXXX)
        else Resolution C: Supplier Issues Credit Note
            SUP->>FIN: Issues Credit Note (CRN) reducing vendor balance
        else Resolution D: Scrap / Write-Off
            FIN->>ADM: Write-off approval request (> ₹10,000 threshold)
            ADM->>FIN: Authorizes write-off to Scrap Loss Expense (5040)
        end
    end
    SUP->>FIN: Submits Vendor Tax Invoice
    FIN->>FIN: 3-Way Match check (PO vs GRN vs Vendor Bill)
    Note over FIN: Verification enforces: Billed Qty <= GRN Accepted Qty (Discrepancy amount held)
    FIN->>FIN: Approves bill for payment (Voucher VBL-2026-XXXXX)
    FIN->>SUP: Disburses payment (Bank Transfer / RTGS)
```

---

### Flow 3: Field Service, Warranty & Spare Parts Requisition (Customer $\rightarrow$ Service $\rightarrow$ Store $\rightarrow$ Finance)
This sequence governs equipment breakdowns, warranty verification, technician assignment, store spare parts consumption, and customer billing.

```mermaid
sequenceDiagram
    autonumber
    actor CUS as Customer
    actor SVC as Service Coordinator
    actor ENG as Service Engineer
    actor STO as Store Keeper
    actor FIN as Finance

    CUS->>SVC: Reports equipment breakdown (e.g. Paint Dispenser pump failure)
    SVC->>SVC: Creates Service Ticket (SR-2026-XXXXX)
    SVC->>SVC: Checks Machine Serial No in Installed Base (Warranty / AMC / Billable)
    SVC->>ENG: Assigns field engineer & schedules appointment
    ENG->>CUS: Arrives on site, performs diagnostic checklist
    alt Replacement Spare Parts Required
        ENG->>STO: Raises Spare Parts Requisition (SPR-2026-XXXXX)
        STO->>STO: Verifies on-hand parts stock (seals, motor valves, nozzles)
        STO->>STO: Issues parts: movement_type = 'outward', ref_doc = SPR-2026-XXXXX
        STO->>ENG: Delivers parts to engineer
        Note over STO,ENG: Inventory decremented. Cost tagged to Service Ticket
    end
    ENG->>CUS: Installs parts, tests equipment & captures digital signature
    ENG->>SVC: Submits Job Sheet & resolution report
    alt Ticket is Under Warranty or Active AMC
        SVC->>SVC: Closes ticket with zero customer charge (Cost booked to Warranty Expense)
    else Ticket is Billable (Out of Warranty)
        SVC->>FIN: Submits billable job (Labor hours + Parts consumed + Travel)
        FIN->>CUS: Issues Service Tax Invoice (SINV-2026-XXXXX)
        CUS->>FIN: Pays service invoice
    end
```

---

### Flow 4: HR Employee Lifecycle & Payroll Disbursement (HR $\rightarrow$ Finance $\rightarrow$ General Ledger)
This sequence governs attendance aggregation, payroll preparation, multi-tier financial approval, and salary bank transfer.

```mermaid
sequenceDiagram
    autonumber
    actor EMP as Employee
    actor HR as HR Specialist / Manager
    actor FIN as Finance Manager
    actor ADM as Executive Admin
    actor BNK as Corporate Bank

    EMP->>HR: Biometric fingerprint clock / Mobile GPS check-in logged daily
    HR->>HR: Monthly Attendance Register closed (Present, Late, Leaves, LOP Days)
    HR->>HR: Runs Payroll Calculator for Month (Basic + HRA + Special - PF - ESI - TDS - LOP)
    HR->>HR: Generates Payroll Run Batch (PAY-2026-MM)
    HR->>FIN: Submits Payroll Run Batch for Financial Authorization
    alt Total Payroll > Sanctioned Budget or Variance > 5%
        FIN->>ADM: Routes to Executive Admin for authorization
        ADM->>FIN: Approves Payroll Run
    end
    FIN->>FIN: Signs off with Step-Up Re-Authentication (Password / MFA OTP)
    FIN->>BNK: Transmits batch payment instruction (Corporate NetBanking NACH/RTGS)
    BNK->>EMP: Credits individual employee bank accounts
    FIN->>FIN: Posts Journal Entry to General Ledger:
    Note over FIN: Debit Salary Expense (6010), Credit TDS Payable (2030), Credit PF Payable (2040), Credit Bank (1020)
    HR->>EMP: Releases encrypted PDF Salary Slips to employee portal
```

---

## 2. Comprehensive Conflict List & Strategic Decisions Required

The following 5 fundamental architectural and operational conflicts have been discovered during inspection. Specific decisions are required from the business sponsor before Phase 2 implementation.

### Conflict 1: Role Count, Naming & Orphaned "Manager" Role
- **Existing Code State**:
  - `src/types/index.ts`: defines 8 roles: `'admin' | 'manager' | 'sales' | 'marketing' | 'store_manager' | 'finance' | 'service' | 'hr'`.
  - `src/App.tsx`: `RoleGuard` only permits 7 roles: `['admin', 'sales', 'store_manager', 'marketing', 'finance', 'service', 'hr']`.
  - `src/features/manager/ManagerDashboard.tsx`: Orphaned component (30 KB), never routed, never linked in navigation.
  - Sub-roles exist within departmental modules (e.g. `sales_manager` in Sales, `store_manager` in Store, Tier 1 `manager` in Marketing, `manager` in Service).
- **Options**:
  - **Option A (Recommended)**: Formalize **7 Core Enterprise Roles**: `admin`, `sales`, `store_manager`, `marketing`, `finance`, `service`, `hr`. Deprecate the generic `'manager'` role code and retire `src/features/manager/ManagerDashboard.tsx`. Departmental managerial authority is handled via departmental sub-roles (`sub_role: 'manager'`) and permission tiers (Tier 1).
  - **Option B**: Maintain 8 roles by converting `'manager'` into a cross-departmental "General Operations Manager" who has read-only oversight across Sales, Store, Marketing, and Service, but below Executive Admin.
- **Decision Needed from Sponsor**: Approve Option A (7 roles) or Option B (8 roles).

---

### Conflict 2: Discount Approval Tiers (5/8/12 vs 8/12/15/20)
- **Existing Code State**:
  - Early prototype specs mentioned 3 tiers: Junior (5%), Senior (8%), Manager (12%).
  - Active frontend and SalesContext (`src/features/sales/context/SalesContext.jsx`, `SalesDiscountMatrix.tsx`) implement 4 tiers:
    - Junior Sales Executive: Up to **8%** self-approved
    - Senior Sales Executive: Up to **12%** self-approved
    - Sales Coordinator: Up to **15%** self-approved
    - Sales Manager: Up to **20%** self-approved
    - Executive Admin: **> 20%** or orders breaching minimum floor price (negative gross margin)
- **Evaluation**:
  - In industrial chemical and protective coatings manufacturing, standard dealer gross margins range from 28% to 35%. A 5% maximum limit for juniors is too restrictive for standard dealer trade discounts (which commonly average 8–10%).
- **Options**:
  - **Option A (Recommended)**: Adopt the **8% / 12% / 15% / 20% / >20%** matrix. It reflects real-world B2B distribution margins and matches the active SalesContext and SalesDiscountMatrix implementations.
  - **Option B**: Revert to the conservative **5% / 8% / 12% / >12%** structure.
- **Decision Needed from Sponsor**: Choose Option A (8/12/15/20) or Option B (5/8/12).

---

### Conflict 3: Unified Approval Limits Table (`erp.approval_limits`)
- **Existing Code State**:
  - `030_approvals.sql` only handles HR and Marketing approvals.
  - Sales discounts, PO thresholds, credit limit breaches, refunds, and write-offs have hardcoded rules or scattered logic.
- **Proposed Architecture**:
  - Create a single database-backed configuration table: `erp.approval_limits` to eliminate hardcoded thresholds:
```sql
CREATE TABLE IF NOT EXISTS erp.approval_limits (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              UUID NOT NULL REFERENCES erp.organizations(id) ON DELETE CASCADE,
  entity_type         TEXT NOT NULL, -- 'discount', 'credit_override', 'purchase_order', 'expense_claim', 'customer_refund', 'stock_adjustment', 'scrap_writeoff'
  tier_code           TEXT NOT NULL, -- 'junior', 'senior', 'coordinator', 'manager', 'admin'
  threshold_amount    NUMERIC(14,2), -- Financial limit in base currency (e.g. 500000.00 for PO)
  threshold_percent   NUMERIC(5,2),  -- Percentage limit (e.g. 20.00 for discount)
  requires_dual_sign  BOOLEAN NOT NULL DEFAULT FALSE,
  requires_mfa        BOOLEAN NOT NULL DEFAULT FALSE,
  requires_step_up    BOOLEAN NOT NULL DEFAULT FALSE,
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, entity_type, tier_code)
);
```
- **Proposed Standard Defaults**:
  1. *Sales Discount*: Junior (8%), Senior (12%), Coordinator (15%), Manager (20%), Admin (>20%).
  2. *Credit Limit Override*: Any order exceeding customer approved credit limit requires Sales Manager + Admin approval.
  3. *Purchase Orders*: POs $\le$ ₹5,00,000 approved by Finance Manager; POs $>$ ₹5,00,000 require Executive Admin dual sign-off.
  4. *Staff Expenses*: Claims $\le$ ₹25,000 approved by Department Head; Claims $>$ ₹25,000 require Admin sign-off.
  5. *Customer Refunds*: Refunds $\le$ ₹50,000 approved by Finance Manager; Refunds $>$ ₹50,000 require Admin sign-off.
  6. *Stock Adjustments*: Discrepancies $\le$ ₹20,000 approved by Store Manager; $>$ ₹20,000 requires Admin sign-off.
  7. *Scrap / Damage Write-off*: Loss $\le$ ₹10,000 approved by Store Manager; $>$ ₹10,000 requires Admin sign-off.
- **Decision Needed from Sponsor**: Confirm approval limit defaults and approval of the `erp.approval_limits` table design.

---

### Conflict 4: Product Expiry Handling (`track_expiry` Flag & Existing Data)
- **Existing Code State**:
  - The ERP currently contains industrial products (Epoxy Primers, Adhesives, PU Enamels, Thinners) under `src/mock-data/seed.ts` and `erp.products`.
  - In `SEED_BATCHES`, batches have `manufacturingDate` and `expiryDate` (e.g. `2026-08-10` to `2027-08-10`) because coatings have shelf-life limitations.
  - Requirement: Expiry date, shelf-life alerts, FEFO picking, and clearance discounts must apply **ONLY** when `track_expiry = TRUE` (designated strictly for food categories). For non-food, expiry must be hidden, omitted from GRN receiving, and picking must follow FIFO.
- **Audit of Current Seed Products**:
  | SKU | Product Name | Category | Current Expiry Status | Future `track_expiry` Setting |
  | :--- | :--- | :--- | :--- | :--- |
  | `PRM-EPX-500` | UltraCoat Epoxy Primer 500 | Industrial Primers & Coatings | Has batch expiry in seed | **FALSE** (Industrial - Switch to FIFO) |
  | `ADH-PBD-100` | PolyBond Industrial Adhesive Plus | Polymers & Adhesives | Has batch expiry in seed | **FALSE** (Industrial - Switch to FIFO) |
  | `TOP-PU-200` | DuraGloss PU Topcoat High Gloss | Topcoats & Finishes | Has batch expiry in seed | **FALSE** (Industrial - Switch to FIFO) |
  | `THN-SLV-50` | SolvSafe Epoxy Thinner Fast Dry | Solvents & Thinners | Has batch expiry in seed | **FALSE** (Industrial - Switch to FIFO) |
  | *(Future)* | Food Grade Starch / Additives | Food & Beverages | None currently seeded | **TRUE** (Food - Enforce FEFO) |
- **Migration Strategy**:
  - Add additive column `ALTER TABLE erp.products ADD COLUMN IF NOT EXISTS track_expiry BOOLEAN NOT NULL DEFAULT FALSE;`.
  - Existing batch `expiryDate` values are preserved in database columns without data loss, but UI forms and picking logic will conditionally render expiry fields only when `product.track_expiry === true`.
- **Decision Needed from Sponsor**: Confirm that industrial coatings/solvents will have `track_expiry = FALSE` (FIFO allocation), leaving `track_expiry = TRUE` (FEFO) exclusively for designated food items.

---

### Conflict 5: Typography Standard (Inter vs Chillax / Plus Jakarta Sans)
- **Existing Code State**:
  - The previous specification artifact referenced `Chillax` and `Plus Jakarta Sans`.
  - The user's prompt specifically notes: *"confirm the font with me; the spec lists Chillax/Plus Jakarta while we agreed on Inter"*.
  - `src/index.css` and `tailwind.config.js` currently define:
    `fontFamily: { sans: ['"Chillax"', '"Plus Jakarta Sans"', 'Satoshi', 'Inter', 'system-ui', 'sans-serif'] }`.
- **Options**:
  - **Option A (User Mandated)**: Standardize font stack to **Inter** globally (`fontFamily: { sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'] }`). Clean, highly readable, standard enterprise fintech UI font.
  - **Option B**: Maintain current multi-font hierarchy (Chillax for headings, Inter / Plus Jakarta Sans for data tables).
- **Recommendation**: Switch to **Inter** globally as agreed with the user.
- **Decision Needed from Sponsor**: Confirm standardization to Inter.

---

## 3. Comprehensive Page-by-Page Audit Matrix

This matrix maps every functional page across the 6 specialized roles (Sales, Store, Marketing, Finance, Service, HR) against the Executive Admin oversight portal. It audits whether Admin oversight exists, whether columns and KPI formulas match, identifies data source mismatches, and specifies the required remediation.

### A. Sales Role (16 Pages)
| # | Sales Role Page & Route | Admin Oversight Page & Route | Columns Match? | KPI Formula Match? | Data Source Audit | Required Fix / Alignment |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Dashboard (`/sales/dashboard`) | Executive Dashboard (`/admin/dashboard`) | Partial | Discrepancy | Sales uses local SalesContext; Admin uses useErpStore. | Bind both to shared metric service `/api/metrics/sales`. |
| 2 | Products & Stock (`/sales/products`) | Product Master (`/admin/products`) & Stock (`/admin/stock`) | No (Sales hides cost) | Yes | Same DB (`erp.products`, `erp.product_batches`). | Correct by design: Sales role must never see `actualCost` or `actualLandedCost`. |
| 3 | Customers (`/sales/customers`) | Customers Directory (`/admin/customers`) | Yes | Yes | `erp.customers`. | Expose multi-region filter on Admin view; rep-scoped on Sales. |
| 4 | Leads (`/sales/leads`) | Field Marketing (`/admin/field-marketing`) | Partial | Yes | `erp.marketing_leads`. | Unify lead stage columns and qualification history across both. |
| 5 | Quotations (`/sales/quotations`) | Quotations Mgmt (`/admin/quotations`) | Yes | Yes | `erp.quotations`. | Admin view adds "Assigned Rep" and "Approval Chain" columns. |
| 6 | Sales Orders (`/sales/orders`) | Admin Orders (`/admin/orders`) | Yes | Yes | `erp.sales_orders`. | Admin view adds global region/branch filters; Sales is territory-scoped. |
| 7 | Sales Pipeline (`/sales/pipeline`) | Executive Dashboard (`/admin/dashboard`) | Missing in Admin | Discrepancy | SalesContext kanban state. | Add Kanban Pipeline drill-down tab to Admin Sales view. |
| 8 | Dispatch (`/sales/dispatch`) | Missing dedicated Admin page | Missing in Admin | N/A | Subsumed under Store Dispatches. | Add "Customer Dispatches" tab under `/admin/orders`. |
| 9 | Invoices (`/sales/invoices`) | Admin Invoices (`/admin/invoices`) | Yes | Yes | `erp.invoices`. | Sales hides GL journal links; Admin shows full audit and payment trail. |
| 10| Returns / RMA (`/sales/returns`) | Missing dedicated Admin page | Missing in Admin | N/A | Local context RMA list. | Add "Returns & RMA" audit tab under `/admin/orders`. |
| 11| Targets & Reports (`/sales/reports`)| Targets Mgmt (`/admin/targets`) & Performance (`/admin/sales-performance`) | Partial | Discrepancy | Sales targets vs historical closed orders. | Standardize KPI formula: Target achievement = `(Sum of Paid Invoices in Month / Target) * 100`. |
| 12| Team Schedule (`/sales/team-schedule`)| Missing Admin schedule page | Missing in Admin | N/A | Sales calendar visits. | Add Schedule Oversight tab in `/admin/activity`. |
| 13| Attendance (`/sales/attendance`) | Attendance & Leave (`/admin/attendance`) | Yes | Yes | `erp.hr_attendance`. | Sales shows personal punches; Admin shows team overview with manual regularize. |
| 14| Work Updates (`/sales/work-updates`) | Activity Tracking (`/admin/activity`) | Yes | Yes | `erp.user_activity_logs`. | Admin has company-wide filter; Sales sees own team entries. |
| 15| Expenses (`/sales/expenses`) | Expenses Settlement (`/admin/expenses`) | Yes | Yes | `erp.expense_claims`. | Sales rep submits; Admin/Finance approves and initiates payout. |
| 16| Queries & Chat (`/sales/queries`) | Admin Helpdesk (`/admin/queries`) | Yes | Yes | `erp.role_queries`. | Both bind to shared ticket/chat thread engine. |

---

### B. Store Keeper Role (8 Workspaces)
| # | Store Keeper Workspace & Route | Admin Oversight Page & Route | Columns Match? | KPI Formula Match? | Data Source Audit | Required Fix / Alignment |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Overview Command (`/store-manager/overview`)| Admin Stock (`/admin/stock`) | Partial | Yes | Store scoped to warehouse; Admin global. | Add "Warehouse Control Tower" summary card row on `/admin/stock`. |
| 2 | Receiving Centre (`/store-manager/receiving`) | Inward Receipts (`/admin/inward-receipts`) | Yes | Yes | `erp.inward_receipts`, `erp.product_batches`. | Admin view adds supplier rating and purchase order variance check. |
| 3 | Inventory (`/store-manager/inventory`) | Admin Stock (`/admin/stock`) | Yes | Yes | `erp.stock_movements`, `erp.product_batches`. | Store displays physical locations (Aisle/Rack/Bin); Admin displays total valuation. |
| 4 | Production BOM (`/store-manager/production-materials`)| Missing dedicated Admin page | Missing in Admin | N/A | Store BOM staging state. | Add "Production Materials & BOM" tab to `/admin/stock`. |
| 5 | Finished Goods & QC (`/store-manager/finished-goods`)| Missing dedicated Admin page | Missing in Admin | N/A | Store QC holds. | Add "Quality Control & Quarantined Stock" audit tab to `/admin/stock`. |
| 6 | Transfers (`/store-manager/transfers`) | Transfers & Audits (`/admin/transfers-audits`) | Yes | Yes | `erp.stock_transfers`. | Store creates & receives; Admin investigates in-transit transit-loss variances. |
| 7 | Fulfilment (`/store-manager/sales-fulfilment`)| Admin Orders (`/admin/orders`) | Partial | Yes | `erp.customer_dispatches`. | Add dedicated "Warehouse Fulfilment Queue" tab in `/admin/orders`. |
| 8 | Tasks & Reports (`/store-manager/tasks`) | Activity Tracking (`/admin/activity`) | Yes | Yes | `erp.user_activity_logs`. | Admin aggregates operational handoffs across all warehouses. |

---

### C. Field & Digital Marketing Role (6 Workspaces)
| # | Marketing Workspace & Route | Admin Oversight Page & Route | Columns Match? | KPI Formula Match? | Data Source Audit | Required Fix / Alignment |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Marketing Dashboard (`/marketing/dashboard`)| Field Marketing (`/admin/field-marketing`) | Partial | Discrepancy | MarketingContext vs useErpStore. | Align MQL-to-SQL conversion formula to share identical query logic. |
| 2 | Field Visits (`/marketing/visits`) | Field Marketing (`/admin/field-marketing`) | Yes | Yes | `erp.mkt_field_visits`. | Admin view adds GPS map check-in visualization. |
| 3 | Dealer Directory (`/marketing/dealers`) | Customers Directory (`/admin/customers`) | Discrepancy | N/A | Marketing dealer table vs `erp.customers`. | Unify identity: Onboarded dealers must reside in `erp.customers` with `is_dealer = true`. |
| 4 | Market Surveys (`/marketing/surveys`) | Field Marketing (`/admin/field-marketing`) | Yes | Yes | `erp.mkt_surveys`. | Admin view displays competitor pricing charts extracted from surveys. |
| 5 | Marketing Wallet (`/marketing/wallet`) | Field Expenses (`/admin/expenses`) | Yes | Yes | `erp.wallet_transactions`, `erp.expense_claims`. | Marketing logs TA/DA; Admin/Finance approves batch reimbursement. |
| 6 | Marketing Targets (`/marketing/targets`) | Targets Mgmt (`/admin/targets`) | Yes | Yes | `erp.marketing_targets`. | Admin sets quarterly dealer onboarding and lead volume targets. |

---

### D. Finance & Accounts Role (12 Workspaces)
| # | Finance View & Route | Admin Oversight Page & Route | Columns Match? | KPI Formula Match? | Data Source Audit | Required Fix / Alignment |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Dashboard (`/finance/dashboard`) | Executive Dashboard (`/admin/dashboard`) | Partial | Discrepancy | Finance has GL cashflow; Admin has gross order sums. | Define KPI standard: Revenue = invoiced sales less credit notes; Cashflow = bank reconciliations. |
| 2 | Company Profiles (`/finance/companies`)| Organizations (`/admin/organizations`) | Yes | Yes | `erp.company_profiles`, `erp.organizations`. | Finance configures bank accounts & GSTINs; Admin manages SaaS tenant plans. |
| 3 | Receivables (`/finance/receivables`) | Customer Credit (`/admin/customer-credit`) & Invoices (`/admin/invoices`) | Yes | Yes | `erp.invoices`, `erp.customer_payments`. | Aging buckets (0-30, 31-60, 61-90, 90+) must use identical calculation rules. |
| 4 | Payables (`/finance/payables`) | Admin Suppliers (`/admin/suppliers`) | Yes | Yes | `erp.suppliers`, `erp.supplier_bills`. | 3-way matching view (PO vs GRN vs Bill) surfaced on both pages. |
| 5 | Invoices (`/finance/invoices`) | Admin Invoices (`/admin/invoices`) | Yes | Yes | `erp.invoices`. | Perfect parity: Both support e-Invoice IRN status, PDF generation, and cancellation. |
| 6 | Refunds & Claims (`/finance/refunds`) | Missing dedicated Admin page | Missing in Admin | N/A | Finance claims table. | Add "Customer Refunds & Service Claims" queue to `/admin/approvals`. |
| 7 | Payroll (`/finance/payroll`) | Attendance & Leave (`/admin/attendance`) | Partial (No salary in Admin) | Yes | `erp.hr_payroll_runs`. | Restrict gross salary figures to Finance and Admin only; sync attendance days. |
| 8 | Incentives (`/finance/incentives`) | Sales Performance (`/admin/sales-performance`) | Yes | Yes | `erp.sales_commissions`. | Commission formula: calculated strictly on collected payments, never unbilled bookings. |
| 9 | Employee Expenses (`/finance/expenses`) | Field Expenses (`/admin/expenses`) | Yes | Yes | `erp.expense_claims`. | Both share identical payout approval and disbursement queue. |
| 10| Delivery Costs (`/finance/delivery-costs`)| Missing dedicated Admin page | Missing in Admin | N/A | Transporter freight bills. | Add "Freight & Logistics Cost Audit" tab under `/admin/transfers-audits`. |
| 11| Budget Requests (`/finance/budget-requests`)| Approvals (`/admin/approvals`) | Yes | Yes | `erp.approval_requests`. | Budgets > ₹1,00,000 route to Admin approval. |
| 12| General Ledger & Reports (`/finance/general-ledger`, `/finance/reports`) | Audit Logs (`/admin/audit-logs`) | Missing GL in Admin | N/A | `erp.general_ledger_entries`. | Add high-level P&L and Balance Sheet summary tab to `/admin/dashboard`. |

---

### E. Field Technical Service Role (13 Pages)
| # | Service Page & Route | Admin Oversight Page & Route | Columns Match? | KPI Formula Match? | Data Source Audit | Required Fix / Alignment |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Dashboard (`/service/dashboard`) | Missing Service Dashboard in Admin | Missing in Admin | N/A | Local service context. | Add Service KPI card row to `/admin/dashboard` (Open Tickets, Breached SLAs). |
| 2 | Service Requests (`/service/service-requests`)| Missing dedicated Admin page | Missing in Admin | N/A | `erp.service_requests`. | Add "Service Tickets & Maintenance" tab to `/admin/activity`. |
| 3 | Work Assignment (`/service/work-assignment`)| Missing in Admin | Missing in Admin | N/A | Dispatcher calendar. | Expose technician workload view to Admin. |
| 4 | Service Execution (`/service/service-execution`)| Missing in Admin | Missing in Admin | N/A | Mobile job checklist. | Retain on mobile/technician portal only. |
| 5 | Spare Parts (`/service/spare-parts`) | Stock Overview (`/admin/stock`) | Partial | Yes | `erp.service_spare_parts_requests`.| Add "Service Spare Parts Issued" tab under `/admin/stock`. |
| 6 | Warranty & AMC (`/service/warranty-amc`)| Missing in Admin | Missing in Admin | N/A | `erp.customer_warranties`. | Add "Warranty & AMC Contracts" tab under `/admin/customer-credit`. |
| 7 | Service Billing (`/service/service-billing`)| Admin Invoices (`/admin/invoices`) | Yes | Yes | `erp.invoices`. | Service invoices carry `invoice_type = 'service'` and link to ticket ID. |
| 8 | Service History (`/service/service-history`)| Missing in Admin | Missing in Admin | N/A | Machine serial history. | Add "Customer Machinery Installed Base" tab to `/admin/customers`. |
| 9 | Customers (`/service/customers`) | Customers Directory (`/admin/customers`) | Yes | Yes | `erp.customers`. | Link customer's machines, open tickets, and warranty status in customer modal. |
| 10| Action Plan (`/service/action-plan/*`)| Attendance & Leave (`/admin/attendance`) | Yes | Yes | `erp.hr_attendance`. | Field engineer GPS punches feed into central HR attendance. |
| 11| Reports (`/service/reports`) | Missing in Admin | Missing in Admin | N/A | FTFR & MTTR calculations. | Expose FTFR (First Time Fix Rate) widget on Executive Dashboard. |

---

### F. Human Resources Role (16 Workspaces)
| # | HR Workspace & Route | Admin Oversight Page & Route | Columns Match? | KPI Formula Match? | Data Source Audit | Required Fix / Alignment |
| :- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | HR Dashboard (`/hr`) | Executive Dashboard (`/admin/dashboard`) | Partial | Yes | Headcount, attendance, active recruiting. | Add "Headcount & Active Staff" metric card to `/admin/dashboard`. |
| 2 | Employees (`/hr/employees`) | User Management (`/admin/users`) | Discrepancy | Yes | `erp.hr_employees` vs `erp.users`. | **Unify Identity**: Link `erp.users` and `erp.hr_employees` 1-to-1 (shared UUID/code). |
| 3 | Attendance (`/hr/attendance`) | Attendance & Leave (`/admin/attendance`) | Yes | Yes | `erp.hr_attendance`. | Full parity: Both show biometric punches, late marks, and overtime. |
| 4 | Leave (`/hr/leave`) | Attendance & Leave (`/admin/attendance`) | Yes | Yes | `erp.hr_leave_applications`.| Full parity: Leaves approved by HR Manager or Admin reflect immediately in both. |
| 5 | Recruitment (`/hr/recruitment`) | Missing in Admin | Missing in Admin | N/A | ATS candidate pipeline. | Add "Open Requisitions & Hiring" widget in Admin HR view. |
| 6 | Onboarding (`/hr/onboarding`) | User Management (`/admin/users`) | Partial | N/A | Onboarding checklists. | When onboarding finishes, auto-provision user account in `erp.users`. |
| 7 | Performance (`/hr/performance`) | Sales Performance (`/admin/sales-performance`) | Yes | Yes | `erp.hr_performance_reviews`.| Performance reviews linked with sales quota attainment metrics. |
| 8 | Payroll (`/hr/payroll`) | Missing direct salary view in Admin | Missing in Admin | Yes | `erp.hr_payroll_runs`. | Add "Payroll Batches Approval" tab under `/admin/approvals`. |
| 9 | Contracts (`/hr/contracts`) | Missing in Admin | Missing in Admin | N/A | `erp.hr_contracts`. | Add "Employment Contracts & NDAs" tab under `/admin/audit-logs`. |
| 10| Daily Payments (`/hr/payments`) | Expenses Settlement (`/admin/expenses`) | Yes | Yes | `erp.hr_daily_payments`. | Daily contractor/labor wages route to Finance payout queue. |
| 11| HR Expenses (`/hr/expenses`) | Expenses Settlement (`/admin/expenses`) | Yes | Yes | `erp.expense_claims`. | Shared queue across Sales, Marketing, Store, and HR. |
| 12| Requests (`/hr/requests`) | Helpdesk (`/admin/queries`) | Yes | Yes | `erp.hr_employee_requests`. | Internal staff requests (transfers, bonafide letters) unified with query engine. |
| 13| Offboarding (`/hr/offboarding`) | User Management (`/admin/users`) | Partial | N/A | Exit clearances. | Completing exit clearance automatically sets `erp.users.status = 'suspended'`. |
| 14| Reports (`/hr/reports`) | Missing in Admin | Missing in Admin | N/A | Attrition, gender diversity, leave usage. | Expose HR analytics to Admin. |
| 15| Settings (`/hr/settings`) | Attendance & Leave (`/admin/attendance`) | Yes | Yes | Holiday calendars & leave rules. | Policy edits by Admin automatically update HR Leave calculator. |

---

## 4. Next Phase Action Plan (Awaiting Decisions)

Upon receipt of decisions on the 5 conflict items above, Phase 2 will execute the **One Identity For Everything** architecture:
1. Universal numbering service (`CUS-`, `SUP-`, `SKU`, `EMP-`, `WH-`, `LOT-`, `QT-`, `SO-`, `DSP-`, `INV-`, `RCP-`, `CRN-`, `PO-`, `GRN-`, `DISC-`, `DRN-`, `RTV-`, `TRF-`, `ADJ-`, `SR-`, `SPR-`, `EXP-`, `PAY-`).
2. Additive database migration with pre-flight dry run backup and row counts.
3. Universal Document Chain tracker component (`<DocumentChainPanel />`).
