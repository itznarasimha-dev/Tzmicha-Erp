-- =============================================================================
-- 040_rollback.sql
-- Safe, clean rollback for Phase 2A Migration.
-- Drops ONLY new tables, columns, functions and triggers added in 040.
-- Does NOT drop pre-existing tables (erp.document_sequences, erp.customer_refunds).
-- =============================================================================

drop table if exists erp.customer_machinery cascade;
drop table if exists erp.supplier_returns cascade;
drop table if exists erp.supplier_discrepancy_messages cascade;
drop table if exists erp.supplier_discrepancy_cases cascade;

alter table erp.customers 
  drop column if exists legacy_ref,
  drop column if exists is_dealer,
  drop column if exists custom_type_label;

alter table erp.products 
  drop column if exists track_expiry;

drop trigger if exists trg_maker_checker on erp.approval_requests;
drop function if exists erp.enforce_maker_checker();

drop table if exists erp.approval_limits cascade;
drop function if exists erp.next_document_number(uuid, text, text);
