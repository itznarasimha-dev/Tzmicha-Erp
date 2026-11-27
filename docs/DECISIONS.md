# Architectural and Implementation Decisions Log

This document records all architectural, database, security, and operational decisions taken across Phases 2A through 9.

---

### DEC-001: Target Codebase and Isolation of Legacy Systems
- **Decision**: Target **Codebase B (`c:\Users\HP\OneDrive\Desktop\ERP System`)** and Supabase project `rajvoyfumzdkuqmrnjig` (pure `erp.*` schema). Codebase A (`tzmicha_dashboard` / `gowhmdwzixxypjlkadeh`) is strictly off-limits.
- **Reason**: Codebase B is the unified enterprise repository containing the complete role-based architecture, full test suites, and modern Supabase migrations.
- **Alternative Considered**: Migrating Codebase A's Prisma tables was rejected to prevent mixing legacy schema conventions into the clean `erp.*` domain.

---

### DEC-002: Local PostgreSQL Integration Harness via PGlite
- **Decision**: Adopted `@electric-sql/pglite` (official PostgreSQL engine compiled to WebAssembly) for local throwaway integration testing, migrations, race-condition safety tests, and rollbacks.
- **Reason**: Neither Docker nor a native Windows PostgreSQL service was installed or running on the development machine. PGlite executes authentic PostgreSQL C-code (PostgreSQL 16+), supports PL/pgSQL, triggers, constraints, sequences, and row-level locks without external network dependencies.
- **Alternative Considered**: Mocking SQL queries was rejected because Phase 2A mandates verifying race conditions and trigger violations against an actual PostgreSQL engine.

---

### DEC-003: Document Numbering Sequence Offsets
- **Decision**: Initialize document sequences from **1** (e.g. `SO-2026-00001`, `QT-2026-00001`, `INV-2026-00001`, `PO-2026-00001`, `GRN-2026-00001`).
- **Reason**: The database of record (`rajvoyfumzdkuqmrnjig`) currently contains 0 issued document rows. Previous numbers (89, 42, 112, 810) came from frontend mock data and are completely discarded.
- **Alternative Considered**: Continuing from mock data numbers was explicitly rejected to ensure strict chronological and audit integrity for production documents.

---

### DEC-004: Approval Deadlock Prevention & Maker-Checker Trigger
- **Decision**: Enforce maker-checker validation via database trigger `trg_maker_checker` on `erp.approval_requests` (`before insert or update of status, decided_by`) blocking self-approval (`decided_by = requested_by`). For single-user roles, the request escalates to Admin with step-up re-authentication and audit logging.
- **Reason**: Eliminates deadlock in single-user setups while maintaining cryptographic and referential non-repudiation.
- **Alternative Considered**: Allowing self-approval for low-value requests was rejected because it violates corporate governance and audit requirements.

---

### DEC-005: Strict Migration Dependency Sequence
- **Decision**: Bundle and execute migrations in strict dependency order: `035` &rarr; `036` &rarr; `037` &rarr; `038` &rarr; `039` &rarr; `040`.
- **Reason**: Migration `040` contains foreign keys referencing tables introduced in `037` (`goods_receipt_notes`) and `038` (`customer_refunds`).
- **Alternative Considered**: Inlining dependencies into `040` was rejected to preserve clean, modular migration history.

---

### DEC-006: Product Expiry Flag Default Rules
- **Decision**: Industrial Primers, Thinners, and Coatings default to `track_expiry = false` (FIFO). PU Sealant and Adhesives are marked pending confirmation. Any future Food category defaults to `track_expiry = true` (FEFO).
- **Reason**: Non-perishable industrial chemical goods do not require strict expiration batch gating unless mandated by chemical stability.
- **Alternative Considered**: Globally disabling expiry was rejected because perishable categories must enforce FEFO.

---

### DEC-007: Universal Document Chain Breadcrumb Architecture
- **Decision**: Implemented `DocumentChainPanel` and `documentChainService` as the unified cross-role audit and lifecycle visualizer, supporting both commercial chains (`LED` -> `QT` -> `SO` -> `DSP` -> `INV` -> `RCP` -> `CRN` -> `RFD`) and procurement chains (`PO` -> `GRN` -> `DISC` -> `RTV`).
- **Reason**: Disparate roles previously had disconnected identifiers; this provides immediate end-to-end traceability across Sales, Store Keeper, Finance, and Service.
- **Alternative Considered**: Embedding static links in tables was rejected because users need interactive stage status, amounts, and copy-paste capabilities.

---

### DEC-008: Step-Up Re-Authentication & Automatic User Offboarding Session Invalidation
- **Decision**: Sensitive administrative and financial actions (credit note issuance, journal reversal, supplier bank-detail edits, salary updates) require step-up re-authentication (`requireStepUpAuth`) valid for 15 minutes. Furthermore, database trigger `trg_user_offboarding` automatically invalidates all active sessions (`revoked_at = now()`) and clears active delegations whenever a user status transitions to `'inactive'`, `'suspended'`, or `'terminated'`.
- **Reason**: Prevents orphaned session exploits, protects against credential compromise, and guarantees immediate access cutoff upon employee offboarding.
- **Alternative Considered**: Periodic session polling or cron cleanup was rejected due to latency vulnerability windows between HR termination and token expiration.

---

### DEC-009: Procurement Receiving, Discrepancy Settlements & 3-Way Match Tolerances
- **Decision**: 
  1. Implemented two-tiered discrepancy handling: physical receiving variances create `erp.receiving_discrepancies` immediately on GRN generation, and formal supplier claims are managed via `erp.supplier_discrepancy_cases` (`DISC-2026-xxxxx`).
  2. Return-to-Vendor records (`erp.supplier_returns` / `RTV-2026-xxxxx`) automatically generate an official Gate Pass (`GP-2026-xxxxx`) and post physical stock deductions (`movement_type = 'outward'`, `reference_type = 'rtv'`) only upon physical warehouse dispatch (`status = 'dispatched'`).
  3. 3-Way Matching (`erp.supplier_bills`) compares Supplier Bill amount against GRN accepted value (not original PO quantity), flagging any variance exceeding ₹1.00 as `'variance_flagged'`.
- **Reason**: Guarantees accounting parity between physical stock movements and financial payables while preventing overbilling for short or damaged goods.
- **Alternative Considered**: Matching bills directly to PO total was rejected because it ignores receiving shortages and causes erroneous supplier payouts.

---

### DEC-010: Field Service Machinery Asset Installed Base & SPR Store Handoff
- **Decision**:
  1. Customer machine assets (`erp.customer_machinery`) serve as the single source of truth for field service warranty coverage and AMC status. A service ticket is flagged `billable: false` only if `warranty_end_date >= current_date` OR (`amc_status = 'active'` AND `amc_end_date >= current_date`).
  2. Spare parts required by field technicians generate formal `erp.service_spare_parts_requests` records (`SPR-2026-xxxxx`) directly routed to the Store Keeper receiving/inventory queue, eliminating informal stock leakage.
  3. Service satisfaction refunds (`RFD-2026-xxxxx`) exceeding ₹50,000 create a mandatory Maker-Checker approval request in `erp.approval_requests` before financial payout execution.
- **Reason**: Bridges the operational chasm between field engineering, warehouse spare inventory, and finance disbursements under strict auditability.
- **Alternative Considered**: Allowing field technicians to write off spare parts directly was rejected to preserve warehouse segregation of duties.

---

### DEC-011: Cross-Role Payout Queue, Sales Credit Hold & Landed Cost Integration
- **Decision**:
  1. All manager-approved outbound disbursements across HR (payroll batches, expense claims), Marketing (campaign vendor costs), Service (customer claim refunds), and Warehouse (freight & handling charges) funnel into a unified append-only `erp.finance_payout_queue`. Finance dispatches payments with recorded bank transaction UTR references.
  2. Sales order credit hold is automatically evaluated on creation: if open overdue invoices or total exposure exceeds `credit_limit`, `is_credit_held` is set to `true`, preventing inventory reservation until Finance or Admin releases the hold.
  3. Approved warehouse store charges referencing a GRN dynamically update the final unit landed cost (`final_unit_landed_cost = unit_cost + (charge_amount / accepted_quantity)`) and post double-entry ledger entries.
- **Reason**: Unifies cross-departmental cash outflows into a single treasury queue, enforces credit risk controls, and ensures true COGS accuracy.
- **Alternative Considered**: Department-level direct disbursements were rejected because they bypass treasury liquidity oversight and break ledger audit trails.

---

### DEC-012: Per-Product Expiry Tracking & Dual FEFO / FIFO Picking Allocation
- **Decision**:
  1. Products carry an individual toggle `track_expiry` (defaulting to `false` for industrial chemicals, paints, and adhesives; `true` for food and perishable consumables).
  2. Inventory picking auto-allocation engine (`erp.allocate_product_batches`):
     - When `track_expiry = true`: Enforces FEFO (First Expired, First Out) ordering batches by `expiry_date ASC, created_at ASC`, strictly excluding expired batches (`expiry_date < current_date`) from sales fulfillment.
     - When `track_expiry = false`: Enforces FIFO (First In, First Out) ordering batches by `created_at ASC, id ASC`, ensuring stock rotation without premature obsolescence locks.
  3. Near-Expiry Monitoring (`erp.get_near_expiry_batches`): Flags batches within 90 days of expiration as `'near_expiry'`, expired batches as `'expired'`, and includes dedicated watch flag for batch `B-2607-08` (`'flagged_watch'`).
- **Reason**: Balances strict food/perishable shelf-life safety with the flexible non-expiry reality of industrial coatings and chemicals, avoiding arbitrary dispatch blocks.
- **Alternative Considered**: Uniform FEFO across all products was rejected because industrial coatings with nominal shelf dates would block dispatches of sound inventory.

---

### DEC-013: Admin Operational Oversight Parity & Automated Data Health Engine
- **Decision**:
  1. Unified Metric Dictionary (`docs/METRIC_DICTIONARY.md`): Defined one canonical SQL formula and source table for every KPI across Finance, Store Keeper, Sales, Marketing, Service, and HR, guaranteeing 100% parity between department views and Executive Oversight.
  2. Admin Oversight Endpoints (`/api/admin/oversight/:role`): Serves live, non-cached queries matching exact department figures.
  3. Continuous Data Health Engine (`/api/admin/data-health` and `<AdminDataHealthView />`): Scans database ledgers for 6 critical integrity invariants (orphan invoices, credit-hold reservation breaches, unanchored stock ledger entries, negative/over-reserved batches, unreferenced disbursements, and 3-way match variances).
- **Reason**: Eliminates discrepancies where executive figures diverge from department views and provides real-time detection of data corruption.
- **Alternative Considered**: Asynchronous nightly aggregation was rejected because real-time operational decisions require up-to-the-minute consistency across roles.




---

### DEC-014: Data-Driven Subscription Plan Tiers & Resource Quota Schema
- **Decision**: Established `erp.subscription_plans` with 3 core tiers:
  1. **Standard**: 10 active personnel seats, 2 warehouse hubs, 5 regional territories, 25 GB storage, 10,000 daily API calls.
  2. **Professional**: 50 active personnel seats, 10 warehouse hubs, 25 regional territories, 100 GB storage, 100,000 daily API calls.
  3. **Enterprise**: 999,999 active personnel seats, 999,999 warehouse hubs, 999,999 regional territories, 10,000 GB storage, 10,000,000 daily API calls.
  All limits are strictly enforced on the server (`enforceUserLimit`, `enforceWarehouseLimit`, `enforceRegionLimit`, `enforceApiQuota`).
- **Reason**: Decouples plan parameters from code into a relational table, enabling runtime upgrades, dynamic quota adjustments, and multi-tenant billing enforcement without application redeployments.
- **Alternative Considered**: Hardcoding limits in application middleware was rejected because enterprise contracts frequently customize user counts and API burst quotas.

---

### DEC-015: Atomic Multi-Tenant Organization Provisioning Stored Procedure
- **Decision**: Implemented `erp.provision_organization(...)` as a single, all-or-nothing transactional database function that provisions:
  1. Dedicated tenant organization in `erp.organizations` with unique `team_id`, plan, and `status = 'pending_verification'`.
  2. Standard enterprise roles (`admin`, `sales`, `store_manager`, `marketing`, `finance`, `service`, `hr`) in `erp.roles`.
  3. Standard enterprise departments (`Executive Management`, `Sales & Business Development`, `Warehouse & Logistics`, `Field Marketing`, `Finance & Accounts`, `Field Service & Maintenance`, `Human Resources`) in `erp.departments`.
  4. Isolated document sequences initialized to 1 for all 11 core document types (`SO`, `PO`, `INV`, `GRN`, `PAY`, `CRN`, `ADJ`, `EXP`, `WRO`, `JRN`, `DIS`).
  5. Configurable approval limits initialized in report-only mode.
  6. Primary executive administrator account with salted password hash and user security profile.
  7. Company profile shell and email verification security token in `erp.organization_invitations`.
- **Reason**: Guarantees zero partial provisioning states. If any constraint fails (e.g. duplicate team ID, duplicate email), PostgreSQL rolls back the entire transaction cleanly.
- **Alternative Considered**: Multi-step application-level provisioning was rejected because network drops or server restarts between steps produce broken or orphaned tenant records.

---

### DEC-016: Active Seat Accounting and Depleted Seat Recycling
- **Decision**: Personnel seat consumption counts users with `status IN ('active', 'invited')`. Deactivated, suspended, or archived users (`status IN ('inactive', 'suspended', 'terminated')`) do not consume a seat quota. Deactivating an employee immediately recycles the seat for re-allocation.
- **Reason**: Enterprises routinely offboard seasonal or departing staff; billing must reflect active authorized personnel rather than cumulative historical records.
- **Alternative Considered**: Counting all historical rows in `erp.users` was rejected because it penalizes organizations for normal staff turnover.

---

### DEC-017: Tenant Suspension Lifecycle & Cryptographic Compliance Preservation
- **Decision**: Suspended organizations (`status = 'suspended'`) are blocked at authentication (`403 organization_suspended`) across all APIs and web sessions, providing the suspended reason to administrators. Operational records, posted ledgers, and audit logs are immutably preserved in the database to satisfy statutory compliance, tax audits, and seamless reactivation upon billing settlement.
- **Reason**: Commercial ERP compliance mandates preserving audit trails and financial ledgers; hard deletion on non-payment or contractual dispute is strictly prohibited by accounting standards.
- **Alternative Considered**: Cascade deleting tenant data upon suspension was rejected as a catastrophic regulatory violation.

---

### DEC-018: Full-Role Cross-Navigation and Dedicated Routes for Finance, Security, and Period Lock
- **Decision**: Added dedicated top-level and nested routes for all primary accounting and administrative disciplines:
  1. **Fixed Assets**: Added `FinanceFixedAssetsView` at `/finance/fixed-assets` (and `/finance/assets`) with capital asset registration, SLM/WDV depreciation schedules, net book value calculations, and asset retirement handling.
  2. **Security & Session Management**: Added `UserSecuritySettingsView` at `/settings/security` and `/admin/security` (with aliases for `/settings/mfa`, `/settings/sessions`, `/admin/mfa`, `/admin/sessions`) providing TOTP 2FA activation, backup recovery codes, and active device session revoking.
  3. **Accounting Sub-Registers**: Wired direct deep links for `/finance/day-book`, `/finance/journal-vouchers`, `/finance/cash-bank-book`, `/finance/period-lock`, and `/finance/gst-center` leveraging tab parameterization on existing production components (`FinanceGeneralLedgerView` and `FinanceReportsAuditView`).
  4. **Period Lock Administration**: Exposed `/admin/period-lock` allowing Admin and Finance controllers to lock past financial periods against retroactive modifications.
- **Reason**: Ensures all 7 ERP roles (Admin, Sales, Store Keeper, Marketing, Finance, Service, HR) have complete functional coverage with zero unrouted dead ends and clear bookmarkable URL routes.
- **Alternative Considered**: Burying these registers inside generic multi-tab views without direct URLs was rejected because accounting workflows require direct deep links from notifications, reports, and audit links.

---

### DEC-019: Replacement of Legacy Company Profiles with Unified Multi-State Billing Settings Page
- **Decision**: Deprecated the multi-page company profiles pattern in favor of a single, centralized `BillingSettingsView` accessible to Finance and Admin (`/finance/billing-settings` and `/admin/billing-settings`). Consolidated 7 core disciplines:
  1. Business Identity & Branch Addresses
  2. Bank Accounts & Escrow (with masked numbers and dual-authorization warnings)
  3. GST Accounts & Multi-State Registrations (Rule 46 compliant)
  4. Logo & Signatory Branding Controls
  5. Document Templates Studio
  6. Terms Library
  7. Sequential Numbering Series Invariant
  Zero data loss occurred: legacy table `erp.company_profiles` is immutably preserved and back-filled into `erp.billing_identities` and `erp.gst_registrations`, while `/finance/companies` permanently redirects to the new settings hub.
- **Reason**: Simplifies navigation, consolidates redundant company setup screens, and enables every document creation role (Sales, Store Keeper, Finance, Admin) to consume pre-configured company identities, bank details, and templates without manual data entry.
- **Alternative Considered**: Maintaining disconnected company profile forms per regional office was rejected as it caused data duplication, broken template links, and conflicting bank details.

---

### DEC-020: Zero Mock Data Mandate & Live Data Architecture for Admin & Finance Roles
- **Decision**:
  1. Mandated 100% live database derivation for every metric, table, dropdown, badge, and action across all 33 views, tabs, and modals in the Admin and Finance modules. Zero synthetic fallbacks, zero mock-data imports, and zero in-memory `SEED_*` states permitted in production UI components.
  2. Built typed live API clients (`src/lib/api/admin.ts` and `src/lib/api/finance.ts`) alongside custom polling and cache invalidation hooks (`src/hooks/useAdminLiveQuery.ts` and `src/hooks/useFinanceLiveQuery.ts`).
  3. Standardized shared metrics across both executive desks:
     - Booked Sales: `coalesce(sum(total_amount), 0) from erp.sales_orders where status not in ('cancelled', 'draft')`
     - Net Invoiced Revenue: `coalesce(sum(total_amount), 0) from erp.invoices where status != 'cancelled'`
     - Cash Collections: `coalesce(sum(amount), 0) from erp.payments`
     - Outstanding Receivables: `max(0, net_invoiced - cash_collected)`
  4. Restricted development seed execution (`server/src/db/seed-dev.ts`) to verified local hosts (`localhost`, `127.0.0.1`, `host.docker.internal`, `postgres`, `test-db`), strictly blocking execution on remote or production databases.
  5. Enforced automated CI verification via `src/no-mock-data.test.ts` and added PGlite Step 17 testing SQL parity, 10-parallel request concurrency safety, and zero-record empty-state resilience.
- **Reason**: Guarantees accounting truth, eliminates silent test fixture regressions, and ensures that financial dashboards reflect actual ledger entries in real time.
- **Alternative Considered**: Allowing fallback to mock data when API calls fail was rejected because it conceals network/database outages and presents misleading financial metrics to executive users.

---

### DEC-021: Total Purge of Zustand LocalStorage Mock Seeds & Live-Only Dashboard Binding
- **Decision**:
  1. Purged all legacy `localStorage` keys (`tzmicha-erp-storage-v3`, `tzmicha-erp-storage-v4`, etc.) and set Zustand persist `name: 'tzmicha-erp-storage-v5'` with strict `partialize` filter saving ONLY authentication session (`currentUser`, `currentRole`, `isAuthenticated`, `theme`). Zero business entities (`invoices`, `payments`, `bills`, `refunds`, `customers`, etc.) are ever persisted to `localStorage`.
  2. Initialized all 46 business collections in `useErpStore.ts` as empty arrays (`[]`), completely removing imports of mock seed datasets (`SEED_RECEIPTS_PAYMENTS_IN`, `SEED_SUPPLIER_BILLS`, `SEED_INVOICES`, etc.). Removed login-time synthetic re-seeding triggers.
  3. Added dedicated `GET /api/finance/dashboard-kpis` backend endpoint querying real database aggregations from `erp.invoices`, `erp.payments`, `erp.finance_payout_queue`, and `erp.company_bank_accounts`.
  4. Bound `FinanceDashboard.tsx` and `ExecutiveDashboard.tsx` exclusively to live query hooks (`useFinanceDashboardLive()`, `useAdminDashboardLive()`) with true empty fallbacks (`₹0.00`), eliminating the hardcoded ₹4,70,000 / ₹2,18,000 / ₹10,85,000 / ₹5,03,860 values.
- **Reason**: Guarantees that the browser UI reflects actual database state upon login or refresh without lingering cached mock fixtures.
- **Alternative Considered**: Keeping seed data as an offline demo fallback was rejected because it causes user confusion and presents fictitious numbers on live installations.

---

### DEC-022: Finance View Crash Recovery, Route Error Boundary & Strict Production Build Invariant
- **Decision**:
  1. **Root Cause Resolution for Blank Finance Screen**: Resolved the uncaught `ReferenceError: activeCompany is not defined` crash in `src/features/finance/FinanceDashboard.tsx` line 140 by referencing `currentOrganization?.name || 'Tzmicha Enterprise'` from `useErpStore()`.
  2. **Global Route Error Boundary**: Introduced `RouteErrorBoundary` (`src/components/common/RouteErrorBoundary.tsx`) wrapping `<Outlet />` in `AppLayout.tsx`. In the event of an unhandled runtime exception in any sub-route, the application isolates the error to the content viewport with clear diagnostic details and a "Try Again / Reload View" action, permanently preventing white-screen total crashes.
  3. **Zero Mock Invariant across Sub-modules**: Removed lingering hardcoded asset array `INITIAL_FIXED_ASSETS` in `FinanceFixedAssetsView.tsx`, defaulting to clean empty arrays (`[]`) with proper empty states and real addition modals.
  4. **Strict TypeScript & Build Compilation**: Fixed ambiguous export of `createPayrollRun` between `./hr` and `./finance` by introducing `createFinancePayrollRun` in `src/lib/api/finance.ts`, aligned `SendDocumentModal` props (`documentType: 'INV' | 'QT'`, `documentId`, `grandTotal`) across `AdminInvoicesView.tsx` and `FinanceInvoicesQuotationsView.tsx`, and satisfied all strict `User` and `Organization` type properties (`walletBalance: 0`, plan quotas) in `useErpStore.ts`.
  5. **Regression Verification**: Added `renderAllFinanceRoutes.test.tsx` verifying that all 17 Finance sub-routes inside `AppLayout` render cleanly without errors.
- **Reason**: Guarantees high availability, prevents fatal render crashes, eliminates mock data in fixed asset views, and enforces clean production builds with zero TypeScript errors.
- **Alternative Considered**: Relying solely on local dev server hot reload was rejected because it failed to catch production build type discrepancies and allowed unhandled component errors to blank out the entire user viewport.

### DEC-020: Regional Store Architecture, 4 Inward Dock Tabs & Cross-Role Returns/Refunds Workflow
- **Date**: 2026-11-23
- **Decision**: 
  1. **Abolished Separate Warehouse Silos in Favor of Regional Stores**: Store Keeper / Store Manager operations and inventory are now managed strictly at the **Region** level (`assignedRegionId`, Regional Stores), eliminating artificial warehouse boundaries while preserving regional inventory accountability and smooth inter-regional stock transfers.
  2. **Image-Matched 4-Tab Inward Receiving Dock**: Implemented identical 4-tab workflow across Admin and Store Keeper matching `media_1795413591110_fad03c23.jpg`:
     - *Goods Receipt Notes (GRN Master)*: Filterable consignment register with single-click "Post to Regional Inventory".
     - *Supplier Damage Approval Desk*: Dock damage logging with photographic evidence upload, live Admin ruling display (partial accept with preservation vs full batch return), Return Gate Pass generation, and 1-click execution to restock preserved units.
     - *Shortage & Discrepancy Log*: Shortage tracking against supplier invoice with commercial resolution status.
     - *Freight Transit Incidents*: Road travel and carrier damage logging with photo proof and carrier liability claim tracking.
  3. **Universal Document & Profile Picture Storage**: Integrated `DocumentAttachmentModal` supporting camera capture, drag-and-drop file upload, thumbnail preview, full-res preview, and size validation for profile pictures, damage evidence, and commercial document attachments.
  4. **Multi-Category Product Master**:
     - *Food & Agro*: Mandatory expiry date, manufacturing date, shelf life in days, and FEFO allocation.
     - *Electronics & Machinery*: Warranty in months, serial tracking, non-expiring.
     - *Chemicals & Resins*: Batch lot tracking, expiry date, hazard classification, FEFO.
     - *Packaging & Safety Hardware*: Standard specs and reorder thresholds.
  5. **Cross-Role Customer Product Returns**: Service logs ticket -> Admin approves return -> Store Keeper physically inspects at regional dock and 1-clicks "Restock to Regional Inventory" or "Mark as Scrap".
  6. **Cross-Role Customer Money Refunds**: Service logs refund request -> Admin approves commercial payout -> Finance disburses via Bank UTR.
- **Reason**: Fulfills complete operational lifecycle requirements, unifies inward dock workflows between Admin and Store Keeper, eliminates disconnected warehouse concepts, and prevents blank/zero UI states.
- **Alternative Considered**: Retaining isolated physical depot identifiers was rejected as it caused fragmentation between sales dispatches, store receipts, and regional stock allocations.

---

### DEC-023: Store Keeper Live Rebuild, Strict Price Redaction, Migration 047 & Admin Rulings Task Engine
- **Date**: 2026-11-23
- **Decision**:
  1. **Strict Price & Valuation Redaction for Store Keeper**:
     - Redacted all commercial prices, unit landed costs, total inward values, and order amounts from Store Keeper views (`StoreManagerInwardConsignments.tsx`, `StoreManagerRegionalStock.tsx`, `StoreManagerSuppliersAndPOs.tsx`, `StoreManagerCustomerReturns.tsx`, `StoreManagerOverview.tsx`).
     - Replaced monetary values with operational parameters: Consignment count, physical unit volumes, Storage Bay location, QC grade, and disposition states.
     - Preserved landed cost and commercial price views for Admin and Finance roles exclusively.
  2. **Migration 047 - Regional Stores, Store Keeper Tasks & Files Ledger**:
     - Authored and verified additive migration `047_regional_stores_and_store_keeper_tasks.sql` and `047_rollback.sql`.
     - Created `erp.store_keeper_tasks` table supporting task types: `quarantine_movement`, `return_to_vendor_gate_pass`, `scrap_record`, `restock_after_inspection`, `cycle_count`, `dispatch_prep`.
     - Created `erp.files` universal metadata ledger for Supabase Storage with SHA256 integrity checks and role-based access control.
     - 100% verified on PGlite WASM integration test harness across all migrations 001-047.
  3. **Admin Rulings to Store Keeper Task Handshake**:
     - In `recordAdminInspectionDecision`, Admin damage verdicts automatically generate exact Store Keeper execution tasks:
       - Partial Acceptance: Split into restock task for good units and Return-to-Vendor Gate Pass task for damaged units.
       - Full Rejection: Generates full RTV Gate Pass task back to supplier.
       - Hold: Generates Quarantine Movement task to isolate cargo in quarantine bay.
     - Created `StoreManagerTasks.tsx` action desk in the Store Keeper portal allowing 1-click execution, notes recording, and stock movement posting.
  4. **Customer Refund Timing Enforcement**:
     - Customer refunds cannot be disbursed by Finance until Store Keeper confirms physical dock intake and inspection (`storeReceivedAt` populated), completing the Service -> Admin -> Store Keeper -> Finance refund chain.
  5. **Automated Test Coverage**:
     - Created `renderAllStoreKeeperRoutes.test.tsx` verifying route rendering, clean empty states without fake mock fallbacks, and complete price redaction for Store Keeper.
     - Verified 0 TypeScript errors on `npm run build` and 100% pass across all 90 client tests and 414 server tests.
- **Reason**: Delivers an uncluttered, professional, secure Store Keeper experience with end-to-end operational handshakes between Admin, Finance, Service, and Store Keeper.

---

### DEC-025: Elimination of Mock Data Fallbacks, Strict Live DB Connectivity and Dynamic Product/Vendor Input Across Admin, Finance, and Store Keeper Roles
- **Date**: 2026-11-24
- **Decision**:
  1. **Purged Legacy Mock Services & Seed Imports**:
     - Stripped 2,470 lines of mock fallback generators from Store Manager services (`receivingService.ts`, `inventoryService.ts`, `storeManagerOverviewService.ts`, `salesFulfilmentService.ts`, `productionMaterialsService.ts`, `finishedGoodsQualityService.ts`).
     - Removed all `SEED_` imports from `src/store/useErpStore.ts` and initialized state collections (`regions`, `warehouses`, `products`, `suppliers`, `purchaseOrders`, `inwardReceipts`, `invoices`, `quotations`, `creditNotes`, etc.) to clean empty arrays `[]`.
     - Bumped persistence key to `tzmicha-erp-storage-v8` with automatic eviction of all prior storage keys (`v1` through `v7`) on startup to guarantee zero stale browser caches.
  2. **Multi-Endpoint Live Sync Engine (`fetchLiveDataFromApi`)**:
     - Extended `fetchLiveDataFromApi` to query `/api/admin/users`, `/api/admin/regions`, `/api/admin/warehouses`, `/api/finance/invoices`, `/api/store/incoming-orders`, `/api/store/tasks`, `/api/store/grns`, `/api/store/supplier-discrepancies`, `/api/store/supplier-returns`, `/api/sales/products`, and `/api/store/expenses`.
     - Formatted and mapped API responses directly into live Zustand state slices with safe optional chaining.
  3. **Universal CRUD Action Fixes**:
     - **Admin**:
       - In `AdminInwardReceivingView.tsx`, added `customProductName` input support so inward goods can be scheduled even when the product catalog is initially empty.
       - Fixed `planRegionId` fallback to valid operational regions.
       - Verified damage verdicts (full acceptance, partial acceptance & RTV, full rejection, hold) immediately update receipt status and generate Store Keeper execution tasks.
     - **Store Keeper**:
       - In `StoreManagerSuppliersAndPOs.tsx`, fixed Create Purchase Order modal where an empty product catalog previously prevented form submission due to required select validation; added `poCustomProductName` text input fallback.
       - In `StoreManagerInwardConsignments.tsx`, verified GRN dock registration, damage reporting with photo attachments, transit incident logging, discrepancy filing, and inventory posting.
     - **Finance**:
       - In `FinanceInvoicesQuotationsView.tsx`, fixed Create Invoice and Create Quotation modals to support dynamic `invCustomProductName` and `quotCustomProductName` text input fallbacks when catalog products are empty.
       - Verified credit note creation and payment allocations update outstanding invoice balances.
  4. **Verification**:
     - Zero TypeScript errors (`npx tsc -b --noEmit`).
     - 100% pass across all 90 client unit tests (`npm test`).
     - 100% pass across all 414 backend and migration tests (`npx vitest run --config server/vitest.config.ts`).





---

### DEC-026: Store Keeper Operations Purification, Inward Commercial Pricing Handoff, Outward Transportation Damage Governance, and Dedicated Depot Operational Expenses
- **Date**: 2026-11-24
- **Decision**:
  1. **Store Keeper Operational Expenses Purification (`StoreManagerStoreExpenses.tsx`)**:
     - Completely removed all Sales and Marketing references, tabs, and filters from the Store Keeper portal layout (`StoreKeeperPortalLayout.tsx`).
     - Authored a dedicated `StoreManagerStoreExpenses.tsx` view strictly constrained to regional depot and firm operating expenses: Inward Freight & Logistics, Dock Handling & Hamali Labor, Packaging Materials & Cartons, Equipment & Maintenance, Depot Utilities & Supplies, and Firm Office Overhead.
     - Provided receipt/bill photo attachment upload and seamless routing to Admin and Finance for reimbursement and imprest tracking.
  2. **Inward Stock Intake & Commercial Pricing Cross-Role Handoff**:
     - Removed rigid hardcoded category assumptions ("Food & Agro", "Electronics", etc.) during inward dock receiving in `StoreManagerInwardConsignments.tsx` and `StoreManagerSuppliersAndPOs.tsx`. Made category filters in `StoreManagerRegionalStock.tsx` dynamic to whatever categories actually exist in stock.
     - Captured comprehensive dock receiving receipt details: Product Name, SKU, Arrived Date, Dock Intake Date, Expected vs Arrived Count, Landed Procurement Unit Cost (₹), Supplier Invoice & Challan #, Batch/Lot #, Mfg Date, and Expiry Date (perishable/batch tracked items).
     - When stock is verified and posted to active inventory by the Store Manager (`handlePostToStock`), items without established commercial pricing are automatically flagged `pricingStatus: 'pending_pricing'`.
     - Created the **Commercial Selling Price Desk** in `AdminInwardReceivingView.tsx` where Admin and Finance review landed procurement cost and assign **Standard Selling Price (₹)**, **Minimum Allowed Floor Price (₹)**, and **Max Allowed Sales Discount (%)** before items become eligible for sales order dispatch.
  3. **Customer Outward Delivery Transportation Damage Flow**:
     - Extended `TransitDamageIncident` and transit reporting to support both `inward_supplier` consignments and `outward_customer` delivery damages.
     - For customer delivery breakages/accidents, Store Managers record customer name, sales order #, delivery address, carrier, vehicle, LR #, incident description, and **photo proof evidence**.
     - **Finance Assessment**: Finance officers review photo evidence and record the financial liability: **Complete Loss (Write-off / Carrier Claim)** with Loss Amount (₹) vs **Repairable (Workshop Repair)** with Estimated Repair Amount (₹).
     - **Admin Executive Fulfillment Directive**: Admin reviews the incident and authorizes fulfillment:
       - **"Send Replacement Product to Customer"**: Dispatches another product of the same kind to customer immediately, which automatically creates an urgent priority task in the Store Keeper action desk (`taskType: 'customer_replacement_dispatch'`).
       - **"Authorize Customer Refund"**: Automatically queues a customer refund request in the Finance refund center.
       - **"Repair & Re-deliver"**: Records workshop reconditioning and re-delivery directive.
     - **Store Keeper Execution**: Store Managers review active replacement tasks in `StoreManagerTasks.tsx`, execute physical packing and dispatch with carrier LR notes, and mark the task completed—which automatically transitions the linked transit incident to `replacement_dispatched: true` and status `'replacement_dispatched'`.
  4. **Verification**:
     - 0 TypeScript compiler errors (`npx tsc -b --noEmit`).
     - 90 passed tests out of 90 in client test suite (`npm test`), including zero mock data enforcement.
     - 414 passed tests out of 414 in backend integration test suite (`npx vitest run --config server/vitest.config.ts`) across all migrations 001 through 047.

---

### DEC-027: Dedicated Accountant Subrole Architecture & Realtime Modular Structure Verification
- **Date**: 2026-11-26
- **Decision**:
  1. **Accountant Subrole Implementation**:
     - Added `'accountant'` to `UserRole` and `financeSubRole?: 'finance_manager' | 'accountant'` on the `User` model.
     - Seeded user persona `usr-acc-01` (`Rohan Sharma (Accountant)`) with email alias `accountant@tzmicha.com` and credentials for persona switching in `Header.tsx` and `useErpStore.ts`.
     - Built a tailored sidebar navigation (`accountantNavItems`) providing focused access to daily accounting functions:
       - General Ledger & Day Book (`/finance/general-ledger`)
       - Journal Vouchers (`/finance/journal-vouchers`)
       - Customer Receipts & Payments (`/finance/payments`)
       - Invoices Register (`/finance/invoices`)
       - Supplier Payables 3-Way Matching (`/finance/payables`)
       - Expense Vouchers (`/finance/expenses`)
       - Helpdesk & Chat (`/finance/chat`)
  2. **Executive Access Control Enforcement**:
     - **Billing Settings**: `BillingSettingsView.tsx` restricts bank account modifications, GST registration setup, document series prefixing, and corporate identity editing to `isAuthorized` (`admin` or `finance_manager`). Accountants have read-only visibility.
     - **Payroll & Salaries**: `FinancePayrollAttendanceView.tsx` restricts payroll calculations review to read-only for accountants; salary approval and bank NEFT disbursement execution buttons are locked to Finance Lead / CFO.
     - **Marketing Budgets**: `FinanceBudgetRequestsView.tsx` locks campaign budget approval and rejection actions to Finance Lead / CFO.
     - **Customer Refunds**: `FinanceRefundsClaimsView.tsx` locks customer refund claim authorization and payout execution to Finance Lead / CFO and Admin.
     - **Commercial Pricing**: Inward dock receiving pricing desk in `AdminInwardReceivingView.tsx` is strictly restricted to Admin and Finance Leads.
  3. **Frontend & Backend Folder Structure Realtime Validation**:
     - **Frontend (`src/`)**: Verified clean DDD architecture (`api/`, `components/{ui,layout,documents}`, `features/{admin,finance,store-manager,sales,marketing,service,hr,shared}`, `hooks/`, `lib/`, `routes/`, `services/`, `store/`, `types/`). Modular and production-ready for realtime event streaming.
     - **Backend (`server/src/`)**: Verified clean separation of concerns (`db/` connection & migrations, `lib/` utilities, `mappers/` data transformations, `middleware/` security & auth, `routes/` REST endpoints, `services/` business logic, `types/` domain models).
  4. **Verification**:
     - Zero TypeScript compiler errors (`npx tsc -b --noEmit`).
     - 100% pass across all 90 client unit tests (`npm test`).
     - 100% pass across all 414 backend and migration tests (`npx vitest run --config server/vitest.config.ts`).

---

### DEC-028: Integration of Marketing Role APIs, Lead Forwarding Bridge, and HR Exact Structure from Develop Branch
- **Date**: 2026-11-27
- **Decision**:
  1. **Marketing Role APIs & Lead Forwarding Handshake**:
     - Safely merged coworker changes from `origin/develop` without disturbing any existing Store Keeper, Finance, or Admin overhauls.
     - Merged `server/src/routes/marketing/leads.ts` and `server/src/routes/marketing/shared.ts` supporting `resolveActiveSalesUser`, `assertSalesRecipient`, and `notifySalesManagerOfHandover`.
     - In `server/src/routes/sales/index.ts`, wired the unified lead forwarding endpoints (`/leads`, `/leads/:id`, `/leads/:id/assign`, `/leads/:id/status`, `/followups`) preserving existing commercial credit checks (`is_credit_held`), stock reservations, and order cancellations.
     - Added cross-feature browser event bus (`src/lib/appEvents.ts`) with `HR_UPDATED_EVENT` and `MARKETING_LEAD_HANDOVER_EVENT` to broadcast handovers across open tabs.
  2. **Marketing Frontend Tools & Product Offers**:
     - Integrated `src/features/marketing/utils/apiWorkspaceLeads.ts`, `productOffers.ts`, `salesLeadForward.ts`, `hrEmployeeSync.ts`, and `MmsLeadModals.tsx`.
     - Integrated `src/features/sales/context/salesApiSync.js`, `MarketingLeadDetailModal.jsx`, and `MarketingLeadsPage.jsx` for realtime sales synchronization.
     - Integrated shared bridges: `src/features/shared/marketingSalesBridge.ts`, `marketingFinanceBridge.ts`, and `useMarketingFinanceRequests.ts`.
  3. **HR Exact 5-Department Structure & Migration 048**:
     - Added migration `048_hr_exact_employee_structure_and_marketing_sync.sql` providing additive insertion of exact departments (Marketing, Sales, Store, Service, Admin) and approved designations (Manager, Senior, Junior, Coordinator, Store Keeper, Engineer, Finance Lead) alongside `048_rollback.sql`.
     - Integrated `server/src/routes/hr/directory.ts` validation ensuring strict 5-department enforcement for newly hired employees.
     - Integrated `src/features/hr/components/employee-modal.tsx` and `notifications.ts`.
  4. **Verification**:
     - Zero TypeScript compiler errors (`npx tsc -b --noEmit`).
     - 111 passed client tests out of 111 across 15 test files (`npm test -- --run`).
     - 420 passed backend integration tests out of 420 across 18 test files (`npx vitest run --config server/vitest.config.ts`).

---

### DEC-029: Mandatory Sales Check-In Plan of Action (POA) & Storage Buckets Integration (Migration 049)
- **Date**: 2026-11-27
- **Decision**:
  1. **Mandatory Sales Daily Attendance Plan of Action (POA)**:
     - Implemented `PunchAttendancePoaModal.jsx` in `src/features/sales/components/modals/`. When Sales employees punch in for daily attendance, they are required to submit their daily Plan of Action (POA) including Day Goals / Objective Summary, Action Items & Tasks checklist, Numerical Targets (Visits, Calls, Quotations, Collections), and Field Notes.
     - Updated `AttendancePage.jsx` and `AttendanceWorkUpdatesPage.jsx` to intercept the check-in button, prompt for POA submission, and atomically record both the attendance punch and plan data.
     - Embedded active "Today's Committed Plan of Action" card with live progress bar, interactive task checkoff with instant percentage updates, numerical target grid, and supervisor feedback display.
     - Added Plan of Action review column to personal and team attendance registers.
     - Integrated live sync with `useErpStore.getState().markAttendancePunch` so that Admin and Operations review the POA in real time via `AdminAttendanceLeaveView.tsx`.
  2. **Storage Buckets & Asset Security (Migration 049)**:
     - Authored additive migration `049_attendance_plan_of_action_and_storage.sql` and `049_rollback.sql`.
     - Added columns to `erp.hr_attendance`: `plan_of_action (text)`, `plan_of_action_items (jsonb)`, `plan_status (text)`, `poa_progress_percent (numeric)`, `supervisor_feedback (text)`, `targets (jsonb)`.
     - Registered private and public storage buckets in `storage.buckets`: `org-logos`, `payment-proofs`, `product-images`, `transit-damages`, `quotation-docs`, `invoice-docs`.
     - Extended `erp.files` entity_type constraints and updated `server/src/services/storageService.ts` and `server/src/routes/store/files.ts` to allow `org_logo`, `payment_proof`, and `quotation_attachment`.
     - Added role-based access control: all authenticated users can access `org_logo`; `finance`, `accountant`, `admin`, and `sales` can access `payment_proof`.
  3. **Verification**:
     - Zero TypeScript compiler errors (`npx tsc -b --noEmit`).
     - 100% pass across all 111 client unit and integration tests (`npm test -- --run`).
     - 100% pass across all 420 backend tests including all 49 database migrations running in PGlite PostgreSQL WASM engine (`npx vitest run --config server/vitest.config.ts`).

---

### DEC-031: Design Token Color System & Self-Hosted Geist Typography Engine
- **Date**: 2026-11-27
- **Decision**:
  1. **Self-Hosted Typography (Geist Sans & Geist Mono)**:
     - Switched entire application font stack from multi-CDN fonts (Chillax, Plus Jakarta Sans, Satoshi, Inter) to self-hosted variable font files: `/fonts/Geist-Variable.woff2` and `/fonts/GeistMono-Variable.woff2`.
     - Licensed under SIL Open Font License 1.1 (free for commercial and non-commercial usage with font-display swap). Preloaded in `index.html` to eliminate external network requests, third-party CDN latency, and cumulative layout shift (CLS).
  2. **Centralized Enterprise Design Tokens**:
     - Configured in `:root` (Light) and `.dark` (Dark, deliberately designed rather than inverted):
       - Light: `--bg: #F7F8FA`, `--sidebar: #FFFFFF`, `--surface: #FFFFFF`, `--surface-2: #F1F3F6`, `--border: #E4E7EC`, `--border-strong: #D0D5DD`, `--text: #0B1220`, `--text-secondary: #475467`, `--text-muted: #667085`, `--accent: #4F46E5`, `--success: #12B76A`, `--warning: #F79009`, `--danger: #F04438`, `--info: #2E90FA`.
       - Dark: `--bg: #0B0D12`, `--sidebar: #0F1218`, `--surface: #131720`, `--surface-2: #1A1F2B`, `--border: #252B38`, `--border-strong: #323A4A`, `--text: #ECEEF3`, `--text-secondary: #A3AAB8`, `--text-muted: #7B8394`, `--accent: #7C86FF`, `--success: #34D399`, `--warning: #FBBF24`, `--danger: #F87171`, `--info: #60A5FA`.
     - Glass surfaces restricted to navigation shell (sidebar, header), modals, and key metric cards; data tables and forms sit on solid `--surface` and `--surface-2` to guarantee WCAG AA contrast (4.5:1 body, 3:1 UI borders).
  3. **Zero-Flash Theme Bootstrapping**:
     - Injected synchronous inline `<script>` in `<head>` of `index.html` reading `localStorage.getItem('apex_theme')` and OS color scheme before first render, eliminating theme flash on page load.

