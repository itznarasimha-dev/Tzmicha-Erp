# Live Data Architecture & Developer Guide

**Applicable To:** Codebase B (`c:\Users\HP\OneDrive\Desktop\ERP System`, repo `tzmichasureshmd-bit/ERP`)  
**Target Modules:** Admin & Finance (All Views, Registers, Portals, and Dialogs)

---

## 1. Architectural Mandate: Zero Mock / Zero Synthetic Data

Every single number, metric, table row, dropdown option, and status indicator in the Admin and Finance modules originates directly from the live PostgreSQL database (`erp.*` schema) through typed Express API endpoints.

- **No Mock Imports:** No production component imports from `mock-data/`, `seed.ts`, `financeSeed.ts`, or any client-side synthetic file. Enforced by vitest suite `src/no-mock-data.test.ts`.
- **No Hardcoded Currency or Counts:** Initial states for lists are initialized to `[]` and numbers to `0`. Dashboards fetch their metrics via `/api/admin/system-dashboard`, `/api/admin/oversight/:role`, and `/api/finance/ledger/dashboard-kpis`.
- **Empty States:** When a database table has zero rows, the application renders a clean, actionable empty state (e.g. *"No invoices issued yet. Click 'Create Invoice' to raise your first tax invoice."*), never fake placeholder rows.
- **Fail-Safe UI:** If the backend API is unreachable or returns a 500 error, the UI displays a clear connection notice with a manual "Retry Connection" button, rather than substituting dummy numbers.

---

## 2. Real-Time Synchronization & Polling Strategy

1. **Short-Interval Visibility Polling:**
   - Both `useAdminDashboardLive` and `useFinanceDashboardLive` hooks poll the backend every 30 seconds while the browser tab is focused.
   - When the user switches tabs, polling pauses to conserve database connections and network bandwidth.
2. **Post-Mutation Cache Invalidation:**
   - Whenever a user performs an action (creates a user, approves a discount, issues an invoice, records a payment, or locks a period), the mutation immediately invokes `refresh()`.
   - The affected registers, KPI cards, and header badges update instantaneously.
3. **Optimistic Concurrency & Double-Click Protection:**
   - Every state-modifying POST/PATCH request attaches a unique `Idempotency-Key` header (`idemp-<action>-<timestamp>-<random>`).
   - The backend validates that duplicate concurrent clicks do not generate orphan or duplicate database records.
4. **Live Indicator:**
   - Dashboards display a live timestamp (`Live • 08:45:12`) with a pulsing emerald status dot and a manual refresh trigger.

---

## 3. Local Development & Dev-Only Seed Fixtures

For local development and automated testing, a dedicated safe seed script is provided at `server/src/db/seed-dev.ts`.

### Strict Production Safety Guard
The script enforces strict host checking and **refuses to run** if:
1. `NODE_ENV === 'production'`
2. The database connection string contains `gowhmdwzixxypjlkadeh` (production project ref) or `supabase.com` / `pooler.supabase.com`.
3. The database host is not present in `DEV_HOST_ALLOWLIST`:
   ```ts
   ['localhost', '127.0.0.1', '::1', 'host.docker.internal', 'postgres', 'test-db']
   ```

### Running Local Development Fixtures
To populate a fresh local PostgreSQL database (e.g. running in Docker or local Postgres):
```bash
# 1. Ensure your local database is running and DATABASE_URL in server/.env points to localhost
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/erp_test

# 2. Run all pending migrations up to 046+
npm --prefix server run migrate

# 3. Seed minimal clean development fixtures
npx tsx server/src/db/seed-dev.ts
```

### Why Production Never Uses Seed Data
In production (`tzmichasureshmd-bit/ERP` deployed infrastructure):
- The live database already contains canonical organization records (`Tzmicha Enterprise Pvt. Ltd.`) and authorized administrative users.
- Running seed fixtures would violate referential integrity, alter master accounts, or corrupt production general ledger balances.
- Migrations are strictly additive (see `docs/APPLY_BUNDLE.md`) and applied only via explicit reviewer authorization.

---

## 4. API Client Reference & Endpoints

| Resource | Hook / Service | Endpoint | HTTP Method |
|---|---|---|---|
| Admin Dashboard | `useAdminDashboardLive` | `/api/admin/system-dashboard` | `GET` |
| Role Oversight | `fetchAdminRoleOversight` | `/api/admin/oversight/:role` | `GET` |
| Users Master | `useAdminUsersLive` | `/api/admin/users` | `GET`, `POST`, `PATCH` |
| Regions & Warehouses | `useAdminRegionsWarehousesLive` | `/api/admin/regions`, `/api/admin/warehouses` | `GET`, `POST`, `PATCH` |
| Approvals Inbox | `useAdminApprovalsLive` | `/api/approvals`, `/api/approvals/:id/approve` | `GET`, `POST` |
| Subscription Quota | `useAdminSubscriptionLive` | `/api/admin/subscription/usage` | `GET`, `POST` |
| Finance Dashboard | `useFinanceDashboardLive` | `/api/finance/ledger/dashboard-kpis` | `GET` |
| Invoices Register | `useFinanceInvoicesLive` | `/api/finance/invoices` | `GET`, `POST` |
| Payments & Receipts | `useFinancePaymentsLive` | `/api/finance/payments` | `GET`, `POST` |
| General Ledger | `useFinanceLedgerLive` | `/api/finance/ledger/journal-entries` | `GET`, `POST` |
| Trial Balance & P&L | `fetchTrialBalance`, `fetchProfitAndLoss` | `/api/finance/ledger/reports/*` | `GET` |
| Statutory GST Summary | `fetchGstSummary` | `/api/finance/ledger/reports/gst-summary` | `GET` |
| Accounting Periods | `lockAccountingPeriod` | `/api/finance/ledger/periods/:period/lock` | `POST` |
