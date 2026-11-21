-- =============================================================================
-- 042_procurement_and_store_operations.sql
-- Totally ERP: Phase 4 Supplier PO, Receiving, Discrepancies, RTV, and 3-Way Match
-- Strictly additive, idempotent, RLS-enabled, FK RESTRICT, transaction-safe.
-- =============================================================================

-- 1. Ensure supplier_returns has direct PO link if not present
alter table erp.supplier_returns
  add column if not exists po_id uuid references erp.purchase_orders(id) on delete restrict,
  add column if not exists reason text;

-- 2. Supplier Return Item Lines (RTV Lines)
create table if not exists erp.supplier_return_lines (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  rtv_id              uuid not null references erp.supplier_returns(id) on delete cascade,
  product_id          uuid not null references erp.products(id) on delete restrict,
  quantity            numeric(12,3) not null check (quantity > 0),
  unit_cost           numeric(14,2) not null default 0 check (unit_cost >= 0),
  batch_number        text,
  reason              text,
  stock_movement_id   uuid references erp.stock_movements(id) on delete set null,
  created_at          timestamptz not null default now()
);

create index if not exists idx_supplier_return_lines_rtv on erp.supplier_return_lines(rtv_id);
create index if not exists idx_supplier_return_lines_product on erp.supplier_return_lines(product_id);

alter table erp.supplier_return_lines enable row level security;

drop policy if exists supplier_return_lines_org_isolation on erp.supplier_return_lines;
create policy supplier_return_lines_org_isolation on erp.supplier_return_lines
  for all using (org_id = erp.current_org_id());

-- 3. Supplier Bills & 3-Way Matching Registry
create table if not exists erp.supplier_bills (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  bill_number         text not null,
  supplier_id         uuid not null references erp.suppliers(id) on delete restrict,
  purchase_order_id   uuid not null references erp.purchase_orders(id) on delete restrict,
  grn_id              uuid references erp.goods_receipt_notes(id) on delete set null,
  bill_date           date not null default current_date,
  due_date            date not null,
  currency            text not null default 'INR',
  subtotal            numeric(14,2) not null check (subtotal >= 0),
  tax_amount          numeric(14,2) not null default 0 check (tax_amount >= 0),
  total_amount        numeric(14,2) not null check (total_amount >= 0),
  paid_amount         numeric(14,2) not null default 0 check (paid_amount >= 0),
  status              text not null default 'pending_match'
                        check (status in ('pending_match', 'matched', 'variance_flagged', 'approved', 'paid', 'cancelled')),
  match_variance      numeric(14,2) not null default 0,
  variance_reason     text,
  created_by          uuid references erp.users(id) on delete restrict,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, supplier_id, bill_number)
);

create index if not exists idx_supplier_bills_po on erp.supplier_bills(purchase_order_id);
create index if not exists idx_supplier_bills_supplier on erp.supplier_bills(supplier_id);
create index if not exists idx_supplier_bills_status on erp.supplier_bills(status);

alter table erp.supplier_bills enable row level security;

drop policy if exists supplier_bills_org_isolation on erp.supplier_bills;
create policy supplier_bills_org_isolation on erp.supplier_bills
  for all using (org_id = erp.current_org_id());
