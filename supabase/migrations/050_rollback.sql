-- =============================================================================
-- 050_rollback.sql
-- Safely revert 050_db_credentials_and_organization_seed.sql
-- =============================================================================

drop index if exists erp.users_org_lower_email_idx;

alter table erp.users
  drop column if exists password_hash,
  drop column if exists sub_role;
