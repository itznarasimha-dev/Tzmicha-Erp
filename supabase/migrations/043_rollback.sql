-- =============================================================================
-- 043_rollback.sql
-- Safe rollback for Phase 6 Cross-Role Finance & Exceptions
-- =============================================================================

drop table if exists erp.finance_payout_queue cascade;

alter table erp.sales_orders
  drop column if exists is_credit_held,
  drop column if exists credit_hold_reason,
  drop column if exists stock_reserved,
  drop column if exists reserved_at;

alter table erp.customers
  drop column if exists credit_days,
  drop column if exists credit_hold_reason;
