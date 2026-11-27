# Store Keeper & Cross-Role Architecture Audit

**Target Codebase**: Codebase B (`c:\Users\HP\OneDrive\Desktop\ERP System`, repo `tzmichasureshmd-bit/ERP`)  
**Active Working Branch**: `feat/cross-role-operating-flow`  
**Database Guard Allowlist**: `rajvoyfumzdkuqmrnjig` (Host: `aws-0-ap-south-1.pooler.supabase.com`)  
**Codebase A Protection**: `gowhmdwzixxypjlkadeh` strictly blocked and off-limits.  
**Backup Location**: `C:\Users\HP\mumbai_db_backups\mumbai_backup_rajvoyfumzdkuqmrnjig_2026-11-23T09-03-24-116Z.json`  

---

## 1. Audit of Store Keeper (Store Manager) Module

| Page / Workspace | UI Elements & Modals | Current Data Source | Backend Table / Route | Operational Status | Required Enhancements |
|---|---|---|---|---|---|
| **Regional Overview Command** (`/store-manager/overview`) | Valuation KPI cards, Action Cards (Arrivals, Pending Inspection, Ready for Dispatch, Expiring Soon), Activity feed | Live ERP Store / Backend API | `erp.stock_movements`, `erp.inward_receipts`, `erp.batches` | Functional | Enforce strict region-scoping; remove all pricing/valuation from Store Keeper view. |
| **Dock Inward & Inspection (4 Tabs)** (`/store-manager/inward-receipts`) | 4 Tabs: GRN Master, Supplier Damage Approval Desk, Shortage Log, Freight Transit Incidents; Photo upload modal; Admin ruling executor | Live Store / Regional receipts | `erp.inward_receipts`, `erp.receiving_discrepancies`, `erp.transit_incidents` | Functional | Connect Admin damage decision split (e.g. hold 20, return 30) to Store Keeper task execution; hide PO unit prices. |
| **Suppliers & Incoming POs** (`/store-manager/suppliers-pos`) | Supplier directory, Incoming PO register, 1-click "Create GRN / Dock Receive" modal | Live Store / PO collection | `erp.purchase_orders`, `erp.suppliers` | Functional | Redact unit prices and supplier bank accounts; show Supplier ID and Purchase Order ID explicitly in table columns. |
| **Customer Returns Receiving Desk** (`/store-manager/customer-returns`) | Returns table, Inspection modal, 1-click "Restock to Regional Store" / "Mark as Scrap" | Live Store / Customer returns | `erp.customer_returns`, `erp.stock_movements` | Functional | Connect Service engineer identifier (`serviceEngineerId`, `serviceEngineerName`); gate Finance refund until store receipt confirmation. |
| **Regional Stock & Categories** (`/store-manager/inventory`) | Stock lots table, Category filter (Food & Agro, Electronics, Resins, Packaging), Stock adjustment modal | Live Store / Batch records | `erp.batches`, `erp.products`, `erp.stock_adjustments` | Functional | Implement FEFO for Food & Agro; serial/warranty tracking for Electronics; hazard classes for Resins. |
| **Inter-Region Transfers** (`/store-manager/transfers`) | Transfer queue, Dispatch Inter-Region modal, Transit tracker | Live Store / Stock transfers | `erp.stock_transfers`, `erp.stock_movements` | Functional | Strict region-to-region dispatch; eliminate any warehouse references. |
| **Store & Freight Expenses** (`/store-manager/expenses`) | Expense filing modal, Pending approval table, Paid History tab | Live Store / Expense claims | `erp.expense_claims`, `erp.payout_batches` | Functional | Backend isolation: return ONLY store expenses for the user's region; return 403 on sales/marketing expense queries. |
| **Store Helpdesk & Chat** (`/store-manager/queries`) | Role queries chat, New Ticket modal | Live Store / Role queries | `erp.role_query_tickets` | Functional | Cross-role collaboration between Store Keeper, Admin, and Finance. |

---

## 2. Authoritative Mapping of the 4 Admin Tabs

Directly matching `media_1795413591110_fad03c23.jpg` and `AdminInwardReceivingView.tsx`:

1. **Goods Receipt Notes (GRN Master)**:
   - **Queue Purpose**: Primary dock delivery register. Authoritative physical counts logged upon arrival, landed procurement reconciliation, and single-point inventory posting protection.
   - **Store Keeper Request Mapping**: Standard delivery receipts, completed supplier PO deliveries, scheduled consignment intakes.
2. **Supplier Damage Approval Desk**:
   - **Queue Purpose**: Physical dock damage escalation review. Displays photographic evidence, supplier liability flags, and binding Admin rulings: *Hold for Clarification*, *Partial Accept with Preservation* (specifying quantities to preserve vs return), or *Full Batch Rejection (Return to Vendor)* with Return Gate Pass numbers.
   - **Store Keeper Request Mapping**: Leaked drums, burst chemical bags, crushed cartons, broken machinery parts.
3. **Shortage & Discrepancy Log**:
   - **Queue Purpose**: Quantitative variance reconciliation when physical count at dock is less than supplier invoice count. Tracks investigation, supplier credit note requests, or replacement shipments.
   - **Store Keeper Request Mapping**: Missing master cartons, invoice mismatch, weight shortages.
4. **Freight Transit Incidents**:
   - **Queue Purpose**: In-transit vehicular accidents, rain/water damage, road transit losses between dispatch and regional dock. Tracks carrier liability, consignment waybills, vehicle registrations, and insurance claim filings.
   - **Store Keeper Request Mapping**: Pallet collapse during transit, water ingress in transport trucks, carrier collision damage.

---

## 3. Database Safety Guard & Readiness Verification

- **Allowlist Guard**: Verified via `server/src/db/guard.ts`.
  - Target Project Ref: `rajvoyfumzdkuqmrnjig` (ALLOWLIST CONFIRMED)
  - Off-limits Ref: `gowhmdwzixxypjlkadeh` (BLOCKED)
- **Database Backup**: Stored outside git at `C:\Users\HP\mumbai_db_backups\mumbai_backup_rajvoyfumzdkuqmrnjig_2026-11-23T09-03-24-116Z.json`.
- **Migration Pipeline (001-046+)**: Fully tested and validated in `server/src/test_harness_pglite.ts` (100% pass on PostgreSQL WASM engine).
- **Regions Instead of Warehouses**:
  - `assignedRegionId` replaces warehouse isolation.
  - Storage location (`rack`/`bin`) preserved as physical storage identifiers inside a region.
  - Word "warehouse" purged from Store Keeper UI and navigation.
