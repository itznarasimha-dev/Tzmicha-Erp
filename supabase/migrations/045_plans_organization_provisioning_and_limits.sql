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
