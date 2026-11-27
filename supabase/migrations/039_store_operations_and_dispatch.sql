-- =============================================================================
-- 039_store_operations_and_dispatch.sql
-- Additive migration for Store Keeper / Store Manager end-to-end operations:
-- 1. Customer Dispatches (Sales Fulfillment & Outward Movements)
-- 2. Customer Returns & RMA Processing
-- 3. Inter-Warehouse Transfers & Transit Tracking
-- 4. Field Service Spare Parts Requisitions & Issuance
-- 5. Physical Inventory Adjustments & Cycle Count Audit Logs
-- 6. Warehouse Batch / Lot Traceability
--
-- NON-NEGOTIABLE SAFETY GUARANTEES:
-- - 100% additive: CREATE TABLE IF NOT EXISTS, ALTER TABLE ADD COLUMN IF NOT EXISTS.
-- - No DROP, TRUNCATE, DELETE, or destructive DDL.
-- - No column renaming or type altering.
-- - Fully idempotent and safe to re-run.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Document Numbering Types for Store Operations
-- -----------------------------------------------------------------------------
insert into erp.doc_types (code, prefix, label, pad) values
  ('dispatch',    'DSP', 'Customer Dispatch Note', 4),
  ('transfer',    'TRF', 'Inter-Warehouse Transfer', 4),
  ('service_req', 'SPR', 'Service Spare Parts Request', 4),
  ('adjustment',  'ADJ', 'Physical Stock Adjustment', 4),
  ('rma',         'RMA', 'Customer Return RMA', 4)
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- 2. Warehouse Batch / Lot Registry
-- -----------------------------------------------------------------------------
create table if not exists erp.product_batches (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  batch_number          text not null,
  product_id            uuid not null references erp.products(id) on delete restrict,
  warehouse_id          uuid not null references erp.warehouses(id) on delete restrict,
  location_bin          text,
  manufacturing_date    date,
  expiry_date           date,
  quantity_on_hand      numeric(14,3) not null default 0 check (quantity_on_hand >= 0),
  quantity_reserved      numeric(14,3) not null default 0 check (quantity_reserved >= 0),
  quantity_dispatched    numeric(14,3) not null default 0 check (quantity_dispatched >= 0),
  actual_unit_cost      numeric(14,2) not null default 0,
  status                text not null default 'active' check (status in ('active', 'quarantine', 'expired', 'depleted')),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (org_id, batch_number, warehouse_id)
);

create index if not exists idx_product_batches_org on erp.product_batches(org_id);
create index if not exists idx_product_batches_prod on erp.product_batches(product_id);
create index if not exists idx_product_batches_wh on erp.product_batches(warehouse_id);

-- -----------------------------------------------------------------------------
-- 3. Customer Dispatches (Sales Fulfillment)
-- -----------------------------------------------------------------------------
create table if not exists erp.customer_dispatches (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  dispatch_number       text not null,
  sales_order_id        uuid not null references erp.sales_orders(id) on delete restrict,
  warehouse_id          uuid not null references erp.warehouses(id) on delete restrict,
  carrier_name          text,
  vehicle_number        text,
  tracking_number       text,
  status                text not null default 'dispatched' check (status in ('draft', 'picked', 'packed', 'dispatched', 'in_transit', 'delivered', 'returned')),
  total_packages        int not null default 1,
  notes                 text,
  dispatched_by         uuid references erp.users(id) on delete set null,
  dispatched_at         timestamptz not null default now(),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (org_id, dispatch_number)
);

create index if not exists idx_customer_dispatches_org on erp.customer_dispatches(org_id);
create index if not exists idx_customer_dispatches_so on erp.customer_dispatches(sales_order_id);
create index if not exists idx_customer_dispatches_wh on erp.customer_dispatches(warehouse_id);

create table if not exists erp.customer_dispatch_lines (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  dispatch_id           uuid not null references erp.customer_dispatches(id) on delete cascade,
  product_id            uuid not null references erp.products(id) on delete restrict,
  batch_id              uuid references erp.product_batches(id) on delete set null,
  batch_number          text,
  quantity              numeric(14,3) not null check (quantity > 0),
  uom                   text not null default 'units',
  created_at            timestamptz not null default now()
);

create index if not exists idx_customer_dispatch_lines_dsp on erp.customer_dispatch_lines(dispatch_id);

-- -----------------------------------------------------------------------------
-- 4. Customer Returns (RMA)
-- -----------------------------------------------------------------------------
create table if not exists erp.customer_returns (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  return_number         text not null,
  sales_order_id        uuid references erp.sales_orders(id) on delete set null,
  customer_id           uuid references erp.customers(id) on delete set null,
  warehouse_id          uuid not null references erp.warehouses(id) on delete restrict,
  reason                text not null,
  condition             text not null default 'Awaiting Inspection' check (condition in ('Awaiting Inspection', 'Good / Restock', 'Damaged / Quarantine', 'Scrap')),
  status                text not null default 'received' check (status in ('received', 'inspected', 'restocked', 'rejected')),
  received_by           uuid references erp.users(id) on delete set null,
  received_at           timestamptz not null default now(),
  created_at            timestamptz not null default now(),
  unique (org_id, return_number)
);

create index if not exists idx_customer_returns_org on erp.customer_returns(org_id);
create index if not exists idx_customer_returns_wh on erp.customer_returns(warehouse_id);

-- -----------------------------------------------------------------------------
-- 5. Inter-Warehouse Transfers
-- -----------------------------------------------------------------------------
create table if not exists erp.stock_transfers (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  transfer_number       text not null,
  source_warehouse_id   uuid not null references erp.warehouses(id) on delete restrict,
  destination_warehouse_id uuid not null references erp.warehouses(id) on delete restrict,
  status                text not null default 'requested' check (status in ('requested', 'approved', 'in_transit', 'partially_received', 'completed', 'cancelled')),
  priority              text not null default 'Medium' check (priority in ('Low', 'Medium', 'High', 'Urgent')),
  carrier_name          text,
  vehicle_number        text,
  tracking_number       text,
  notes                 text,
  requested_by          uuid references erp.users(id) on delete set null,
  dispatched_by         uuid references erp.users(id) on delete set null,
  dispatched_at         timestamptz,
  received_by           uuid references erp.users(id) on delete set null,
  received_at           timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (org_id, transfer_number)
);

create index if not exists idx_stock_transfers_org on erp.stock_transfers(org_id);
create index if not exists idx_stock_transfers_src on erp.stock_transfers(source_warehouse_id);
create index if not exists idx_stock_transfers_dst on erp.stock_transfers(destination_warehouse_id);

create table if not exists erp.stock_transfer_lines (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  transfer_id           uuid not null references erp.stock_transfers(id) on delete cascade,
  product_id            uuid not null references erp.products(id) on delete restrict,
  batch_number          text,
  requested_qty         numeric(14,3) not null check (requested_qty > 0),
  dispatched_qty        numeric(14,3) not null default 0 check (dispatched_qty >= 0),
  received_qty          numeric(14,3) not null default 0 check (received_qty >= 0),
  created_at            timestamptz not null default now()
);

create index if not exists idx_stock_transfer_lines_trf on erp.stock_transfer_lines(transfer_id);

-- -----------------------------------------------------------------------------
-- 6. Field Service Spare Parts Requests
-- -----------------------------------------------------------------------------
create table if not exists erp.service_spare_parts_requests (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  request_number         text not null,
  service_ticket_id     text,
  technician_name       text,
  warehouse_id          uuid not null references erp.warehouses(id) on delete restrict,
  status                text not null default 'pending' check (status in ('pending', 'approved', 'issued', 'rejected')),
  urgency               text not null default 'Medium' check (urgency in ('Low', 'Medium', 'High', 'Critical')),
  notes                 text,
  requested_by          uuid references erp.users(id) on delete set null,
  issued_by             uuid references erp.users(id) on delete set null,
  issued_at             timestamptz,
  created_at            timestamptz not null default now(),
  unique (org_id, request_number)
);

create index if not exists idx_service_parts_req_org on erp.service_spare_parts_requests(org_id);
create index if not exists idx_service_parts_req_wh on erp.service_spare_parts_requests(warehouse_id);

create table if not exists erp.service_spare_parts_lines (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  request_id            uuid not null references erp.service_spare_parts_requests(id) on delete cascade,
  product_id            uuid not null references erp.products(id) on delete restrict,
  quantity_requested    numeric(14,3) not null check (quantity_requested > 0),
  quantity_issued       numeric(14,3) not null default 0 check (quantity_issued >= 0),
  bin_location          text,
  batch_number          text,
  created_at            timestamptz not null default now()
);

create index if not exists idx_service_parts_lines_req on erp.service_spare_parts_lines(request_id);

-- -----------------------------------------------------------------------------
-- 7. Physical Stock Adjustments (Cycle Count Reconciliation)
-- -----------------------------------------------------------------------------
create table if not exists erp.inventory_adjustments (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  adjustment_number     text not null,
  warehouse_id          uuid not null references erp.warehouses(id) on delete restrict,
  product_id            uuid not null references erp.products(id) on delete restrict,
  batch_number          text,
  adjustment_type       text not null check (adjustment_type in ('shrinkage', 'damage', 'surplus', 'expiry', 'cycle_count')),
  variance_quantity     numeric(14,3) not null,
  unit_cost             numeric(14,2) not null default 0,
  financial_impact      numeric(14,2) not null default 0,
  reason                text not null,
  status                text not null default 'approved' check (status in ('pending', 'approved', 'rejected')),
  adjusted_by           uuid references erp.users(id) on delete set null,
  approved_by           uuid references erp.users(id) on delete set null,
  created_at            timestamptz not null default now(),
  unique (org_id, adjustment_number)
);

create index if not exists idx_inventory_adjustments_org on erp.inventory_adjustments(org_id);
create index if not exists idx_inventory_adjustments_wh on erp.inventory_adjustments(warehouse_id);
