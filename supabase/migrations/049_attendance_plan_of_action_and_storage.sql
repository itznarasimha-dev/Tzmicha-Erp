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
