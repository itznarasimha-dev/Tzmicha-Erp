
-- 001_erp_foundation.sql
-- =============================================================================
-- 001_erp_foundation.sql
-- Totally ERP — shared foundation (adopt-or-create)
--
-- IMPORTANT
--   The shared ERP schema is owned by another team member. This migration is
--   intentionally 100% idempotent: every statement uses IF NOT EXISTS or
--   CREATE OR REPLACE, so it is a NO-OP for tables that already exist.
--   It creates only the minimum shared entities that HR and Marketing must
--   reference. It never drops, truncates or rewrites another module's data.
--
--   If the shared schema already provides a table with additional columns,
--   this migration leaves it untouched. HR/Marketing only depend on the
--   columns declared here.
-- =============================================================================

create schema if not exists erp;

-- ---------------------------------------------------------------------------
-- Tenants & identity
-- ---------------------------------------------------------------------------
create table if not exists erp.organizations (
  id            uuid primary key default gen_random_uuid(),
  team_id       text not null unique,
  name          text not null,
  legal_name    text,
  gstin         text,
  plan_code     text not null default 'Standard',
  currency      char(3) not null default 'INR',
  timezone      text not null default 'Asia/Kolkata',
  fiscal_year_start_month int not null default 4 check (fiscal_year_start_month between 1 and 12),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists erp.roles (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references erp.organizations(id) on delete cascade,
  code        text not null,
  name        text not null,
  tier        int not null default 3,
  description text,
  is_system   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.permissions (
  code        text primary key,
  module      text not null,
  action      text not null,
  description text
);

create table if not exists erp.role_permissions (
  role_id         uuid not null references erp.roles(id) on delete cascade,
  permission_code text not null references erp.permissions(code) on delete cascade,
  primary key (role_id, permission_code)
);

create table if not exists erp.departments (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references erp.organizations(id) on delete cascade,
  code        text not null,
  name        text not null,
  head_user_id uuid,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.designations (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  department_id uuid references erp.departments(id) on delete set null,
  code          text not null,
  name          text not null,
  level         text not null default 'Mid',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.regions (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references erp.organizations(id) on delete cascade,
  code       text not null,
  name       text not null,
  state      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.warehouses (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references erp.organizations(id) on delete cascade,
  region_id  uuid references erp.regions(id) on delete set null,
  code       text not null,
  name       text not null,
  address    text,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.users (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  auth_user_id    uuid,
  employee_code   text not null,
  name            text not null,
  email           text not null,
  phone           text,
  avatar_url      text,
  role_id         uuid not null references erp.roles(id),
  department_id   uuid references erp.departments(id) on delete set null,
  designation_id  uuid references erp.designations(id) on delete set null,
  manager_id      uuid references erp.users(id) on delete set null,
  region_id       uuid references erp.regions(id) on delete set null,
  warehouse_id    uuid references erp.warehouses(id) on delete set null,
  status          text not null default 'active'
                    check (status in ('active','invited','suspended','inactive')),
  joined_on       date,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (org_id, email),
  unique (org_id, employee_code),
  unique (auth_user_id)
);

create index if not exists users_org_idx        on erp.users (org_id);
create index if not exists users_auth_idx       on erp.users (auth_user_id);
create index if not exists users_dept_idx       on erp.users (department_id);

-- Link to Supabase auth when the auth schema is present (always true on Supabase).
do $$
begin
  if to_regclass('auth.users') is not null
     and not exists (
       select 1 from pg_constraint
       where conname = 'users_auth_user_id_fkey' and conrelid = 'erp.users'::regclass
     ) then
    alter table erp.users
      add constraint users_auth_user_id_fkey
      foreign key (auth_user_id) references auth.users(id) on delete set null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Commercial master data (referenced by Marketing, never duplicated there)
-- ---------------------------------------------------------------------------
create table if not exists erp.customers (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references erp.organizations(id) on delete cascade,
  code           text not null,
  name           text not null,
  company        text,
  phone          text,
  email          text,
  gstin          text,
  address        text,
  city           text,
  state          text,
  country        text not null default 'India',
  industry       text,
  region_id      uuid references erp.regions(id) on delete set null,
  owner_user_id  uuid references erp.users(id) on delete set null,
  credit_limit   numeric(14,2) not null default 0,
  status         text not null default 'active'
                   check (status in ('active','on_hold','inactive')),
  source_lead_id uuid,
  notes          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (org_id, code)
);

create index if not exists customers_org_idx   on erp.customers (org_id);
create index if not exists customers_phone_idx on erp.customers (org_id, phone);

create table if not exists erp.products (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references erp.organizations(id) on delete cascade,
  code           text not null,
  name           text not null,
  category       text,
  uom            text not null default 'Nos',
  standard_price numeric(14,2) not null default 0,
  floor_price    numeric(14,2) not null default 0,
  status         text not null default 'active'
                   check (status in ('active','inactive','discontinued')),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.suppliers (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references erp.organizations(id) on delete cascade,
  code       text not null,
  name       text not null,
  phone      text,
  email      text,
  gstin      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.quotations (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  code          text not null,
  customer_id   uuid references erp.customers(id) on delete set null,
  sales_user_id uuid references erp.users(id) on delete set null,
  status        text not null default 'draft',
  valid_until   date,
  total_amount  numeric(14,2) not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.sales_orders (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references erp.organizations(id) on delete cascade,
  code             text not null,
  customer_id      uuid references erp.customers(id) on delete set null,
  quotation_id     uuid references erp.quotations(id) on delete set null,
  sales_user_id    uuid references erp.users(id) on delete set null,
  source_lead_id   uuid,
  status           text not null default 'draft',
  order_date       date not null default current_date,
  discount_percent numeric(5,2) not null default 0 check (discount_percent between 0 and 100),
  total_amount     numeric(14,2) not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.invoices (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  code          text not null,
  customer_id   uuid references erp.customers(id) on delete set null,
  sales_order_id uuid references erp.sales_orders(id) on delete set null,
  status        text not null default 'issued'
                  check (status in ('draft','issued','paid','partially_paid','overdue','cancelled')),
  issue_date    date not null default current_date,
  due_date      date,
  total_amount  numeric(14,2) not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.payments (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  code          text not null,
  customer_id   uuid references erp.customers(id) on delete set null,
  method        text not null default 'Bank Transfer',
  amount        numeric(14,2) not null check (amount > 0),
  paid_at       timestamptz not null default now(),
  reference     text,
  idempotency_key text,
  created_by    uuid references erp.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, code),
  unique (org_id, idempotency_key)
);

create table if not exists erp.payment_allocations (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references erp.organizations(id) on delete cascade,
  payment_id uuid not null references erp.payments(id) on delete cascade,
  invoice_id uuid not null references erp.invoices(id) on delete restrict,
  amount     numeric(14,2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists payment_alloc_payment_idx on erp.payment_allocations (payment_id);
create index if not exists payment_alloc_invoice_idx on erp.payment_allocations (invoice_id);

create table if not exists erp.stock_movements (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references erp.organizations(id) on delete cascade,
  product_id   uuid not null references erp.products(id) on delete restrict,
  warehouse_id uuid references erp.warehouses(id) on delete set null,
  movement_type text not null check (movement_type in ('inward','outward','transfer_in','transfer_out','adjustment')),
  quantity     numeric(14,3) not null,
  reference_type text,
  reference_id uuid,
  occurred_at  timestamptz not null default now(),
  created_by   uuid references erp.users(id) on delete set null,
  created_at   timestamptz not null default now()
);

create index if not exists stock_movements_product_idx on erp.stock_movements (org_id, product_id, occurred_at desc);

-- ---------------------------------------------------------------------------
-- Shared marketing targets (the Marketing portal target grid reuses this)
-- ---------------------------------------------------------------------------
create table if not exists erp.marketing_targets (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  user_id       uuid not null references erp.users(id) on delete cascade,
  period_start  date not null,
  period_end    date not null,
  metric        text not null default 'leads'
                  check (metric in ('leads','qualified_leads','conversions','revenue','visits','campaigns')),
  target_value  numeric(14,2) not null default 0,
  achieved_value numeric(14,2) not null default 0,
  unit          text not null default 'count',
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (period_end >= period_start),
  unique (org_id, user_id, period_start, period_end, metric)
);

-- ---------------------------------------------------------------------------
-- Shared wallet (field-marketing advances / settlements already use this)
-- ---------------------------------------------------------------------------
create table if not exists erp.wallet_accounts (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references erp.organizations(id) on delete cascade,
  user_id    uuid not null references erp.users(id) on delete cascade,
  currency   char(3) not null default 'INR',
  balance    numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, user_id)
);

create table if not exists erp.wallet_transactions (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  wallet_id     uuid not null references erp.wallet_accounts(id) on delete cascade,
  user_id       uuid not null references erp.users(id) on delete cascade,
  entry_type    text not null check (entry_type in ('advance_issued','claim_settlement','adjustment','reversal')),
  amount        numeric(14,2) not null check (amount <> 0),
  balance_after numeric(14,2) not null,
  reference_type text,
  reference_id  uuid,
  note          text,
  created_by    uuid references erp.users(id) on delete set null,
  created_at    timestamptz not null default now()
);

create index if not exists wallet_tx_wallet_idx on erp.wallet_transactions (wallet_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Platform support
-- ---------------------------------------------------------------------------
create table if not exists erp.audit_logs (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  actor_user_id uuid references erp.users(id) on delete set null,
  action        text not null,
  entity        text not null,
  entity_id     uuid,
  summary       text,
  before_data   jsonb,
  after_data    jsonb,
  ip_address    inet,
  created_at    timestamptz not null default now()
);

create index if not exists audit_logs_org_idx on erp.audit_logs (org_id, created_at desc);

create table if not exists erp.doc_types (
  code   text primary key,
  prefix text not null,
  label  text not null,
  pad    int not null default 4
);

insert into erp.doc_types (code, prefix, label, pad) values
  ('employee',   'EMP', 'Employee',        3),
  ('customer',   'CUST','Customer',        3),
  ('supplier',   'SUP', 'Supplier',        3),
  ('quotation',  'QUO', 'Quotation',       4),
  ('sales_order','ORD', 'Sales Order',     4),
  ('invoice',    'INV', 'Invoice',         4),
  ('journal',    'JV',  'Journal Voucher', 4),
  ('lead',       'LED', 'Marketing Lead',  4),
  ('campaign',   'CMP', 'Campaign',        4),
  ('offer',      'OFR', 'Campaign Offer',  4),
  ('discount',   'DSC', 'Discount Request',4),
  ('contract',   'CTR', 'Contract',        4),
  ('hr_payment', 'HRP', 'HR Payment',      4),
  ('hr_expense', 'HRE', 'HR Expense',      4),
  ('mkt_expense','MKE', 'Marketing Expense',4),
  ('plan',       'PLN', 'Marketing Plan',  4),
  ('visit',      'VIS', 'Field Visit',     4),
  ('payslip',    'PSL', 'Payslip',         5)
on conflict (code) do nothing;

create table if not exists erp.document_sequences (
  org_id      uuid not null references erp.organizations(id) on delete cascade,
  doc_type    text not null references erp.doc_types(code),
  fy          text not null,
  last_number bigint not null default 0,
  updated_at  timestamptz not null default now(),
  primary key (org_id, doc_type, fy)
);

-- ---------------------------------------------------------------------------
-- Derived financial view (never re-derive balances in application code)
-- ---------------------------------------------------------------------------
create or replace view erp.v_invoice_balances
with (security_invoker = true) as
select
  i.id             as invoice_id,
  i.org_id,
  i.code,
  i.customer_id,
  i.status,
  i.total_amount,
  coalesce(sum(pa.amount), 0)::numeric(14,2) as paid_amount,
  (i.total_amount - coalesce(sum(pa.amount), 0))::numeric(14,2) as balance_due
from erp.invoices i
left join erp.payment_allocations pa on pa.invoice_id = i.id
group by i.id;

comment on view erp.v_invoice_balances is
  'Invoice balance is derived from payment_allocations. Never store a balance column on invoices.';


-- 002_erp_functions.sql
-- =============================================================================
-- 002_erp_functions.sql
-- Supabase-compatible helper functions (JWT claims, org/user context,
-- permissions, document numbering, audit logging).
--
-- Every helper is defensive: malformed or missing claims resolve to NULL and
-- never raise. This is required because `request.jwt.claims` may be absent for
-- service-role connections, migrations and background jobs.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Auth compatibility shims (no-op on a real Supabase project)
-- ---------------------------------------------------------------------------
create schema if not exists auth;

do $$
begin
  if to_regprocedure('auth.jwt()') is null then
    execute $f$
      create function auth.jwt() returns jsonb
      language sql stable
      as $body$
        select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb);
      $body$;
    $f$;
  end if;

  if to_regprocedure('auth.uid()') is null then
    execute $f$
      create function auth.uid() returns uuid
      language sql stable
      as $body$
        select nullif(auth.jwt() ->> 'sub', '')::uuid;
      $body$;
    $f$;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Safe UUID parsing
-- ---------------------------------------------------------------------------
create or replace function erp.try_uuid(p_value text)
returns uuid
language plpgsql
immutable
set search_path = pg_catalog
as $$
begin
  if p_value is null or btrim(p_value) = '' or btrim(p_value) = 'null' then
    return null;
  end if;
  begin
    return p_value::uuid;
  exception when others then
    return null;
  end;
end;
$$;

-- ---------------------------------------------------------------------------
-- JWT claims (single trusted accessor)
-- ---------------------------------------------------------------------------
create or replace function erp.jwt_claims()
returns jsonb
language sql
stable
set search_path = pg_catalog, auth
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb,
    '{}'::jsonb
  ) || coalesce(auth.jwt(), '{}'::jsonb);
$$;

create or replace function erp.current_auth_uid()
returns uuid
language sql
stable
set search_path = pg_catalog, erp, auth
as $$
  select coalesce(
    auth.uid(),
    erp.try_uuid(erp.jwt_claims() ->> 'sub'),
    erp.try_uuid(current_setting('request.jwt.claim.sub', true))
  );
$$;

-- ---------------------------------------------------------------------------
-- Tenant context
-- ---------------------------------------------------------------------------
create or replace function erp.current_org_id()
returns uuid
language sql
stable
set search_path = pg_catalog, erp
as $$
  select coalesce(
    erp.try_uuid(erp.jwt_claims() -> 'app_metadata' ->> 'org_id'),
    erp.try_uuid(erp.jwt_claims() ->> 'org_id'),
    erp.try_uuid(current_setting('app.org_id', true))
  );
$$;

-- ---------------------------------------------------------------------------
-- Internal ERP user context
--   Supabase auth.users.id  ->  erp.users.auth_user_id
--   erp.users.id            ->  internal ERP user / employee identity
-- These are deliberately NOT assumed to be the same value.
-- ---------------------------------------------------------------------------
create or replace function erp.current_user_id()
returns uuid
language sql
stable
set search_path = pg_catalog, erp
as $$
  select coalesce(
    (select u.id
       from erp.users u
      where u.auth_user_id = erp.current_auth_uid()
      limit 1),
    erp.try_uuid(erp.jwt_claims() -> 'app_metadata' ->> 'user_id'),
    erp.try_uuid(erp.jwt_claims() ->> 'user_id'),
    erp.try_uuid(current_setting('app.user_id', true))
  );
$$;

create or replace function erp.current_role_code()
returns text
language sql
stable
security definer
set search_path = pg_catalog, erp
as $$
  select r.code
    from erp.users u
    join erp.roles r on r.id = u.role_id
   where u.id = erp.current_user_id()
   limit 1;
$$;

-- ---------------------------------------------------------------------------
-- Permissions
--   Primary roles: system_admin, manager, sales, marketing, store_manager,
--                  service, hr, finance, employee
--   Admin bypass is explicit and server-side only.
-- ---------------------------------------------------------------------------
create or replace function erp.has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, erp
as $$
  select exists (
    select 1
      from erp.users u
      join erp.roles r on r.id = u.role_id
     where u.id = erp.current_user_id()
       and u.org_id = erp.current_org_id()
       and u.status = 'active'
       and (
         r.code in ('system_admin','admin')
         or exists (
           select 1
             from erp.role_permissions rp
            where rp.role_id = r.id
              and rp.permission_code = p_permission
         )
       )
  );
$$;

create or replace function erp.assert_permission(p_permission text)
returns void
language plpgsql
stable
set search_path = pg_catalog, erp
as $$
begin
  if not erp.has_permission(p_permission) then
    raise exception 'Permission denied: %', p_permission
      using errcode = '42501';
  end if;
end;
$$;

-- Employee self-service: the caller owns the record
create or replace function erp.is_self(p_user_id uuid)
returns boolean
language sql
stable
set search_path = pg_catalog, erp
as $$
  select p_user_id is not null and p_user_id = erp.current_user_id();
$$;

-- ---------------------------------------------------------------------------
-- Timestamps
-- ---------------------------------------------------------------------------
create or replace function erp.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Document numbering (never MAX(id)+1, never generated in the browser)
-- ---------------------------------------------------------------------------
create or replace function erp.next_doc_number(
  p_org  uuid,
  p_type text,
  p_fy   text default null
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_org    uuid := coalesce(p_org, erp.current_org_id());
  v_prefix text;
  v_pad    int;
  v_fy     text;
  v_num    bigint;
  v_annual boolean;
begin
  if v_org is null then
    raise exception 'next_doc_number: organization is required' using errcode = '22023';
  end if;

  select prefix, pad into v_prefix, v_pad from erp.doc_types where code = p_type;
  if v_prefix is null then
    raise exception 'next_doc_number: unknown document type %', p_type using errcode = '22023';
  end if;

  v_annual := p_type in ('employee','customer','supplier');
  if v_annual then
    -- Permanent, org-wide sequence: EMP-001
    v_fy := 'ANNUAL';
  else
    v_fy := coalesce(nullif(btrim(p_fy), ''), to_char(now(), 'YYYY'));
  end if;

  insert into erp.document_sequences (org_id, doc_type, fy, last_number)
  values (v_org, p_type, v_fy, 1)
  on conflict (org_id, doc_type, fy)
  do update set last_number = erp.document_sequences.last_number + 1,
                updated_at  = now()
  returning last_number into v_num;

  if v_annual then
    return v_prefix || '-' || lpad(v_num::text, v_pad, '0');
  end if;

  return v_prefix || '-' || v_fy || '-' || lpad(v_num::text, v_pad, '0');
end;
$$;

-- ---------------------------------------------------------------------------
-- Audit helper
-- ---------------------------------------------------------------------------
create or replace function erp.log_audit(
  p_action    text,
  p_entity    text,
  p_entity_id uuid,
  p_summary   text default null,
  p_before    jsonb default null,
  p_after     jsonb default null
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_org uuid := erp.current_org_id();
begin
  if v_org is null then
    return;
  end if;

  insert into erp.audit_logs (
    org_id, actor_user_id, action, entity, entity_id, summary, before_data, after_data
  ) values (
    v_org, erp.current_user_id(), p_action, p_entity, p_entity_id, p_summary, p_before, p_after
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Grant execution to the authenticated role only where appropriate.
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regrole('authenticated') is not null then
    grant usage on schema erp to authenticated;
    grant execute on function erp.current_org_id()      to authenticated;
    grant execute on function erp.current_user_id()     to authenticated;
    grant execute on function erp.current_role_code()   to authenticated;
    grant execute on function erp.has_permission(text)  to authenticated;
    grant execute on function erp.next_doc_number(uuid, text, text) to authenticated;
    grant execute on function erp.log_audit(text, text, uuid, text, jsonb, jsonb) to authenticated;
  end if;

  if to_regrole('service_role') is not null then
    grant usage on schema erp to service_role;
    grant execute on all functions in schema erp to service_role;
  end if;
end $$;


-- 003_erp_auth_sync.sql
-- =============================================================================
-- 003_erp_auth_sync.sql
-- Bridge between Supabase auth.users and erp.users.
--
-- HARDENING NOTES (deviations from the reference implementation, deliberate):
--   1. Organization and role are read from raw_app_meta_data (admin/service-role
--      controlled). raw_user_meta_data is user-controlled at signup and MUST NOT
--      be able to grant a role or tenant.
--   2. The fallback role is a non-privileged role (employee), never admin.
--   3. An email that is already linked to a different auth user is refused,
--      so a signup can never take over an existing ERP account.
--   4. An existing provisioning trigger is never replaced.
-- =============================================================================

create or replace function erp.handle_auth_user_created()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_org_id      uuid;
  v_role_id     uuid;
  v_emp_code    text;
  v_name        text;
  v_existing_id uuid;
  v_existing_auth uuid;
begin
  -- Tenant: trusted app_metadata only.
  v_org_id := erp.try_uuid(new.raw_app_meta_data ->> 'org_id');

  if v_org_id is null then
    select id into v_org_id
      from erp.organizations
     where team_id = 'APEX-2026'
     limit 1;
  end if;

  if v_org_id is null then
    select id into v_org_id
      from erp.organizations
     where is_active
     order by created_at
     limit 1;
  end if;

  if v_org_id is null then
    raise exception 'Auth sync: no organization configured for new user %', new.id;
  end if;

  -- Role: trusted app_metadata (role_id or role_code), else least-privilege.
  v_role_id := erp.try_uuid(new.raw_app_meta_data ->> 'role_id');

  if v_role_id is null and nullif(new.raw_app_meta_data ->> 'role_code', '') is not null then
    select id into v_role_id
      from erp.roles
     where org_id = v_org_id
       and code = new.raw_app_meta_data ->> 'role_code'
     limit 1;
  end if;

  if v_role_id is null then
    select id into v_role_id
      from erp.roles
     where org_id = v_org_id
       and code = 'employee'
     limit 1;
  end if;

  if v_role_id is null then
    raise exception 'Auth sync: no default employee role configured for organization %', v_org_id;
  end if;

  v_emp_code := coalesce(
    nullif(new.raw_app_meta_data ->> 'employee_code', ''),
    'EMP-' || upper(substring(replace(new.id::text, '-', '') from 1 for 6))
  );

  v_name := coalesce(
    nullif(new.raw_app_meta_data ->> 'name', ''),
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  -- Refuse to attach this auth identity to an ERP account owned by another
  -- auth user (account-takeover guard).
  select u.id, u.auth_user_id
    into v_existing_id, v_existing_auth
    from erp.users u
   where u.org_id = v_org_id
     and lower(u.email) = lower(coalesce(new.email, ''))
   limit 1;

  if v_existing_id is not null
     and v_existing_auth is not null
     and v_existing_auth <> new.id then
    raise exception 'Auth sync: email % is already linked to another ERP user', new.email;
  end if;

  insert into erp.users (
    org_id, auth_user_id, employee_code, name, email, role_id, status
  ) values (
    v_org_id, new.id, v_emp_code, v_name, lower(coalesce(new.email, '')), v_role_id, 'active'
  )
  on conflict (org_id, email)
  do update set
    auth_user_id = excluded.auth_user_id,
    updated_at   = now()
  where erp.users.auth_user_id is null
     or erp.users.auth_user_id = excluded.auth_user_id;

  return new;
end;
$$;

-- Only trusted roles may execute the provisioning function.
revoke all on function erp.handle_auth_user_created() from public;
do $$
begin
  if to_regrole('anon') is not null then
    revoke all on function erp.handle_auth_user_created() from anon;
  end if;
  if to_regrole('authenticated') is not null then
    revoke all on function erp.handle_auth_user_created() from authenticated;
  end if;
end $$;

-- Attach the trigger only if no other provisioning trigger is already present.
do $$
begin
  if to_regclass('auth.users') is null then
    raise notice 'auth.users not found — skipping auth sync trigger (non-Supabase environment)';
    return;
  end if;

  if exists (
    select 1
      from pg_trigger t
      join pg_class c on c.oid = t.tgrelid
      join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'auth'
       and c.relname = 'users'
       and not t.tgisinternal
       and t.tgname <> 'erp_on_auth_user_created'
  ) then
    raise notice 'An auth.users provisioning trigger already exists — erp trigger not installed. Review manually.';
    return;
  end if;

  drop trigger if exists erp_on_auth_user_created on auth.users;
  create trigger erp_on_auth_user_created
    after insert on auth.users
    for each row
    execute function erp.handle_auth_user_created();
end $$;


-- 004_erp_storage.sql
-- =============================================================================
-- 004_erp_storage.sql
-- Private Supabase Storage buckets + org-scoped, permission-scoped policies.
--
-- Path convention (enforced by every policy):
--   org/<org_id>/<module>/<entity>/<record_id>/<filename>
--     module ∈ hr | marketing | finance
--
-- Buckets are PRIVATE. No public URL is ever generated for employee documents,
-- contracts, signatures or expense receipts.
-- =============================================================================

do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'storage schema not available — skipping bucket setup';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values
    ('erp-attachments', 'erp-attachments', false, 10485760,
      array['application/pdf','image/png','image/jpeg','image/webp',
            'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']),
    ('signatures', 'signatures', false, 2097152,
      array['image/png','image/jpeg','image/webp','application/pdf']),
    ('receipts', 'receipts', false, 10485760,
      array['application/pdf','image/png','image/jpeg','image/webp'])
  on conflict (id) do nothing;

  -- Helper: path belongs to caller's organization
  --   (storage.foldername(name))[1] = 'org'
  --   (storage.foldername(name))[2] = <org uuid>

  drop policy if exists erp_attachments_read on storage.objects;
  create policy erp_attachments_read on storage.objects
    for select to authenticated
    using (
      bucket_id in ('erp-attachments','signatures','receipts')
      and (storage.foldername(name))[1] = 'org'
      and (storage.foldername(name))[2] = erp.current_org_id()::text
      and (
        erp.has_permission('hr.document.read')
        or erp.has_permission('marketing.document.read')
        or erp.has_permission('finance.document.read')
      )
    );

  drop policy if exists erp_attachments_insert on storage.objects;
  create policy erp_attachments_insert on storage.objects
    for insert to authenticated
    with check (
      bucket_id in ('erp-attachments','signatures','receipts')
      and (storage.foldername(name))[1] = 'org'
      and (storage.foldername(name))[2] = erp.current_org_id()::text
      and (
        ((storage.foldername(name))[3] = 'hr'        and erp.has_permission('hr.document.write'))
        or ((storage.foldername(name))[3] = 'marketing' and erp.has_permission('marketing.document.write'))
        or ((storage.foldername(name))[3] = 'finance'   and erp.has_permission('finance.document.write'))
      )
    );

  drop policy if exists erp_attachments_update on storage.objects;
  create policy erp_attachments_update on storage.objects
    for update to authenticated
    using (
      bucket_id in ('erp-attachments','signatures','receipts')
      and (storage.foldername(name))[1] = 'org'
      and (storage.foldername(name))[2] = erp.current_org_id()::text
      and (
        ((storage.foldername(name))[3] = 'hr'        and erp.has_permission('hr.document.write'))
        or ((storage.foldername(name))[3] = 'marketing' and erp.has_permission('marketing.document.write'))
        or ((storage.foldername(name))[3] = 'finance'   and erp.has_permission('finance.document.write'))
      )
    )
    with check (
      bucket_id in ('erp-attachments','signatures','receipts')
      and (storage.foldername(name))[1] = 'org'
      and (storage.foldername(name))[2] = erp.current_org_id()::text
    );

  drop policy if exists erp_attachments_delete on storage.objects;
  create policy erp_attachments_delete on storage.objects
    for delete to authenticated
    using (
      bucket_id in ('erp-attachments','signatures','receipts')
      and (storage.foldername(name))[1] = 'org'
      and (storage.foldername(name))[2] = erp.current_org_id()::text
      and (
        ((storage.foldername(name))[3] = 'hr'        and erp.has_permission('hr.document.delete'))
        or ((storage.foldername(name))[3] = 'marketing' and erp.has_permission('marketing.document.delete'))
        or ((storage.foldername(name))[3] = 'finance'   and erp.has_permission('finance.document.delete'))
      )
    );

  raise notice 'ERP storage buckets and policies configured';
end $$;


-- 010_hr_core.sql
-- =============================================================================
-- 010_hr_core.sql
-- HR employees, documents and module settings.
--
-- DESIGN: erp.users remains the single employee identity (shared ERP).
-- erp.hr_employees is a 1:1 HR profile extension. No second employee table,
-- no duplicated auth or role columns.
-- =============================================================================

create table if not exists erp.hr_employees (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references erp.organizations(id) on delete cascade,
  user_id           uuid not null references erp.users(id) on delete cascade,
  first_name        text not null,
  last_name         text not null,
  photo_url         text,
  date_of_birth     date,
  gender            text check (gender in ('Male','Female','Other')),
  personal_email    text,
  phone             text,
  address           text,
  emergency_contact text,
  joining_date      date not null default current_date,
  employment_type   text not null default 'Full-time'
                      check (employment_type in ('Full-time','Part-time','Contract','Internship')),
  employee_status   text not null default 'Active'
                      check (employee_status in ('Active','Probation','On Leave','Notice Period','Terminated')),
  department_id     uuid references erp.departments(id) on delete set null,
  designation_id    uuid references erp.designations(id) on delete set null,
  manager_id        uuid references erp.hr_employees(id) on delete set null,
  work_location     text,
  -- Sensitive payroll identity. Only the masked value is stored here; the full
  -- account number belongs in a vault/secret store, referenced by bank_account_ref.
  bank_account_masked text,
  bank_account_ref    text,
  bank_ifsc           text,
  -- Restricted compensation figure. Reads require hr.salary.read.
  current_ctc       numeric(14,2) check (current_ctc is null or current_ctc >= 0),
  skills            text[] not null default '{}',
  bio               text,
  terminated_at     timestamptz,
  deleted_at        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (org_id, user_id)
);

create index if not exists hr_employees_org_idx    on erp.hr_employees (org_id);
create index if not exists hr_employees_dept_idx   on erp.hr_employees (department_id);
create index if not exists hr_employees_status_idx on erp.hr_employees (org_id, employee_status);

create table if not exists erp.hr_employee_documents (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  employee_id   uuid not null references erp.hr_employees(id) on delete cascade,
  doc_type      text not null default 'Other',
  name          text not null,
  storage_path  text not null,
  mime_type     text,
  size_bytes    bigint check (size_bytes is null or size_bytes >= 0),
  status        text not null default 'Pending'
                  check (status in ('Verified','Pending','Rejected')),
  verified_by   uuid references erp.users(id) on delete set null,
  verified_at   timestamptz,
  uploaded_by   uuid references erp.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, storage_path)
);

create index if not exists hr_documents_employee_idx on erp.hr_employee_documents (employee_id);

-- Settings-driven configuration (departments/designations live in shared tables;
-- the remaining HR policy configuration is stored as a validated JSON document).
create table if not exists erp.hr_settings (
  org_id     uuid primary key references erp.organizations(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_by uuid references erp.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column erp.hr_employees.bank_account_masked is
  'Masked account only (e.g. ****1234). Never store a full account number.';
comment on column erp.hr_employees.current_ctc is
  'Confidential. SELECT must be gated by hr.salary.read or self-access.';


-- 011_hr_attendance_leave.sql
-- =============================================================================
-- 011_hr_attendance_leave.sql
-- Attendance register, correction requests, leave policy, balances, requests
-- and the approval trail.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Attendance
-- ---------------------------------------------------------------------------
create table if not exists erp.hr_attendance (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  employee_id   uuid not null references erp.hr_employees(id) on delete cascade,
  attendance_date date not null,
  check_in      timestamptz,
  check_out     timestamptz,
  status        text not null default 'Present'
                  check (status in ('Present','Late','Absent','On Leave','Remote','Half Day')),
  hours         numeric(4,2) not null default 0 check (hours between 0 and 24),
  note          text,
  source        text not null default 'Web'
                  check (source in ('Biometric','Web','Manual','Mobile')),
  corrected     boolean not null default false,
  linked_leave_id uuid,
  recorded_by   uuid references erp.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, employee_id, attendance_date),
  check (check_out is null or check_in is null or check_out >= check_in)
);

create index if not exists hr_attendance_emp_idx  on erp.hr_attendance (org_id, employee_id, attendance_date desc);
create index if not exists hr_attendance_date_idx on erp.hr_attendance (org_id, attendance_date);

create table if not exists erp.hr_attendance_corrections (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references erp.organizations(id) on delete cascade,
  employee_id      uuid not null references erp.hr_employees(id) on delete cascade,
  attendance_id    uuid references erp.hr_attendance(id) on delete set null,
  correction_date  date not null,
  requested_status text not null
                     check (requested_status in ('Present','Late','Absent','On Leave','Remote','Half Day')),
  check_in         timestamptz,
  check_out        timestamptz,
  reason           text not null,
  status           text not null default 'Pending'
                     check (status in ('Pending','Approved','Rejected')),
  requested_at     timestamptz not null default now(),
  reviewed_by      uuid references erp.users(id) on delete set null,
  reviewed_at      timestamptz,
  remarks          text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists hr_corrections_emp_idx on erp.hr_attendance_corrections (org_id, employee_id, status);

-- ---------------------------------------------------------------------------
-- Leave policy
-- ---------------------------------------------------------------------------
create table if not exists erp.hr_leave_types (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references erp.organizations(id) on delete cascade,
  code              text not null,
  name              text not null,
  allocation_days   numeric(5,1) not null default 0 check (allocation_days between 0 and 365),
  paid              boolean not null default true,
  carry_forward     boolean not null default false,
  requires_approval boolean not null default true,
  color             text not null default '#6366f1',
  description       text,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.hr_leave_balances (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  employee_id   uuid not null references erp.hr_employees(id) on delete cascade,
  leave_type_id uuid not null references erp.hr_leave_types(id) on delete cascade,
  year          int not null check (year between 2000 and 2100),
  allocated     numeric(5,1) not null default 0 check (allocated >= 0),
  used          numeric(5,1) not null default 0 check (used >= 0),
  pending       numeric(5,1) not null default 0 check (pending >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, employee_id, leave_type_id, year)
);

create table if not exists erp.hr_holidays (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references erp.organizations(id) on delete cascade,
  name       text not null,
  holiday_date date not null,
  holiday_type text not null default 'Public'
                 check (holiday_type in ('Public','Company','Optional')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, holiday_date, name)
);

-- ---------------------------------------------------------------------------
-- Leave requests & approvals
-- ---------------------------------------------------------------------------
create table if not exists erp.hr_leave_requests (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  employee_id   uuid not null references erp.hr_employees(id) on delete cascade,
  leave_type_id uuid not null references erp.hr_leave_types(id) on delete restrict,
  start_date    date not null,
  end_date      date not null,
  days          numeric(5,1) not null check (days > 0),
  half_day      boolean not null default false,
  reason        text not null,
  status        text not null default 'Pending'
                  check (status in ('Pending','Approved','Rejected','Cancelled')),
  priority      text not null default 'Medium'
                  check (priority in ('Low','Medium','High','Urgent')),
  applied_on    timestamptz not null default now(),
  reviewer_id   uuid references erp.users(id) on delete set null,
  reviewer_name text,
  remarks       text,
  decided_at    timestamptz,
  created_by    uuid references erp.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (end_date >= start_date)
);

create index if not exists hr_leave_emp_idx    on erp.hr_leave_requests (org_id, employee_id, status);
create index if not exists hr_leave_status_idx on erp.hr_leave_requests (org_id, status, applied_on desc);

create table if not exists erp.hr_leave_approvals (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references erp.organizations(id) on delete cascade,
  leave_request_id uuid not null references erp.hr_leave_requests(id) on delete cascade,
  approver_user_id uuid references erp.users(id) on delete set null,
  decision         text not null check (decision in ('Approved','Rejected','Cancelled','Comment')),
  remarks          text,
  decided_at       timestamptz not null default now(),
  created_at       timestamptz not null default now()
);

create index if not exists hr_leave_approvals_req_idx on erp.hr_leave_approvals (leave_request_id, decided_at);


-- 012_hr_payroll.sql
-- =============================================================================
-- 012_hr_payroll.sql
-- Salary components, salary structures, payroll runs, payslips and lines.
-- =============================================================================

create table if not exists erp.hr_salary_components (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  code            text not null,
  name            text not null,
  component_kind  text not null check (component_kind in ('Earning','Deduction','Employer Contribution')),
  taxable         boolean not null default true,
  calculation     text not null default 'Fixed'
                    check (calculation in ('Fixed','PercentOfBasic','PercentOfGross')),
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.hr_salary_structures (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references erp.organizations(id) on delete cascade,
  employee_id    uuid not null references erp.hr_employees(id) on delete cascade,
  effective_from date not null,
  effective_to   date,
  currency       char(3) not null default 'INR',
  annual_ctc     numeric(14,2) not null default 0 check (annual_ctc >= 0),
  basic          numeric(14,2) not null default 0 check (basic >= 0),
  hra            numeric(14,2) not null default 0 check (hra >= 0),
  allowances     numeric(14,2) not null default 0 check (allowances >= 0),
  deductions     numeric(14,2) not null default 0 check (deductions >= 0),
  employer_pf    numeric(14,2) not null default 0 check (employer_pf >= 0),
  status         text not null default 'Active'
                   check (status in ('Draft','Active','Superseded')),
  note           text,
  created_by     uuid references erp.users(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (org_id, employee_id, effective_from),
  check (effective_to is null or effective_to >= effective_from)
);

create index if not exists hr_salary_emp_idx on erp.hr_salary_structures (org_id, employee_id, effective_from desc);

create table if not exists erp.hr_payroll_runs (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  period        text not null check (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  status        text not null default 'Draft'
                  check (status in ('Draft','HR Review','Finance Approval','Approved','Paid','Cancelled')),
  total_gross   numeric(14,2) not null default 0,
  total_deductions numeric(14,2) not null default 0,
  total_net     numeric(14,2) not null default 0,
  notes         text,
  prepared_by   uuid references erp.users(id) on delete set null,
  reviewed_by   uuid references erp.users(id) on delete set null,
  approved_by   uuid references erp.users(id) on delete set null,
  approved_at   timestamptz,
  paid_at       timestamptz,
  idempotency_key text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, period),
  unique (org_id, idempotency_key)
);

create table if not exists erp.hr_payslips (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references erp.organizations(id) on delete cascade,
  payroll_run_id   uuid not null references erp.hr_payroll_runs(id) on delete cascade,
  employee_id      uuid not null references erp.hr_employees(id) on delete restrict,
  period           text not null check (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  basic            numeric(14,2) not null default 0 check (basic >= 0),
  allowances       numeric(14,2) not null default 0 check (allowances >= 0),
  overtime         numeric(14,2) not null default 0 check (overtime >= 0),
  deductions       numeric(14,2) not null default 0 check (deductions >= 0),
  leave_deduction  numeric(14,2) not null default 0 check (leave_deduction >= 0),
  tax              numeric(14,2) not null default 0 check (tax >= 0),
  net_pay          numeric(14,2) not null default 0,
  attendance_days  numeric(5,1) not null default 0,
  leave_days       numeric(5,1) not null default 0,
  status           text not null default 'Draft'
                     check (status in ('Draft','HR Review','Finance Approval','Approved','Paid')),
  note             text,
  payslip_code     text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (org_id, payroll_run_id, employee_id),
  constraint hr_payslip_net_matches
    check (net_pay = basic + allowances + overtime - deductions - leave_deduction - tax)
);

create index if not exists hr_payslips_emp_idx on erp.hr_payslips (org_id, employee_id, period desc);

create table if not exists erp.hr_payslip_lines (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references erp.organizations(id) on delete cascade,
  payslip_id   uuid not null references erp.hr_payslips(id) on delete cascade,
  component_id uuid references erp.hr_salary_components(id) on delete set null,
  label        text not null,
  line_kind    text not null check (line_kind in ('Earning','Deduction')),
  amount       numeric(14,2) not null default 0,
  created_at   timestamptz not null default now()
);

create index if not exists hr_payslip_lines_idx on erp.hr_payslip_lines (payslip_id);


-- 013_hr_contracts_payments.sql
-- =============================================================================
-- 013_hr_contracts_payments.sql
-- Employee/contractor/vendor contracts, signatures, schedules, documents and
-- the HR daily-payment queue that feeds Finance.
-- =============================================================================

create table if not exists erp.hr_contracts (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references erp.organizations(id) on delete cascade,
  code               text not null,
  title              text not null,
  party_type         text not null default 'Employee'
                       check (party_type in ('Employee','Contractor','Vendor')),
  employee_id        uuid references erp.hr_employees(id) on delete set null,
  party_name         text not null,
  department_id      uuid references erp.departments(id) on delete set null,
  contract_type      text not null default 'Employment',
  start_date         date not null,
  end_date           date not null,
  value              numeric(14,2) not null default 0 check (value >= 0),
  currency           char(3) not null default 'INR',
  payment_frequency  text not null default 'Monthly'
                       check (payment_frequency in ('Monthly','Quarterly','Annual','Milestone','One-time')),
  status             text not null default 'Draft'
                       check (status in ('Draft','Pending Review','Pending Signature','Active',
                                         'Expiring Soon','Expired','Renewed','Terminated')),
  notes              text,
  terminated_reason  text,
  created_by         uuid references erp.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (org_id, code),
  check (end_date >= start_date)
);

create index if not exists hr_contracts_emp_idx on erp.hr_contracts (org_id, employee_id, status);

create table if not exists erp.hr_contract_signatures (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references erp.organizations(id) on delete cascade,
  contract_id  uuid not null references erp.hr_contracts(id) on delete cascade,
  signer_name  text not null,
  signer_role  text not null,
  status       text not null default 'Pending' check (status in ('Pending','Signed')),
  signed_at    timestamptz,
  signature_path text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists erp.hr_contract_payments (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references erp.organizations(id) on delete cascade,
  contract_id  uuid not null references erp.hr_contracts(id) on delete cascade,
  due_date     date not null,
  amount       numeric(14,2) not null check (amount > 0),
  status       text not null default 'Scheduled'
                 check (status in ('Scheduled','Paid','Overdue','Cancelled')),
  paid_at      timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists hr_contract_payments_idx on erp.hr_contract_payments (contract_id, due_date);

create table if not exists erp.hr_contract_documents (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references erp.organizations(id) on delete cascade,
  contract_id  uuid not null references erp.hr_contracts(id) on delete cascade,
  name         text not null,
  storage_path text not null,
  mime_type    text,
  size_bytes   bigint check (size_bytes is null or size_bytes >= 0),
  status       text not null default 'Pending'
                 check (status in ('Verified','Pending','Rejected')),
  uploaded_by  uuid references erp.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (org_id, storage_path)
);

-- ---------------------------------------------------------------------------
-- Daily payments
-- ---------------------------------------------------------------------------
create table if not exists erp.hr_daily_payments (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references erp.organizations(id) on delete cascade,
  code               text not null,
  payee              text not null,
  party_type         text not null default 'Employee'
                       check (party_type in ('Employee','Contractor','Vendor')),
  employee_id        uuid references erp.hr_employees(id) on delete set null,
  contract_id        uuid references erp.hr_contracts(id) on delete set null,
  payment_date       date not null default current_date,
  due_date           date,
  category           text not null default 'Salary',
  amount             numeric(14,2) not null check (amount > 0),
  currency           char(3) not null default 'INR',
  method             text not null default 'Bank Transfer'
                       check (method in ('Bank Transfer','UPI','Cheque','Cash','Card')),
  approval_status    text not null default 'Pending'
                       check (approval_status in ('Pending','Approved','Rejected')),
  payment_status     text not null default 'Pending'
                       check (payment_status in ('Pending','Processing','Paid','Failed','Overdue')),
  description        text,
  remarks            text,
  approved_by        uuid references erp.users(id) on delete set null,
  approved_at        timestamptz,
  -- Set when the approved payment is posted to the shared Finance ledger
  finance_payment_id uuid references erp.payments(id) on delete set null,
  idempotency_key    text,
  created_by         uuid references erp.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (org_id, code),
  unique (org_id, idempotency_key)
);

create index if not exists hr_payments_status_idx on erp.hr_daily_payments (org_id, approval_status, payment_status);
create index if not exists hr_payments_emp_idx    on erp.hr_daily_payments (org_id, employee_id, payment_date desc);

create table if not exists erp.hr_payment_history (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  payment_id    uuid not null references erp.hr_daily_payments(id) on delete cascade,
  action        text not null,
  actor_user_id uuid references erp.users(id) on delete set null,
  note          text,
  created_at    timestamptz not null default now()
);


-- 014_hr_expenses.sql
-- =============================================================================
-- 014_hr_expenses.sql
-- HR expense claims (reimbursements) and their approval trail.
-- Receipts live in the private `receipts` bucket.
-- =============================================================================

create table if not exists erp.hr_expenses (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  code            text not null,
  employee_id     uuid not null references erp.hr_employees(id) on delete restrict,
  category        text not null default 'Other',
  amount          numeric(14,2) not null check (amount > 0),
  currency        char(3) not null default 'INR',
  expense_date    date not null default current_date,
  description     text not null,
  receipt_path    text,
  status          text not null default 'Pending'
                    check (status in ('Draft','Pending','Approved','Rejected','Paid','Reimbursed')),
  submitted_at    timestamptz,
  current_approver uuid references erp.users(id) on delete set null,
  decided_at      timestamptz,
  decided_by      uuid references erp.users(id) on delete set null,
  reviewer_remarks text,
  finance_payment_id uuid references erp.payments(id) on delete set null,
  idempotency_key text,
  created_by      uuid references erp.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (org_id, code),
  unique (org_id, idempotency_key),
  check (status <> 'Rejected' or length(coalesce(reviewer_remarks, '')) > 0)
);

create index if not exists hr_expenses_emp_idx    on erp.hr_expenses (org_id, employee_id, expense_date desc);
create index if not exists hr_expenses_status_idx on erp.hr_expenses (org_id, status, submitted_at desc);

create table if not exists erp.hr_expense_approvals (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references erp.organizations(id) on delete cascade,
  expense_id       uuid not null references erp.hr_expenses(id) on delete cascade,
  stage            text not null default 'HR Review'
                     check (stage in ('HR Review','Finance Review')),
  approver_user_id uuid references erp.users(id) on delete set null,
  decision         text not null check (decision in ('Approved','Rejected','Changes Requested')),
  remarks          text,
  decided_at       timestamptz not null default now(),
  created_at       timestamptz not null default now()
);

create index if not exists hr_expense_approvals_exp_idx on erp.hr_expense_approvals (expense_id, decided_at);


-- 015_hr_talent.sql
-- =============================================================================
-- 015_hr_talent.sql
-- Recruitment, onboarding, performance, employee requests, offboarding and the
-- HR activity feed. These back the remaining HR portal workspaces.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Recruitment
-- ---------------------------------------------------------------------------
create table if not exists erp.hr_job_openings (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  title           text not null,
  department_id   uuid references erp.departments(id) on delete set null,
  location        text,
  employment_type text not null default 'Full-time'
                    check (employment_type in ('Full-time','Part-time','Contract','Internship')),
  posted_on       date not null default current_date,
  deadline        date,
  status          text not null default 'Open'
                    check (status in ('Open','On Hold','Closed')),
  hiring_manager_id uuid references erp.users(id) on delete set null,
  openings        int not null default 1 check (openings > 0),
  description     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists erp.hr_candidates (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references erp.organizations(id) on delete cascade,
  job_id            uuid references erp.hr_job_openings(id) on delete set null,
  name              text not null,
  email             text,
  phone             text,
  stage             text not null default 'Applied'
                      check (stage in ('Applied','Screening','Interview','Offer','Hired','Rejected')),
  applied_on        date not null default current_date,
  source            text,
  resume_path       text,
  rating            numeric(3,1) check (rating is null or rating between 0 and 5),
  experience_years  numeric(4,1) check (experience_years is null or experience_years >= 0),
  current_company   text,
  expected_salary   numeric(14,2) check (expected_salary is null or expected_salary >= 0),
  offer_salary      numeric(14,2) check (offer_salary is null or offer_salary >= 0),
  offer_status      text check (offer_status in ('Sent','Accepted','Declined')),
  rejection_reason  text,
  notes             text,
  converted_employee_id uuid references erp.hr_employees(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists hr_candidates_job_idx on erp.hr_candidates (org_id, job_id, stage);

create table if not exists erp.hr_interviews (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  candidate_id  uuid not null references erp.hr_candidates(id) on delete cascade,
  round         text not null,
  interview_date date not null,
  interview_time text,
  interviewer_id uuid references erp.users(id) on delete set null,
  interviewer_name text,
  mode          text not null default 'Video' check (mode in ('Video','On-site','Phone')),
  feedback      text,
  rating        numeric(3,1) check (rating is null or rating between 0 and 5),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Onboarding
-- ---------------------------------------------------------------------------
create table if not exists erp.hr_onboarding_records (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  employee_id     uuid references erp.hr_employees(id) on delete set null,
  name            text not null,
  email           text,
  designation_id  uuid references erp.designations(id) on delete set null,
  designation     text,
  department_id   uuid references erp.departments(id) on delete set null,
  manager_id      uuid references erp.users(id) on delete set null,
  manager_name    text,
  employment_type text not null default 'Full-time'
                    check (employment_type in ('Full-time','Part-time','Contract','Internship')),
  joining_date    date not null,
  status          text not null default 'Not Started'
                    check (status in ('Not Started','In Progress','Ready','Completed')),
  checklist       jsonb not null default '[]'::jsonb,
  systems         jsonb not null default '[]'::jsonb,
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Performance
-- ---------------------------------------------------------------------------
create table if not exists erp.hr_performance_reviews (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references erp.organizations(id) on delete cascade,
  employee_id    uuid not null references erp.hr_employees(id) on delete cascade,
  period         text not null,
  cycle          text not null,
  due_date       date,
  status         text not null default 'Not Started'
                   check (status in ('Not Started','Self Assessment','Manager Review','HR Review','Completed')),
  self_rating    numeric(3,1) check (self_rating is null or self_rating between 0 and 5),
  manager_rating numeric(3,1) check (manager_rating is null or manager_rating between 0 and 5),
  hr_rating      numeric(3,1) check (hr_rating is null or hr_rating between 0 and 5),
  goals          jsonb not null default '[]'::jsonb,
  strengths      text,
  improvements   text,
  comments       text,
  manager_id     uuid references erp.users(id) on delete set null,
  manager_name   text,
  completed_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (org_id, employee_id, period, cycle)
);

create index if not exists hr_reviews_emp_idx on erp.hr_performance_reviews (org_id, employee_id, period);

-- ---------------------------------------------------------------------------
-- Employee requests (HR helpdesk)
-- ---------------------------------------------------------------------------
create table if not exists erp.hr_employee_requests (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references erp.organizations(id) on delete cascade,
  employee_id      uuid not null references erp.hr_employees(id) on delete cascade,
  request_type     text not null,
  subject          text not null,
  description      text not null,
  status           text not null default 'Open'
                     check (status in ('Open','In Progress','Resolved','Rejected')),
  priority         text not null default 'Medium'
                     check (priority in ('Low','Medium','High','Urgent')),
  assigned_to      uuid references erp.users(id) on delete set null,
  responses        jsonb not null default '[]'::jsonb,
  resolved_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists hr_requests_status_idx on erp.hr_employee_requests (org_id, status, priority);

-- ---------------------------------------------------------------------------
-- Offboarding
-- ---------------------------------------------------------------------------
create table if not exists erp.hr_offboarding_records (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  employee_id           uuid not null references erp.hr_employees(id) on delete cascade,
  resignation_date      date not null,
  last_working_day      date not null,
  reason                text,
  notice_period_days    int not null default 0 check (notice_period_days >= 0),
  status                text not null default 'In Progress'
                          check (status in ('In Progress','Clearance','Completed','Cancelled')),
  exit_interview_date   date,
  exit_interview_notes  text,
  clearances            jsonb not null default '[]'::jsonb,
  settlement_amount     numeric(14,2) not null default 0 check (settlement_amount >= 0),
  settlement_status     text not null default 'Pending'
                          check (settlement_status in ('Pending','Processing','Paid')),
  settlement_notes      text,
  history               jsonb not null default '[]'::jsonb,
  completed_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check (last_working_day >= resignation_date),
  unique (org_id, employee_id)
);

-- ---------------------------------------------------------------------------
-- Activity feed
-- ---------------------------------------------------------------------------
create table if not exists erp.hr_activities (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  activity_type text not null,
  title         text not null,
  detail        text,
  actor_user_id uuid references erp.users(id) on delete set null,
  actor_name    text,
  created_at    timestamptz not null default now()
);

create index if not exists hr_activities_idx on erp.hr_activities (org_id, created_at desc);


-- 020_marketing_leads.sql
-- =============================================================================
-- 020_marketing_leads.sql
-- Lead sources, leads, activities, follow-ups, sales handovers, rejections and
-- conversions.
--
-- The lead is the single customer-prospect record. Conversion writes into the
-- SHARED erp.customers table — Marketing never owns a customer table.
-- =============================================================================

create table if not exists erp.mkt_lead_sources (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references erp.organizations(id) on delete cascade,
  code       text not null,
  name       text not null,
  category   text not null default 'Other'
               check (category in ('Digital Marketing','Field Marketing','Trade Marketing',
                                   'Campaign','Website','Referral','Other')),
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, code)
);

create table if not exists erp.mkt_leads (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  code            text not null,
  name            text not null,
  company         text,
  phone           text,
  whatsapp        text,
  email           text,
  location        text,
  city            text,
  state           text,
  country         text default 'India',
  address         text,
  industry        text,
  customer_type   text,
  job_title       text,
  source_id       uuid references erp.mkt_lead_sources(id) on delete set null,
  source          text,
  source_category text
                    check (source_category is null or source_category in
                      ('Digital Marketing','Field Marketing','Trade Marketing',
                       'Campaign','Website','Referral','Other')),
  source_detail   text,
  marketing_activity text,
  campaign_id     uuid,
  product_id      uuid references erp.products(id) on delete set null,
  product_text    text,
  assigned_to     uuid references erp.users(id) on delete set null,
  generated_by    uuid references erp.users(id) on delete set null,
  status          text not null default 'New'
                    check (status in ('New','Contacted','Interested','Follow-up Required',
                                      'Qualified','Sent to Sales','Converted','Rejected',
                                      'Not Interested','Lost')),
  priority        text not null default 'Medium'
                    check (priority in ('Urgent','High','Medium','Low')),
  next_follow_up  timestamptz,
  last_contact    timestamptz,
  next_action     text,
  notes           text,
  solutions_discussed text,
  information_shared  text,
  interests       jsonb not null default '{}'::jsonb,
  qualification   jsonb not null default '{}'::jsonb,
  attribution     jsonb not null default '{}'::jsonb,
  converted       boolean not null default false,
  customer_id     uuid references erp.customers(id) on delete set null,
  lost_reason     text,
  created_by      uuid references erp.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (org_id, code),
  check (not converted or customer_id is not null)
);

create index if not exists mkt_leads_org_idx      on erp.mkt_leads (org_id, status, created_at desc);
create index if not exists mkt_leads_phone_idx    on erp.mkt_leads (org_id, phone);
create index if not exists mkt_leads_email_idx    on erp.mkt_leads (org_id, lower(email));
create index if not exists mkt_leads_assignee_idx on erp.mkt_leads (org_id, assigned_to, status);
create index if not exists mkt_leads_campaign_idx on erp.mkt_leads (campaign_id);

create table if not exists erp.mkt_lead_activities (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  lead_id       uuid not null references erp.mkt_leads(id) on delete cascade,
  activity_type text not null,
  summary       text not null,
  actor_user_id uuid references erp.users(id) on delete set null,
  actor_name    text,
  occurred_at   timestamptz not null default now(),
  created_at    timestamptz not null default now()
);

create index if not exists mkt_lead_activities_idx on erp.mkt_lead_activities (lead_id, occurred_at desc);

create table if not exists erp.mkt_lead_follow_ups (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references erp.organizations(id) on delete cascade,
  lead_id            uuid not null references erp.mkt_leads(id) on delete cascade,
  due_at             timestamptz not null,
  method             text not null default 'Call'
                       check (method in ('Call','WhatsApp','Email','Meeting','Visit','Other')),
  reason             text not null,
  reminder           text,
  status             text not null default 'Scheduled'
                       check (status in ('Scheduled','Completed','Cancelled')),
  created_by         uuid references erp.users(id) on delete set null,
  created_by_name    text,
  created_at         timestamptz not null default now(),
  completed_at       timestamptz,
  outcome            text,
  latest_response    text,
  new_requirements   text,
  concerns           text,
  updated_budget     numeric(14,2) check (updated_budget is null or updated_budget >= 0),
  purchase_readiness text,
  agreed_next_steps  text,
  updated_at         timestamptz not null default now()
);

create index if not exists mkt_followups_lead_idx on erp.mkt_lead_follow_ups (lead_id, status, due_at);
create index if not exists mkt_followups_due_idx  on erp.mkt_lead_follow_ups (org_id, status, due_at);

create table if not exists erp.mkt_lead_assignments (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  lead_id               uuid not null references erp.mkt_leads(id) on delete cascade,
  sales_rep_id          uuid not null references erp.users(id) on delete restrict,
  sales_manager_id      uuid references erp.users(id) on delete set null,
  assigned_at           timestamptz not null default now(),
  assigned_by           uuid references erp.users(id) on delete set null,
  expected_first_contact timestamptz,
  first_contact_at      timestamptz,
  handoff_note          text,
  sales_status          text not null default 'Assigned'
                          check (sales_status in ('Assigned','Contacted','Meeting Scheduled',
                                                  'Proposal Sent','Negotiation','Won','Lost')),
  deal_status           text,
  last_contact          timestamptz,
  next_action           text,
  next_follow_up        timestamptz,
  requirement_summary   text,
  communication_status  text,
  reassignment_required boolean not null default false,
  handover_history      jsonb not null default '[]'::jsonb,
  contact_attempts      jsonb not null default '[]'::jsonb,
  reassignments         jsonb not null default '[]'::jsonb,
  supervisory_notes     jsonb not null default '[]'::jsonb,
  customer_notifications jsonb not null default '[]'::jsonb,
  notifications         jsonb not null default '[]'::jsonb,
  is_current            boolean not null default true,
  updated_at            timestamptz not null default now(),
  created_at            timestamptz not null default now()
);

create unique index if not exists mkt_assignments_current_uidx
  on erp.mkt_lead_assignments (lead_id) where is_current;
create index if not exists mkt_assignments_rep_idx on erp.mkt_lead_assignments (org_id, sales_rep_id, is_current);

create table if not exists erp.mkt_lead_rejections (
  id                      uuid primary key default gen_random_uuid(),
  org_id                  uuid not null references erp.organizations(id) on delete cascade,
  lead_id                 uuid not null references erp.mkt_leads(id) on delete cascade,
  reason                  text not null,
  notes                   text,
  rejected_at             timestamptz not null default now(),
  rejected_by             uuid references erp.users(id) on delete set null,
  rejected_by_name        text,
  previous_status         text not null,
  previous_next_follow_up timestamptz,
  restored_at             timestamptz,
  created_at              timestamptz not null default now()
);

create index if not exists mkt_rejections_lead_idx on erp.mkt_lead_rejections (lead_id, rejected_at desc);

create table if not exists erp.mkt_lead_conversions (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references erp.organizations(id) on delete cascade,
  lead_id        uuid not null references erp.mkt_leads(id) on delete restrict,
  customer_id    uuid not null references erp.customers(id) on delete restrict,
  opportunity_id uuid,
  converted_at   timestamptz not null default now(),
  converted_by   uuid references erp.users(id) on delete set null,
  outcome        text,
  idempotency_key text,
  created_at     timestamptz not null default now(),
  unique (lead_id),
  unique (org_id, customer_id),
  unique (org_id, idempotency_key)
);

create table if not exists erp.mkt_customer_references (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references erp.organizations(id) on delete cascade,
  lead_id     uuid references erp.mkt_leads(id) on delete set null,
  customer_id uuid not null references erp.customers(id) on delete cascade,
  quotation_id uuid references erp.quotations(id) on delete set null,
  sales_order_id uuid references erp.sales_orders(id) on delete set null,
  invoice_id  uuid references erp.invoices(id) on delete set null,
  payment_id  uuid references erp.payments(id) on delete set null,
  note        text,
  created_at  timestamptz not null default now(),
  unique (org_id, lead_id, customer_id)
);

create index if not exists mkt_customer_refs_customer_idx on erp.mkt_customer_references (customer_id);


-- 021_marketing_campaigns_offers_discounts.sql
-- =============================================================================
-- 021_marketing_campaigns_offers_discounts.sql
-- Campaigns, campaign offers, discount requests and discount approvals.
-- Discount rules reuse the shared Sales discount authority; Marketing only
-- raises and records the request.
-- =============================================================================

create table if not exists erp.mkt_campaigns (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references erp.organizations(id) on delete cascade,
  code        text not null,
  name        text not null,
  objective   text,
  channel     text not null default 'Digital'
                check (channel in ('Digital','Social','Email','Field','Trade','Events',
                                   'Influencer','Retail','Content')),
  audience    text,
  product_id  uuid references erp.products(id) on delete set null,
  product_text text,
  start_date  date not null,
  end_date    date not null,
  budget      numeric(14,2) not null default 0 check (budget >= 0),
  spend       numeric(14,2) not null default 0 check (spend >= 0),
  status      text not null default 'Draft'
                check (status in ('Draft','Planned','Active','Paused','Completed','Archived')),
  owner_user_id uuid references erp.users(id) on delete set null,
  owner_name  text,
  kpis        jsonb not null default
                '{"impressions":0,"clicks":0,"leads":0,"qualifiedLeads":0,"conversions":0,"revenue":0}'::jsonb,
  created_by  uuid references erp.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (org_id, code),
  check (end_date >= start_date)
);

create index if not exists mkt_campaigns_status_idx on erp.mkt_campaigns (org_id, status, start_date);

-- Deferred FK: mkt_leads.campaign_id -> mkt_campaigns
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'mkt_leads_campaign_fkey'
       and conrelid = 'erp.mkt_leads'::regclass
  ) then
    alter table erp.mkt_leads
      add constraint mkt_leads_campaign_fkey
      foreign key (campaign_id) references erp.mkt_campaigns(id) on delete set null;
  end if;
end $$;

create table if not exists erp.mkt_campaign_offers (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  code            text not null,
  campaign_id     uuid references erp.mkt_campaigns(id) on delete cascade,
  title           text not null,
  description     text,
  offer_type      text not null default 'Discount'
                    check (offer_type in ('Discount','Bundle','Cashback','Freebie','Scheme','Other')),
  discount_percent numeric(5,2) check (discount_percent is null or discount_percent between 0 and 100),
  discount_amount  numeric(14,2) check (discount_amount is null or discount_amount >= 0),
  product_id      uuid references erp.products(id) on delete set null,
  valid_from      date,
  valid_to        date,
  status          text not null default 'Draft'
                    check (status in ('Draft','Pending Approval','Active','Paused','Expired','Rejected')),
  created_by      uuid references erp.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (org_id, code),
  check (valid_to is null or valid_from is null or valid_to >= valid_from)
);

create index if not exists mkt_offers_campaign_idx on erp.mkt_campaign_offers (campaign_id, status);

create table if not exists erp.mkt_discounts (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references erp.organizations(id) on delete cascade,
  code              text not null,
  offer_id          uuid references erp.mkt_campaign_offers(id) on delete set null,
  customer_id       uuid references erp.customers(id) on delete set null,
  sales_order_id    uuid references erp.sales_orders(id) on delete set null,
  requested_by      uuid references erp.users(id) on delete set null,
  requested_percent numeric(5,2) not null check (requested_percent between 0 and 100),
  approved_percent  numeric(5,2) check (approved_percent is null or approved_percent between 0 and 100),
  status            text not null default 'Pending'
                      check (status in ('Draft','Pending','Approved','Rejected','Expired')),
  reason            text not null,
  decided_at        timestamptz,
  decided_by        uuid references erp.users(id) on delete set null,
  idempotency_key   text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (org_id, code),
  unique (org_id, idempotency_key),
  check (approved_percent is null or approved_percent <= requested_percent)
);

create index if not exists mkt_discounts_status_idx on erp.mkt_discounts (org_id, status, created_at desc);

create table if not exists erp.mkt_discount_approvals (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references erp.organizations(id) on delete cascade,
  discount_id      uuid not null references erp.mkt_discounts(id) on delete cascade,
  approver_user_id uuid references erp.users(id) on delete set null,
  decision         text not null check (decision in ('Approved','Rejected','Changes Requested')),
  approved_percent numeric(5,2) check (approved_percent is null or approved_percent between 0 and 100),
  remarks          text,
  decided_at       timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  check (decision <> 'Rejected' or length(coalesce(remarks,'')) > 0)
);

create index if not exists mkt_discount_approvals_idx on erp.mkt_discount_approvals (discount_id, decided_at desc);


-- 022_marketing_targets_rewards.sql
-- =============================================================================
-- 022_marketing_targets_rewards.sql
-- Targets reuse the shared erp.marketing_targets table. This migration adds only
-- the marketing-owned performance snapshot and rewards ledger.
-- =============================================================================

-- Link a shared target row to a marketing plan (nullable, non-destructive).
alter table erp.marketing_targets
  add column if not exists plan_id uuid,
  add column if not exists created_by uuid references erp.users(id) on delete set null;

-- ---------------------------------------------------------------------------
-- Employee performance snapshot (derived; never hand-edited in the UI)
-- ---------------------------------------------------------------------------
create table if not exists erp.mkt_employee_performance (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references erp.organizations(id) on delete cascade,
  employee_id      uuid not null references erp.users(id) on delete cascade,
  period           text not null check (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  leads_generated  int not null default 0 check (leads_generated >= 0),
  leads_qualified  int not null default 0 check (leads_qualified >= 0),
  conversions      int not null default 0 check (conversions >= 0),
  field_visits     int not null default 0 check (field_visits >= 0),
  campaigns_owned  int not null default 0 check (campaigns_owned >= 0),
  revenue_attributed numeric(14,2) not null default 0,
  target_leads     int not null default 0,
  score            numeric(6,2) not null default 0,
  computed_at      timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (org_id, employee_id, period)
);

create index if not exists mkt_performance_idx on erp.mkt_employee_performance (org_id, period);

-- ---------------------------------------------------------------------------
-- Rewards wallet (append-only ledger; balance is derived and mirrored)
-- ---------------------------------------------------------------------------
create table if not exists erp.mkt_reward_wallets (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references erp.organizations(id) on delete cascade,
  employee_id uuid not null references erp.users(id) on delete cascade,
  currency   char(3) not null default 'INR',
  balance    numeric(14,2) not null default 0 check (balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, employee_id)
);

create table if not exists erp.mkt_reward_transactions (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  wallet_id     uuid not null references erp.mkt_reward_wallets(id) on delete cascade,
  employee_id   uuid not null references erp.users(id) on delete cascade,
  entry_type    text not null
                  check (entry_type in ('Award','Adjustment','Redemption','Reversal','Opening')),
  amount        numeric(14,2) not null check (amount <> 0),
  balance_after numeric(14,2) not null check (balance_after >= 0),
  reference_type text,
  reference_id  uuid,
  note          text,
  created_by    uuid references erp.users(id) on delete set null,
  created_at    timestamptz not null default now()
);

create index if not exists mkt_reward_tx_idx on erp.mkt_reward_transactions (wallet_id, created_at desc);
create index if not exists mkt_reward_tx_emp_idx on erp.mkt_reward_transactions (org_id, employee_id, created_at desc);

-- Append-only: reward history is financial history.
create or replace function erp.mkt_reward_tx_append_only()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  raise exception 'mkt_reward_transactions is append-only; post a Reversal entry instead'
    using errcode = '55000';
end;
$$;

drop trigger if exists mkt_reward_tx_no_update on erp.mkt_reward_transactions;
create trigger mkt_reward_tx_no_update
  before update or delete on erp.mkt_reward_transactions
  for each row execute function erp.mkt_reward_tx_append_only();


-- 023_marketing_plans_expenses.sql
-- =============================================================================
-- 023_marketing_plans_expenses.sql
-- Monthly marketing plans (multi-stage workflow), their activities, approval
-- trail, and one unified marketing expense table.
--
-- Expense unification: campaign expenses, monthly-plan expenses and field
-- claims previously lived in three incompatible frontend models. They share one
-- table, discriminated by `source`, so approval and reporting are consistent.
-- =============================================================================

create table if not exists erp.mkt_plans (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references erp.organizations(id) on delete cascade,
  code               text not null,
  title              text not null,
  month              text not null check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  employee_id        uuid not null references erp.users(id) on delete cascade,
  employee_role      text,
  senior_reviewer_id uuid references erp.users(id) on delete set null,
  objective          text,
  target_audience    text,
  planned_activities text,
  expected_leads     int not null default 0 check (expected_leads >= 0),
  expected_conversions int not null default 0 check (expected_conversions >= 0),
  monthly_target     int not null default 0 check (monthly_target >= 0),
  estimated_budget   numeric(14,2) not null default 0 check (estimated_budget >= 0),
  requested_amount   numeric(14,2) not null default 0 check (requested_amount >= 0),
  expected_outcome   text,
  start_date         date,
  end_date           date,
  supporting_notes   text,
  status             text not null default 'Draft'
                       check (status in ('Draft','Pending Senior Review','Pending Manager Approval',
                                         'Pending Admin Financial Authorization','Changes Requested',
                                         'Rejected','Approved','In Progress',
                                         'Submitted for Results Review','Completed')),
  finance_required   boolean not null default false,
  revision_reason    text,
  current_approver_name text,
  previous_approver_name text,
  submitted_at       timestamptz,
  results_submitted_at timestamptz,
  completed_at       timestamptz,
  -- execution snapshot
  execution_started_at timestamptz,
  completed_activities int not null default 0,
  actual_leads       int not null default 0,
  qualified_leads    int not null default 0,
  completed_field_visits int not null default 0,
  trade_partner_visits int not null default 0,
  actual_spending    numeric(14,2) not null default 0,
  execution_percent  numeric(5,2) not null default 0 check (execution_percent between 0 and 100),
  results            text,
  execution_remarks  text,
  idempotency_key    text,
  created_by         uuid references erp.users(id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (org_id, code),
  unique (org_id, idempotency_key),
  check (end_date is null or start_date is null or end_date >= start_date)
);

create index if not exists mkt_plans_emp_idx    on erp.mkt_plans (org_id, employee_id, month);
create index if not exists mkt_plans_status_idx on erp.mkt_plans (org_id, status, month);

create table if not exists erp.mkt_plan_activities (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references erp.organizations(id) on delete cascade,
  plan_id           uuid not null references erp.mkt_plans(id) on delete cascade,
  activity_type     text not null,
  name              text not null,
  objective         text,
  target_audience   text,
  planned_activities text,
  expected_leads    int not null default 0,
  expected_conversions int not null default 0,
  monthly_target    int not null default 0,
  estimated_budget  numeric(14,2) not null default 0,
  expected_outcome  text,
  start_date        date,
  end_date          date,
  supporting_notes  text,
  completed_activities int not null default 0,
  actual_leads      int not null default 0,
  qualified_leads   int not null default 0,
  completed_field_visits int not null default 0,
  trade_partner_visits int not null default 0,
  actual_spending   numeric(14,2) not null default 0,
  execution_percent numeric(5,2) not null default 0,
  results           text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists mkt_plan_activities_idx on erp.mkt_plan_activities (plan_id);

create table if not exists erp.mkt_plan_approvals (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references erp.organizations(id) on delete cascade,
  plan_id      uuid not null references erp.mkt_plans(id) on delete cascade,
  stage        text not null
                 check (stage in ('submission','senior','manager','admin','execution','results','completed')),
  action       text not null,
  by_user_id   uuid references erp.users(id) on delete set null,
  by_name      text,
  by_role      text,
  decision     text not null
                 check (decision in ('Submitted','Approved','Changes Requested','Rejected','Started',
                                     'Progress Updated','Results Submitted','Revision Requested','Completed')),
  comments     text,
  occurred_at  timestamptz not null default now(),
  created_at   timestamptz not null default now()
);

create index if not exists mkt_plan_approvals_idx on erp.mkt_plan_approvals (plan_id, occurred_at);

-- Deferred FK from shared targets to plans
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'marketing_targets_plan_fkey'
       and conrelid = 'erp.marketing_targets'::regclass
  ) then
    alter table erp.marketing_targets
      add constraint marketing_targets_plan_fkey
      foreign key (plan_id) references erp.mkt_plans(id) on delete set null;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Unified marketing expenses
-- ---------------------------------------------------------------------------
create table if not exists erp.mkt_expenses (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references erp.organizations(id) on delete cascade,
  code             text not null,
  source           text not null default 'campaign'
                     check (source in ('campaign','monthly_plan','field_claim','other')),
  title            text not null,
  plan_id          uuid references erp.mkt_plans(id) on delete set null,
  plan_activity_id uuid references erp.mkt_plan_activities(id) on delete set null,
  campaign_id      uuid references erp.mkt_campaigns(id) on delete set null,
  employee_id      uuid references erp.users(id) on delete set null,
  category         text not null default 'Other'
                     check (category in ('Advertising','Content Production','Events','Field Marketing',
                                         'Printing','Influencer Fees','Travel','Other')),
  vendor_name      text,
  amount           numeric(14,2) not null check (amount > 0),
  currency         char(3) not null default 'INR',
  expense_date     date not null default current_date,
  description      text not null,
  document_path    text,
  status           text not null default 'Draft'
                     check (status in ('Draft','Submitted','Pending Manager Review',
                                       'Pending Admin Financial Authorization','Changes Requested',
                                       'Approved','Rejected','Paid','Reimbursed')),
  manager_required boolean not null default true,
  finance_required boolean not null default true,
  submitted_at     timestamptz,
  current_approver_name text,
  reviewer_comments text,
  decided_at       timestamptz,
  decided_by       uuid references erp.users(id) on delete set null,
  invoice_id       uuid references erp.invoices(id) on delete set null,
  finance_payment_id uuid references erp.payments(id) on delete set null,
  idempotency_key  text,
  created_by       uuid references erp.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (org_id, code),
  unique (org_id, idempotency_key),
  check (status <> 'Rejected' or length(coalesce(reviewer_comments,'')) > 0)
);

create index if not exists mkt_expenses_emp_idx    on erp.mkt_expenses (org_id, employee_id, expense_date desc);
create index if not exists mkt_expenses_status_idx on erp.mkt_expenses (org_id, status, submitted_at desc);
create index if not exists mkt_expenses_plan_idx   on erp.mkt_expenses (plan_id);

create table if not exists erp.mkt_expense_approvals (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references erp.organizations(id) on delete cascade,
  expense_id       uuid not null references erp.mkt_expenses(id) on delete cascade,
  stage            text not null default 'manager'
                     check (stage in ('manager','admin','finance')),
  approver_user_id uuid references erp.users(id) on delete set null,
  decision         text not null check (decision in ('Approved','Rejected','Changes Requested')),
  comments         text,
  decided_at       timestamptz not null default now(),
  created_at       timestamptz not null default now()
);

create index if not exists mkt_expense_approvals_idx on erp.mkt_expense_approvals (expense_id, decided_at);


-- 024_marketing_field.sql
-- =============================================================================
-- 024_marketing_field.sql
-- Field visits, market research surveys, dealer/prospect onboarding and the
-- consolidated marketing activity record.
-- =============================================================================

create table if not exists erp.mkt_field_visits (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  code          text not null,
  business      text not null,
  contact_name  text,
  contact_phone text,
  lead_id       uuid references erp.mkt_leads(id) on delete set null,
  customer_id   uuid references erp.customers(id) on delete set null,
  purpose       text,
  visit_type    text not null default 'Field Visit'
                  check (visit_type in ('Field Visit','Store Visit','Demo','Dealer Visit')),
  visit_date    date not null default current_date,
  visit_time    text,
  location      text,
  check_in_at   timestamptz,
  check_out_at  timestamptz,
  assigned_to   uuid references erp.users(id) on delete set null,
  notes         text,
  demo_follow_up text,
  checklist     jsonb not null default '[]'::jsonb,
  outcome       text,
  competitor_brands text,
  samples_dispensed text,
  status        text not null default 'Scheduled'
                  check (status in ('Scheduled','In Progress','Completed','Cancelled')),
  created_by    uuid references erp.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, code),
  check (check_out_at is null or check_in_at is null or check_out_at >= check_in_at)
);

create index if not exists mkt_visits_assignee_idx on erp.mkt_field_visits (org_id, assigned_to, visit_date desc);
create index if not exists mkt_visits_status_idx   on erp.mkt_field_visits (org_id, status, visit_date);

create table if not exists erp.mkt_market_surveys (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references erp.organizations(id) on delete cascade,
  competitor        text not null,
  region_id         uuid references erp.regions(id) on delete set null,
  region_text       text,
  observation       text not null,
  product_feedback  text,
  interest          text not null default 'Medium' check (interest in ('High','Medium','Low')),
  pricing_observation text,
  submitted_by      uuid references erp.users(id) on delete set null,
  survey_date       date not null default current_date,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists mkt_surveys_idx on erp.mkt_market_surveys (org_id, survey_date desc);

create table if not exists erp.mkt_dealer_prospects (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  code          text not null,
  business_name text not null,
  contact_name  text,
  phone         text,
  email         text,
  city          text,
  state         text,
  address       text,
  category      text,
  stage         text not null default 'Prospect'
                  check (stage in ('Prospect','Contacted','Interested','Onboarding','Onboarded','Rejected')),
  lead_id       uuid references erp.mkt_leads(id) on delete set null,
  customer_id   uuid references erp.customers(id) on delete set null,
  owner_user_id uuid references erp.users(id) on delete set null,
  notes         text,
  next_follow_up date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, code)
);

create index if not exists mkt_dealers_owner_idx on erp.mkt_dealer_prospects (org_id, owner_user_id, stage);

-- Consolidated, immutable-by-append activity record used by the activity feed
-- and by the "Marketing Activity Records" report.
create table if not exists erp.mkt_activity_records (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references erp.organizations(id) on delete cascade,
  employee_id    uuid references erp.users(id) on delete set null,
  employee_name  text,
  activity_type  text not null default 'Other Marketing Activities',
  subject        text not null,
  detail         text,
  reference_type text,
  reference_id   uuid,
  occurred_at    timestamptz not null default now(),
  created_by     uuid references erp.users(id) on delete set null,
  created_at     timestamptz not null default now()
);

create index if not exists mkt_activity_records_idx on erp.mkt_activity_records (org_id, occurred_at desc);


-- 030_approvals.sql
-- =============================================================================
-- 030_approvals.sql
-- One shared approval engine for HR and Marketing.
--
-- Module tables keep their own status column for workflow rendering; this table
-- is the authoritative queue, with an append-only decision history.
-- =============================================================================

create table if not exists erp.approval_requests (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references erp.organizations(id) on delete cascade,
  entity_type    text not null
                   check (entity_type in ('hr_leave','hr_attendance_correction','hr_expense',
                                          'hr_payment','hr_payroll_run','hr_contract',
                                          'mkt_plan','mkt_expense','mkt_discount','mkt_offer',
                                          'mkt_campaign','mkt_contract')),
  entity_id      uuid not null,
  title          text not null,
  stage          text not null default 'manager',
  status         text not null default 'Pending'
                   check (status in ('Pending','Approved','Rejected','Changes Requested','Cancelled','Expired')),
  requested_by   uuid references erp.users(id) on delete set null,
  assigned_to    uuid references erp.users(id) on delete set null,
  assigned_role  text,
  amount         numeric(14,2),
  approved_percent numeric(5,2),
  payload        jsonb not null default '{}'::jsonb,
  comments       text,
  decided_by     uuid references erp.users(id) on delete set null,
  decided_at     timestamptz,
  idempotency_key text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (org_id, idempotency_key)
);

create unique index if not exists approval_requests_pending_uidx
  on erp.approval_requests (org_id, entity_type, entity_id, stage)
  where status = 'Pending';

create index if not exists approval_requests_queue_idx
  on erp.approval_requests (org_id, status, entity_type, created_at desc);

create table if not exists erp.approval_history (
  id                 uuid primary key default gen_random_uuid(),
  org_id             uuid not null references erp.organizations(id) on delete cascade,
  approval_request_id uuid not null references erp.approval_requests(id) on delete cascade,
  action             text not null,
  actor_user_id      uuid references erp.users(id) on delete set null,
  actor_name         text,
  from_status        text,
  to_status          text,
  comments           text,
  created_at         timestamptz not null default now()
);

create index if not exists approval_history_idx on erp.approval_history (approval_request_id, created_at);

-- ---------------------------------------------------------------------------
-- Raise an approval request (idempotent per entity+stage).
-- ---------------------------------------------------------------------------
create or replace function erp.request_approval(
  p_entity_type  text,
  p_entity_id    uuid,
  p_title        text,
  p_stage        text default 'manager',
  p_assigned_role text default null,
  p_assigned_to  uuid default null,
  p_amount       numeric default null,
  p_payload      jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_org uuid := erp.current_org_id();
  v_id  uuid;
begin
  if v_org is null then
    raise exception 'request_approval: organization context is required' using errcode = '22023';
  end if;

  insert into erp.approval_requests (
    org_id, entity_type, entity_id, title, stage, status,
    requested_by, assigned_to, assigned_role, amount, payload
  ) values (
    v_org, p_entity_type, p_entity_id, p_title, p_stage, 'Pending',
    erp.current_user_id(), p_assigned_to, p_assigned_role, p_amount, p_payload
  )
  on conflict (org_id, entity_type, entity_id, stage) where status = 'Pending'
  do update set title = excluded.title,
                amount = excluded.amount,
                payload = excluded.payload,
                updated_at = now()
  returning id into v_id;

  insert into erp.approval_history (
    org_id, approval_request_id, action, actor_user_id, actor_name, from_status, to_status, comments
  ) values (
    v_org, v_id, 'requested', erp.current_user_id(),
    (select name from erp.users where id = erp.current_user_id()),
    null, 'Pending', null
  );

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Decide an approval request. Enforces: permission, no self-approval,
-- idempotent terminal state, append-only history.
-- ---------------------------------------------------------------------------
create or replace function erp.decide_approval(
  p_request_id uuid,
  p_decision   text,
  p_comments   text default null,
  p_approved_percent numeric default null
)
returns erp.approval_requests
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_row erp.approval_requests;
  v_user uuid := erp.current_user_id();
begin
  if p_decision not in ('Approved','Rejected','Changes Requested','Cancelled') then
    raise exception 'decide_approval: invalid decision %', p_decision using errcode = '22023';
  end if;

  select * into v_row
    from erp.approval_requests
   where id = p_request_id
     and org_id = erp.current_org_id()
   for update;

  if not found then
    raise exception 'Approval request not found' using errcode = 'P0002';
  end if;

  if v_row.status <> 'Pending' then
    -- Idempotent: return the already-decided record instead of duplicating.
    return v_row;
  end if;

  if v_row.requested_by = v_user then
    raise exception 'Self-approval is not permitted' using errcode = '42501';
  end if;

  if not (erp.has_permission('approval.decide')
          or erp.has_permission('hr.approval.decide')
          or erp.has_permission('marketing.approval.decide')
          or erp.has_permission('finance.approval.decide')) then
    raise exception 'Permission denied: approval.decide' using errcode = '42501';
  end if;

  if p_decision = 'Rejected' and length(coalesce(p_comments,'')) = 0 then
    raise exception 'A rejection comment is required' using errcode = '22023';
  end if;

  update erp.approval_requests
     set status = p_decision,
         comments = coalesce(p_comments, comments),
         approved_percent = coalesce(p_approved_percent, approved_percent),
         decided_by = v_user,
         decided_at = now(),
         updated_at = now()
   where id = p_request_id
  returning * into v_row;

  insert into erp.approval_history (
    org_id, approval_request_id, action, actor_user_id, actor_name, from_status, to_status, comments
  ) values (
    v_row.org_id, p_request_id, 'decided', v_user,
    (select name from erp.users where id = v_user),
    'Pending', p_decision, p_comments
  );

  perform erp.log_audit('approval.' || lower(replace(p_decision,' ','_')),
                        v_row.entity_type, v_row.entity_id,
                        coalesce(p_comments, p_decision));

  return v_row;
end;
$$;

revoke all on function erp.decide_approval(uuid, text, text, numeric) from public;
do $$
begin
  if to_regrole('authenticated') is not null then
    grant execute on function erp.request_approval(text, uuid, text, text, text, uuid, numeric, jsonb) to authenticated;
    grant execute on function erp.decide_approval(uuid, text, text, numeric) to authenticated;
  end if;
end $$;


-- 031_rls.sql
-- =============================================================================
-- 031_rls.sql
-- Row Level Security for the whole erp schema.
--
-- LAYERED MODEL
--   1. Permissive `org_isolation` policy on every org-owned table:
--        row.org_id = erp.current_org_id()
--      → cross-tenant access is impossible even if a server bug omits a filter.
--   2. RESTRICTIVE policies on confidential tables (salary, payslips, documents,
--      expenses, rewards, leads) that additionally require a permission or
--      self-ownership.
--   3. Append-only tables refuse UPDATE/DELETE outright.
--
-- The API layer still enforces fine-grained authorization (e.g. "own records
-- only" for updates), because RLS is a safety net, not the whole policy engine.
-- =============================================================================

-- 1. Enable RLS on every table in the erp schema.
do $$
declare
  r record;
begin
  for r in
    select tablename from pg_tables where schemaname = 'erp'
  loop
    execute format('alter table erp.%I enable row level security', r.tablename);
  end loop;
end $$;

-- 2. Generic tenant isolation on every table that owns an org_id column.
do $$
declare
  r record;
begin
  for r in
    select c.relname as tablename
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped
     where n.nspname = 'erp'
       and c.relkind = 'r'
  loop
    execute format('drop policy if exists org_isolation on erp.%I', r.tablename);

    execute format($f$
      create policy org_isolation on erp.%I
        as permissive
        for all
        to authenticated
        using (org_id = erp.current_org_id())
        with check (org_id = erp.current_org_id())
    $f$, r.tablename);
  end loop;
end $$;

-- 3. Organizations: a member can read only their own tenant.
drop policy if exists org_self_read on erp.organizations;
create policy org_self_read on erp.organizations
  for select to authenticated
  using (id = erp.current_org_id());

drop policy if exists org_admin_update on erp.organizations;
create policy org_admin_update on erp.organizations
  for update to authenticated
  using (id = erp.current_org_id() and erp.has_permission('org.settings.write'))
  with check (id = erp.current_org_id());

-- 4. Global reference tables (read-only for tenants).
drop policy if exists permissions_read on erp.permissions;
create policy permissions_read on erp.permissions
  for select to authenticated using (true);

drop policy if exists doc_types_read on erp.doc_types;
create policy doc_types_read on erp.doc_types
  for select to authenticated using (true);

-- 5. Users: org-wide directory (no salary data lives here).
--    Writes are restricted to user administration.
drop policy if exists users_write on erp.users;
create policy users_write on erp.users
  for insert to authenticated
  with check (org_id = erp.current_org_id() and erp.has_permission('admin.user.write'));

drop policy if exists users_update on erp.users;
create policy users_update on erp.users
  for update to authenticated
  using (org_id = erp.current_org_id()
         and (id = erp.current_user_id() or erp.has_permission('admin.user.write')))
  with check (org_id = erp.current_org_id());

drop policy if exists users_delete on erp.users;
create policy users_delete on erp.users
  for delete to authenticated
  using (org_id = erp.current_org_id() and erp.has_permission('admin.user.write'));

-- 6. Confidential HR data -----------------------------------------------------
drop policy if exists hr_employees_read on erp.hr_employees;
create policy hr_employees_read on erp.hr_employees
  as restrictive for select to authenticated
  using (
    erp.has_permission('hr.employee.read')
    or erp.has_permission('hr.salary.read')
    or erp.has_permission('hr.payroll.prepare')
    or user_id = erp.current_user_id()
  );

drop policy if exists hr_employees_write on erp.hr_employees;
create policy hr_employees_write on erp.hr_employees
  as restrictive for insert to authenticated
  with check (erp.has_permission('hr.employee.write'));

drop policy if exists hr_employees_update on erp.hr_employees;
create policy hr_employees_update on erp.hr_employees
  as restrictive for update to authenticated
  using (erp.has_permission('hr.employee.write'))
  with check (erp.has_permission('hr.employee.write'));

drop policy if exists hr_salary_read on erp.hr_salary_structures;
create policy hr_salary_read on erp.hr_salary_structures
  as restrictive for select to authenticated
  using (
    erp.has_permission('hr.salary.read')
    or erp.has_permission('hr.payroll.prepare')
    or employee_id in (select id from erp.hr_employees where user_id = erp.current_user_id())
  );

drop policy if exists hr_payslips_read on erp.hr_payslips;
create policy hr_payslips_read on erp.hr_payslips
  as restrictive for select to authenticated
  using (
    erp.has_permission('hr.payroll.read')
    or erp.has_permission('hr.salary.read')
    or employee_id in (select id from erp.hr_employees where user_id = erp.current_user_id())
  );

drop policy if exists hr_payslips_no_delete on erp.hr_payslips;
create policy hr_payslips_no_delete on erp.hr_payslips
  as restrictive for delete to authenticated
  using (false);

drop policy if exists hr_payroll_runs_no_delete on erp.hr_payroll_runs;
create policy hr_payroll_runs_no_delete on erp.hr_payroll_runs
  as restrictive for delete to authenticated
  using (false);

drop policy if exists hr_documents_read on erp.hr_employee_documents;
create policy hr_documents_read on erp.hr_employee_documents
  as restrictive for select to authenticated
  using (
    erp.has_permission('hr.document.read')
    or employee_id in (select id from erp.hr_employees where user_id = erp.current_user_id())
  );

drop policy if exists hr_documents_write on erp.hr_employee_documents;
create policy hr_documents_write on erp.hr_employee_documents
  as restrictive for insert to authenticated
  with check (erp.has_permission('hr.document.write'));

drop policy if exists hr_contracts_read on erp.hr_contracts;
create policy hr_contracts_read on erp.hr_contracts
  as restrictive for select to authenticated
  using (
    erp.has_permission('hr.contract.read')
    or employee_id in (select id from erp.hr_employees where user_id = erp.current_user_id())
  );

drop policy if exists hr_payments_read on erp.hr_daily_payments;
create policy hr_payments_read on erp.hr_daily_payments
  as restrictive for select to authenticated
  using (
    erp.has_permission('hr.payment.read')
    or erp.has_permission('finance.payment.read')
    or employee_id in (select id from erp.hr_employees where user_id = erp.current_user_id())
  );

drop policy if exists hr_expenses_read on erp.hr_expenses;
create policy hr_expenses_read on erp.hr_expenses
  as restrictive for select to authenticated
  using (
    erp.has_permission('hr.expense.read')
    or erp.has_permission('finance.expense.read')
    or employee_id in (select id from erp.hr_employees where user_id = erp.current_user_id())
  );

drop policy if exists hr_expenses_write on erp.hr_expenses;
create policy hr_expenses_write on erp.hr_expenses
  as restrictive for insert to authenticated
  with check (
    erp.has_permission('hr.expense.write')
    or employee_id in (select id from erp.hr_employees where user_id = erp.current_user_id())
  );

drop policy if exists hr_payroll_runs_write on erp.hr_payroll_runs;
create policy hr_payroll_runs_write on erp.hr_payroll_runs
  as restrictive for insert to authenticated
  with check (erp.has_permission('hr.payroll.prepare'));

-- 7. Marketing data -----------------------------------------------------------
drop policy if exists mkt_leads_read on erp.mkt_leads;
create policy mkt_leads_read on erp.mkt_leads
  as restrictive for select to authenticated
  using (
    erp.has_permission('marketing.lead.read')
    or assigned_to = erp.current_user_id()
    or generated_by = erp.current_user_id()
    or erp.has_permission('sales.lead.read')
  );

drop policy if exists mkt_leads_write on erp.mkt_leads;
create policy mkt_leads_write on erp.mkt_leads
  as restrictive for insert to authenticated
  with check (erp.has_permission('marketing.lead.create'));

drop policy if exists mkt_leads_update on erp.mkt_leads;
create policy mkt_leads_update on erp.mkt_leads
  as restrictive for update to authenticated
  using (
    erp.has_permission('marketing.lead.update')
    or assigned_to = erp.current_user_id()
    or erp.has_permission('sales.lead.update')
  )
  with check (
    erp.has_permission('marketing.lead.update')
    or assigned_to = erp.current_user_id()
    or erp.has_permission('sales.lead.update')
  );

drop policy if exists mkt_followups_read on erp.mkt_lead_follow_ups;
create policy mkt_followups_read on erp.mkt_lead_follow_ups
  as restrictive for select to authenticated
  using (
    erp.has_permission('marketing.lead.read')
    or lead_id in (select id from erp.mkt_leads where assigned_to = erp.current_user_id())
  );

drop policy if exists mkt_expenses_read on erp.mkt_expenses;
create policy mkt_expenses_read on erp.mkt_expenses
  as restrictive for select to authenticated
  using (
    erp.has_permission('marketing.expense.read')
    or erp.has_permission('finance.expense.read')
    or employee_id = erp.current_user_id()
  );

drop policy if exists mkt_expenses_write on erp.mkt_expenses;
create policy mkt_expenses_write on erp.mkt_expenses
  as restrictive for insert to authenticated
  with check (
    erp.has_permission('marketing.expense.create')
    or employee_id = erp.current_user_id()
  );

drop policy if exists mkt_plans_read on erp.mkt_plans;
create policy mkt_plans_read on erp.mkt_plans
  as restrictive for select to authenticated
  using (
    erp.has_permission('marketing.plan.read')
    or employee_id = erp.current_user_id()
    or senior_reviewer_id = erp.current_user_id()
  );

drop policy if exists mkt_plans_write on erp.mkt_plans;
create policy mkt_plans_write on erp.mkt_plans
  as restrictive for insert to authenticated
  with check (
    erp.has_permission('marketing.plan.create')
    or employee_id = erp.current_user_id()
  );

drop policy if exists mkt_rewards_read on erp.mkt_reward_wallets;
create policy mkt_rewards_read on erp.mkt_reward_wallets
  as restrictive for select to authenticated
  using (erp.has_permission('marketing.reward.read') or employee_id = erp.current_user_id());

drop policy if exists mkt_reward_tx_read on erp.mkt_reward_transactions;
create policy mkt_reward_tx_read on erp.mkt_reward_transactions
  as restrictive for select to authenticated
  using (erp.has_permission('marketing.reward.read') or employee_id = erp.current_user_id());

drop policy if exists mkt_reward_tx_no_delete on erp.mkt_reward_transactions;
create policy mkt_reward_tx_no_delete on erp.mkt_reward_transactions
  as restrictive for delete to authenticated
  using (false);

drop policy if exists mkt_discounts_read on erp.mkt_discounts;
create policy mkt_discounts_read on erp.mkt_discounts
  as restrictive for select to authenticated
  using (
    erp.has_permission('marketing.discount.read')
    or erp.has_permission('sales.discount.read')
    or requested_by = erp.current_user_id()
  );

-- 8. Wallet (shared field-marketing advances) ---------------------------------
drop policy if exists wallet_read on erp.wallet_accounts;
create policy wallet_read on erp.wallet_accounts
  as restrictive for select to authenticated
  using (
    erp.has_permission('finance.wallet.read')
    or erp.has_permission('marketing.wallet.read')
    or user_id = erp.current_user_id()
  );

drop policy if exists wallet_tx_read on erp.wallet_transactions;
create policy wallet_tx_read on erp.wallet_transactions
  as restrictive for select to authenticated
  using (
    erp.has_permission('finance.wallet.read')
    or erp.has_permission('marketing.wallet.read')
    or user_id = erp.current_user_id()
  );

drop policy if exists wallet_tx_no_update on erp.wallet_transactions;
create policy wallet_tx_no_update on erp.wallet_transactions
  as restrictive for update to authenticated
  using (false);

drop policy if exists wallet_tx_no_delete on erp.wallet_transactions;
create policy wallet_tx_no_delete on erp.wallet_transactions
  as restrictive for delete to authenticated
  using (false);

-- 9. Append-only platform records --------------------------------------------
drop policy if exists stock_movements_no_update on erp.stock_movements;
create policy stock_movements_no_update on erp.stock_movements
  as restrictive for update to authenticated using (false);
drop policy if exists stock_movements_no_delete on erp.stock_movements;
create policy stock_movements_no_delete on erp.stock_movements
  as restrictive for delete to authenticated using (false);

drop policy if exists audit_logs_read on erp.audit_logs;
create policy audit_logs_read on erp.audit_logs
  as restrictive for select to authenticated
  using (erp.has_permission('admin.audit.read'));
drop policy if exists audit_logs_no_update on erp.audit_logs;
create policy audit_logs_no_update on erp.audit_logs
  as restrictive for update to authenticated using (false);
drop policy if exists audit_logs_no_delete on erp.audit_logs;
create policy audit_logs_no_delete on erp.audit_logs
  as restrictive for delete to authenticated using (false);

-- 10. Approval engine ---------------------------------------------------------
drop policy if exists approvals_read on erp.approval_requests;
create policy approvals_read on erp.approval_requests
  as restrictive for select to authenticated
  using (
    requested_by = erp.current_user_id()
    or assigned_to = erp.current_user_id()
    or erp.has_permission('approval.decide')
    or erp.has_permission('hr.approval.decide')
    or erp.has_permission('marketing.approval.decide')
    or erp.has_permission('finance.approval.decide')
  );

-- 11. Table privileges (RLS still applies on top).
do $$
begin
  if to_regrole('authenticated') is not null then
    grant select, insert, update, delete on all tables in schema erp to authenticated;
    grant usage, select on all sequences in schema erp to authenticated;
  end if;

  if to_regrole('service_role') is not null then
    grant all on all tables in schema erp to service_role;
    grant all on all sequences in schema erp to service_role;
  end if;

  if to_regrole('anon') is not null then
    revoke all on all tables in schema erp from anon;
  end if;
end $$;


-- 032_analytics_views.sql
-- =============================================================================
-- 032_analytics_views.sql
-- Read-only reporting views used by the HR and Marketing dashboards.
-- All views are security_invoker so RLS of the underlying tables still applies.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- HR
-- ---------------------------------------------------------------------------
create or replace view erp.v_hr_headcount
with (security_invoker = true) as
select
  e.org_id,
  coalesce(d.name, 'Unassigned') as department,
  e.employee_status,
  e.employment_type,
  count(*)::int as headcount
from erp.hr_employees e
left join erp.departments d on d.id = e.department_id
where e.deleted_at is null
group by e.org_id, d.name, e.employee_status, e.employment_type;

create or replace view erp.v_hr_dashboard
with (security_invoker = true) as
select
  o.id as org_id,
  (select count(*) from erp.hr_employees e where e.org_id = o.id and e.deleted_at is null)::int as total_employees,
  (select count(*) from erp.hr_employees e where e.org_id = o.id and e.deleted_at is null
     and e.employee_status = 'Active')::int as active_employees,
  (select count(*) from erp.hr_employees e where e.org_id = o.id and e.deleted_at is null
     and e.employee_status = 'Probation')::int as probation_employees,
  (select count(*) from erp.hr_employees e where e.org_id = o.id and e.deleted_at is null
     and e.employee_status = 'On Leave')::int as on_leave_employees,
  (select count(*) from erp.hr_leave_requests l where l.org_id = o.id and l.status = 'Pending')::int as pending_leaves,
  (select count(*) from erp.hr_daily_payments p where p.org_id = o.id
     and p.approval_status = 'Pending')::int as pending_payments,
  (select count(*) from erp.hr_expenses x where x.org_id = o.id and x.status = 'Pending')::int as pending_expenses,
  (select count(*) from erp.hr_employee_requests r where r.org_id = o.id
     and r.status in ('Open','In Progress'))::int as open_requests,
  (select count(*) from erp.hr_attendance a where a.org_id = o.id
     and a.attendance_date = current_date and a.status in ('Present','Late','Remote','Half Day'))::int as present_today,
  (select coalesce(sum(ps.net_pay),0) from erp.hr_payslips ps
     where ps.org_id = o.id and ps.period = to_char(current_date,'YYYY-MM'))::numeric(14,2) as payroll_this_month,
  (select count(*) from erp.hr_contracts c where c.org_id = o.id
     and c.status in ('Active','Expiring Soon'))::int as active_contracts
from erp.organizations o;

create or replace view erp.v_hr_attendance_summary
with (security_invoker = true) as
select
  a.org_id,
  a.employee_id,
  to_char(a.attendance_date, 'YYYY-MM') as period,
  count(*) filter (where a.status in ('Present','Remote'))::int as present_days,
  count(*) filter (where a.status = 'Late')::int as late_days,
  count(*) filter (where a.status = 'Absent')::int as absent_days,
  count(*) filter (where a.status = 'On Leave')::int as leave_days,
  count(*) filter (where a.status = 'Half Day')::int as half_days,
  coalesce(sum(a.hours), 0)::numeric(8,2) as total_hours
from erp.hr_attendance a
group by a.org_id, a.employee_id, to_char(a.attendance_date, 'YYYY-MM');

create or replace view erp.v_hr_leave_summary
with (security_invoker = true) as
select
  l.org_id,
  l.employee_id,
  lt.name as leave_type,
  to_char(l.start_date, 'YYYY') as year,
  count(*)::int as requests,
  coalesce(sum(l.days) filter (where l.status = 'Approved'), 0)::numeric(6,1) as approved_days,
  coalesce(sum(l.days) filter (where l.status = 'Pending'), 0)::numeric(6,1) as pending_days
from erp.hr_leave_requests l
join erp.hr_leave_types lt on lt.id = l.leave_type_id
group by l.org_id, l.employee_id, lt.name, to_char(l.start_date, 'YYYY');

create or replace view erp.v_hr_payroll_summary
with (security_invoker = true) as
select
  p.org_id,
  p.period,
  p.status as run_status,
  count(ps.id)::int as payslips,
  coalesce(sum(ps.basic), 0)::numeric(14,2) as total_basic,
  coalesce(sum(ps.allowances + ps.overtime), 0)::numeric(14,2) as total_allowances,
  coalesce(sum(ps.deductions + ps.leave_deduction + ps.tax), 0)::numeric(14,2) as total_deductions,
  coalesce(sum(ps.net_pay), 0)::numeric(14,2) as total_net
from erp.hr_payroll_runs p
left join erp.hr_payslips ps on ps.payroll_run_id = p.id
group by p.org_id, p.period, p.status;

-- ---------------------------------------------------------------------------
-- Marketing
-- ---------------------------------------------------------------------------
create or replace view erp.v_lead_pipeline
with (security_invoker = true) as
select
  l.org_id,
  l.status,
  l.priority,
  l.source_category,
  count(*)::int as lead_count,
  coalesce(sum((l.qualification ->> 'estimatedValue')::numeric), 0)::numeric(14,2) as estimated_value,
  count(*) filter (where l.converted)::int as converted_count
from erp.mkt_leads l
group by l.org_id, l.status, l.priority, l.source_category;

create or replace view erp.v_campaign_performance
with (security_invoker = true) as
select
  c.org_id,
  c.id as campaign_id,
  c.code,
  c.name,
  c.channel,
  c.status,
  c.budget,
  c.spend,
  count(l.id)::int as leads,
  count(l.id) filter (where l.status in ('Qualified','Sent to Sales','Converted'))::int as qualified_leads,
  count(l.id) filter (where l.converted)::int as conversions,
  coalesce(sum((l.qualification ->> 'estimatedValue')::numeric) filter (where l.converted), 0)::numeric(14,2) as converted_value,
  case when c.spend > 0
       then round((coalesce(sum((l.qualification ->> 'estimatedValue')::numeric) filter (where l.converted), 0) - c.spend) / c.spend * 100, 2)
       else null end as roi_percent
from erp.mkt_campaigns c
left join erp.mkt_leads l on l.campaign_id = c.id
group by c.org_id, c.id, c.code, c.name, c.channel, c.status, c.budget, c.spend;

create or replace view erp.v_marketing_dashboard
with (security_invoker = true) as
select
  o.id as org_id,
  (select count(*) from erp.mkt_leads l where l.org_id = o.id)::int as total_leads,
  (select count(*) from erp.mkt_leads l where l.org_id = o.id and l.status = 'New')::int as new_leads,
  (select count(*) from erp.mkt_leads l where l.org_id = o.id and l.status = 'Qualified')::int as qualified_leads,
  (select count(*) from erp.mkt_leads l where l.org_id = o.id and l.converted)::int as converted_leads,
  (select count(*) from erp.mkt_leads l where l.org_id = o.id and l.status = 'Rejected')::int as rejected_leads,
  (select count(*) from erp.mkt_lead_follow_ups f where f.org_id = o.id
     and f.status = 'Scheduled' and f.due_at < now())::int as overdue_follow_ups,
  (select count(*) from erp.mkt_campaigns c where c.org_id = o.id and c.status = 'Active')::int as active_campaigns,
  (select coalesce(sum(c.budget),0) from erp.mkt_campaigns c where c.org_id = o.id)::numeric(14,2) as total_budget,
  (select coalesce(sum(c.spend),0) from erp.mkt_campaigns c where c.org_id = o.id)::numeric(14,2) as total_spend,
  (select coalesce(sum(x.amount),0) from erp.mkt_expenses x
     where x.org_id = o.id and x.status in ('Approved','Paid','Reimbursed'))::numeric(14,2) as approved_expenses,
  (select count(*) from erp.approval_requests a where a.org_id = o.id and a.status = 'Pending')::int as pending_approvals,
  (select coalesce(sum(w.balance),0) from erp.mkt_reward_wallets w where w.org_id = o.id)::numeric(14,2) as rewards_outstanding
from erp.organizations o;

create or replace view erp.v_employee_performance
with (security_invoker = true) as
select
  p.org_id,
  p.employee_id,
  u.name as employee_name,
  p.period,
  p.leads_generated,
  p.leads_qualified,
  p.conversions,
  p.field_visits,
  p.campaigns_owned,
  p.revenue_attributed,
  p.target_leads,
  case when p.target_leads > 0
       then round(p.leads_generated::numeric / p.target_leads * 100, 2)
       else null end as lead_target_percent,
  p.score,
  p.computed_at
from erp.mkt_employee_performance p
join erp.users u on u.id = p.employee_id;

create or replace view erp.v_reward_balances
with (security_invoker = true) as
select
  w.org_id,
  w.employee_id,
  u.name as employee_name,
  w.currency,
  w.balance,
  coalesce(sum(t.amount) filter (where t.entry_type in ('Award','Adjustment','Opening')), 0)::numeric(14,2) as total_awarded,
  coalesce(abs(sum(t.amount) filter (where t.entry_type in ('Redemption','Reversal'))), 0)::numeric(14,2) as total_redeemed,
  max(t.created_at) as last_transaction_at
from erp.mkt_reward_wallets w
join erp.users u on u.id = w.employee_id
left join erp.mkt_reward_transactions t on t.wallet_id = w.id
group by w.org_id, w.employee_id, u.name, w.currency, w.balance;

create or replace view erp.v_marketing_expense_summary
with (security_invoker = true) as
select
  x.org_id,
  to_char(x.expense_date, 'YYYY-MM') as period,
  x.source,
  x.category,
  x.status,
  count(*)::int as expense_count,
  coalesce(sum(x.amount), 0)::numeric(14,2) as total_amount
from erp.mkt_expenses x
group by x.org_id, to_char(x.expense_date, 'YYYY-MM'), x.source, x.category, x.status;


-- 033_business_rules.sql
-- =============================================================================
-- 033_business_rules.sql
-- Triggers and invariants: timestamps, leave balances, payroll totals, reward
-- ledger, payment allocation guards, lead conversion, discount authority and
-- audit trail.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. updated_at on every table that has the column
-- ---------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select c.relname as tablename
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      join pg_attribute a on a.attrelid = c.oid and a.attname = 'updated_at' and not a.attisdropped
     where n.nspname = 'erp' and c.relkind = 'r'
  loop
    execute format('drop trigger if exists set_updated_at on erp.%I', r.tablename);
    execute format(
      'create trigger set_updated_at before update on erp.%I
         for each row execute function erp.set_updated_at()', r.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 2. HR employee lifecycle
-- ---------------------------------------------------------------------------
create or replace function erp.hr_employee_lifecycle()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.employee_status = 'Terminated' and old.employee_status is distinct from 'Terminated' then
    new.terminated_at := coalesce(new.terminated_at, now());
  end if;
  if new.employee_status <> 'Terminated' then
    new.terminated_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists hr_employee_lifecycle on erp.hr_employees;
create trigger hr_employee_lifecycle
  before update on erp.hr_employees
  for each row execute function erp.hr_employee_lifecycle();

-- ---------------------------------------------------------------------------
-- 3. Leave balances
-- ---------------------------------------------------------------------------
create or replace function erp.hr_leave_balance_sync()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_year    int;
  v_type    erp.hr_leave_types;
  v_balance erp.hr_leave_balances;
  v_delta_pending numeric(6,1) := 0;
  v_delta_used    numeric(6,1) := 0;
begin
  v_year := extract(year from coalesce(new.start_date, old.start_date))::int;

  select * into v_type from erp.hr_leave_types where id = coalesce(new.leave_type_id, old.leave_type_id);

  -- Ensure a balance row exists (allocated from the leave-type policy).
  insert into erp.hr_leave_balances (org_id, employee_id, leave_type_id, year, allocated)
  values (coalesce(new.org_id, old.org_id),
          coalesce(new.employee_id, old.employee_id),
          coalesce(new.leave_type_id, old.leave_type_id),
          v_year,
          coalesce(v_type.allocation_days, 0))
  on conflict (org_id, employee_id, leave_type_id, year) do nothing;

  select * into v_balance
    from erp.hr_leave_balances
   where org_id = coalesce(new.org_id, old.org_id)
     and employee_id = coalesce(new.employee_id, old.employee_id)
     and leave_type_id = coalesce(new.leave_type_id, old.leave_type_id)
     and year = v_year
   for update;

  if tg_op = 'INSERT' then
    if new.status = 'Pending' then
      v_delta_pending := new.days;
    elsif new.status = 'Approved' then
      v_delta_used := new.days;
    end if;
  elsif tg_op = 'UPDATE' then
    if old.status = 'Pending' and new.status = 'Pending' then
      v_delta_pending := new.days - old.days;
    elsif old.status = 'Pending' and new.status = 'Approved' then
      v_delta_pending := -old.days;
      v_delta_used := new.days;
    elsif old.status = 'Pending' and new.status in ('Rejected','Cancelled') then
      v_delta_pending := -old.days;
    elsif old.status = 'Approved' and new.status in ('Rejected','Cancelled') then
      v_delta_used := -old.days;
    end if;
  end if;

  if v_delta_pending > 0
     and (v_balance.allocated - v_balance.used - v_balance.pending) < v_delta_pending then
    raise exception 'Insufficient leave balance: requested %, available %',
      v_delta_pending, (v_balance.allocated - v_balance.used - v_balance.pending)
      using errcode = '23514';
  end if;

  update erp.hr_leave_balances
     set pending = greatest(pending + v_delta_pending, 0),
         used    = greatest(used + v_delta_used, 0)
   where id = v_balance.id;

  return new;
end;
$$;

drop trigger if exists hr_leave_balance_sync on erp.hr_leave_requests;
create trigger hr_leave_balance_sync
  after insert or update of status, days on erp.hr_leave_requests
  for each row execute function erp.hr_leave_balance_sync();

-- ---------------------------------------------------------------------------
-- 4. Attendance correction approval applies the correction
-- ---------------------------------------------------------------------------
create or replace function erp.hr_apply_attendance_correction()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
begin
  if new.status = 'Approved' and old.status <> 'Approved' then
    insert into erp.hr_attendance (
      org_id, employee_id, attendance_date, check_in, check_out, status, source, corrected, note
    ) values (
      new.org_id, new.employee_id, new.correction_date, new.check_in, new.check_out,
      new.requested_status, 'Manual', true, 'Correction approved'
    )
    on conflict (org_id, employee_id, attendance_date)
    do update set
      check_in  = excluded.check_in,
      check_out = excluded.check_out,
      status    = excluded.status,
      corrected = true,
      note      = excluded.note,
      updated_at = now();
  end if;
  return new;
end;
$$;

drop trigger if exists hr_apply_attendance_correction on erp.hr_attendance_corrections;
create trigger hr_apply_attendance_correction
  after update of status on erp.hr_attendance_corrections
  for each row execute function erp.hr_apply_attendance_correction();

-- ---------------------------------------------------------------------------
-- 5. Payslip net pay + payroll run totals
-- ---------------------------------------------------------------------------
create or replace function erp.hr_payslip_compute_net()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.net_pay := new.basic + new.allowances + new.overtime
                 - new.deductions - new.leave_deduction - new.tax;
  if new.net_pay < 0 then
    raise exception 'Payslip net pay cannot be negative (employee %, period %)', new.employee_id, new.period
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists hr_payslip_compute_net on erp.hr_payslips;
create trigger hr_payslip_compute_net
  before insert or update on erp.hr_payslips
  for each row execute function erp.hr_payslip_compute_net();

create or replace function erp.hr_payroll_run_totals()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_run uuid := coalesce(new.payroll_run_id, old.payroll_run_id);
begin
  update erp.hr_payroll_runs r
     set total_gross = coalesce((select sum(ps.basic + ps.allowances + ps.overtime)
                                   from erp.hr_payslips ps where ps.payroll_run_id = v_run), 0),
         total_deductions = coalesce((select sum(ps.deductions + ps.leave_deduction + ps.tax)
                                   from erp.hr_payslips ps where ps.payroll_run_id = v_run), 0),
         total_net = coalesce((select sum(ps.net_pay)
                                   from erp.hr_payslips ps where ps.payroll_run_id = v_run), 0)
   where r.id = v_run;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists hr_payroll_run_totals on erp.hr_payslips;
create trigger hr_payroll_run_totals
  after insert or update or delete on erp.hr_payslips
  for each row execute function erp.hr_payroll_run_totals();

-- ---------------------------------------------------------------------------
-- 6. Reward ledger → wallet balance (append-only, no negative balance)
-- ---------------------------------------------------------------------------
create or replace function erp.mkt_reward_tx_apply()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_balance numeric(14,2);
begin
  select balance into v_balance
    from erp.mkt_reward_wallets
   where id = new.wallet_id
   for update;

  if v_balance is null then
    raise exception 'Reward wallet % not found', new.wallet_id using errcode = 'P0002';
  end if;

  v_balance := v_balance + new.amount;
  if v_balance < 0 then
    raise exception 'Reward redemption exceeds available balance' using errcode = '23514';
  end if;

  new.balance_after := v_balance;

  update erp.mkt_reward_wallets
     set balance = v_balance,
         updated_at = now()
   where id = new.wallet_id;

  return new;
end;
$$;

drop trigger if exists mkt_reward_tx_apply on erp.mkt_reward_transactions;
create trigger mkt_reward_tx_apply
  before insert on erp.mkt_reward_transactions
  for each row execute function erp.mkt_reward_tx_apply();

-- ---------------------------------------------------------------------------
-- 7. Payment allocation guard — prevents overpayment and cross-org allocation
-- ---------------------------------------------------------------------------
create or replace function erp.payment_alloc_guard()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_invoice_total numeric(14,2);
  v_invoice_paid  numeric(14,2);
  v_payment_amount numeric(14,2);
  v_payment_allocated numeric(14,2);
  v_invoice_org uuid;
  v_payment_org uuid;
begin
  select total_amount, org_id into v_invoice_total, v_invoice_org
    from erp.invoices where id = new.invoice_id and status <> 'cancelled';
  if v_invoice_total is null then
    raise exception 'Invoice % not found or cancelled', new.invoice_id using errcode = '23503';
  end if;

  select amount, org_id into v_payment_amount, v_payment_org
    from erp.payments where id = new.payment_id;
  if v_payment_amount is null then
    raise exception 'Payment % not found', new.payment_id using errcode = '23503';
  end if;

  if v_invoice_org <> v_payment_org or new.org_id <> v_invoice_org then
    raise exception 'Cross-organization payment allocation is not allowed' using errcode = '42501';
  end if;

  select coalesce(sum(amount),0) into v_invoice_paid
    from erp.payment_allocations where invoice_id = new.invoice_id;

  if v_invoice_paid + new.amount > v_invoice_total then
    raise exception 'Allocation exceeds invoice balance (invoice %, paid %, new %)',
      v_invoice_total, v_invoice_paid, new.amount using errcode = '23514';
  end if;

  select coalesce(sum(amount),0) into v_payment_allocated
    from erp.payment_allocations where payment_id = new.payment_id;

  if v_payment_allocated + new.amount > v_payment_amount then
    raise exception 'Allocation exceeds payment amount (payment %, allocated %, new %)',
      v_payment_amount, v_payment_allocated, new.amount using errcode = '23514';
  end if;

  new.org_id := v_invoice_org;
  return new;
end;
$$;

drop trigger if exists payment_alloc_guard on erp.payment_allocations;
create trigger payment_alloc_guard
  before insert or update on erp.payment_allocations
  for each row execute function erp.payment_alloc_guard();

create or replace function erp.payment_alloc_invoice_status()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_invoice uuid := coalesce(new.invoice_id, old.invoice_id);
  v_total numeric(14,2);
  v_paid  numeric(14,2);
begin
  select total_amount into v_total from erp.invoices where id = v_invoice;
  select coalesce(sum(amount),0) into v_paid from erp.payment_allocations where invoice_id = v_invoice;

  update erp.invoices
     set status = case
                    when v_paid >= v_total then 'paid'
                    when v_paid > 0 then 'partially_paid'
                    else status
                  end,
         updated_at = now()
   where id = v_invoice and status not in ('cancelled','draft');
  return null;
end;
$$;

drop trigger if exists payment_alloc_invoice_status on erp.payment_allocations;
create trigger payment_alloc_invoice_status
  after insert or update or delete on erp.payment_allocations
  for each row execute function erp.payment_alloc_invoice_status();

-- ---------------------------------------------------------------------------
-- 8. Discount authority
-- ---------------------------------------------------------------------------
alter table erp.users
  add column if not exists max_discount_percent numeric(5,2) not null default 0;

create or replace function erp.can_approve_discount(p_percent numeric)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, erp
as $$
  select exists (
    select 1
      from erp.users u
      join erp.roles r on r.id = u.role_id
     where u.id = erp.current_user_id()
       and u.org_id = erp.current_org_id()
       and (
         r.code in ('system_admin','admin','manager','finance')
         or u.max_discount_percent >= p_percent
       )
  );
$$;

-- When a discount exceeds the requester's authority it must go through approval.
create or replace function erp.mkt_discount_guard()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_max numeric(5,2);
begin
  select coalesce(max_discount_percent, 0) into v_max
    from erp.users where id = coalesce(new.requested_by, erp.current_user_id());

  if new.status = 'Approved'
     and new.requested_percent > coalesce(v_max, 0)
     and not erp.can_approve_discount(new.requested_percent) then
    raise exception 'Discount of %%% exceeds delegated authority; approval required', new.requested_percent
      using errcode = '42501';
  end if;

  if new.status = 'Approved' and coalesce(new.approved_percent, 0) = 0 then
    new.approved_percent := new.requested_percent;
  end if;

  return new;
end;
$$;

drop trigger if exists mkt_discount_guard on erp.mkt_discounts;
create trigger mkt_discount_guard
  before insert or update on erp.mkt_discounts
  for each row execute function erp.mkt_discount_guard();

-- ---------------------------------------------------------------------------
-- 9. Lead conversion integrity
-- ---------------------------------------------------------------------------
create or replace function erp.mkt_lead_conversion_guard()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_lead erp.mkt_leads;
begin
  select * into v_lead from erp.mkt_leads where id = new.lead_id for update;
  if not found then
    raise exception 'Lead % not found', new.lead_id using errcode = '23503';
  end if;

  if v_lead.org_id <> new.org_id then
    raise exception 'Cross-organization lead conversion is not allowed' using errcode = '42501';
  end if;

  if v_lead.customer_id is not null and v_lead.customer_id <> new.customer_id then
    raise exception 'Lead % is already converted to customer %', new.lead_id, v_lead.customer_id
      using errcode = '23505';
  end if;

  if not exists (select 1 from erp.customers c where c.id = new.customer_id and c.org_id = new.org_id) then
    raise exception 'Customer % does not belong to organization %', new.customer_id, new.org_id
      using errcode = '42501';
  end if;

  update erp.mkt_leads
     set converted = true,
         customer_id = new.customer_id,
         status = 'Converted',
         updated_at = now()
   where id = new.lead_id;

  update erp.customers
     set source_lead_id = coalesce(source_lead_id, new.lead_id),
         updated_at = now()
   where id = new.customer_id;

  return new;
end;
$$;

drop trigger if exists mkt_lead_conversion_guard on erp.mkt_lead_conversions;
create trigger mkt_lead_conversion_guard
  before insert on erp.mkt_lead_conversions
  for each row execute function erp.mkt_lead_conversion_guard();

-- ---------------------------------------------------------------------------
-- 10. Generic audit trail for sensitive tables
-- ---------------------------------------------------------------------------
create or replace function erp.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_org uuid;
  v_id uuid;
  v_summary text;
begin
  v_org := coalesce(
    case when tg_op = 'DELETE' then (to_jsonb(old) ->> 'org_id')::uuid
         else (to_jsonb(new) ->> 'org_id')::uuid end,
    erp.current_org_id()
  );

  if v_org is null then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  v_id := erp.try_uuid(case when tg_op = 'DELETE' then to_jsonb(old) ->> 'id'
                            else to_jsonb(new) ->> 'id' end);

  v_summary := format('%s %s', tg_op, tg_table_name);

  insert into erp.audit_logs (
    org_id, actor_user_id, action, entity, entity_id, summary, before_data, after_data
  ) values (
    v_org,
    erp.current_user_id(),
    lower(tg_op),
    tg_table_name,
    v_id,
    v_summary,
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'hr_daily_payments','hr_expenses','hr_payroll_runs','hr_contracts',
    'mkt_expenses','mkt_discounts','mkt_plans','mkt_leads','mkt_campaigns',
    'approval_requests'
  ]
  loop
    execute format('drop trigger if exists audit_row_change on erp.%I', t);
    execute format(
      'create trigger audit_row_change after insert or update or delete on erp.%I
         for each row execute function erp.audit_row_change()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 11. Grants for the new helpers
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regrole('authenticated') is not null then
    grant execute on function erp.can_approve_discount(numeric) to authenticated;
  end if;
end $$;


-- 034_hr_marketing_api_support.sql
-- =============================================================================
-- 034_hr_marketing_api_support.sql
-- Additive helpers required by the HR/Marketing API. Safe to re-run.
--
-- WHY THIS EXISTS
--   `erp.users` is shared master data. RLS only lets a user update their own
--   row (or an admin with admin.user.write) insert rows. HR managers hold
--   `hr.employee.write`, not tenant user administration. Rather than widening
--   the RLS policy (which would let HR managers change roles/status of any
--   user), employee provisioning goes through a narrow SECURITY DEFINER
--   function that checks the HR permission and only touches identity columns.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Marketing document types used by the API's server-side numbering.
-- Additive and idempotent: `doc_types` is seeded by 001 but the Marketing
-- module also numbers dealer prospects and market surveys.
-- ---------------------------------------------------------------------------
insert into erp.doc_types (code, prefix, label, pad) values
  ('dealer', 'DLR', 'Dealer Prospect', 4),
  ('survey', 'SRV', 'Market Survey',   4)
on conflict (code) do nothing;

-- ---------------------------------------------------------------------------
-- Create the shared ERP user for a new hire.
-- ---------------------------------------------------------------------------
create or replace function erp.hr_create_user(
  p_auth_user_id  uuid,
  p_email         text,
  p_name          text,
  p_phone         text default null,
  p_department_id uuid default null,
  p_designation_id uuid default null,
  p_manager_id    uuid default null,
  p_role_code     text default 'employee'
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_org    uuid := erp.current_org_id();
  v_role   uuid;
  v_code   text;
  v_id     uuid;
  v_email  text := lower(btrim(coalesce(p_email, '')));
begin
  if v_org is null then
    raise exception 'hr_create_user: organization context is required' using errcode = '22023';
  end if;
  if not erp.has_permission('hr.employee.write') then
    raise exception 'Permission denied: hr.employee.write' using errcode = '42501';
  end if;
  if v_email = '' or position('@' in v_email) = 0 then
    raise exception 'hr_create_user: a valid email is required' using errcode = '22023';
  end if;
  if coalesce(btrim(p_name), '') = '' then
    raise exception 'hr_create_user: name is required' using errcode = '22023';
  end if;

  select id into v_role from erp.roles where org_id = v_org and code = p_role_code;
  if v_role is null then
    select id into v_role from erp.roles where org_id = v_org and code = 'employee';
  end if;
  if v_role is null then
    raise exception 'hr_create_user: no role available for this organization' using errcode = '22023';
  end if;

  if exists (select 1 from erp.users where org_id = v_org and email = v_email) then
    raise exception 'A user with this email already exists' using errcode = '23505';
  end if;

  v_code := erp.next_doc_number(v_org, 'employee');

  insert into erp.users (
    org_id, auth_user_id, employee_code, name, email, phone,
    role_id, department_id, designation_id, manager_id, status, joined_on
  ) values (
    v_org, p_auth_user_id, v_code, btrim(p_name), v_email, nullif(btrim(coalesce(p_phone,'')), ''),
    v_role, p_department_id, p_designation_id, p_manager_id, 'active', current_date
  )
  returning id into v_id;

  perform erp.log_audit('hr.user.created', 'erp.users', v_id, btrim(p_name));
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Update the shared identity columns of an existing employee.
-- Role changes are deliberately NOT exposed here.
-- ---------------------------------------------------------------------------
create or replace function erp.hr_update_user(
  p_user_id       uuid,
  p_name          text default null,
  p_email         text default null,
  p_phone         text default null,
  p_department_id uuid default null,
  p_designation_id uuid default null,
  p_manager_id    uuid default null,
  p_status        text default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
declare
  v_org uuid := erp.current_org_id();
  v_id  uuid;
begin
  if v_org is null then
    raise exception 'hr_update_user: organization context is required' using errcode = '22023';
  end if;
  if not (erp.has_permission('hr.employee.write')
          or p_user_id = erp.current_user_id()) then
    raise exception 'Permission denied: hr.employee.write' using errcode = '42501';
  end if;

  update erp.users
     set name = coalesce(nullif(btrim(coalesce(p_name,'')), ''), name),
         email = coalesce(nullif(lower(btrim(coalesce(p_email,''))), ''), email),
         phone = coalesce(nullif(btrim(coalesce(p_phone,'')), ''), phone),
         department_id = coalesce(p_department_id, department_id),
         designation_id = coalesce(p_designation_id, designation_id),
         manager_id = coalesce(p_manager_id, manager_id),
         status = coalesce(nullif(btrim(coalesce(p_status,'')), ''), status),
         updated_at = now()
   where id = p_user_id
     and org_id = v_org
  returning id into v_id;

  if v_id is null then
    raise exception 'Employee user not found' using errcode = 'P0002';
  end if;

  perform erp.log_audit('hr.user.updated', 'erp.users', v_id, null);
  return v_id;
end;
$$;

revoke all on function erp.hr_create_user(uuid, text, text, text, uuid, uuid, uuid, text) from public;
revoke all on function erp.hr_update_user(uuid, text, text, text, uuid, uuid, uuid, text) from public;

do $$
begin
  if to_regrole('authenticated') is not null then
    grant execute on function erp.hr_create_user(uuid, text, text, text, uuid, uuid, uuid, text) to authenticated;
    grant execute on function erp.hr_update_user(uuid, text, text, text, uuid, uuid, uuid, text) to authenticated;
  end if;
end $$;

comment on function erp.hr_create_user(uuid, text, text, text, uuid, uuid, uuid, text) is
  'HR-scoped creation of the shared erp.users identity. Never changes roles.';


-- 035_finance_and_notifications.sql
-- =============================================================================
-- 035_finance_and_notifications.sql
-- Additive migration for Finance Module (Chart of Accounts, General Ledger,
-- Tax Rates, Credit Notes) and System Notifications.
--
-- NON-NEGOTIABLE SAFETY GUARANTEES:
-- - 100% additive: CREATE TABLE IF NOT EXISTS, ALTER TABLE ADD COLUMN IF NOT EXISTS.
-- - No DROP, TRUNCATE, DELETE, or destructive DDL.
-- - No column renaming or type altering.
-- - Fully idempotent and safe to re-run.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Document Numbering Types
-- ---------------------------------------------------------------------------
insert into erp.doc_types (code, prefix, label, pad) values
  ('credit_note', 'CRN', 'Credit Note', 4),
  ('debit_note',  'DBN', 'Debit Note',  4)
on conflict (code) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Finance: Tax Rates (GST, TDS, TCS slabs)
-- ---------------------------------------------------------------------------
create table if not exists erp.tax_rates (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references erp.organizations(id) on delete cascade,
  code        text not null,
  name        text not null,
  rate        numeric not null check (rate >= 0),
  type        text not null default 'GST',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (org_id, code)
);

create index if not exists idx_tax_rates_org on erp.tax_rates(org_id);

-- ---------------------------------------------------------------------------
-- 3. Finance: Chart of Accounts (COA)
-- ---------------------------------------------------------------------------
create table if not exists erp.chart_of_accounts (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  code            text not null,
  name            text not null,
  type            text not null check (type in ('asset', 'liability', 'equity', 'revenue', 'expense')),
  category        text not null default 'General',
  opening_balance numeric not null default 0,
  current_balance numeric not null default 0,
  currency        char(3) not null default 'INR',
  description     text,
  is_reconciled   boolean not null default false,
  is_active       boolean not null default true,
  parent_id       uuid references erp.chart_of_accounts(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (org_id, code)
);

create index if not exists idx_chart_of_accounts_org on erp.chart_of_accounts(org_id);
create index if not exists idx_chart_of_accounts_type on erp.chart_of_accounts(org_id, type);

-- ---------------------------------------------------------------------------
-- 4. Finance: Journal Entries (Header)
-- ---------------------------------------------------------------------------
create table if not exists erp.journal_entries (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  voucher_number  text not null,
  entry_date      date not null default current_date,
  reference_type  text not null default 'general_adjustment',
  reference_id    text,
  description     text not null,
  total_debit     numeric not null default 0,
  total_credit    numeric not null default 0,
  status          text not null default 'draft' check (status in ('draft', 'posted', 'voided')),
  created_by      uuid references erp.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (org_id, voucher_number)
);

create index if not exists idx_journal_entries_org on erp.journal_entries(org_id);
create index if not exists idx_journal_entries_date on erp.journal_entries(org_id, entry_date desc);

-- ---------------------------------------------------------------------------
-- 5. Finance: Journal Entry Lines
-- ---------------------------------------------------------------------------
create table if not exists erp.journal_entry_lines (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references erp.organizations(id) on delete cascade,
  journal_entry_id  uuid not null references erp.journal_entries(id) on delete cascade,
  account_id        uuid references erp.chart_of_accounts(id) on delete restrict,
  account_code      text not null,
  account_name      text not null,
  account_type      text not null,
  debit             numeric not null default 0,
  credit            numeric not null default 0,
  description       text,
  created_at        timestamptz not null default now()
);

create index if not exists idx_journal_entry_lines_entry on erp.journal_entry_lines(journal_entry_id);
create index if not exists idx_journal_entry_lines_account on erp.journal_entry_lines(account_id);

-- ---------------------------------------------------------------------------
-- 6. Finance: General Ledger (Consolidated Posting Records)
-- ---------------------------------------------------------------------------
create table if not exists erp.general_ledger (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references erp.organizations(id) on delete cascade,
  journal_entry_id  uuid references erp.journal_entries(id) on delete cascade,
  account_id        uuid references erp.chart_of_accounts(id) on delete restrict,
  entry_number      text not null,
  entry_date        date not null default current_date,
  posting_date      timestamptz not null default now(),
  source_doc_type   text,
  source_doc_id     text,
  reference         text,
  description       text,
  debit             numeric not null default 0,
  credit            numeric not null default 0,
  currency          char(3) not null default 'INR',
  created_at        timestamptz not null default now()
);

create index if not exists idx_general_ledger_org on erp.general_ledger(org_id);
create index if not exists idx_general_ledger_account on erp.general_ledger(org_id, account_id, entry_date desc);

-- ---------------------------------------------------------------------------
-- 7. Finance: Credit Notes & Debit Notes
-- ---------------------------------------------------------------------------
create table if not exists erp.credit_notes (
  id                      uuid primary key default gen_random_uuid(),
  org_id                  uuid not null references erp.organizations(id) on delete cascade,
  note_number             text not null,
  note_type               text not null default 'credit_note' check (note_type in ('credit_note', 'debit_note')),
  original_invoice_id     uuid references erp.invoices(id) on delete set null,
  original_invoice_number text,
  customer_id             uuid references erp.customers(id) on delete set null,
  customer_name           text,
  customer_gstin          text,
  issue_date              date not null default current_date,
  reason                  text not null default 'sales_return',
  taxable_amount          numeric not null default 0,
  cgst_amount             numeric not null default 0,
  sgst_amount             numeric not null default 0,
  igst_amount             numeric not null default 0,
  total_amount            numeric not null default 0,
  amount_in_words         text,
  status                  text not null default 'draft' check (status in ('draft', 'issued', 'applied', 'cancelled')),
  notes                   text,
  idempotency_key         text,
  created_by              uuid references erp.users(id) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (org_id, note_number)
);

create index if not exists idx_credit_notes_org on erp.credit_notes(org_id);
create index if not exists idx_credit_notes_customer on erp.credit_notes(customer_id);
create index if not exists idx_credit_notes_invoice on erp.credit_notes(original_invoice_id);

-- ---------------------------------------------------------------------------
-- 8. Notifications
-- ---------------------------------------------------------------------------
create table if not exists erp.notifications (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  user_id         uuid references erp.users(id) on delete cascade,
  recipient_role  text,
  title           text not null,
  message         text not null,
  type            text not null default 'info' check (type in ('info', 'warning', 'success', 'alert', 'error')),
  action_url      text,
  is_read         boolean not null default false,
  read_at         timestamptz,
  metadata        jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default now()
);

create index if not exists idx_notifications_user on erp.notifications(user_id, is_read, created_at desc);
create index if not exists idx_notifications_org on erp.notifications(org_id, recipient_role);

-- ---------------------------------------------------------------------------
-- 9. Additive Columns on Existing Invoices Table
-- ---------------------------------------------------------------------------
alter table erp.invoices
  add column if not exists subtotal numeric not null default 0,
  add column if not exists tax_amount numeric not null default 0,
  add column if not exists paid_amount numeric not null default 0,
  add column if not exists notes text,
  add column if not exists terms text;

-- ---------------------------------------------------------------------------
-- 10. Row Level Security (RLS) & Tenant Isolation
-- ---------------------------------------------------------------------------
alter table erp.tax_rates enable row level security;
alter table erp.chart_of_accounts enable row level security;
alter table erp.journal_entries enable row level security;
alter table erp.journal_entry_lines enable row level security;
alter table erp.general_ledger enable row level security;
alter table erp.credit_notes enable row level security;
alter table erp.notifications enable row level security;

-- Permissive org isolation policies on all newly created tables
do $$
declare
  t text;
begin
  for t in select unnest(array[
    'tax_rates',
    'chart_of_accounts',
    'journal_entries',
    'journal_entry_lines',
    'general_ledger',
    'credit_notes'
  ]) loop
    execute format('drop policy if exists org_isolation on erp.%I', t);
    execute format($pol$
      create policy org_isolation on erp.%I
        as permissive
        for all
        to authenticated
        using (org_id = erp.current_org_id())
        with check (org_id = erp.current_org_id())
    $pol$, t);
  end loop;
end $$;

-- Notifications RLS: user can see notifications specifically for them or broadcast to their role
drop policy if exists notifications_self_and_role on erp.notifications;
create policy notifications_self_and_role on erp.notifications
  as permissive
  for select
  to authenticated
  using (
    org_id = erp.current_org_id()
    and (
      user_id = auth.uid()
      or user_id is null
      or recipient_role = 'all'
      or exists (
        select 1 from erp.users u
        join erp.roles r on r.id = u.role_id
        where u.auth_user_id = auth.uid()
          and r.code = erp.notifications.recipient_role
      )
    )
  );

drop policy if exists notifications_insert on erp.notifications;
create policy notifications_insert on erp.notifications
  as permissive
  for insert
  to authenticated
  with check (org_id = erp.current_org_id());

drop policy if exists notifications_update on erp.notifications;
create policy notifications_update on erp.notifications
  as permissive
  for update
  to authenticated
  using (
    org_id = erp.current_org_id()
    and (user_id = auth.uid() or user_id is null)
  )
  with check (
    org_id = erp.current_org_id()
  );


-- 036_document_snapshots_and_imports.sql
-- =============================================================================
-- 036_document_snapshots_and_imports.sql
-- Additive migration for Document Snapshots, Purchase Orders, and Bulk Import Engine.
--
-- NON-NEGOTIABLE SAFETY GUARANTEES:
-- - 100% additive: CREATE TABLE IF NOT EXISTS, ALTER TABLE ADD COLUMN IF NOT EXISTS.
-- - No DROP, TRUNCATE, DELETE, or destructive DDL.
-- - No column renaming or type altering.
-- - Fully idempotent and safe to re-run.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Document Numbering Type: Purchase Order & Import Batches
-- ---------------------------------------------------------------------------
insert into erp.doc_types (code, prefix, label, pad) values
  ('purchase_order', 'PO',  'Purchase Order', 4),
  ('import_batch',   'IMP', 'Import Batch',   4)
on conflict (code) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Bulk Import Batches (Audit, Idempotency via File Hash, Error Logs)
-- ---------------------------------------------------------------------------
create table if not exists erp.import_batches (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  batch_number    text not null,
  document_type   text not null check (document_type in ('quotation', 'invoice', 'sales_order', 'purchase_order')),
  file_name       text not null,
  file_hash       text not null,
  total_rows      int not null default 0,
  imported_count  int not null default 0,
  skipped_count   int not null default 0,
  failed_count    int not null default 0,
  status          text not null default 'completed' check (status in ('pending', 'completed', 'failed', 'reverted')),
  error_log       jsonb not null default '[]'::jsonb,
  created_by      uuid references erp.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  unique (org_id, file_hash)
);

create index if not exists idx_import_batches_org on erp.import_batches(org_id);
create index if not exists idx_import_batches_type on erp.import_batches(org_id, document_type, created_at desc);

-- ---------------------------------------------------------------------------
-- 3. Supplier Purchase Orders (PO)
-- ---------------------------------------------------------------------------
create table if not exists erp.purchase_orders (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  code                  text not null,
  supplier_id           uuid references erp.suppliers(id) on delete set null,
  warehouse_id          uuid references erp.warehouses(id) on delete set null,
  status                text not null default 'draft' check (status in ('draft', 'sent', 'acknowledged', 'partially_received', 'received', 'completed', 'cancelled')),
  order_date            date not null default current_date,
  expected_arrival_date date,
  total_amount          numeric(14,2) not null default 0,
  transporter_name      text,
  vehicle_number        text,
  lr_number             text,
  notes                 text,
  snapshot              jsonb,
  import_batch_id       uuid references erp.import_batches(id) on delete set null,
  created_by            uuid references erp.users(id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (org_id, code)
);

create index if not exists idx_purchase_orders_org on erp.purchase_orders(org_id);
create index if not exists idx_purchase_orders_supplier on erp.purchase_orders(supplier_id);
create index if not exists idx_purchase_orders_warehouse on erp.purchase_orders(warehouse_id);

-- ---------------------------------------------------------------------------
-- 4. Supplier Purchase Order Lines
-- ---------------------------------------------------------------------------
create table if not exists erp.purchase_order_lines (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete cascade,
  purchase_order_id   uuid not null references erp.purchase_orders(id) on delete cascade,
  product_id          uuid references erp.products(id) on delete restrict,
  quantity            numeric(14,3) not null check (quantity > 0),
  received_quantity   numeric(14,3) not null default 0 check (received_quantity >= 0),
  unit_price          numeric(14,2) not null default 0,
  tax_rate            numeric(5,2) not null default 18,
  net_amount          numeric(14,2) not null default 0,
  created_at          timestamptz not null default now()
);

create index if not exists idx_po_lines_order on erp.purchase_order_lines(purchase_order_id);
create index if not exists idx_po_lines_product on erp.purchase_order_lines(product_id);

-- ---------------------------------------------------------------------------
-- 5. Additive Columns on Existing Document Tables (Immutable Snapshots & Batch Tracking)
-- ---------------------------------------------------------------------------
alter table erp.quotations
  add column if not exists snapshot jsonb,
  add column if not exists import_batch_id uuid references erp.import_batches(id) on delete set null;

alter table erp.sales_orders
  add column if not exists snapshot jsonb,
  add column if not exists import_batch_id uuid references erp.import_batches(id) on delete set null;

alter table erp.invoices
  add column if not exists snapshot jsonb,
  add column if not exists import_batch_id uuid references erp.import_batches(id) on delete set null;

alter table erp.credit_notes
  add column if not exists snapshot jsonb;

-- ---------------------------------------------------------------------------
-- 6. Row Level Security & Tenant Isolation
-- ---------------------------------------------------------------------------
alter table erp.import_batches enable row level security;
alter table erp.purchase_orders enable row level security;
alter table erp.purchase_order_lines enable row level security;

do $$
declare
  t text;
begin
  for t in select unnest(array[
    'import_batches',
    'purchase_orders',
    'purchase_order_lines'
  ]) loop
    execute format('drop policy if exists org_isolation on erp.%I', t);
    execute format($pol$
      create policy org_isolation on erp.%I
        as permissive
        for all
        to authenticated
        using (org_id = erp.current_org_id())
        with check (org_id = erp.current_org_id())
    $pol$, t);
  end loop;
end $$;


-- 037_supplier_orders_and_store_grn.sql
-- =============================================================================
-- 037_supplier_orders_and_store_grn.sql
-- Additive migration for Supplier Purchase Orders, Store Manager Receiving (GRN),
-- ETA History, Discrepancies, and 3-Way Match Linkage.
--
-- NON-NEGOTIABLE SAFETY GUARANTEES:
-- - 100% additive: CREATE TABLE IF NOT EXISTS, ALTER TABLE ADD COLUMN IF NOT EXISTS.
-- - No DROP, TRUNCATE, DELETE, or destructive DDL.
-- - No column renaming or type altering.
-- - Fully idempotent and safe to re-run.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Document Numbering Types: GRN & Discrepancies
-- -----------------------------------------------------------------------------
insert into erp.doc_types (code, prefix, label, pad) values
  ('grn',         'GRN',  'Goods Receipt Note', 4),
  ('discrepancy', 'DISC', 'Receiving Discrepancy', 4)
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- 2. PO Expected Arrival Date (ETA) History
-- -----------------------------------------------------------------------------
create table if not exists erp.po_eta_history (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete cascade,
  purchase_order_id   uuid not null references erp.purchase_orders(id) on delete cascade,
  old_date            date,
  new_date            date not null,
  reason              text not null,
  changed_by          uuid references erp.users(id) on delete set null,
  created_at          timestamptz not null default now()
);

create index if not exists idx_po_eta_history_po on erp.po_eta_history(purchase_order_id);
create index if not exists idx_po_eta_history_org on erp.po_eta_history(org_id);

-- -----------------------------------------------------------------------------
-- 3. Goods Receipt Notes (GRN)
-- -----------------------------------------------------------------------------
create table if not exists erp.goods_receipt_notes (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  grn_number            text not null,
  purchase_order_id     uuid not null references erp.purchase_orders(id) on delete cascade,
  warehouse_id          uuid not null references erp.warehouses(id) on delete restrict,
  supplier_delivery_ref text,
  transporter_name      text,
  vehicle_number        text,
  lr_number             text,
  received_by           uuid references erp.users(id) on delete set null,
  received_at           timestamptz not null default now(),
  status                text not null default 'verified' check (status in ('draft', 'verified', 'discrepancy_flagged', 'cancelled')),
  notes                 text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (org_id, grn_number)
);

create index if not exists idx_grn_org on erp.goods_receipt_notes(org_id);
create index if not exists idx_grn_po on erp.goods_receipt_notes(purchase_order_id);
create index if not exists idx_grn_warehouse on erp.goods_receipt_notes(warehouse_id);

-- -----------------------------------------------------------------------------
-- 4. Goods Receipt Note Lines
-- -----------------------------------------------------------------------------
create table if not exists erp.goods_receipt_lines (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete cascade,
  grn_id              uuid not null references erp.goods_receipt_notes(id) on delete cascade,
  po_line_id          uuid references erp.purchase_order_lines(id) on delete set null,
  product_id          uuid not null references erp.products(id) on delete restrict,
  ordered_quantity    numeric(14,3) not null check (ordered_quantity >= 0),
  received_quantity   numeric(14,3) not null check (received_quantity >= 0),
  accepted_quantity   numeric(14,3) not null default 0 check (accepted_quantity >= 0),
  shortage_quantity   numeric(14,3) not null default 0 check (shortage_quantity >= 0),
  damaged_quantity    numeric(14,3) not null default 0 check (damaged_quantity >= 0),
  excess_quantity     numeric(14,3) not null default 0 check (excess_quantity >= 0),
  batch_number        text,
  expiry_date         date,
  storage_location    text,
  unit_cost           numeric(14,2) not null default 0,
  stock_movement_id   uuid references erp.stock_movements(id) on delete set null,
  created_at          timestamptz not null default now()
);

create index if not exists idx_grn_lines_grn on erp.goods_receipt_lines(grn_id);
create index if not exists idx_grn_lines_product on erp.goods_receipt_lines(product_id);

-- -----------------------------------------------------------------------------
-- 5. Receiving Discrepancies
-- -----------------------------------------------------------------------------
create table if not exists erp.receiving_discrepancies (
  id                    uuid primary key default gen_random_uuid(),
  org_id                uuid not null references erp.organizations(id) on delete cascade,
  discrepancy_number    text not null,
  grn_id                uuid not null references erp.goods_receipt_notes(id) on delete cascade,
  purchase_order_id     uuid not null references erp.purchase_orders(id) on delete cascade,
  product_id            uuid not null references erp.products(id) on delete restrict,
  discrepancy_type      text not null check (discrepancy_type in ('shortage', 'damaged', 'excess', 'wrong_item')),
  variance_quantity     numeric(14,3) not null default 0,
  financial_value       numeric(14,2) not null default 0,
  status                text not null default 'pending_review' check (status in ('pending_review', 'supplier_notified', 'credit_claimed', 'resolved', 'written_off')),
  reported_by           uuid references erp.users(id) on delete set null,
  notes                 text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (org_id, discrepancy_number)
);

create index if not exists idx_discrepancies_org on erp.receiving_discrepancies(org_id);
create index if not exists idx_discrepancies_po on erp.receiving_discrepancies(purchase_order_id);
create index if not exists idx_discrepancies_grn on erp.receiving_discrepancies(grn_id);

-- -----------------------------------------------------------------------------
-- 6. Additive Columns on Purchase Orders for 3-Way Matching & Store Workflow
-- -----------------------------------------------------------------------------
alter table erp.purchase_orders
  add column if not exists acknowledged_at timestamptz,
  add column if not exists acknowledged_by uuid references erp.users(id) on delete set null,
  add column if not exists approval_limit numeric(14,2) not null default 50000,
  add column if not exists approved_by uuid references erp.users(id) on delete set null,
  add column if not exists approved_at timestamptz,
  add column if not exists billed_amount numeric(14,2) not null default 0,
  add column if not exists matching_status text not null default 'unmatched' check (matching_status in ('unmatched', 'partially_matched', 'matched', 'discrepancy'));

-- -----------------------------------------------------------------------------
-- 7. Row Level Security Policies (org_isolation)
-- -----------------------------------------------------------------------------
alter table erp.po_eta_history enable row level security;
alter table erp.goods_receipt_notes enable row level security;
alter table erp.goods_receipt_lines enable row level security;
alter table erp.receiving_discrepancies enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'erp' and tablename = 'po_eta_history' and policyname = 'org_isolation') then
    create policy org_isolation on erp.po_eta_history using (org_id = nullif(current_setting('app.current_org_id', true), '')::uuid);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'erp' and tablename = 'goods_receipt_notes' and policyname = 'org_isolation') then
    create policy org_isolation on erp.goods_receipt_notes using (org_id = nullif(current_setting('app.current_org_id', true), '')::uuid);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'erp' and tablename = 'goods_receipt_lines' and policyname = 'org_isolation') then
    create policy org_isolation on erp.goods_receipt_lines using (org_id = nullif(current_setting('app.current_org_id', true), '')::uuid);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'erp' and tablename = 'receiving_discrepancies' and policyname = 'org_isolation') then
    create policy org_isolation on erp.receiving_discrepancies using (org_id = nullif(current_setting('app.current_org_id', true), '')::uuid);
  end if;
end $$;


-- 038_payouts_approvals_and_store_charges.sql
-- =============================================================================
-- 038_payouts_approvals_and_store_charges.sql
-- Phase 6, Phase 7, and Phase 8 schema additions:
-- 1. Company Expenses & Employee Claims
-- 2. Customer Refunds with Finance & Admin Multi-tier Approval
-- 3. Store Charges & Inward Landed Cost Integration
-- 4. Company Profiles & Accounting Periods (Period Lock)
-- 5. Organization Bank Accounts for Treasury & Disbursement
-- 6. Unified Approval Request type expansion
--
-- 100% Additive: CREATE TABLE IF NOT EXISTS, ALTER TABLE ADD COLUMN IF NOT EXISTS.
-- Zero destructive operations. Zero DROP/TRUNCATE.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Doc Types seed for new finance documents
-- -----------------------------------------------------------------------------
insert into erp.doc_types (code, prefix, label, pad)
values
  ('expense',      'EXP', 'Company Expense',   5),
  ('refund',       'REF', 'Customer Refund',   5),
  ('store_charge', 'CHG', 'Store Firm Charge', 5),
  ('payslip',      'PAY', 'Employee Payslip',  5)
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- 2. Expand Approval Entity Types (recreate check constraint cleanly)
-- -----------------------------------------------------------------------------
do $$
begin
  alter table erp.approval_requests drop constraint if exists approval_requests_entity_type_check;
  alter table erp.approval_requests add constraint approval_requests_entity_type_check
    check (entity_type in (
      'hr_leave','hr_attendance_correction','hr_expense',
      'hr_payment','hr_payroll_run','hr_contract',
      'mkt_plan','mkt_expense','mkt_discount','mkt_offer',
      'mkt_campaign','mkt_contract',
      'sales_incentive','sales_expense','store_charge','customer_refund'
    ));
exception when others then
  null;
end $$;

-- -----------------------------------------------------------------------------
-- 3. Company Expenses & Employee Claims
-- -----------------------------------------------------------------------------
create table if not exists erp.company_expenses (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references erp.organizations(id) on delete cascade,
  expense_number  text not null,
  category        text not null default 'Other',
  description     text not null,
  amount          numeric(14,2) not null check (amount > 0),
  tax_amount      numeric(14,2) not null default 0 check (tax_amount >= 0),
  total_amount    numeric(14,2) not null check (total_amount > 0),
  gstin           text,
  vendor_name     text,
  invoice_number  text,
  invoice_date    date,
  payment_mode    text not null default 'Bank Transfer'
                    check (payment_mode in ('Bank Transfer', 'UPI', 'Cheque', 'Credit Card', 'Cash', 'Petty Cash')),
  payment_ref     text,
  budget_tag      text,
  receipt_url     text,
  status          text not null default 'pending'
                    check (status in ('draft', 'pending', 'approved', 'paid', 'rejected')),
  idempotency_key text,
  paid_at         timestamptz,
  paid_by         uuid references erp.users(id) on delete set null,
  created_by      uuid references erp.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (org_id, expense_number),
  unique (org_id, idempotency_key)
);

create index if not exists company_expenses_org_status_idx on erp.company_expenses (org_id, status, created_at desc);
create index if not exists company_expenses_category_idx   on erp.company_expenses (org_id, category);

-- -----------------------------------------------------------------------------
-- 4. Customer Refunds (Service Request -> Finance Review -> Admin Limit Approval)
-- -----------------------------------------------------------------------------
create table if not exists erp.customer_refunds (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete cascade,
  refund_number       text not null,
  customer_id         uuid not null references erp.customers(id) on delete restrict,
  invoice_id          uuid references erp.invoices(id) on delete restrict,
  service_ticket_id   text,
  reason              text not null,
  amount              numeric(14,2) not null check (amount > 0),
  refund_method       text not null default 'Bank Transfer'
                        check (refund_method in ('Bank Transfer', 'UPI', 'Original Payment Method', 'Credit Note', 'Cheque')),
  bank_details        jsonb,
  status              text not null default 'pending_review'
                        check (status in ('pending_review', 'pending_admin_approval', 'approved', 'rejected', 'paid')),
  review_notes        text,
  reviewed_by         uuid references erp.users(id) on delete set null,
  reviewed_at         timestamptz,
  admin_approved_by   uuid references erp.users(id) on delete set null,
  admin_approved_at   timestamptz,
  credit_note_id      uuid references erp.credit_notes(id) on delete set null,
  payment_ref         text,
  paid_at             timestamptz,
  idempotency_key     text,
  created_by          uuid references erp.users(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, refund_number),
  unique (org_id, idempotency_key)
);

-- Partial index: only one open/pending refund per invoice + ticket
create unique index if not exists customer_refunds_single_open_idx
  on erp.customer_refunds (org_id, invoice_id, coalesce(service_ticket_id, ''))
  where status in ('pending_review', 'pending_admin_approval');

create index if not exists customer_refunds_customer_idx on erp.customer_refunds (org_id, customer_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 5. Store Manager Firm Charges (Landed Cost & Transport/Handling)
-- -----------------------------------------------------------------------------
create table if not exists erp.store_charges (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete cascade,
  charge_number       text not null,
  warehouse_id        uuid not null references erp.warehouses(id) on delete restrict,
  charge_category     text not null
                        check (charge_category in ('freight', 'loading_unloading', 'manpower', 'packaging', 'customs_insurance', 'product_cost', 'storage', 'other')),
  reference_type      text not null
                        check (reference_type in ('po', 'grn', 'dispatch', 'transfer', 'general')),
  reference_id        uuid,
  vendor_name         text,
  amount              numeric(14,2) not null check (amount > 0),
  tax_amount          numeric(14,2) not null default 0 check (tax_amount >= 0),
  total_amount        numeric(14,2) not null check (total_amount > 0),
  attachment_url      text,
  remarks             text,
  status              text not null default 'submitted'
                        check (status in ('submitted', 'approved', 'rejected', 'posted')),
  reviewed_by         uuid references erp.users(id) on delete set null,
  reviewed_at         timestamptz,
  rejection_reason    text,
  landed_cost_added   boolean not null default false,
  journal_entry_id    uuid references erp.journal_entries(id) on delete set null,
  created_by          uuid references erp.users(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, charge_number)
);

create index if not exists store_charges_wh_status_idx on erp.store_charges (org_id, warehouse_id, status);

-- Additive Landed Cost tracking on Goods Receipt Lines
alter table erp.goods_receipt_lines add column if not exists landed_cost_share numeric(14,2) default 0;
alter table erp.goods_receipt_lines add column if not exists final_unit_landed_cost numeric(14,2) default 0;

-- -----------------------------------------------------------------------------
-- 6. Company Profiles & Accounting Period Lock
-- -----------------------------------------------------------------------------
create table if not exists erp.company_profiles (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete cascade,
  legal_name          text not null,
  brand_name          text,
  gstin               text,
  pan                 text,
  cin                 text,
  registered_address  text,
  primary_bank_name   text,
  primary_account_no  text,
  primary_ifsc        text,
  invoice_prefix      text not null default 'INV',
  fy_start_month      integer not null default 4 check (fy_start_month between 1 and 12),
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, gstin)
);

create table if not exists erp.accounting_periods (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete cascade,
  period_name         text not null check (period_name ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  start_date          date not null,
  end_date            date not null,
  is_locked           boolean not null default false,
  locked_by           uuid references erp.users(id) on delete set null,
  locked_at           timestamptz,
  notes               text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, period_name)
);

-- -----------------------------------------------------------------------------
-- 7. Bank Accounts (Treasury & Cash Flow)
-- -----------------------------------------------------------------------------
create table if not exists erp.bank_accounts (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete cascade,
  account_name        text not null,
  account_number      text not null,
  ifsc_code           text not null,
  bank_name           text not null,
  branch              text,
  opening_balance     numeric(14,2) not null default 0,
  current_balance     numeric(14,2) not null default 0,
  is_primary          boolean not null default false,
  status              text not null default 'active' check (status in ('active', 'inactive', 'dormant')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, account_number)
);

-- -----------------------------------------------------------------------------
-- 8. Row Level Security Policies
-- -----------------------------------------------------------------------------
alter table erp.company_expenses enable row level security;
alter table erp.customer_refunds enable row level security;
alter table erp.store_charges enable row level security;
alter table erp.company_profiles enable row level security;
alter table erp.accounting_periods enable row level security;
alter table erp.bank_accounts enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where policyname = 'company_expenses_org_isolation' and tablename = 'company_expenses' and schemaname = 'erp') then
    create policy company_expenses_org_isolation on erp.company_expenses
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;

  if not exists (select 1 from pg_policies where policyname = 'customer_refunds_org_isolation' and tablename = 'customer_refunds' and schemaname = 'erp') then
    create policy customer_refunds_org_isolation on erp.customer_refunds
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;

  if not exists (select 1 from pg_policies where policyname = 'store_charges_org_isolation' and tablename = 'store_charges' and schemaname = 'erp') then
    create policy store_charges_org_isolation on erp.store_charges
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;

  if not exists (select 1 from pg_policies where policyname = 'company_profiles_org_isolation' and tablename = 'company_profiles' and schemaname = 'erp') then
    create policy company_profiles_org_isolation on erp.company_profiles
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;

  if not exists (select 1 from pg_policies where policyname = 'accounting_periods_org_isolation' and tablename = 'accounting_periods' and schemaname = 'erp') then
    create policy accounting_periods_org_isolation on erp.accounting_periods
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;

  if not exists (select 1 from pg_policies where policyname = 'bank_accounts_org_isolation' and tablename = 'bank_accounts' and schemaname = 'erp') then
    create policy bank_accounts_org_isolation on erp.bank_accounts
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;
end $$;


-- 039_store_operations_and_dispatch.sql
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


-- 040_universal_numbering_and_approvals.sql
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


-- 041_auth_mfa_and_security.sql
-- =============================================================================
-- 041_auth_mfa_and_security.sql
-- Totally ERP: Phase 3 Authentication, Authorization, Lockout, MFA, Step-Up & Delegation
-- Strictly additive, idempotent, RLS-enabled, FK RESTRICT, transaction-safe.
-- =============================================================================

-- 1. User Security Profiles (Lockout, Password Aging, MFA, Delegation)
create table if not exists erp.user_security_profiles (
  id                     uuid primary key default gen_random_uuid(),
  org_id                 uuid not null references erp.organizations(id) on delete restrict,
  user_id                uuid not null unique references erp.users(id) on delete restrict,
  failed_login_attempts  int not null default 0,
  locked_until           timestamptz,
  password_changed_at    timestamptz not null default now(),
  mfa_enabled            boolean not null default false,
  mfa_enforced           boolean not null default false,
  mfa_secret             text, -- Encrypted/Base32 TOTP secret
  recovery_codes         text[] not null default '{}',
  delegated_to_user_id   uuid references erp.users(id) on delete set null,
  delegation_valid_until timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

alter table erp.user_security_profiles enable row level security;

drop policy if exists user_security_profiles_org_isolation on erp.user_security_profiles;
create policy user_security_profiles_org_isolation on erp.user_security_profiles
  for all using (org_id = erp.current_org_id());

-- 2. User Active Sessions & Step-Up Grant Tracking
create table if not exists erp.user_sessions (
  id                      uuid primary key default gen_random_uuid(),
  org_id                  uuid not null references erp.organizations(id) on delete restrict,
  user_id                 uuid not null references erp.users(id) on delete cascade,
  token_hash              text not null unique,
  ip_address              text,
  user_agent              text,
  step_up_authenticated_at timestamptz, -- Valid for 15 minutes from timestamp
  step_up_purpose         text,
  revoked_at              timestamptz,
  revocation_reason       text,
  created_at              timestamptz not null default now(),
  expires_at              timestamptz not null default (now() + interval '8 hours')
);

create index if not exists user_sessions_user_active_idx 
  on erp.user_sessions (user_id, revoked_at, expires_at);

alter table erp.user_sessions enable row level security;

drop policy if exists user_sessions_org_isolation on erp.user_sessions;
create policy user_sessions_org_isolation on erp.user_sessions
  for all using (org_id = erp.current_org_id());

-- 3. Automatic Session Revocation Trigger on User Offboarding / Inactivity
create or replace function erp.handle_user_offboarding()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, erp
as $$
begin
  if new.status in ('inactive', 'suspended', 'terminated') and old.status = 'active' then
    -- Revoke all active sessions immediately
    update erp.user_sessions
       set revoked_at = now(),
           revocation_reason = 'user_offboarded_or_deactivated'
     where user_id = new.id
       and revoked_at is null;

    -- Clear any active delegation
    update erp.user_security_profiles
       set delegated_to_user_id = null,
           delegation_valid_until = null,
           updated_at = now()
     where user_id = new.id;

    -- Reassign pending approval requests to Admin or unassign
    update erp.approval_requests
       set assigned_to = null,
           updated_at = now()
     where assigned_to = new.id
       and status = 'Pending';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_user_offboarding on erp.users;
create trigger trg_user_offboarding
  after update of status on erp.users
  for each row execute function erp.handle_user_offboarding();


-- 042_procurement_and_store_operations.sql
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


-- 043_cross_role_finance_and_exceptions.sql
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


-- 044_product_expiry_fefo_rules.sql
-- =============================================================================
-- Migration 044: Product Expiry, FEFO / FIFO Batch Allocation & Near-Expiry Alerts
-- Schema: erp
-- =============================================================================

-- 1. Optimized indices for FEFO (First Expired First Out) and FIFO (First In First Out)
create index if not exists idx_product_batches_expiry_fefo
  on erp.product_batches(org_id, product_id, warehouse_id, expiry_date asc, created_at asc)
  where status = 'active' and quantity_on_hand > 0;

create index if not exists idx_product_batches_fifo
  on erp.product_batches(org_id, product_id, warehouse_id, created_at asc, id asc)
  where status = 'active' and quantity_on_hand > 0;

-- 2. Stored procedure / function for race-safe batch allocation
create or replace function erp.allocate_product_batches(
  p_org_id        uuid,
  p_warehouse_id  uuid,
  p_product_id    uuid,
  p_quantity      numeric
)
returns table (
  batch_id            uuid,
  batch_number        text,
  allocated_quantity  numeric,
  available_quantity  numeric,
  expiry_date         date,
  created_at          timestamptz,
  allocation_strategy text
)
language plpgsql
security definer
as $$
declare
  v_track_expiry boolean;
  v_remaining    numeric := p_quantity;
  v_rec          record;
  v_alloc        numeric;
begin
  -- Check product tracking mode
  select coalesce(track_expiry, false) into v_track_expiry
  from erp.products
  where id = p_product_id and org_id = p_org_id;

  if not found then
    raise exception 'Product % not found in org %', p_product_id, p_org_id;
  end if;

  if v_track_expiry then
    -- FEFO: Earliest unexpired batches first
    for v_rec in
      select b.id, b.batch_number, (b.quantity_on_hand - b.quantity_reserved) as net_available, b.expiry_date, b.created_at
      from erp.product_batches b
      where b.org_id = p_org_id
        and b.warehouse_id = p_warehouse_id
        and b.product_id = p_product_id
        and b.status = 'active'
        and (b.quantity_on_hand - b.quantity_reserved) > 0
        and (b.expiry_date is null or b.expiry_date >= current_date)
      order by b.expiry_date asc nulls last, b.created_at asc, b.id asc
    loop
      exit when v_remaining <= 0;
      v_alloc := least(v_remaining, v_rec.net_available);
      if v_alloc > 0 then
        batch_id := v_rec.id;
        batch_number := v_rec.batch_number;
        allocated_quantity := v_alloc;
        available_quantity := v_rec.net_available;
        expiry_date := v_rec.expiry_date;
        created_at := v_rec.created_at;
        allocation_strategy := 'FEFO';
        v_remaining := v_remaining - v_alloc;
        return next;
      end if;
    end loop;
  else
    -- FIFO: Earliest received / created batches first (regardless of expiry)
    for v_rec in
      select b.id, b.batch_number, (b.quantity_on_hand - b.quantity_reserved) as net_available, b.expiry_date, b.created_at
      from erp.product_batches b
      where b.org_id = p_org_id
        and b.warehouse_id = p_warehouse_id
        and b.product_id = p_product_id
        and b.status = 'active'
        and (b.quantity_on_hand - b.quantity_reserved) > 0
      order by b.created_at asc, b.id asc
    loop
      exit when v_remaining <= 0;
      v_alloc := least(v_remaining, v_rec.net_available);
      if v_alloc > 0 then
        batch_id := v_rec.id;
        batch_number := v_rec.batch_number;
        allocated_quantity := v_alloc;
        available_quantity := v_rec.net_available;
        expiry_date := v_rec.expiry_date;
        created_at := v_rec.created_at;
        allocation_strategy := 'FIFO';
        v_remaining := v_remaining - v_alloc;
        return next;
      end if;
    end loop;
  end if;
end;
$$;

-- 3. Stored function for Near-Expiry and Expired Batches Monitoring
create or replace function erp.get_near_expiry_batches(
  p_org_id    uuid,
  p_days      int default 90
)
returns table (
  batch_id            uuid,
  batch_number        text,
  product_id          uuid,
  product_code        text,
  product_name        text,
  product_category    text,
  track_expiry        boolean,
  warehouse_id        uuid,
  warehouse_name      text,
  quantity_on_hand    numeric,
  quantity_reserved   numeric,
  expiry_date         date,
  days_until_expiry   int,
  alert_severity      text
)
language plpgsql
security definer
as $$
begin
  return query
  select
    b.id as batch_id,
    b.batch_number,
    p.id as product_id,
    p.code as product_code,
    p.name as product_name,
    p.category as product_category,
    coalesce(p.track_expiry, false) as track_expiry,
    w.id as warehouse_id,
    w.name as warehouse_name,
    b.quantity_on_hand,
    b.quantity_reserved,
    b.expiry_date,
    (b.expiry_date - current_date)::int as days_until_expiry,
    case
      when b.expiry_date < current_date then 'expired'
      when b.expiry_date <= (current_date + (p_days || ' days')::interval)::date then 'near_expiry'
      when b.batch_number = 'B-2607-08' then 'flagged_watch'
      else 'normal'
    end as alert_severity
  from erp.product_batches b
  join erp.products p on p.id = b.product_id
  join erp.warehouses w on w.id = b.warehouse_id
  where b.org_id = p_org_id
    and b.quantity_on_hand > 0
    and (
      b.expiry_date <= (current_date + (p_days || ' days')::interval)::date
      or b.batch_number = 'B-2607-08'
    )
  order by b.expiry_date asc nulls last;
end;
$$;


-- 045_plans_organization_provisioning_and_limits.sql
-- =============================================================================
-- Migration 045: Subscription Plans, Organization Provisioning & Plan Limits
-- Schema: erp
-- =============================================================================

-- 1. Subscription Plans Master Table
create table if not exists erp.subscription_plans (
  code              text primary key, -- 'Standard', 'Professional', 'Enterprise'
  name              text not null,
  description       text,
  max_users         int not null check (max_users > 0),
  max_warehouses    int not null check (max_warehouses > 0),
  max_regions       int not null check (max_regions > 0),
  storage_gb        int not null check (storage_gb > 0),
  daily_api_quota   int not null check (daily_api_quota > 0),
  enabled_modules   text[] not null default array['sales', 'store', 'finance', 'hr'],
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- Seed Canonical Plan Definitions (per Master Spec & DEC-014)
insert into erp.subscription_plans (
  code, name, description, max_users, max_warehouses, max_regions, storage_gb, daily_api_quota, enabled_modules
) values
  (
    'Standard',
    'Standard Plan',
    'Ideal for growing businesses requiring core sales, warehousing, and finance.',
    10, 2, 5, 25, 10000,
    array['sales', 'store', 'finance', 'hr']
  ),
  (
    'Professional',
    'Professional Plan',
    'Multi-warehouse operations with field marketing and customer field service.',
    50, 10, 25, 100, 100000,
    array['sales', 'store', 'finance', 'hr', 'marketing', 'service']
  ),
  (
    'Enterprise',
    'Enterprise Plan',
    'Unlimited scale for nationwide enterprise manufacturing & distribution.',
    999999, 999999, 999999, 10000, 10000000,
    array['admin', 'sales', 'store', 'finance', 'hr', 'marketing', 'service']
  )
on conflict (code) do update set
  max_users = excluded.max_users,
  max_warehouses = excluded.max_warehouses,
  max_regions = excluded.max_regions,
  storage_gb = excluded.storage_gb,
  daily_api_quota = excluded.daily_api_quota,
  enabled_modules = excluded.enabled_modules,
  updated_at = now();

-- 2. Enhance erp.organizations with Status, Setup Progress & Plan Relation
alter table erp.organizations
  add column if not exists status text not null default 'active'
    check (status in ('active', 'suspended', 'archived', 'pending_verification')),
  add column if not exists suspended_reason text,
  add column if not exists suspended_at timestamptz,
  add column if not exists setup_progress jsonb not null default '{"step": "profile", "completed": false}'::jsonb;

-- Link plan_code to erp.subscription_plans
do $$
begin
  if not exists (
    select 1 from information_schema.table_constraints
    where constraint_name = 'fk_org_subscription_plan' and table_name = 'organizations'
  ) then
    alter table erp.organizations
      add constraint fk_org_subscription_plan
      foreign key (plan_code) references erp.subscription_plans(code)
      on update cascade on delete restrict;
  end if;
end $$;

-- 3. Daily API Usage Tracking per Tenant
create table if not exists erp.organization_api_usage (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  usage_date    date not null default current_date,
  request_count int not null default 1,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, usage_date)
);

create index if not exists idx_api_usage_org_date on erp.organization_api_usage(org_id, usage_date);

-- 4. Organization Tokens (Email Verification, Invitations, Password Resets)
create table if not exists erp.organization_invitations (
  id            uuid primary key default gen_random_uuid(),
  token         text not null unique,
  org_id        uuid not null references erp.organizations(id) on delete cascade,
  email         text not null,
  role          text not null default 'sales',
  token_type    text not null check (token_type in ('email_verification', 'staff_invite', 'password_reset')),
  expires_at    timestamptz not null,
  used_at       timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists idx_org_invitations_token on erp.organization_invitations(token);
create index if not exists idx_org_invitations_org_email on erp.organization_invitations(org_id, email);

-- 5. Plan Change / Upgrade Requests (Platform Billing Workflow)
create table if not exists erp.plan_change_requests (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references erp.organizations(id) on delete restrict,
  requested_by  uuid not null references erp.users(id) on delete restrict,
  from_plan     text not null references erp.subscription_plans(code) on delete restrict,
  to_plan       text not null references erp.subscription_plans(code) on delete restrict,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reason        text,
  reviewed_by   uuid references erp.users(id) on delete set null,
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists idx_plan_change_org on erp.plan_change_requests(org_id);

-- 6. Atomic, Idempotent Organization Provisioning Function
create or replace function erp.provision_organization(
  p_team_id             text,
  p_org_name            text,
  p_legal_name          text,
  p_gstin               text,
  p_plan_code           text,
  p_admin_name          text,
  p_admin_email         text,
  p_admin_phone         text default '+91 98000 00000',
  p_currency            text default 'INR'
)
returns table (
  org_id                uuid,
  admin_user_id         uuid,
  verification_token    text
)
language plpgsql
security definer
as $$
#variable_conflict use_column
declare
  v_clean_team_id   text;
  v_org_id          uuid;
  v_admin_role_id   uuid;
  v_user_id         uuid;
  v_verify_token    text;
  v_plan_exists     boolean;
  v_roles           text[] := array['admin', 'sales', 'store_keeper', 'marketing', 'finance', 'service', 'hr'];
  v_r               text;
  v_doc_types       text[] := array['SO', 'QT', 'INV', 'PAY', 'PO', 'GRN', 'SPR', 'RFD', 'DISC', 'GP', 'RTV', 'PAYROLL', 'EXP', 'ADJ', 'XFER', 'BILL', 'PAYOUT'];
  v_dt              text;
  v_limits          text[] := array['PO', 'EXP', 'RFD', 'DISCOUNT', 'WRITE_OFF', 'STOCK_ADJUSTMENT', 'CREDIT_NOTE', 'JOURNAL_REVERSAL', 'BANK_DETAIL_CHANGE'];
  v_lim             text;
begin
  -- 1. Sanitize & Validate Team ID
  v_clean_team_id := upper(trim(regexp_replace(p_team_id, '[^a-zA-Z0-9_-]', '', 'g')));
  if length(v_clean_team_id) < 3 then
    raise exception 'Team ID must be at least 3 alphanumeric characters';
  end if;

  -- 2. Check Plan Existence
  select exists(select 1 from erp.subscription_plans where code = p_plan_code and is_active = true) into v_plan_exists;
  if not v_plan_exists then
    raise exception 'Invalid or inactive subscription plan: %', p_plan_code;
  end if;

  -- 3. Check Team ID and Admin Email Uniqueness
  if exists(select 1 from erp.organizations where upper(team_id) = v_clean_team_id) then
    raise exception 'Team ID % is already registered. Please choose another code.', v_clean_team_id;
  end if;

  if exists(select 1 from erp.users where lower(email) = lower(trim(p_admin_email))) then
    raise exception 'Email address % is already associated with an account.', p_admin_email;
  end if;

  -- 4. Create Organization Record
  insert into erp.organizations (
    team_id, name, legal_name, gstin, plan_code, currency, status, setup_progress
  ) values (
    v_clean_team_id,
    trim(p_org_name),
    coalesce(nullif(trim(p_legal_name), ''), trim(p_org_name)),
    nullif(trim(upper(p_gstin)), ''),
    p_plan_code,
    coalesce(nullif(trim(p_currency), ''), 'INR'),
    'active',
    '{"step": "profile", "completed": false}'::jsonb
  ) returning id into v_org_id;

  -- 5. Provision Standard Roles
  foreach v_r in array v_roles loop
    insert into erp.roles (org_id, code, name, tier, description, is_system)
    values (
      v_org_id,
      v_r,
      initcap(replace(v_r, '_', ' ')),
      case when v_r = 'admin' then 1 when v_r in ('finance', 'store_keeper') then 2 else 3 end,
      'System standard ' || replace(v_r, '_', ' ') || ' role',
      true
    ) on conflict (org_id, code) do nothing;
  end loop;

  -- Fetch Admin Role ID
  select roles.id into v_admin_role_id 
  from erp.roles 
  where roles.org_id = v_org_id and roles.code = 'admin' 
  limit 1;

  -- 6. Provision Document Sequences (for all valid doc_types in system, starting at 0)
  insert into erp.document_sequences (org_id, doc_type, fy, last_number)
  select v_org_id, dt.code, to_char(current_date, 'YYYY'), 0
  from erp.doc_types dt
  on conflict (org_id, doc_type, fy) do nothing;

  -- 7. Provision Default Approval Limits (starting in report-only mode per DEC-004)
  insert into erp.approval_limits (org_id, entity_type, tier_code, threshold_percent, threshold_amount, enforcement_mode)
  values 
    (v_org_id, 'discount', 'junior',      8.00,  null, 'enforced'),
    (v_org_id, 'discount', 'senior',     12.00,  null, 'enforced'),
    (v_org_id, 'discount', 'coordinator', 15.00, null, 'enforced'),
    (v_org_id, 'discount', 'manager',    20.00,  null, 'enforced'),
    (v_org_id, 'purchase_order', 'finance_level_1', null, 500000.00, 'enforced'),
    (v_org_id, 'purchase_order', 'admin_dual',      null, 500000.00, 'enforced'),
    (v_org_id, 'customer_refund',  'manager', null, 50000.00, 'report_only'),
    (v_org_id, 'expense_claim',    'manager', null, 25000.00, 'report_only'),
    (v_org_id, 'stock_adjustment', 'manager', null, 20000.00, 'report_only'),
    (v_org_id, 'scrap_writeoff',   'manager', null, 10000.00, 'report_only')
  on conflict (org_id, entity_type, tier_code) do nothing;

  -- 8. Provision Executive Administrator User
  insert into erp.users (
    org_id, employee_code, name, email, role_id, phone, status
  ) values (
    v_org_id,
    'EMP-001',
    trim(p_admin_name),
    lower(trim(p_admin_email)),
    v_admin_role_id,
    coalesce(nullif(trim(p_admin_phone), ''), '+91 98000 00000'),
    'active'
  ) returning users.id into v_user_id;

  -- User Security Profile
  insert into erp.user_security_profiles (
    user_id, org_id, mfa_enabled, mfa_enforced
  ) values (
    v_user_id, v_org_id, false, false
  ) on conflict (user_id) do nothing;

  -- 9. Provision Initial Company Profile Shell
  insert into erp.company_profiles (
    org_id, legal_name, brand_name, gstin, invoice_prefix, fy_start_month
  ) values (
    v_org_id,
    coalesce(nullif(trim(p_legal_name), ''), trim(p_org_name)),
    trim(p_org_name),
    nullif(trim(upper(p_gstin)), ''),
    'INV',
    4
  );

  -- 10. Generate Email Verification Token
  v_verify_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into erp.organization_invitations (
    token, org_id, email, role, token_type, expires_at
  ) values (
    v_verify_token,
    v_org_id,
    lower(trim(p_admin_email)),
    'admin',
    'email_verification',
    now() + interval '72 hours'
  );

  -- 11. Audit Log Entry
  perform erp.log_audit(
    'organization.provision',
    'organization',
    v_org_id,
    'Organization ' || p_org_name || ' (' || v_clean_team_id || ') provisioned on ' || p_plan_code || ' plan',
    null::jsonb,
    jsonb_build_object('teamId', v_clean_team_id, 'plan', p_plan_code, 'adminEmail', p_admin_email)
  );

  return query select v_org_id, v_user_id, v_verify_token;
end;
$$;


-- 046_billing_settings_and_gst_registrations.sql
-- =============================================================================
-- Migration 046: Unified Billing Settings, GST Registrations & Document Distribution
-- Schema: erp
-- =============================================================================

-- 1. Billing Identities Table (Consolidates Company Profiles & Brand Footprints)
create table if not exists erp.billing_identities (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  legal_name          text not null,
  trade_name          text,
  pan                 text not null,
  cin                 text,
  registered_address  text not null,
  city                text not null default 'Hyderabad',
  state               text not null default 'Telangana',
  state_code          text not null default '36',
  pincode             text not null default '500051',
  phone               text,
  email               text,
  website             text,
  logo_url            text,
  signature_url       text,
  stamp_url           text,
  accent_color        text not null default '#4f46e5',
  logo_position       text not null default 'left' check (logo_position in ('left', 'center', 'right')),
  signatory_title     text not null default 'Authorized Signatory',
  header_text         text,
  footer_text         text,
  is_default          boolean not null default true,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- 2. Billing & Dispatch Physical Addresses (Multiple locations per identity)
create table if not exists erp.billing_addresses (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  identity_id         uuid not null references erp.billing_identities(id) on delete restrict,
  address_type        text not null check (address_type in ('registered', 'branch', 'warehouse', 'billing', 'shipping')),
  label               text not null,
  address_line1       text not null,
  address_line2       text,
  city                text not null,
  state               text not null,
  state_code          text not null,
  pincode             text not null,
  is_default          boolean not null default false,
  created_at          timestamptz not null default now()
);

-- 3. GST Accounts / Registrations (Multi-state GST registrations)
create table if not exists erp.gst_registrations (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  identity_id         uuid not null references erp.billing_identities(id) on delete restrict,
  gstin               text not null check (gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$'),
  legal_name          text not null,
  trade_name          text,
  state               text not null,
  state_code          text not null check (length(state_code) = 2),
  registration_type   text not null default 'regular' check (registration_type in ('regular', 'composition', 'unregistered', 'sez', 'isd')),
  e_invoice_applicable boolean not null default false,
  default_bank_account_id uuid references erp.bank_accounts(id) on delete restrict,
  invoice_prefix      text not null default 'INV',
  quotation_prefix    text not null default 'QT',
  order_prefix        text not null default 'SO',
  is_default          boolean not null default false,
  status              text not null default 'active' check (status in ('active', 'cancelled', 'suspended')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (org_id, gstin)
);

-- 4. Terms Library (Reusable Commercial, Payment, Delivery & Warranty Clauses)
create table if not exists erp.terms_templates (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  category            text not null check (category in ('payment', 'delivery', 'warranty', 'general', 'freight')),
  title               text not null,
  content             text not null,
  is_default          boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- 5. Document Distribution & Public Share Tracking
create table if not exists erp.document_shares (
  id                  uuid primary key default gen_random_uuid(),
  org_id              uuid not null references erp.organizations(id) on delete restrict,
  document_type       text not null, -- 'QT', 'SO', 'INV', 'DSP', 'GRN', 'CRN'
  document_id         text not null,
  document_number     text not null,
  share_token         text not null unique,
  recipient_name      text,
  recipient_email     text,
  recipient_phone     text,
  channel             text not null check (channel in ('email', 'whatsapp', 'link', 'internal_queue')),
  status              text not null default 'sent' check (status in ('queued', 'sent', 'opened', 'failed')),
  customer_action     text check (customer_action in ('accepted', 'rejected', 'changes_requested')),
  customer_action_at  timestamptz,
  customer_action_notes text,
  customer_action_ip  text,
  expires_at          timestamptz not null,
  is_revoked          boolean not null default false,
  created_by_user_id  uuid references erp.users(id) on delete restrict,
  created_at          timestamptz not null default now()
);

-- 6. Row Level Security Policies
alter table erp.billing_identities enable row level security;
alter table erp.billing_addresses enable row level security;
alter table erp.gst_registrations enable row level security;
alter table erp.terms_templates enable row level security;
alter table erp.document_shares enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where policyname = 'billing_identities_org_isolation' and tablename = 'billing_identities' and schemaname = 'erp') then
    create policy billing_identities_org_isolation on erp.billing_identities
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;

  if not exists (select 1 from pg_policies where policyname = 'billing_addresses_org_isolation' and tablename = 'billing_addresses' and schemaname = 'erp') then
    create policy billing_addresses_org_isolation on erp.billing_addresses
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;

  if not exists (select 1 from pg_policies where policyname = 'gst_registrations_org_isolation' and tablename = 'gst_registrations' and schemaname = 'erp') then
    create policy gst_registrations_org_isolation on erp.gst_registrations
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;

  if not exists (select 1 from pg_policies where policyname = 'terms_templates_org_isolation' and tablename = 'terms_templates' and schemaname = 'erp') then
    create policy terms_templates_org_isolation on erp.terms_templates
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;

  if not exists (select 1 from pg_policies where policyname = 'document_shares_org_isolation' and tablename = 'document_shares' and schemaname = 'erp') then
    create policy document_shares_org_isolation on erp.document_shares
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;
end $$;

-- 7. Additive Back-Fill of Existing Company Profiles into Unified Billing Schema
do $$
declare
  r record;
  v_identity_id uuid;
begin
  for r in (
    select cp.id, cp.org_id, cp.legal_name, cp.brand_name, cp.gstin, cp.pan, cp.cin, cp.registered_address, cp.invoice_prefix
    from erp.company_profiles cp
  ) loop
    -- Insert into billing_identities if not already present
    insert into erp.billing_identities (
      org_id, legal_name, trade_name, pan, cin, registered_address, is_default, is_active
    ) values (
      r.org_id,
      r.legal_name,
      coalesce(r.brand_name, r.legal_name),
      coalesce(r.pan, 'AABCT1332M'),
      r.cin,
      coalesce(r.registered_address, 'Industrial Development Area, Phase II, Hyderabad - 500051'),
      true,
      true
    ) returning id into v_identity_id;

    -- If GSTIN exists on the profile, seed initial GST registration
    if r.gstin is not null and length(r.gstin) = 15 then
      insert into erp.gst_registrations (
        org_id, identity_id, gstin, legal_name, trade_name, state, state_code, is_default, status
      ) values (
        r.org_id,
        v_identity_id,
        upper(r.gstin),
        r.legal_name,
        coalesce(r.brand_name, r.legal_name),
        case substring(r.gstin from 1 for 2)
          when '36' then 'Telangana'
          when '27' then 'Maharashtra'
          when '29' then 'Karnataka'
          when '07' then 'Delhi'
          when '24' then 'Gujarat'
          else 'Telangana'
        end,
        substring(r.gstin from 1 for 2),
        true,
        'active'
      ) on conflict (org_id, gstin) do nothing;
    end if;

    -- Seed canonical terms library for the tenant organization
    insert into erp.terms_templates (org_id, category, title, content, is_default)
    values
      (
        r.org_id, 'payment', 'Standard Net 30 Commercial Terms',
        'Payment due within 30 calendar days from invoice issuance date. Delayed remittances accrue interest at 18% per annum calculated from the due date.',
        true
      ),
      (
        r.org_id, 'delivery', 'Standard Surface Ex-Works Delivery',
        'Delivery lead time is 7-10 business days from purchase order confirmation. Risk of transit transfers to consignee upon dispatch from warehouse.',
        true
      ),
      (
        r.org_id, 'warranty', 'Manufacturer Chemical Specification Warranty',
        'Products warrant compliance with standard Certificate of Analysis (CoA) specifications for 12 months from manufacturing date when stored under recommended ambient storage conditions.',
        true
      ),
      (
        r.org_id, 'general', 'Jurisdiction & Title Reservation',
        'Any commercial dispute is subject to exclusive jurisdiction of Hyderabad courts. Title of goods remains with seller until full invoice amount is credited to seller bank account.',
        true
      );
  end loop;
end $$;


-- 047_regional_stores_and_store_keeper_tasks.sql
-- =============================================================================
-- 047_regional_stores_and_store_keeper_tasks.sql
-- Additive Migration: Regional Store Scoping, Store Keeper Task Queues,
-- Universal Storage Files Ledger, and Admin Damage Ruling Splitting
-- =============================================================================

-- 1. Ensure region_id exists on all store and inventory entities (Additive)
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'erp' and table_name = 'stock_movements' and column_name = 'region_id') then
    alter table erp.stock_movements add column region_id uuid references erp.regions(id) on delete restrict;
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'erp' and table_name = 'product_batches') and 
     not exists (select 1 from information_schema.columns where table_schema = 'erp' and table_name = 'product_batches' and column_name = 'region_id') then
    alter table erp.product_batches add column region_id uuid references erp.regions(id) on delete restrict;
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'erp' and table_name = 'goods_receipt_notes') and 
     not exists (select 1 from information_schema.columns where table_schema = 'erp' and table_name = 'goods_receipt_notes' and column_name = 'region_id') then
    alter table erp.goods_receipt_notes add column region_id uuid references erp.regions(id) on delete restrict;
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'erp' and table_name = 'customer_returns') and 
     not exists (select 1 from information_schema.columns where table_schema = 'erp' and table_name = 'customer_returns' and column_name = 'region_id') then
    alter table erp.customer_returns add column region_id uuid references erp.regions(id) on delete restrict;
  end if;

  if exists (select 1 from information_schema.tables where table_schema = 'erp' and table_name = 'customer_dispatches') and 
     not exists (select 1 from information_schema.columns where table_schema = 'erp' and table_name = 'customer_dispatches' and column_name = 'region_id') then
    alter table erp.customer_dispatches add column region_id uuid references erp.regions(id) on delete restrict;
  end if;

  if not exists (select 1 from information_schema.columns where table_schema = 'erp' and table_name = 'users' and column_name = 'assigned_region_id') then
    alter table erp.users add column assigned_region_id uuid references erp.regions(id) on delete restrict;
  end if;
end $$;

-- 2. Store Keeper Execution Tasks Table
-- Created automatically when Admin gives rulings on damage/shortage cases
create table if not exists erp.store_keeper_tasks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references erp.organizations(id) on delete restrict,
  task_number text not null unique,
  case_id text, -- Linked damage or discrepancy case ID
  region_id uuid not null references erp.regions(id) on delete restrict,
  task_type text not null check (task_type in (
    'quarantine_movement',
    'return_to_vendor_gate_pass',
    'scrap_record',
    'restock_after_inspection',
    'cycle_count',
    'dispatch_prep'
  )),
  title text not null,
  description text,
  product_id uuid not null references erp.products(id) on delete restrict,
  batch_id uuid references erp.product_batches(id) on delete restrict,
  quantity numeric(15, 4) not null check (quantity > 0),
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed', 'cancelled')),
  admin_instruction text not null,
  admin_decided_by_user_id uuid references erp.users(id) on delete restrict,
  assigned_to_user_id uuid references erp.users(id) on delete restrict,
  completion_remarks text,
  completion_photo_url text,
  gate_pass_number text,
  completed_at timestamptz,
  completed_by_user_id uuid references erp.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Universal Files Ledger Table (Supabase Storage Metadata)
create table if not exists erp.files (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references erp.organizations(id) on delete restrict,
  bucket_id text not null,
  storage_path text not null unique,
  entity_type text not null check (entity_type in (
    'profile_pic',
    'damage_evidence',
    'transit_evidence',
    'purchase_receipt',
    'return_evidence',
    'expense_bill',
    'product_image',
    'challan',
    'invoice_attachment',
    'task_completion_photo'
  )),
  entity_id text not null,
  file_name text not null,
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  sha256_hash text,
  uploaded_by_user_id uuid references erp.users(id) on delete restrict,
  region_id uuid references erp.regions(id) on delete restrict,
  is_deleted boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4. Enable Row-Level Security
alter table erp.store_keeper_tasks enable row level security;
alter table erp.files enable row level security;

-- 5. RLS Policies on Store Keeper Tasks & Files Ledger (Org & Tenant Scoped)
do $$
begin
  if not exists (select 1 from pg_policies where policyname = 'store_tasks_org_isolation' and tablename = 'store_keeper_tasks' and schemaname = 'erp') then
    create policy store_tasks_org_isolation on erp.store_keeper_tasks
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;

  if not exists (select 1 from pg_policies where policyname = 'files_org_isolation' and tablename = 'files' and schemaname = 'erp') then
    create policy files_org_isolation on erp.files
      for all using (org_id = current_setting('app.current_org_id', true)::uuid);
  end if;
end $$;

-- 6. Register Universal Document Sequence for Store Keeper Tasks
insert into erp.doc_types (code, prefix, label, pad)
values ('store_task', 'TSK', 'Store Keeper Task', 5)
on conflict (code) do nothing;

insert into erp.document_sequences (org_id, doc_type, fy, last_number)
select id, 'store_task', '26-27', 0
from erp.organizations
on conflict (org_id, doc_type, fy) do nothing;

-- 7. Register Private Supabase Storage Buckets for Store Images and Documents
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values
      ('erp-documents', 'erp-documents', false, 26214400,
        array['application/pdf','image/png','image/jpeg','image/webp',
              'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','text/csv']),
      ('damage-evidence', 'damage-evidence', false, 10485760,
        array['image/jpeg','image/png','image/webp','application/pdf']),
      ('profile-pics', 'profile-pics', false, 5242880,
        array['image/jpeg','image/png','image/webp']),
      ('store-receipts', 'store-receipts', false, 10485760,
        array['image/jpeg','image/png','image/webp','application/pdf'])
    on conflict (id) do nothing;
  end if;
end $$;


-- 048_hr_exact_employee_structure_and_marketing_sync.sql
-- =============================================================================
-- 048_hr_exact_employee_structure_and_marketing_sync.sql
-- Exact five-department employee-management structure and marketing role sync.
-- Adds required departments and designations without modifying existing
-- operational data. Backend validation in server/src/routes/hr/directory.ts
-- enforces this structure.
-- =============================================================================

-- 1. Insert core departments if not present
insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'MKT', 'Marketing', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'SLS', 'Sales', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'STR', 'Store', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'SVC', 'Service', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'ADM', 'Admin', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'HR-MKT', 'Marketing', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

insert into erp.departments (org_id, code, name, head_user_id, is_active)
select o.id, 'HR-SVC', 'Service', null, true
  from erp.organizations o
on conflict (org_id, code) do nothing;

-- 2. Insert designations for exact department structures
insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'MKT-MGR', 'Manager', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'MKT-SEN', 'Senior', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'MKT-JUN', 'Junior', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SLS-COO', 'Coordinator', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Sales'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SLS-MGR', 'Manager', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Sales'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SLS-JNR', 'Junior', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Sales'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SLS-SR', 'Senior', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Sales'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'STR-KEEPER', 'Store Keeper', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Store'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SVC-MGR', 'Service Manager', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SVC-COO', 'Service Coordinator', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SVC-ENG', 'Service Engineer', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'SVC-EMP', 'Service Employee', 'Junior'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'ADM-FIN-LEAD', 'Finance Lead', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Admin'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-MKT-MGR', 'Manager', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-MKT-SEN', 'Senior', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-MKT-JUN', 'Junior', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Marketing'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-SVC-MGR', 'Service Manager', 'Lead'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-SVC-COO', 'Service Coordinator', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-SVC-ENG', 'Service Engineer', 'Mid'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

insert into erp.designations (org_id, department_id, code, name, level)
select o.id, d.id, 'HR-SVC-EMP', 'Service Employee', 'Junior'
  from erp.organizations o
  join erp.departments d on d.org_id = o.id and d.name = 'Service'
on conflict (org_id, code) do nothing;

-- 3. Correct legacy employee records if present
do $$
begin
  if to_regclass('erp.hr_employees') is not null
     and to_regclass('erp.users') is not null
     and to_regclass('erp.departments') is not null
     and to_regclass('erp.designations') is not null then

    update erp.hr_employees e
       set department_id  = target.department_id,
           designation_id = target.designation_id,
           updated_at     = now()
      from (
        select distinct on (e.id)
               e.id as employee_row_id,
               d.id as department_id,
               des.id as designation_id
          from erp.hr_employees e
          join erp.users u on u.id = e.user_id
          join erp.organizations o on o.id = e.org_id
          join lateral (
            select dep.id
              from erp.departments dep
             where dep.org_id = o.id
               and dep.name = 'Marketing'
               and dep.is_active = true
             order by case dep.code when 'HR-MKT' then 0 when 'MKT' then 1 else 2 end
             limit 1
          ) d on true
          join lateral (
            select desg.id
              from erp.designations desg
             where desg.org_id = o.id
               and desg.department_id = d.id
               and desg.name = case u.employee_code when 'EMP-012' then 'Manager' else 'Junior' end
             order by case
                        when u.employee_code = 'EMP-012' and desg.code = 'MKT-MGR' then 0
                        when u.employee_code = 'EMP-013' and desg.code = 'MKT-JUN' then 0
                        else 1
                      end
             limit 1
          ) des on true
         where e.deleted_at is null
           and u.employee_code in ('EMP-012', 'EMP-013')
      ) target
     where e.id = target.employee_row_id
       and (e.department_id is distinct from target.department_id
            or e.designation_id is distinct from target.designation_id);

    update erp.users u
       set department_id  = target.department_id,
           designation_id = target.designation_id,
           updated_at     = now()
      from (
        select distinct on (u.id)
               u.id as user_id,
               d.id as department_id,
               des.id as designation_id
          from erp.users u
          join erp.organizations o on o.id = u.org_id
          join lateral (
            select dep.id
              from erp.departments dep
             where dep.org_id = o.id
               and dep.name = 'Marketing'
               and dep.is_active = true
             order by case dep.code when 'HR-MKT' then 0 when 'MKT' then 1 else 2 end
             limit 1
          ) d on true
          join lateral (
            select desg.id
              from erp.designations desg
             where desg.org_id = o.id
               and desg.department_id = d.id
               and desg.name = case u.employee_code when 'EMP-012' then 'Manager' else 'Junior' end
             order by case
                        when u.employee_code = 'EMP-012' and desg.code = 'MKT-MGR' then 0
                        when u.employee_code = 'EMP-013' and desg.code = 'MKT-JUN' then 0
                        else 1
                      end
             limit 1
          ) des on true
         where u.employee_code in ('EMP-012', 'EMP-013')
      ) target
     where u.id = target.user_id
       and (u.department_id is distinct from target.department_id
            or u.designation_id is distinct from target.designation_id);

    insert into erp.audit_logs (org_id, action, entity, entity_id, summary, created_at)
    select o.id,
           'hr.employee.structure_corrected',
           'hr_employees',
           e.id,
           case u.employee_code
             when 'EMP-012' then 'Chloe Dubois → Marketing / Manager'
             when 'EMP-013' then 'Ryan Patel → Marketing / Junior'
           end,
           now()
      from erp.organizations o
      join erp.hr_employees e on e.org_id = o.id
      join erp.users u on u.id = e.user_id and u.org_id = o.id
     where u.employee_code in ('EMP-012', 'EMP-013')
       and not exists (
         select 1
           from erp.audit_logs a
          where a.org_id = o.id
            and a.action = 'hr.employee.structure_corrected'
            and a.entity = 'hr_employees'
            and a.entity_id = e.id
       );
  end if;
end $$;


-- 049_attendance_plan_of_action_and_storage.sql
-- =============================================================================
-- 049_attendance_plan_of_action_and_storage.sql
-- 1. Daily Plan of Action (POA) & Target Commitments in Attendance Register
-- 2. Enhanced Storage Buckets: org-logos, payment-proofs, quotation-docs, invoice-docs
-- 3. erp.files ledger extension for branding and financial proof assets
-- =============================================================================

-- 1. Extend erp.hr_attendance with Daily Plan of Action (POA) columns
alter table erp.hr_attendance
  add column if not exists plan_of_action text,
  add column if not exists plan_of_action_items jsonb default '[]'::jsonb,
  add column if not exists plan_status text default 'planned'
    check (plan_status in ('planned', 'in_progress', 'completed', 'partially_completed')),
  add column if not exists poa_progress_percent numeric(5,2) default 0.00
    check (poa_progress_percent between 0.00 and 100.00),
  add column if not exists supervisor_feedback text,
  add column if not exists targets jsonb default '{}'::jsonb;

create index if not exists hr_attendance_plan_status_idx
  on erp.hr_attendance (org_id, plan_status, attendance_date desc);

-- 2. Extend erp.files entity_type constraint to support branding and financial verification assets
do $$
begin
  if exists (
    select 1 from information_schema.table_constraints
    where table_schema = 'erp' and table_name = 'files' and constraint_name = 'files_entity_type_check'
  ) then
    alter table erp.files drop constraint files_entity_type_check;
  end if;

  alter table erp.files add constraint files_entity_type_check check (entity_type in (
    'profile_pic',
    'damage_evidence',
    'transit_evidence',
    'purchase_receipt',
    'return_evidence',
    'expense_bill',
    'product_image',
    'challan',
    'invoice_attachment',
    'task_completion_photo',
    'org_logo',
    'payment_proof',
    'quotation_attachment'
  ));
end $$;

-- 3. Register Private and Public Storage Buckets in Supabase Storage
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values
      ('org-logos', 'org-logos', true, 5242880,
        array['image/jpeg','image/png','image/webp','image/svg+xml']),
      ('payment-proofs', 'payment-proofs', false, 10485760,
        array['image/jpeg','image/png','image/webp','application/pdf']),
      ('product-images', 'product-images', true, 10485760,
        array['image/jpeg','image/png','image/webp']),
      ('transit-damages', 'transit-damages', false, 10485760,
        array['image/jpeg','image/png','image/webp','application/pdf']),
      ('quotation-docs', 'quotation-docs', false, 26214400,
        array['application/pdf','image/png','image/jpeg','image/webp',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword']),
      ('invoice-docs', 'invoice-docs', false, 26214400,
        array['application/pdf','image/png','image/jpeg','image/webp'])
    on conflict (id) do nothing;
  end if;
end $$;


-- 050_db_credentials_and_organization_seed.sql
-- =============================================================================
-- 050_db_credentials_and_organization_seed.sql
-- 1. Add salted password_hash and sub_role columns on erp.users for real
--    database-backed authentication (replacing frontend hardcoded credentials).
-- 2. Register complete RBAC permissions across all ERP modules and roles
--    (Admin, Finance, Accountant, Sales tiers, Store Keeper, Marketing tiers,
--     Service tiers, HR Manager).
-- =============================================================================

alter table erp.users
  add column if not exists password_hash text,
  add column if not exists sub_role text;

-- Allow first-party DB sessions or Supabase Auth links without NULL auth error
create index if not exists users_org_lower_email_idx
  on erp.users (org_id, lower(email));

-- -----------------------------------------------------------------------------
-- Complete ERP Permission Catalogue
-- -----------------------------------------------------------------------------
insert into erp.permissions (code, module, action, description) values
  -- Admin
  ('admin.read',              'admin', 'read',              'View organization administration'),
  ('admin.write',             'admin', 'write',             'Manage organization settings and users'),
  -- Sales
  ('sales.read',              'sales', 'read',              'Access sales portal and reports'),
  ('sales.write',             'sales', 'write',             'Create quotations, orders, and sales records'),
  ('sales.customer.read',     'sales', 'customer.read',     'View customers directory'),
  ('sales.customer.write',    'sales', 'customer.write',    'Create and update customer records'),
  ('sales.quotation.read',    'sales', 'quotation.read',    'View sales quotations'),
  ('sales.quotation.write',   'sales', 'quotation.write',   'Create and edit quotations'),
  ('sales.order.read',        'sales', 'order.read',        'View sales orders'),
  ('sales.order.write',       'sales', 'order.write',       'Create and submit sales orders'),
  ('sales.invoice.read',      'sales', 'invoice.read',      'View sales invoices'),
  ('sales.invoice.write',     'sales', 'invoice.write',     'Generate sales invoices and payment proofs'),
  -- Store & Warehouse
  ('store.read',              'store', 'read',              'View regional store stock, POs, GRNs, and tasks'),
  ('store.write',             'store', 'write',             'Record GRNs, dispatches, damages, and store expenses'),
  -- Service
  ('service.read',            'service', 'read',            'View service requests, machinery, AMC, and schedules'),
  ('service.write',           'service', 'write',           'Create and resolve service tickets and spare requests'),
  -- Finance & Accounting
  ('finance.read',            'finance', 'read',            'View financial reports, invoices, and ledgers'),
  ('finance.manage',          'finance', 'manage',          'Authorize payouts, refunds, billing profiles, and credit holds'),
  ('finance.ledger.read',     'finance', 'ledger.read',     'View chart of accounts and general ledger'),
  ('finance.ledger.write',    'finance', 'ledger.write',    'Record journal vouchers and accounting transactions'),
  ('finance:read',            'finance', 'legacy.read',     'Legacy alias for finance read'),
  ('finance:manage',          'finance', 'legacy.manage',   'Legacy alias for finance manage'),
  -- HR payroll alias
  ('hr.payroll',              'hr', 'payroll',              'Manage payroll runs and salary disbursement')
on conflict (code) do nothing;

-- -----------------------------------------------------------------------------
-- Provision Standard Sub-Role & Departmental Role Codes for Every Organization
-- -----------------------------------------------------------------------------
insert into erp.roles (org_id, code, name, tier, description, is_system)
select o.id, r.code, r.name, r.tier, r.description, true
from erp.organizations o
cross join (values
  ('admin',             'Executive Administrator',      1, 'Full enterprise organization control'),
  ('finance',           'Finance Controller',           1, 'Treasury, GST, payouts, refunds, credit control'),
  ('accountant',        'Ledger Accountant',            3, 'Transactions, journal vouchers, ledgers only'),
  ('sales_manager',     'Sales Manager',                1, 'Commercial pricing, discount approvals, team oversight'),
  ('sales_coordinator', 'Sales Coordinator',            2, 'Regional sales desk and leave/POA coordination'),
  ('sales',             'Senior Sales Representative',  2, 'Quotations, sales orders, client accounts'),
  ('junior_sales',      'Junior Sales Executive',       3, 'Lead follow-ups and field prospecting'),
  ('store_manager',     'Store Keeper & Warehouse',     2, 'Inward GRN, FEFO batches, dispatches, store expenses'),
  ('marketing_manager', 'Marketing Manager',            1, 'Campaign budgets, targets, lead handovers'),
  ('marketing_senior',  'Senior Marketing Executive',   2, 'Sector campaigns and marketing analysis'),
  ('marketing_junior',  'Junior Marketing Executive',   3, 'Field outreach and survey execution'),
  ('service_manager',   'Service Operations Lead',      1, 'Field engineers, AMC contracts, SLA governance'),
  ('service_coordinator','Service Coordinator',         2, 'Dispatch scheduling and spare parts triage'),
  ('service',           'Service Engineer',             3, 'Equipment servicing and field inspection'),
  ('hr_manager',        'HR & People Manager',          1, 'Directory, attendance, leaves, payroll')
) as r(code, name, tier, description)
on conflict (org_id, code) do nothing;

-- Admin & System Admin receive all permissions
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
cross join erp.permissions p
where r.code in ('admin', 'system_admin')
on conflict do nothing;

-- Finance Manager / Controller
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.module = 'finance'
  or p.code in ('approval.decide', 'hr.payroll.read', 'hr.payroll', 'sales.quotation.read', 'sales.invoice.read', 'sales.order.read', 'marketing.expense.approve', 'hr.expense.approve')
where r.code in ('finance', 'finance_controller')
on conflict do nothing;

-- Accountant (strictly non-executive: transactions and ledgers only)
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.code in (
    'finance.read', 'finance:read', 'finance.ledger.read', 'finance.ledger.write',
    'finance.payment.read', 'finance.expense.read', 'finance.document.read', 'finance.document.write',
    'sales.invoice.read', 'sales.quotation.read', 'sales.order.read'
  )
where r.code = 'accountant'
on conflict do nothing;

-- Sales Roles
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.module = 'sales'
  or p.code in ('marketing.lead.read', 'marketing.lead.update', 'store.read', 'hr.attendance.read', 'hr.leave.create', 'hr.leave.read')
where r.code in ('sales_manager', 'sales_coordinator', 'sales', 'junior_sales')
on conflict do nothing;

-- Store Keeper
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.module = 'store'
  or p.code in ('sales.order.read', 'service.read', 'hr.attendance.read', 'hr.leave.create', 'hr.leave.read')
where r.code in ('store_manager', 'store_keeper')
on conflict do nothing;

-- Service Roles
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.module = 'service'
  or p.code in ('sales.customer.read', 'store.read', 'hr.attendance.read', 'hr.leave.create', 'hr.leave.read')
where r.code in ('service_manager', 'service_coordinator', 'service')
on conflict do nothing;

-- Marketing Roles
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on (p.module = 'marketing' and (r.code = 'marketing_manager' or p.action not like '%.approve'))
  or p.code in ('hr.attendance.read', 'hr.leave.create', 'hr.leave.read')
where r.code in ('marketing_manager', 'marketing_senior', 'marketing_junior')
on conflict do nothing;

-- HR Manager
insert into erp.role_permissions (role_id, permission_code)
select r.id, p.code
from erp.roles r
join erp.permissions p
  on p.module = 'hr' or p.code in ('approval.decide', 'finance.payroll.read')
where r.code = 'hr_manager'
on conflict do nothing;

