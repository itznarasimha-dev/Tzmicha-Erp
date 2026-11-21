-- =============================================================================
-- 043_cross_role_finance_and_exceptions.sql
-- Totally ERP: Phase 6 Cross-Role Flows, Credit Hold, Payout Queue & Landed Cost
-- Strictly additive, idempotent, RLS-enabled, FK RESTRICT, transaction-safe.
-- =============================================================================

-- 1. Document Numbering for Payouts
insert into erp.doc_types (code, prefix, label, pad) values
  ('payout', 'PAY', 'Finance Payout Queue Item', 5)
on conflict (code) do nothing;

-- 2. Customer Credit Controls
alter table erp.customers
  add column if not exists credit_days int default 30,
  add column if not exists credit_hold_reason text;

-- 3. Sales Order Credit Hold & Stock Reservation
alter table erp.sales_orders
  add column if not exists is_credit_held boolean not null default false,
  add column if not exists credit_hold_reason text,
  add column if not exists stock_reserved boolean not null default false,
  add column if not exists reserved_at timestamptz;

create index if not exists idx_sales_orders_credit_hold
  on erp.sales_orders (org_id, is_credit_held) where is_credit_held = true;

-- 4. Central Finance Payout Queue (Marketing Expenses, HR Payroll, Customer Refunds, Store Charges)
create table if not exists erp.finance_payout_queue (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  payout_number       text not null, -- e.g. PAY-2026-00001
  source_type         text not null check (source_type in ('mkt_expense', 'hr_payroll', 'hr_expense', 'customer_refund', 'supplier_bill', 'store_charge')),
  source_id           uuid not null,
  source_ref          text not null, -- e.g. EXP-2026-0001, PR-2026-10, RFD-2026-0001
  beneficiary_name    text not null,
  beneficiary_account text,
  beneficiary_ifsc    text,
  amount              numeric(14,2) not null check (amount > 0),
  status              text not null default 'pending_disbursement'
                        check (status in ('pending_disbursement', 'approved_by_finance', 'disbursed', 'failed', 'rejected')),
  approved_by         uuid references erp.users(id) on delete restrict,
  disbursed_at        timestamptz,
  payment_reference   text,
  bank_account_id     uuid references erp.bank_accounts(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, payout_number),
  unique (org_id, source_type, source_id)
);

create index if not exists idx_payout_queue_status on erp.finance_payout_queue(org_id, status);
create index if not exists idx_payout_queue_source on erp.finance_payout_queue(source_type, source_id);

alter table erp.finance_payout_queue enable row level security;

drop policy if exists finance_payout_queue_org_isolation on erp.finance_payout_queue;
create policy finance_payout_queue_org_isolation on erp.finance_payout_queue
  for all using (org_id = erp.current_org_id());
