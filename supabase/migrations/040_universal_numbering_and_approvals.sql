-- =============================================================================
-- 040_universal_numbering_and_approvals.sql
-- Totally ERP: Phase 2A Universal Numbering, Configurable Approval Limits,
-- Discrepancy Case Tracking, Returns-to-Vendor, Refunds, Machinery & Expiry.
--
-- Strictly additive, idempotent, RLS-enabled, FK RESTRICT, transaction-safe.
-- Reuses existing erp.document_sequences and erp.doc_types.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. EXTEND DOC TYPES & NUMBERING IN erp.document_sequences
-- -----------------------------------------------------------------------------
insert into erp.doc_types (code, prefix, label, pad) values
  ('so',             'SO',   'Sales Order',              5),
  ('qt',             'QT',   'Quotation',                5),
  ('inv',            'INV',  'Tax Invoice',              5),
  ('po',             'PO',   'Purchase Order',           5),
  ('grn',            'GRN',  'Goods Receipt Note',       5),
  ('dsp',            'DSP',  'Customer Dispatch',        5),
  ('trf',            'TRF',  'Stock Transfer',           5),
  ('spr',            'SPR',  'Service Spares Req',       5),
  ('disc',           'DISC', 'Supplier Discrepancy Case',5),
  ('rtv',            'RTV',  'Return to Vendor',         5),
  ('rfd',            'RFD',  'Customer Refund',          5),
  ('mac',            'MAC',  'Customer Machine Asset',   5),
  ('sales_order',    'SO',   'Sales Order',              5),
  ('quotation',      'QT',   'Quotation',                5),
  ('invoice',        'INV',  'Tax Invoice',              5),
  ('purchase_order', 'PO',   'Purchase Order',           5)
on conflict (code) do update set
  prefix = excluded.prefix,
  pad    = excluded.pad;

-- Race-safe, transaction-locked numbering generator using erp.document_sequences
create or replace function erp.next_document_number(
  p_org_id        uuid,
  p_doc_type      text,
  p_financial_year text default '2026'
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_seq record;
  v_doc_type_code text := lower(p_doc_type);
  v_prefix text;
  v_pad int;
  v_next_val bigint;
  v_formatted text;
begin
  if p_org_id is null then
    raise exception 'next_document_number: organization_id is required' using errcode = '22023';
  end if;

  -- Canonical alias normalization
  if v_doc_type_code in ('sales_order', 'salesorder', 'order') then v_doc_type_code := 'so'; end if;
  if v_doc_type_code in ('quotation', 'quote') then v_doc_type_code := 'qt'; end if;
  if v_doc_type_code in ('invoice', 'tax_invoice') then v_doc_type_code := 'inv'; end if;
  if v_doc_type_code in ('purchase_order', 'purchaseorder') then v_doc_type_code := 'po'; end if;

  select prefix, pad into v_prefix, v_pad
    from erp.doc_types
   where code = v_doc_type_code;

  if v_prefix is null then
    v_prefix := upper(p_doc_type);
    v_pad := 5;
  end if;

  -- Ensure row exists atomically
  insert into erp.document_sequences (org_id, doc_type, fy, last_number)
  values (p_org_id, v_doc_type_code, p_financial_year, 0)
  on conflict (org_id, doc_type, fy) do nothing;

  -- Row lock with FOR UPDATE guarantees race safety across parallel concurrent transactions
  select * into v_seq
    from erp.document_sequences
   where org_id = p_org_id
     and doc_type = v_doc_type_code
     and fy = p_financial_year
     for update;

  v_next_val := v_seq.last_number + 1;

  update erp.document_sequences
     set last_number = v_next_val,
         updated_at  = now()
   where org_id = p_org_id
     and doc_type = v_doc_type_code
     and fy = p_financial_year;

  v_formatted := v_prefix || '-' || p_financial_year || '-' || lpad(v_next_val::text, v_pad, '0');
  return v_formatted;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. CONFIGURABLE APPROVAL LIMITS & MAKER-CHECKER ENGINE
-- -----------------------------------------------------------------------------
create table if not exists erp.approval_limits (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  entity_type         text not null, -- 'discount', 'purchase_order', 'expense_claim', 'customer_refund', 'stock_adjustment', 'scrap_writeoff', 'credit_note', 'journal_reversal'
  tier_code           text not null, -- 'junior', 'senior', 'coordinator', 'manager', 'admin'
  threshold_amount    numeric(14,2), -- Financial limit in base currency
  threshold_percent   numeric(5,2),  -- Percentage limit
  requires_dual_sign  boolean not null default false,
  requires_mfa        boolean not null default false,
  requires_step_up    boolean not null default false,
  enforcement_mode    text not null default 'enforced' check (enforcement_mode in ('enforced', 'report_only')),
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, entity_type, tier_code)
);

alter table erp.approval_limits enable row level security;

drop policy if exists approval_limits_org_isolation on erp.approval_limits;
create policy approval_limits_org_isolation on erp.approval_limits
  for all using (org_id = erp.current_org_id());

-- Maker-checker trigger: blocks self-approval on both INSERT and UPDATE
create or replace function erp.enforce_maker_checker()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
begin
  if new.status in ('Approved', 'Rejected', 'Changes Requested') and new.decided_by is not null then
    if new.decided_by = new.requested_by then
      raise exception 'Maker-checker violation: requester (%) cannot approve or decide their own request (%)', 
        new.requested_by, coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_maker_checker on erp.approval_requests;
create trigger trg_maker_checker
  before insert or update of status, decided_by on erp.approval_requests
  for each row execute function erp.enforce_maker_checker();

-- -----------------------------------------------------------------------------
-- 3. PRODUCT EXPIRY FLAG (PER-PRODUCT TOGGLE)
-- -----------------------------------------------------------------------------
alter table erp.products
  add column if not exists track_expiry boolean not null default false;

-- -----------------------------------------------------------------------------
-- 4. CUSTOMER METADATA (LEGACY REF & DEALER FLAG)
-- -----------------------------------------------------------------------------
alter table erp.customers
  add column if not exists legacy_ref text,
  add column if not exists is_dealer boolean not null default false,
  add column if not exists custom_type_label text;

-- -----------------------------------------------------------------------------
-- 5. SUPPLIER DISCREPANCY CASES (SHORTAGES, DAMAGE, QC REJECTIONS)
-- -----------------------------------------------------------------------------
create table if not exists erp.supplier_discrepancy_cases (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  case_number         text not null, -- e.g. DISC-2026-00001
  po_id               uuid references erp.purchase_orders(id) on delete restrict,
  grn_id              uuid references erp.goods_receipt_notes(id) on delete restrict,
  supplier_id         uuid not null references erp.suppliers(id) on delete restrict,
  status              text not null default 'Open'
                        check (status in ('Open', 'Supplier Notified', 'Supplier Confirmed',
                                          'Replacement Pending', 'Return Pending',
                                          'Credit Note Received', 'Resolved', 'Written Off')),
  shortage_quantity   numeric(12,3) not null default 0,
  damaged_quantity    numeric(12,3) not null default 0,
  rejected_quantity   numeric(12,3) not null default 0,
  estimated_claim_amt numeric(14,2) not null default 0,
  agreed_settlement_amt numeric(14,2) default 0,
  resolution_type     text check (resolution_type in ('replacement', 'return_to_vendor', 'credit_note', 'price_discount', 'write_off')),
  sla_due_at          timestamptz,
  created_by          uuid references erp.users(id) on delete restrict,
  resolved_at         timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, case_number)
);

alter table erp.supplier_discrepancy_cases enable row level security;

drop policy if exists supplier_discrepancy_cases_org_isolation on erp.supplier_discrepancy_cases;
create policy supplier_discrepancy_cases_org_isolation on erp.supplier_discrepancy_cases
  for all using (org_id = erp.current_org_id());

-- Communication Thread for Discrepancy Cases
create table if not exists erp.supplier_discrepancy_messages (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  case_id             uuid not null references erp.supplier_discrepancy_cases(id) on delete restrict,
  sender_type         text not null check (sender_type in ('internal_user', 'supplier', 'transporter', 'system')),
  sender_user_id      uuid references erp.users(id) on delete set null,
  sender_name         text not null,
  message_body        text not null,
  attachments         jsonb not null default '[]'::jsonb,
  is_internal_note    boolean not null default false,
  created_at          timestamptz not null default now()
);

alter table erp.supplier_discrepancy_messages enable row level security;

drop policy if exists supplier_discrepancy_messages_org_isolation on erp.supplier_discrepancy_messages;
create policy supplier_discrepancy_messages_org_isolation on erp.supplier_discrepancy_messages
  for all using (org_id = erp.current_org_id());

-- -----------------------------------------------------------------------------
-- 6. RETURN-TO-VENDOR (RTV) & GATE PASS TRACKING
-- -----------------------------------------------------------------------------
create table if not exists erp.supplier_returns (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  rtv_number          text not null, -- e.g. RTV-2026-00001
  case_id             uuid references erp.supplier_discrepancy_cases(id) on delete restrict,
  supplier_id         uuid not null references erp.suppliers(id) on delete restrict,
  warehouse_id        uuid not null references erp.warehouses(id) on delete restrict,
  status              text not null default 'draft' check (status in ('draft', 'authorized', 'dispatched', 'delivered')),
  gate_pass_number    text,
  transporter_name    text,
  vehicle_number      text,
  lr_docket_number    text,
  total_packages      int not null default 1,
  gross_weight_kg     numeric(10,2),
  authorized_by       uuid references erp.users(id) on delete restrict,
  dispatched_at       timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, rtv_number)
);

alter table erp.supplier_returns enable row level security;

drop policy if exists supplier_returns_org_isolation on erp.supplier_returns;
create policy supplier_returns_org_isolation on erp.supplier_returns
  for all using (org_id = erp.current_org_id());

-- -----------------------------------------------------------------------------
-- 7. CUSTOMER REFUNDS (SALES & SERVICE)
-- -----------------------------------------------------------------------------
create table if not exists erp.customer_refunds (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  refund_number       text not null, -- e.g. RFD-2026-00001
  customer_id         uuid not null references erp.customers(id) on delete restrict,
  invoice_id          uuid references erp.invoices(id) on delete restrict,
  service_ticket_id   uuid,
  amount              numeric(14,2) not null check (amount > 0),
  reason              text not null,
  method              text not null default 'bank_transfer' check (method in ('bank_transfer', 'credit_note', 'replacement')),
  status              text not null default 'pending_review'
                        check (status in ('pending_review', 'approved', 'rejected', 'processed')),
  requested_by        uuid references erp.users(id) on delete restrict,
  reviewed_by         uuid references erp.users(id) on delete restrict,
  admin_approved_by   uuid references erp.users(id) on delete restrict,
  paid_at             timestamptz,
  payout_reference    text,
  idempotency_key     text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, refund_number),
  unique (org_id, idempotency_key)
);

alter table erp.customer_refunds enable row level security;

drop policy if exists customer_refunds_org_isolation on erp.customer_refunds;
create policy customer_refunds_org_isolation on erp.customer_refunds
  for all using (org_id = erp.current_org_id());

-- -----------------------------------------------------------------------------
-- 8. CUSTOMER MACHINERY INSTALLED BASE (FIELD SERVICE)
-- -----------------------------------------------------------------------------
create table if not exists erp.customer_machinery (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete restrict,
  customer_id           uuid not null references erp.customers(id) on delete restrict,
  machine_serial_number text not null,
  model_name            text not null,
  manufacturer          text default 'Tzmicha Machinery',
  installation_date     date not null default current_date,
  warranty_start_date   date not null default current_date,
  warranty_end_date     date not null,
  is_under_warranty     boolean not null default true,
  amc_status            text not null default 'none' check (amc_status in ('none', 'active', 'expired', 'renewed')),
  amc_start_date        date,
  amc_end_date          date,
  operating_location    text,
  notes                 text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (org_id, machine_serial_number)
);

alter table erp.customer_machinery enable row level security;

drop policy if exists customer_machinery_org_isolation on erp.customer_machinery;
create policy customer_machinery_org_isolation on erp.customer_machinery
  for all using (org_id = erp.current_org_id());
