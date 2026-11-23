-- =============================================================================
-- 047_rollback.sql
-- Rollback for 047_regional_stores_and_store_keeper_tasks.sql
-- =============================================================================

drop policy if exists files_org_isolation on erp.files;
drop policy if exists store_tasks_org_isolation on erp.store_keeper_tasks;

drop table if exists erp.files cascade;
drop table if exists erp.store_keeper_tasks cascade;

delete from erp.document_sequences where doc_type = 'store_task';
delete from erp.doc_types where code = 'store_task';
