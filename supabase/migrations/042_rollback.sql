-- =============================================================================
-- 042_rollback.sql
-- Safe rollback for Phase 4 Procurement, Store Operations & 3-Way Match
-- =============================================================================

drop table if exists erp.supplier_bills cascade;
drop table if exists erp.supplier_return_lines cascade;

alter table erp.supplier_returns
  drop column if exists po_id,
  drop column if exists reason;
