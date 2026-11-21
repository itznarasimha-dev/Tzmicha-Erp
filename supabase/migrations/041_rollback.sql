-- =============================================================================
-- 041_rollback.sql
-- Safe rollback for Phase 3 Auth, MFA & Security
-- =============================================================================

drop trigger if exists trg_user_offboarding on erp.users;
drop function if exists erp.handle_user_offboarding();

drop table if exists erp.user_sessions cascade;
drop table if exists erp.user_security_profiles cascade;
