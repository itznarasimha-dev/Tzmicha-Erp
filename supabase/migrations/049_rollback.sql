-- =============================================================================
-- 049_rollback.sql
-- Safely revert 049_attendance_plan_of_action_and_storage.sql
-- =============================================================================

drop index if exists erp.hr_attendance_plan_status_idx;

alter table erp.hr_attendance
  drop column if exists plan_of_action,
  drop column if exists plan_of_action_items,
  drop column if exists plan_status,
  drop column if exists poa_progress_percent,
  drop column if exists supervisor_feedback,
  drop column if exists targets;

do $$
begin
  if exists (
    select 1 from information_schema.table_constraints
    where table_schema = 'erp' and table_name = 'files' and constraint_name = 'files_entity_type_check'
  ) then
    alter table erp.files drop constraint files_entity_type_check;
  end if;

  if exists (
    select 1 from information_schema.tables
    where table_schema = 'erp' and table_name = 'files'
  ) then
    -- Clean up rows that use the new entity types prior to restoring stricter constraint
    delete from erp.files where entity_type in ('org_logo', 'payment_proof', 'quotation_attachment');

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
      'task_completion_photo'
    ));
  end if;
end $$;

do $$
begin
  if to_regclass('storage.buckets') is not null then
    delete from storage.buckets
    where id in ('org-logos', 'payment-proofs', 'product-images', 'transit-damages', 'quotation-docs', 'invoice-docs');
  end if;
end $$;
