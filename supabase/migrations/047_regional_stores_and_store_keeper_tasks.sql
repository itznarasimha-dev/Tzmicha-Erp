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
