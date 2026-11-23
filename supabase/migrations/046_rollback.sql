-- =============================================================================
-- Rollback for Migration 046: Unified Billing Settings & Document Distribution
-- Schema: erp
-- =============================================================================

drop policy if exists document_shares_org_isolation on erp.document_shares;
drop policy if exists terms_templates_org_isolation on erp.terms_templates;
drop policy if exists gst_registrations_org_isolation on erp.gst_registrations;
drop policy if exists billing_addresses_org_isolation on erp.billing_addresses;
drop policy if exists billing_identities_org_isolation on erp.billing_identities;

drop table if exists erp.document_shares cascade;
drop table if exists erp.terms_templates cascade;
drop table if exists erp.gst_registrations cascade;
drop table if exists erp.billing_addresses cascade;
drop table if exists erp.billing_identities cascade;
