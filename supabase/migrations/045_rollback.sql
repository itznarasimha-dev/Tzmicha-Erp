-- =============================================================================
-- Migration 045 Rollback: Subscription Plans, Organization Provisioning & Plan Limits
-- Schema: erp
-- =============================================================================

drop function if exists erp.provision_organization(text, text, text, text, text, text, text, text, text);

drop table if exists erp.plan_change_requests;
drop table if exists erp.organization_invitations;
drop table if exists erp.organization_api_usage;

alter table erp.organizations
  drop constraint if exists fk_org_subscription_plan,
  drop column if exists status,
  drop column if exists suspended_reason,
  drop column if exists suspended_at,
  drop column if exists setup_progress;

drop table if exists erp.subscription_plans;
