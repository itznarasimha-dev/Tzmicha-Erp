-- =============================================================================
-- Migration 044 Rollback: Product Expiry, FEFO / FIFO Batch Allocation & Near-Expiry Alerts
-- Schema: erp
-- =============================================================================

drop function if exists erp.get_near_expiry_batches(uuid, int);
drop function if exists erp.allocate_product_batches(uuid, uuid, uuid, numeric);

drop index if exists erp.idx_product_batches_fifo;
drop index if exists erp.idx_product_batches_expiry_fefo;
