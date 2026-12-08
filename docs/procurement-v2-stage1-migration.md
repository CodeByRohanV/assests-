# Procurement & Financials V2 — Stage 1 Migration & Rollback Note

## 1. Migration Summary (`backend/db/migrations/V2__procurement_v2_schema.sql`)

All schema changes are strictly **additive** and **idempotent** for MySQL 8 (`utf8mb4_unicode_ci`). No existing tables, columns, or data are dropped, renamed, or semantically altered.

### Additive Changes to Existing Tables
- `asset_master`:
  - Existing DB columns (`is_consumable`, `next_service_date`, `last_verified_date`, `legal_entity`, `cost_centre`, `custodian_team`) mapped cleanly in `AssetMaster.java`.
  - New nullable/defaulted V2 columns added via `sp_add_col_if_missing`:
    - `acquisition_cost DECIMAL(19,2) DEFAULT NULL` (backfilled from legacy `price` when positive)
    - `residual_value DECIMAL(19,2) DEFAULT NULL`
    - `put_to_use_date DATE DEFAULT NULL` (backfilled from `purchase_date`)
    - `financial_status VARCHAR(40) DEFAULT NULL` (`ACTIVE`, `FULLY_DEPRECIATED`, `DISPOSED`, `LEASED`)
    - `source_purchase_line_id BIGINT DEFAULT NULL`
    - `legal_entity_id BIGINT DEFAULT NULL`
    - `cost_centre_id BIGINT DEFAULT NULL`
- `asset_vendors`:
  - Retained all legacy `VND-*` rows intact with `approval_status = 'APPROVED'`.
  - New V2 supplier columns added via `sp_add_col_if_missing`:
    - `legal_name`, `gstin`, `pan`, `state_code`, `state_name`, `payment_terms_days` (`30`), `payment_terms_label` (`'Net 30'`), `bank_account_holder`, `bank_name`, `bank_account_number_enc`, `bank_account_last4`, `bank_ifsc`, `contacts_json`, `documents_json`, `approval_status` (`'APPROVED'`), `approved_by`, `approved_at`, `rejection_reason`, `created_by`.
  - Backfill: copies `vendor_name` into `legal_name`, valid 15-char `tax_id` into `gstin`, extracts `pan` and `state_code` from valid `gstin`.

### New V2 Tables Created (`CREATE TABLE IF NOT EXISTS`)
- Masters & Governance: `fin_legal_entities`, `fin_cost_centres`, `fin_budgets`, `fin_user_roles`, `fin_procurement_settings`, `fin_number_series`
- Approval Workflow Engine: `fin_approval_rules`, `fin_approval_requests`, `fin_approval_steps`, `fin_approval_delegations`, `fin_approval_history`
- Audit & Accounting Outbox: `fin_procurement_audit`, `fin_accounting_events`
- V2 Domain Tables (staged for Stages 2–7): `fin_purchases`, `fin_purchase_lines`, `fin_purchase_quotes`, `fin_receipts`, `fin_receipt_lines`, `fin_vendor_invoices`, `fin_vendor_invoice_lines`, `fin_depreciation_policies`, `fin_depreciation_runs`, `fin_depreciation_entries`, `fin_leases`, `fin_lease_schedule_lines`, `fin_disposals`, `fin_disposal_lines`, `fin_wipe_certificates`

## 2. Migration Verification on Data Copy

- Dumped `scaloz_assets` cleanly (`mysqldump --single-transaction --routines --triggers`) into a scratch backup file.
- Created throwaway database `scaloz_assets_migtest`, loaded the dump, and executed `backend/db/migrations/V2__procurement_v2_schema.sql` **twice sequentially**.
- Verified exit code `0` on both runs (full idempotency), zero data loss (`153` assets preserved, `148` `acquisition_cost` values backfilled, all `6` `asset_vendors` rows preserved with `approval_status='APPROVED'`, `18` default approval rules, `2` default legal entities, `5` default cost centres).

## 3. Rollback Plan

Because the feature flag defaults to OFF (`features.procurement_v2=false` / `REACT_APP_PROCUREMENT_V2=false`), immediate operational rollback requires **no DDL changes**—keep/toggle the feature flag OFF and legacy Procurement continues unchanged.

To completely remove V2 database objects if rolling back the release:

```sql
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS fin_wipe_certificates;
DROP TABLE IF EXISTS fin_disposal_lines;
DROP TABLE IF EXISTS fin_disposals;
DROP TABLE IF EXISTS fin_lease_schedule_lines;
DROP TABLE IF EXISTS fin_leases;
DROP TABLE IF EXISTS fin_depreciation_entries;
DROP TABLE IF EXISTS fin_depreciation_runs;
DROP TABLE IF EXISTS fin_depreciation_policies;
DROP TABLE IF EXISTS fin_vendor_invoice_lines;
DROP TABLE IF EXISTS fin_vendor_invoices;
DROP TABLE IF EXISTS fin_receipt_lines;
DROP TABLE IF EXISTS fin_receipts;
DROP TABLE IF EXISTS fin_purchase_quotes;
DROP TABLE IF EXISTS fin_purchase_lines;
DROP TABLE IF EXISTS fin_purchases;
DROP TABLE IF EXISTS fin_accounting_events;
DROP TABLE IF EXISTS fin_procurement_audit;
DROP TABLE IF EXISTS fin_approval_history;
DROP TABLE IF EXISTS fin_approval_delegations;
DROP TABLE IF EXISTS fin_approval_steps;
DROP TABLE IF EXISTS fin_approval_requests;
DROP TABLE IF EXISTS fin_approval_rules;
DROP TABLE IF EXISTS fin_number_series;
DROP TABLE IF EXISTS fin_procurement_settings;
DROP TABLE IF EXISTS fin_user_roles;
DROP TABLE IF EXISTS fin_budgets;
DROP TABLE IF EXISTS fin_cost_centres;
DROP TABLE IF EXISTS fin_legal_entities;

-- Optional rollback of additive columns on MySQL 8 (guarded via INFORMATION_SCHEMA)
DELIMITER $$
CREATE PROCEDURE sp_drop_col_if_exists(IN tbl VARCHAR(64), IN col VARCHAR(64))
BEGIN
    IF EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = tbl AND COLUMN_NAME = col
    ) THEN
        SET @ddl = CONCAT('ALTER TABLE ', tbl, ' DROP COLUMN ', col);
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END$$
DELIMITER ;

CALL sp_drop_col_if_exists('asset_master', 'acquisition_cost');
CALL sp_drop_col_if_exists('asset_master', 'residual_value');
CALL sp_drop_col_if_exists('asset_master', 'put_to_use_date');
CALL sp_drop_col_if_exists('asset_master', 'financial_status');
CALL sp_drop_col_if_exists('asset_master', 'source_purchase_line_id');
CALL sp_drop_col_if_exists('asset_master', 'legal_entity_id');
CALL sp_drop_col_if_exists('asset_master', 'cost_centre_id');

CALL sp_drop_col_if_exists('asset_vendors', 'legal_name');
CALL sp_drop_col_if_exists('asset_vendors', 'gstin');
CALL sp_drop_col_if_exists('asset_vendors', 'pan');
CALL sp_drop_col_if_exists('asset_vendors', 'state_code');
CALL sp_drop_col_if_exists('asset_vendors', 'state_name');
CALL sp_drop_col_if_exists('asset_vendors', 'payment_terms_days');
CALL sp_drop_col_if_exists('asset_vendors', 'payment_terms_label');
CALL sp_drop_col_if_exists('asset_vendors', 'bank_account_holder');
CALL sp_drop_col_if_exists('asset_vendors', 'bank_name');
CALL sp_drop_col_if_exists('asset_vendors', 'bank_account_number_enc');
CALL sp_drop_col_if_exists('asset_vendors', 'bank_account_last4');
CALL sp_drop_col_if_exists('asset_vendors', 'bank_ifsc');
CALL sp_drop_col_if_exists('asset_vendors', 'contacts_json');
CALL sp_drop_col_if_exists('asset_vendors', 'documents_json');
CALL sp_drop_col_if_exists('asset_vendors', 'approval_status');
CALL sp_drop_col_if_exists('asset_vendors', 'approved_by');
CALL sp_drop_col_if_exists('asset_vendors', 'approved_at');
CALL sp_drop_col_if_exists('asset_vendors', 'rejection_reason');
CALL sp_drop_col_if_exists('asset_vendors', 'created_by');

DROP PROCEDURE IF EXISTS sp_drop_col_if_exists;

SET FOREIGN_KEY_CHECKS = 1;
```
