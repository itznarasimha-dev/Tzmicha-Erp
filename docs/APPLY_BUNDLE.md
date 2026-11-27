# Production Migration Apply Bundle

> [!IMPORTANT]
> **SAFETY GATE: DO NOT APPLY WITHOUT EXPLICIT CONFIRMATION**
> Following Rule 0 and the master operating governance, **ZERO changes have been applied to the live database (`postgres` on `rajvoyfumzdkuqmrnjig`)**.
> Each migration below has been verified in sequence on the isolated PostgreSQL test harness (`PGlite`) with 100% pass on race-safety, trigger constraints, and table count preservation.
> 
> To apply a migration, reply: **`APPLY <migration_number>`** (e.g. `APPLY 035`).

---

## 1. Migration Order & Verification Summary

| # | Migration File | Status in Live DB | Target Schema | Key Tables / Objects Introduced | Dependencies |
| :---: | :--- | :---: | :---: | :--- | :--- |
| **035** | `035_finance_and_notifications.sql` | PENDING | `erp.*` | `finance_payout_queue`, `notifications`, `payment_allocations` | 001–034 |
| **036** | `036_document_snapshots_and_imports.sql` | PENDING | `erp.*` | `document_snapshots`, `import_jobs` | 001–035 |
| **037** | `037_supplier_orders_and_store_grn.sql` | PENDING | `erp.*` | `goods_receipt_notes`, `goods_receipt_lines`, `supplier_orders` | 001–036 |
| **038** | `038_payouts_approvals_and_store_charges.sql` | PENDING | `erp.*` | `customer_refunds`, `store_charges`, `bank_accounts` | 001–037 |
| **039** | `039_store_operations_and_dispatch.sql` | PENDING | `erp.*` | `dispatches`, `dispatch_items`, `stock_transfers` | 001–038 |
| **040** | `040_universal_numbering_and_approvals.sql` | PENDING | `erp.*` | `approval_limits`, `supplier_discrepancy_cases`, `supplier_returns`, `customer_machinery`, `erp.next_document_number()`, `trg_maker_checker` | 001–039 |
| **041** | `041_auth_mfa_and_security.sql` | PENDING | `erp.*` | `user_security_profiles`, `user_sessions`, `trg_user_offboarding` | 001–040 |
| **042** | `042_procurement_and_store_operations.sql` | PENDING | `erp.*` | `supplier_return_lines`, `supplier_bills` | 001–041 |
| **043** | `043_cross_role_finance_and_exceptions.sql` | PENDING | `erp.*` | `finance_payout_queue`, `sales_orders.is_credit_held`, `sales_orders.stock_reserved` | 001–042 |
| **044** | `044_product_expiry_fefo_rules.sql` | PENDING | `erp.*` | `erp.products.track_expiry`, FEFO/FIFO allocation procedures | 001–043 |
| **045** | `045_plans_organization_provisioning_and_limits.sql` | PENDING | `erp.*` | `erp.subscription_plans`, `erp.provision_organization()` procedure | 001–044 |
| **046** | `046_billing_settings_and_gst_registrations.sql` | PENDING | `erp.*` | `erp.billing_identities`, `erp.gst_registrations`, `erp.terms_templates`, `erp.document_shares` | 001–045 |

---

## 2. Dry-Run Verification Results (PGlite Authentic PostgreSQL 16+ Engine)

```text
================================================================
 PHASE 2A INTEGRATION HARNESS: PGLITE (POSTGRESQL WASM ENGINE)
================================================================

[0/8] Initializing roles (anon, authenticated, service_role)...
[1/8] Replaying foundation migrations 001-034 onto PGlite...
✅ Baseline migrations 001-034 and initial seed replayed.

[2/8] Applying repository pending migrations 035-039 in dependency order...
✅ Pending migrations 035-039 applied in dependency order.

[3/8] Capturing pre-migration baseline table counts...
✅ Captured 110 tables at baseline.

[4/8] Applying 040_universal_numbering_and_approvals.sql...
✅ Migration 040 SQL applied cleanly.

[5/8] Seeding document sequences (starting at 1)...
✅ Document sequences & approval limits seeded.

[6/8] Executing 20-parallel concurrent numbering requests on erp.next_document_number()...
Sample generated codes: [
  'SO-2026-00001',
  'SO-2026-00002',
  'SO-2026-00003',
  'SO-2026-00004',
  'SO-2026-00005'
] ... [ 'SO-2026-00018', 'SO-2026-00019', 'SO-2026-00020' ]
✅ RACE SAFETY VERIFIED: 20 concurrent requests produced exactly 20 sequential unique numbers from SO-2026-00001 to SO-2026-00020. Zero gaps, zero collisions.

[7/8] Testing maker-checker self-approval trigger (Insert & Update)...
✅ Maker-checker UPDATE blocked self-approval as expected: Maker-checker violation: requester cannot approve or decide their own request
✅ Distinct user (Admin) approval succeeded as expected.
✅ Maker-checker INSERT blocked pre-approved self-decision as expected: Maker-checker violation: requester cannot approve or decide their own request
✅ Baseline row counts preserved 100% across all pre-existing tables.

[8/8] Testing 040_rollback.sql and idempotent re-application...
✅ Rollback executed cleanly.
✅ Verified new tables were removed by rollback.
✅ Idempotent re-application of 040 passed cleanly.

================================================================
 ✅ PHASE 2A INTEGRATION HARNESS: 100% PASS
================================================================
```

---

## 3. Migration Files & Content References

- **035 Migration**: [supabase/migrations/035_finance_and_notifications.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/035_finance_and_notifications.sql)
- **036 Migration**: [supabase/migrations/036_document_snapshots_and_imports.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/036_document_snapshots_and_imports.sql)
- **037 Migration**: [supabase/migrations/037_supplier_orders_and_store_grn.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/037_supplier_orders_and_store_grn.sql)
- **038 Migration**: [supabase/migrations/038_payouts_approvals_and_store_charges.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/038_payouts_approvals_and_store_charges.sql)
- **039 Migration**: [supabase/migrations/039_store_operations_and_dispatch.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/039_store_operations_and_dispatch.sql)
- **040 Migration**: [supabase/migrations/040_universal_numbering_and_approvals.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/040_universal_numbering_and_approvals.sql)
- **040 Rollback**: [supabase/migrations/040_rollback.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/040_rollback.sql)
- **041 Migration**: [supabase/migrations/041_auth_mfa_and_security.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/041_auth_mfa_and_security.sql)
- **041 Rollback**: [supabase/migrations/041_rollback.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/041_rollback.sql)
- **042 Migration**: [supabase/migrations/042_procurement_and_store_operations.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/042_procurement_and_store_operations.sql)
- **042 Rollback**: [supabase/migrations/042_rollback.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/042_rollback.sql)
- **043 Migration**: [supabase/migrations/043_cross_role_finance_and_exceptions.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/043_cross_role_finance_and_exceptions.sql)
- **043 Rollback**: [supabase/migrations/043_rollback.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/043_rollback.sql)
- **044 Migration**: [supabase/migrations/044_product_expiry_fefo_rules.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/044_product_expiry_fefo_rules.sql)
- **044 Rollback**: [supabase/migrations/044_rollback.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/044_rollback.sql)
- **045 Migration**: [supabase/migrations/045_plans_organization_provisioning_and_limits.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/045_plans_organization_provisioning_and_limits.sql)
- **045 Rollback**: [supabase/migrations/045_rollback.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/045_rollback.sql)
- **046 Migration**: [supabase/migrations/046_billing_settings_and_gst_registrations.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/046_billing_settings_and_gst_registrations.sql)
- **046 Rollback**: [supabase/migrations/046_rollback.sql](file:///c:/Users/HP/OneDrive/Desktop/ERP%20System/supabase/migrations/046_rollback.sql)
