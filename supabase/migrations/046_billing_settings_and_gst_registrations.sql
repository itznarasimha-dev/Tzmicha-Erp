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
