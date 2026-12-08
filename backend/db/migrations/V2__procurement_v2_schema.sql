-- =============================================================================
-- PROCUREMENT & FINANCIALS V2 - ADDITIVE SCHEMA MIGRATION
-- Target: MySQL 8.0+ (Idempotent, additive-only, preserves all V1 data & FKs)
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_add_col_if_missing $$
CREATE PROCEDURE sp_add_col_if_missing(
    IN p_table VARCHAR(64),
    IN p_column VARCHAR(64),
    IN p_definition VARCHAR(512)
)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND COLUMN_NAME = p_column
    ) THEN
        SET @ddl = CONCAT('ALTER TABLE `', p_table, '` ADD COLUMN `', p_column, '` ', p_definition);
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DROP PROCEDURE IF EXISTS sp_add_idx_if_missing $$
CREATE PROCEDURE sp_add_idx_if_missing(
    IN p_table VARCHAR(64),
    IN p_index VARCHAR(64),
    IN p_columns VARCHAR(255)
)
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND INDEX_NAME = p_index
    ) THEN
        SET @ddl = CONCAT('ALTER TABLE `', p_table, '` ADD INDEX `', p_index, '` (', p_columns, ')');
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DELIMITER ;

-- -----------------------------------------------------------------------------
-- 1. Additive Columns on asset_master (Preserve existing data & V1 behavior)
-- -----------------------------------------------------------------------------
CALL sp_add_col_if_missing('asset_master', 'is_consumable', 'TINYINT(1) DEFAULT 0');
CALL sp_add_col_if_missing('asset_master', 'next_service_date', 'DATE DEFAULT NULL');
CALL sp_add_col_if_missing('asset_master', 'last_verified_date', 'DATE DEFAULT NULL');
CALL sp_add_col_if_missing('asset_master', 'legal_entity', "VARCHAR(100) DEFAULT 'Orion Technologies Pvt Ltd'");
CALL sp_add_col_if_missing('asset_master', 'cost_centre', 'VARCHAR(50) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_master', 'custodian_team', 'VARCHAR(100) DEFAULT NULL');

CALL sp_add_col_if_missing('asset_master', 'acquisition_cost', 'DECIMAL(19,2) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_master', 'residual_value', 'DECIMAL(19,2) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_master', 'put_to_use_date', 'DATE DEFAULT NULL');
CALL sp_add_col_if_missing('asset_master', 'financial_status', 'VARCHAR(40) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_master', 'source_purchase_line_id', 'BIGINT DEFAULT NULL');
CALL sp_add_col_if_missing('asset_master', 'legal_entity_id', 'BIGINT DEFAULT NULL');
CALL sp_add_col_if_missing('asset_master', 'cost_centre_id', 'BIGINT DEFAULT NULL');

CALL sp_add_idx_if_missing('asset_master', 'idx_asset_fin_status', 'tenant_id, financial_status');
CALL sp_add_idx_if_missing('asset_master', 'idx_asset_legal_entity', 'tenant_id, legal_entity_id');
CALL sp_add_idx_if_missing('asset_master', 'idx_asset_src_po_line', 'source_purchase_line_id');

-- Safe backfill of additive decimal financial columns from legacy price/salvage_value
UPDATE asset_master
SET acquisition_cost = CAST(price AS DECIMAL(19,2))
WHERE acquisition_cost IS NULL AND price IS NOT NULL AND price >= 0;

UPDATE asset_master
SET residual_value = CAST(salvage_value AS DECIMAL(19,2))
WHERE residual_value IS NULL AND salvage_value IS NOT NULL AND salvage_value >= 0;

-- -----------------------------------------------------------------------------
-- 2. Additive Columns on asset_vendors (Extend suppliers without breaking V1)
-- -----------------------------------------------------------------------------
CALL sp_add_col_if_missing('asset_vendors', 'legal_name', 'VARCHAR(255) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'gstin', 'VARCHAR(15) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'pan', 'VARCHAR(10) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'state_code', 'VARCHAR(10) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'state_name', 'VARCHAR(100) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'payment_terms_days', 'INT DEFAULT 30');
CALL sp_add_col_if_missing('asset_vendors', 'payment_terms_label', "VARCHAR(100) DEFAULT 'Net 30'");
CALL sp_add_col_if_missing('asset_vendors', 'bank_account_holder', 'VARCHAR(150) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'bank_name', 'VARCHAR(150) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'bank_account_number_enc', 'VARCHAR(255) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'bank_account_last4', 'VARCHAR(4) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'bank_ifsc', 'VARCHAR(20) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'contacts_json', 'JSON DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'documents_json', 'JSON DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'approval_status', "VARCHAR(30) NOT NULL DEFAULT 'APPROVED'");
CALL sp_add_col_if_missing('asset_vendors', 'approved_by', 'VARCHAR(100) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'approved_at', 'DATETIME DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'rejection_reason', 'VARCHAR(500) DEFAULT NULL');
CALL sp_add_col_if_missing('asset_vendors', 'created_by', 'VARCHAR(100) DEFAULT NULL');

CALL sp_add_idx_if_missing('asset_vendors', 'idx_vendor_tenant_gstin', 'tenant_id, gstin');
CALL sp_add_idx_if_missing('asset_vendors', 'idx_vendor_tenant_pan', 'tenant_id, pan');
CALL sp_add_idx_if_missing('asset_vendors', 'idx_vendor_tenant_status', 'tenant_id, status');

UPDATE asset_vendors
SET legal_name = vendor_name
WHERE legal_name IS NULL;

UPDATE asset_vendors
SET gstin = UPPER(TRIM(tax_id))
WHERE gstin IS NULL AND tax_id IS NOT NULL
  AND UPPER(TRIM(tax_id)) REGEXP '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$';

UPDATE asset_vendors
SET pan = SUBSTRING(gstin, 3, 10)
WHERE pan IS NULL AND gstin IS NOT NULL AND CHAR_LENGTH(gstin) = 15;

UPDATE asset_vendors
SET state_code = SUBSTRING(gstin, 1, 2)
WHERE state_code IS NULL AND gstin IS NOT NULL AND CHAR_LENGTH(gstin) = 15;

-- -----------------------------------------------------------------------------
-- 3. Masters, Permissions, Settings & Numbering
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fin_legal_entities (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(200) NOT NULL,
    gstin VARCHAR(15) DEFAULT NULL,
    pan VARCHAR(10) DEFAULT NULL,
    state_code VARCHAR(10) DEFAULT NULL,
    state_name VARCHAR(100) DEFAULT NULL,
    address VARCHAR(500) DEFAULT NULL,
    fy_start_month INT NOT NULL DEFAULT 4,
    is_default TINYINT(1) NOT NULL DEFAULT 0,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_le_tenant_code (tenant_id, code),
    INDEX idx_le_tenant_active (tenant_id, active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_cost_centres (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(150) NOT NULL,
    department VARCHAR(100) DEFAULT NULL,
    legal_entity_id BIGINT DEFAULT NULL,
    budget_owner_id VARCHAR(50) DEFAULT NULL,
    budget_owner_name VARCHAR(150) DEFAULT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_cc_tenant_code (tenant_id, code),
    INDEX idx_cc_tenant_active (tenant_id, active),
    CONSTRAINT fk_cc_legal_entity FOREIGN KEY (legal_entity_id) REFERENCES fin_legal_entities(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_budgets (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    cost_centre_id BIGINT NOT NULL,
    legal_entity_id BIGINT DEFAULT NULL,
    financial_year VARCHAR(10) NOT NULL,
    quarter INT NOT NULL DEFAULT 0, -- 0 = Annual, 1..4 = Q1(Apr-Jun)..Q4(Jan-Mar)
    allocated_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    committed_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    spent_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    notes VARCHAR(500) DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_budget_scope (tenant_id, cost_centre_id, financial_year, quarter),
    INDEX idx_budget_tenant_fy (tenant_id, financial_year, quarter),
    CONSTRAINT fk_budget_cc FOREIGN KEY (cost_centre_id) REFERENCES fin_cost_centres(id) ON DELETE CASCADE,
    CONSTRAINT fk_budget_le FOREIGN KEY (legal_entity_id) REFERENCES fin_legal_entities(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_user_roles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    employee_id VARCHAR(50) NOT NULL,
    role_code VARCHAR(50) NOT NULL,
    assigned_by VARCHAR(100) DEFAULT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_user_role (tenant_id, employee_id, role_code),
    INDEX idx_user_role_emp (tenant_id, employee_id, active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_procurement_settings (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL UNIQUE,
    quote_mandatory_threshold DECIMAL(19,2) NOT NULL DEFAULT 100000.00,
    min_quotes_required INT NOT NULL DEFAULT 3,
    capitalisation_threshold DECIMAL(19,2) NOT NULL DEFAULT 5000.00,
    invoice_match_tolerance_pct DECIMAL(5,2) NOT NULL DEFAULT 2.00,
    over_receipt_tolerance_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    budget_block_on_exceed TINYINT(1) NOT NULL DEFAULT 0,
    separation_of_duties_enabled TINYINT(1) NOT NULL DEFAULT 1,
    disposal_wipe_before_sale TINYINT(1) NOT NULL DEFAULT 0,
    prorata_first_month_depreciation TINYINT(1) NOT NULL DEFAULT 1,
    default_residual_pct DECIMAL(5,2) NOT NULL DEFAULT 5.00,
    po_approval_manager_limit DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    po_approval_budget_owner_limit DECIMAL(19,2) NOT NULL DEFAULT 50000.00,
    po_approval_finance_controller_limit DECIMAL(19,2) NOT NULL DEFAULT 500000.00,
    po_prefix VARCHAR(20) NOT NULL DEFAULT 'PO',
    disposal_prefix VARCHAR(20) NOT NULL DEFAULT 'DSP',
    lease_prefix VARCHAR(20) NOT NULL DEFAULT 'LSE',
    supplier_prefix VARCHAR(20) NOT NULL DEFAULT 'SUP',
    books_adapter_mode VARCHAR(30) NOT NULL DEFAULT 'CSV_FALLBACK',
    books_api_url VARCHAR(500) DEFAULT NULL,
    books_api_key VARCHAR(255) DEFAULT NULL,
    books_csv_export_dir VARCHAR(500) DEFAULT './exports/scaloz-books',
    updated_by VARCHAR(100) DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_number_series (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    series_type VARCHAR(40) NOT NULL,
    financial_year VARCHAR(10) NOT NULL,
    prefix VARCHAR(20) NOT NULL,
    year_code VARCHAR(10) NOT NULL,
    next_seq BIGINT NOT NULL DEFAULT 1,
    pad_length INT NOT NULL DEFAULT 4,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_num_series (tenant_id, series_type, financial_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. Reusable Approval Engine & Immutable Audit & Accounting Outbox
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fin_approval_rules (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    document_type VARCHAR(40) NOT NULL,
    rule_name VARCHAR(120) NOT NULL,
    step_order INT NOT NULL,
    min_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    max_amount DECIMAL(19,2) DEFAULT NULL,
    category_id BIGINT DEFAULT NULL,
    approver_type VARCHAR(40) NOT NULL, -- REPORTING_MANAGER, COST_CENTRE_OWNER, ROLE, NAMED_USER
    approver_value VARCHAR(100) DEFAULT NULL,
    sla_hours INT NOT NULL DEFAULT 48,
    escalation_target_type VARCHAR(40) DEFAULT NULL,
    escalation_target_value VARCHAR(100) DEFAULT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_app_rule_unique (tenant_id, document_type, step_order, min_amount),
    INDEX idx_app_rule_lookup (tenant_id, document_type, active, step_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_approval_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    document_type VARCHAR(40) NOT NULL,
    document_id BIGINT NOT NULL,
    document_number VARCHAR(100) NOT NULL,
    requester_id VARCHAR(50) NOT NULL,
    cost_centre_id BIGINT DEFAULT NULL,
    category_id BIGINT DEFAULT NULL,
    amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    current_step_order INT DEFAULT 1,
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME DEFAULT NULL,
    INDEX idx_app_req_doc (tenant_id, document_type, document_id),
    INDEX idx_app_req_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_approval_steps (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    approval_request_id BIGINT NOT NULL,
    step_order INT NOT NULL,
    step_name VARCHAR(120) NOT NULL,
    approver_type VARCHAR(40) NOT NULL,
    assigned_approver_id VARCHAR(50) DEFAULT NULL,
    assigned_role VARCHAR(50) DEFAULT NULL,
    delegated_from_id VARCHAR(50) DEFAULT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'WAITING', -- WAITING, PENDING, APPROVED, REJECTED, RETURNED, SKIPPED, ESCALATED
    sla_hours INT NOT NULL DEFAULT 48,
    due_at DATETIME DEFAULT NULL,
    reminded_at DATETIME DEFAULT NULL,
    escalated_at DATETIME DEFAULT NULL,
    acted_by_id VARCHAR(50) DEFAULT NULL,
    acted_at DATETIME DEFAULT NULL,
    comments VARCHAR(1000) DEFAULT NULL,
    INDEX idx_app_step_req (approval_request_id, step_order),
    INDEX idx_app_step_pending (tenant_id, status, assigned_approver_id, assigned_role),
    CONSTRAINT fk_app_step_req FOREIGN KEY (approval_request_id) REFERENCES fin_approval_requests(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_approval_delegations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    delegator_id VARCHAR(50) NOT NULL,
    delegate_id VARCHAR(50) NOT NULL,
    document_type VARCHAR(40) DEFAULT NULL,
    valid_from DATE NOT NULL,
    valid_to DATE NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    reason VARCHAR(300) DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_app_del_lookup (tenant_id, delegator_id, active, valid_from, valid_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_approval_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    approval_request_id BIGINT NOT NULL,
    step_order INT DEFAULT NULL,
    action VARCHAR(40) NOT NULL,
    actor_id VARCHAR(50) NOT NULL,
    actor_name VARCHAR(150) DEFAULT NULL,
    comments VARCHAR(1000) DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_app_hist_req (approval_request_id),
    CONSTRAINT fk_app_hist_req FOREIGN KEY (approval_request_id) REFERENCES fin_approval_requests(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_procurement_audit (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    document_type VARCHAR(50) NOT NULL,
    document_id BIGINT NOT NULL,
    document_number VARCHAR(100) DEFAULT NULL,
    action VARCHAR(60) NOT NULL,
    field_name VARCHAR(100) DEFAULT NULL,
    before_value TEXT DEFAULT NULL,
    after_value TEXT DEFAULT NULL,
    reason VARCHAR(500) DEFAULT NULL,
    actor_id VARCHAR(100) NOT NULL,
    actor_name VARCHAR(150) DEFAULT NULL,
    ip_address VARCHAR(45) DEFAULT NULL,
    reference_id VARCHAR(120) NOT NULL UNIQUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_proc_audit_doc (tenant_id, document_type, document_id),
    INDEX idx_proc_audit_time (tenant_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_accounting_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    event_type VARCHAR(60) NOT NULL,
    document_type VARCHAR(50) NOT NULL,
    document_id BIGINT NOT NULL,
    document_number VARCHAR(100) DEFAULT NULL,
    idempotency_key VARCHAR(150) NOT NULL UNIQUE,
    payload_json JSON NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    attempts INT NOT NULL DEFAULT 0,
    next_retry_at DATETIME DEFAULT NULL,
    last_error TEXT DEFAULT NULL,
    external_reference VARCHAR(150) DEFAULT NULL,
    posted_at DATETIME DEFAULT NULL,
    created_by VARCHAR(100) DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_acct_evt_status (tenant_id, status, next_retry_at),
    INDEX idx_acct_evt_doc (tenant_id, document_type, document_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. V2 Domain Tables (Purchases, Receipts, Invoices, Capitalisation,
--    Depreciation, Leases, Disposal) - All tenant-scoped with DECIMAL(19,2)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fin_purchases (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    po_number VARCHAR(50) NOT NULL,
    revision_no INT NOT NULL DEFAULT 0,
    legal_entity_id BIGINT DEFAULT NULL,
    cost_centre_id BIGINT DEFAULT NULL,
    supplier_id BIGINT DEFAULT NULL,
    requester_id VARCHAR(50) NOT NULL,
    requester_name VARCHAR(150) DEFAULT NULL,
    purpose VARCHAR(500) DEFAULT NULL,
    delivery_location VARCHAR(200) DEFAULT NULL,
    needed_by_date DATE DEFAULT NULL,
    justification TEXT DEFAULT NULL,
    sole_source_justification TEXT DEFAULT NULL,
    source_asset_request_id BIGINT DEFAULT NULL,
    request_date DATE NOT NULL,
    order_issued_date DATE DEFAULT NULL,
    subtotal_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    tax_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    received_percentage DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(40) NOT NULL DEFAULT 'DRAFT',
    po_pdf_path VARCHAR(500) DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_fin_po_num (tenant_id, po_number),
    INDEX idx_fin_po_list (tenant_id, status, request_date),
    INDEX idx_fin_po_supplier (tenant_id, supplier_id),
    INDEX idx_fin_po_req (tenant_id, requester_id),
    CONSTRAINT fk_fin_po_le FOREIGN KEY (legal_entity_id) REFERENCES fin_legal_entities(id) ON DELETE SET NULL,
    CONSTRAINT fk_fin_po_cc FOREIGN KEY (cost_centre_id) REFERENCES fin_cost_centres(id) ON DELETE SET NULL,
    CONSTRAINT fk_fin_po_sup FOREIGN KEY (supplier_id) REFERENCES asset_vendors(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_purchase_lines (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    purchase_id BIGINT NOT NULL,
    line_no INT NOT NULL,
    category_id BIGINT DEFAULT NULL,
    item_name VARCHAR(255) NOT NULL,
    specification VARCHAR(1000) DEFAULT NULL,
    is_consumable TINYINT(1) NOT NULL DEFAULT 0,
    quantity INT NOT NULL,
    unit_price DECIMAL(19,2) NOT NULL,
    gst_rate DECIMAL(5,2) NOT NULL DEFAULT 18.00,
    gst_recoverable TINYINT(1) NOT NULL DEFAULT 1,
    line_subtotal DECIMAL(19,2) NOT NULL,
    cgst_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    sgst_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    igst_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    line_total DECIMAL(19,2) NOT NULL,
    quantity_received INT NOT NULL DEFAULT 0,
    quantity_accepted INT NOT NULL DEFAULT 0,
    quantity_rejected INT NOT NULL DEFAULT 0,
    quantity_capitalised INT NOT NULL DEFAULT 0,
    INDEX idx_fin_pol_po (purchase_id),
    INDEX idx_fin_pol_cat (tenant_id, category_id),
    CONSTRAINT fk_fin_pol_po FOREIGN KEY (purchase_id) REFERENCES fin_purchases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_purchase_quotes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    purchase_id BIGINT NOT NULL,
    supplier_id BIGINT DEFAULT NULL,
    supplier_name VARCHAR(200) NOT NULL,
    quote_reference VARCHAR(100) DEFAULT NULL,
    quote_date DATE DEFAULT NULL,
    quoted_amount DECIMAL(19,2) NOT NULL,
    is_selected TINYINT(1) NOT NULL DEFAULT 0,
    attachment_url VARCHAR(500) DEFAULT NULL,
    notes VARCHAR(500) DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_fin_pq_po (purchase_id),
    CONSTRAINT fk_fin_pq_po FOREIGN KEY (purchase_id) REFERENCES fin_purchases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_purchase_revisions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    purchase_id BIGINT NOT NULL,
    revision_no INT NOT NULL,
    previous_total DECIMAL(19,2) NOT NULL,
    new_total DECIMAL(19,2) NOT NULL,
    change_summary VARCHAR(1000) NOT NULL,
    requires_reapproval TINYINT(1) NOT NULL DEFAULT 0,
    created_by VARCHAR(50) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_fin_prev_po (purchase_id),
    CONSTRAINT fk_fin_prev_po FOREIGN KEY (purchase_id) REFERENCES fin_purchases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_goods_receipts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    purchase_id BIGINT NOT NULL,
    grn_number VARCHAR(50) NOT NULL,
    delivery_note_number VARCHAR(100) DEFAULT NULL,
    delivery_note_date DATE DEFAULT NULL,
    receipt_date DATE NOT NULL,
    received_by_id VARCHAR(50) NOT NULL,
    remarks VARCHAR(1000) DEFAULT NULL,
    photos_json JSON DEFAULT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'POSTED',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_fin_grn_num (tenant_id, grn_number),
    INDEX idx_fin_grn_po (purchase_id),
    CONSTRAINT fk_fin_grn_po FOREIGN KEY (purchase_id) REFERENCES fin_purchases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_goods_receipt_lines (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    goods_receipt_id BIGINT NOT NULL,
    purchase_line_id BIGINT NOT NULL,
    quantity_received INT NOT NULL,
    quantity_accepted INT NOT NULL,
    quantity_rejected INT NOT NULL DEFAULT 0,
    item_condition VARCHAR(50) DEFAULT 'Good',
    serial_numbers_json JSON DEFAULT NULL,
    asset_records_created INT NOT NULL DEFAULT 0,
    INDEX idx_fin_grnl_grn (goods_receipt_id),
    CONSTRAINT fk_fin_grnl_grn FOREIGN KEY (goods_receipt_id) REFERENCES fin_goods_receipts(id) ON DELETE CASCADE,
    CONSTRAINT fk_fin_grnl_pol FOREIGN KEY (purchase_line_id) REFERENCES fin_purchase_lines(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_supplier_returns (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    return_number VARCHAR(50) NOT NULL,
    purchase_id BIGINT NOT NULL,
    goods_receipt_id BIGINT NOT NULL,
    purchase_line_id BIGINT NOT NULL,
    quantity_returned INT NOT NULL,
    reason VARCHAR(500) DEFAULT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN',
    created_by VARCHAR(50) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_fin_sr_num (tenant_id, return_number),
    CONSTRAINT fk_fin_sr_grn FOREIGN KEY (goods_receipt_id) REFERENCES fin_goods_receipts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_supplier_invoices (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    purchase_id BIGINT NOT NULL,
    supplier_id BIGINT NOT NULL,
    invoice_number VARCHAR(100) NOT NULL,
    invoice_date DATE NOT NULL,
    supplier_gstin VARCHAR(15) DEFAULT NULL,
    subtotal_amount DECIMAL(19,2) NOT NULL,
    tax_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    freight_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    installation_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    total_amount DECIMAL(19,2) NOT NULL,
    attachment_url VARCHAR(500) DEFAULT NULL,
    match_status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    status VARCHAR(30) NOT NULL DEFAULT 'SUBMITTED',
    created_by VARCHAR(50) NOT NULL,
    approved_by VARCHAR(50) DEFAULT NULL,
    approved_at DATETIME DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_fin_inv_dup (tenant_id, supplier_id, invoice_number),
    INDEX idx_fin_inv_po (tenant_id, purchase_id),
    INDEX idx_fin_inv_date (tenant_id, status, invoice_date),
    CONSTRAINT fk_fin_inv_po FOREIGN KEY (purchase_id) REFERENCES fin_purchases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_supplier_invoice_lines (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    supplier_invoice_id BIGINT NOT NULL,
    purchase_line_id BIGINT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(19,2) NOT NULL,
    gst_rate DECIMAL(5,2) NOT NULL DEFAULT 18.00,
    tax_amount DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    non_recoverable_tax DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    line_total DECIMAL(19,2) NOT NULL,
    CONSTRAINT fk_fin_invl_inv FOREIGN KEY (supplier_invoice_id) REFERENCES fin_supplier_invoices(id) ON DELETE CASCADE,
    CONSTRAINT fk_fin_invl_pol FOREIGN KEY (purchase_line_id) REFERENCES fin_purchase_lines(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_invoice_match_results (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    supplier_invoice_id BIGINT NOT NULL,
    purchase_line_id BIGINT DEFAULT NULL,
    check_type VARCHAR(40) NOT NULL, -- QUANTITY, PRICE, TAX
    ordered_value DECIMAL(19,2) DEFAULT NULL,
    received_value DECIMAL(19,2) DEFAULT NULL,
    invoiced_value DECIMAL(19,2) DEFAULT NULL,
    variance_pct DECIMAL(7,2) DEFAULT NULL,
    within_tolerance TINYINT(1) NOT NULL DEFAULT 1,
    exception_status VARCHAR(30) DEFAULT NULL, -- OPEN, ACCEPTED, CREDIT_NOTE_REQUESTED, REJECTED
    resolution_reason VARCHAR(500) DEFAULT NULL,
    resolved_by VARCHAR(50) DEFAULT NULL,
    resolved_at DATETIME DEFAULT NULL,
    CONSTRAINT fk_fin_imr_inv FOREIGN KEY (supplier_invoice_id) REFERENCES fin_supplier_invoices(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_capitalisation_entries (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    purchase_id BIGINT NOT NULL,
    supplier_invoice_id BIGINT NOT NULL,
    purchase_line_id BIGINT NOT NULL,
    asset_id BIGINT DEFAULT NULL,
    base_cost DECIMAL(19,2) NOT NULL,
    non_recoverable_tax DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    allocated_freight DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    allocated_installation DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    total_capitalised_cost DECIMAL(19,2) NOT NULL,
    put_to_use_date DATE NOT NULL,
    expensed_below_threshold TINYINT(1) NOT NULL DEFAULT 0,
    created_by VARCHAR(50) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_fin_cap_asset (tenant_id, asset_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_depreciation_policies (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    asset_class VARCHAR(100) NOT NULL,
    category_id BIGINT DEFAULT NULL,
    book_type VARCHAR(30) NOT NULL DEFAULT 'COMPANY_ACT',
    method VARCHAR(30) NOT NULL, -- STRAIGHT_LINE, WRITTEN_DOWN
    useful_life_years INT DEFAULT NULL,
    wdv_annual_rate_pct DECIMAL(5,2) DEFAULT NULL,
    residual_pct DECIMAL(5,2) NOT NULL DEFAULT 5.00,
    start_convention VARCHAR(30) NOT NULL DEFAULT 'PUT_TO_USE_PRO_RATA',
    effective_from DATE NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_by VARCHAR(50) DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_dep_pol_lookup (tenant_id, book_type, asset_class, effective_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_depreciation_runs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    run_number VARCHAR(50) NOT NULL,
    legal_entity_id BIGINT NOT NULL,
    book_type VARCHAR(30) NOT NULL DEFAULT 'COMPANY_ACT',
    financial_year VARCHAR(10) NOT NULL,
    period_month INT NOT NULL, -- 1..12
    period_year INT NOT NULL,
    period_end_date DATE NOT NULL,
    total_charge DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    asset_count INT NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT', -- DRAFT, REVIEWED, POSTED, REVERSED
    posted_by VARCHAR(50) DEFAULT NULL,
    posted_at DATETIME DEFAULT NULL,
    reversed_by VARCHAR(50) DEFAULT NULL,
    reversed_at DATETIME DEFAULT NULL,
    reversal_reason VARCHAR(500) DEFAULT NULL,
    created_by VARCHAR(50) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_dep_run_num (tenant_id, run_number),
    INDEX idx_dep_run_period (tenant_id, legal_entity_id, book_type, period_year, period_month, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_depreciation_entries (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    run_id BIGINT NOT NULL,
    asset_id BIGINT NOT NULL,
    asset_class VARCHAR(100) NOT NULL,
    opening_nbv DECIMAL(19,2) NOT NULL,
    depreciation_amount DECIMAL(19,2) NOT NULL,
    accumulated_depreciation DECIMAL(19,2) NOT NULL,
    closing_nbv DECIMAL(19,2) NOT NULL,
    period_year INT NOT NULL,
    period_month INT NOT NULL,
    is_reversed TINYINT(1) NOT NULL DEFAULT 0,
    INDEX idx_dep_ent_run (run_id),
    INDEX idx_dep_ent_asset (tenant_id, asset_id, period_year, period_month),
    CONSTRAINT fk_dep_ent_run FOREIGN KEY (run_id) REFERENCES fin_depreciation_runs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_book_value_adjustments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    asset_id BIGINT NOT NULL,
    adjustment_type VARCHAR(40) NOT NULL, -- IMPAIRMENT, USEFUL_LIFE_CHANGE, ADDITIONAL_CAPITALISATION
    effective_date DATE NOT NULL,
    amount_delta DECIMAL(19,2) DEFAULT 0.00,
    new_useful_life_months INT DEFAULT NULL,
    reason VARCHAR(500) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDING_APPROVAL',
    requested_by VARCHAR(50) NOT NULL,
    approved_by VARCHAR(50) DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_bv_adj_asset (tenant_id, asset_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_leases (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    lease_number VARCHAR(50) NOT NULL,
    legal_entity_id BIGINT DEFAULT NULL,
    cost_centre_id BIGINT DEFAULT NULL,
    lessor_id BIGINT DEFAULT NULL,
    lessor_name VARCHAR(200) NOT NULL,
    asset_summary VARCHAR(255) NOT NULL,
    asset_category VARCHAR(100) DEFAULT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    monthly_rent DECIMAL(19,2) NOT NULL,
    escalation_pct DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    security_deposit DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    discount_rate_pct DECIMAL(5,2) NOT NULL DEFAULT 8.50,
    at_end_option VARCHAR(60) NOT NULL DEFAULT 'Renew',
    lease_liability DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
    owner_id VARCHAR(50) DEFAULT NULL,
    notes VARCHAR(1000) DEFAULT NULL,
    documents_json JSON DEFAULT NULL,
    parent_lease_id BIGINT DEFAULT NULL,
    buyout_purchase_id BIGINT DEFAULT NULL,
    created_by VARCHAR(50) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_fin_lease_num (tenant_id, lease_number),
    INDEX idx_fin_lease_list (tenant_id, status, end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_lease_assets (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    lease_id BIGINT NOT NULL,
    asset_id BIGINT NOT NULL,
    UNIQUE KEY uk_lease_asset (lease_id, asset_id),
    CONSTRAINT fk_la_lease FOREIGN KEY (lease_id) REFERENCES fin_leases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_lease_payments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    lease_id BIGINT NOT NULL,
    period_no INT NOT NULL,
    due_date DATE NOT NULL,
    amount DECIMAL(19,2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'DUE', -- DUE, PAID, OVERDUE
    paid_date DATE DEFAULT NULL,
    payment_reference VARCHAR(100) DEFAULT NULL,
    INDEX idx_lp_lease (lease_id, due_date),
    CONSTRAINT fk_lp_lease FOREIGN KEY (lease_id) REFERENCES fin_leases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_lease_events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    lease_id BIGINT NOT NULL,
    event_type VARCHAR(40) NOT NULL, -- EXPIRING, ESCALATION, PURCHASE_OPTION, PAYMENT_DUE
    event_date DATE NOT NULL,
    title VARCHAR(200) NOT NULL,
    subtitle VARCHAR(255) DEFAULT NULL,
    highlight_value VARCHAR(50) DEFAULT NULL,
    acknowledged TINYINT(1) NOT NULL DEFAULT 0,
    INDEX idx_le_evt_date (tenant_id, event_date),
    CONSTRAINT fk_le_evt_lease FOREIGN KEY (lease_id) REFERENCES fin_leases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_disposals (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    disposal_number VARCHAR(50) NOT NULL,
    legal_entity_id BIGINT DEFAULT NULL,
    disposal_type VARCHAR(50) NOT NULL,
    reason VARCHAR(500) NOT NULL,
    buyer_name VARCHAR(200) DEFAULT NULL,
    sale_document_url VARCHAR(500) DEFAULT NULL,
    police_report_url VARCHAR(500) DEFAULT NULL,
    raised_by_id VARCHAR(50) NOT NULL,
    raised_by_name VARCHAR(150) DEFAULT NULL,
    request_date DATE NOT NULL,
    disposal_date DATE DEFAULT NULL,
    total_cost DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    total_accum_dep DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    total_nbv DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    total_sale_proceeds DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    total_gain_loss DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(40) NOT NULL DEFAULT 'DRAFT',
    wipe_completed TINYINT(1) NOT NULL DEFAULT 0,
    asset_status_updated TINYINT(1) NOT NULL DEFAULT 0,
    writeoff_posted TINYINT(1) NOT NULL DEFAULT 0,
    closed_at DATETIME DEFAULT NULL,
    closed_by VARCHAR(50) DEFAULT NULL,
    reversal_reason VARCHAR(500) DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uk_fin_dsp_num (tenant_id, disposal_number),
    INDEX idx_fin_dsp_list (tenant_id, status, request_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_disposal_lines (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    disposal_id BIGINT NOT NULL,
    asset_id BIGINT NOT NULL,
    asset_name_snapshot VARCHAR(255) NOT NULL,
    serial_or_tag_snapshot VARCHAR(100) DEFAULT NULL,
    is_it_asset TINYINT(1) NOT NULL DEFAULT 1,
    acquisition_cost DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    accumulated_depreciation DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    book_value DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    planned_sale_value DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    actual_sale_value DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    gain_loss DECIMAL(19,2) NOT NULL DEFAULT 0.00,
    INDEX idx_dsp_line_dsp (disposal_id),
    INDEX idx_dsp_line_asset (tenant_id, asset_id),
    CONSTRAINT fk_dsp_line_dsp FOREIGN KEY (disposal_id) REFERENCES fin_disposals(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fin_wipe_certificates (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id VARCHAR(100) NOT NULL,
    disposal_id BIGINT NOT NULL,
    disposal_line_id BIGINT NOT NULL,
    asset_id BIGINT NOT NULL,
    certificate_number VARCHAR(100) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_url VARCHAR(500) NOT NULL,
    certified_by VARCHAR(150) NOT NULL,
    certified_date DATE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_wipe_dsp (disposal_id),
    CONSTRAINT fk_wipe_line FOREIGN KEY (disposal_line_id) REFERENCES fin_disposal_lines(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. Seed Default Legal Entity, Settings, Cost Centres, Rules for existing tenants
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO fin_legal_entities (tenant_id, code, name, state_code, state_name, fy_start_month, is_default, active)
VALUES
('rohan-local-dev', 'ORION-IN', 'Orion Technologies Pvt Ltd', '29', 'Karnataka', 4, 1, 1),
('scaloz', 'SCALOZ-IN', 'Scaloz Enterprise Pvt Ltd', '29', 'Karnataka', 4, 1, 1);

INSERT IGNORE INTO fin_procurement_settings (tenant_id, updated_by)
VALUES
('rohan-local-dev', 'SYSTEM'),
('scaloz', 'SYSTEM');

INSERT IGNORE INTO fin_cost_centres (tenant_id, code, name, department, budget_owner_id, budget_owner_name, active)
VALUES
('rohan-local-dev', 'CC-ENG', 'Engineering & Cloud', 'Engineering', 'rohan_EMP001', 'Rohan Admin', 1),
('rohan-local-dev', 'CC-OPS', 'Workplace & Facilities', 'Operations', 'EMP-1005', 'Vikram Rao', 1),
('rohan-local-dev', 'CC-IT', 'IT Infrastructure', 'IT Support', 'rohan_EMP001', 'Rohan Admin', 1),
('scaloz', 'CC-ENG', 'Engineering & Cloud', 'Engineering', 'EMP-1001', 'Rohan Sharma', 1),
('scaloz', 'CC-OPS', 'Workplace & Facilities', 'Operations', 'EMP-1005', 'Vikram Malhotra', 1);

INSERT IGNORE INTO fin_approval_rules (tenant_id, document_type, rule_name, step_order, min_amount, approver_type, approver_value, sla_hours, active)
VALUES
('rohan-local-dev', 'PURCHASE', 'Reporting Manager Approval', 1, 0.00, 'REPORTING_MANAGER', NULL, 48, 1),
('rohan-local-dev', 'PURCHASE', 'Budget Owner Approval', 2, 50000.00, 'COST_CENTRE_OWNER', NULL, 48, 1),
('rohan-local-dev', 'PURCHASE', 'Finance Controller Approval', 3, 500000.00, 'ROLE', 'FINANCE_CONTROLLER', 72, 1),
('rohan-local-dev', 'SUPPLIER', 'Finance Onboarding Approval', 1, 0.00, 'ROLE', 'FINANCE_AP', 48, 1),
('rohan-local-dev', 'LEASE', 'Manager Review', 1, 0.00, 'REPORTING_MANAGER', NULL, 48, 1),
('rohan-local-dev', 'LEASE', 'Finance Controller Approval', 2, 0.00, 'ROLE', 'FINANCE_CONTROLLER', 48, 1),
('rohan-local-dev', 'DEPRECIATION_ADJ', 'Finance Controller Approval', 1, 0.00, 'ROLE', 'FINANCE_CONTROLLER', 48, 1),
('rohan-local-dev', 'DISPOSAL', 'Manager Approval', 1, 0.00, 'REPORTING_MANAGER', NULL, 48, 1),
('rohan-local-dev', 'DISPOSAL', 'Finance Approval', 2, 0.00, 'ROLE', 'FINANCE_CONTROLLER', 48, 1),
('scaloz', 'PURCHASE', 'Reporting Manager Approval', 1, 0.00, 'REPORTING_MANAGER', NULL, 48, 1),
('scaloz', 'PURCHASE', 'Budget Owner Approval', 2, 50000.00, 'COST_CENTRE_OWNER', NULL, 48, 1),
('scaloz', 'PURCHASE', 'Finance Controller Approval', 3, 500000.00, 'ROLE', 'FINANCE_CONTROLLER', 72, 1),
('scaloz', 'SUPPLIER', 'Finance Onboarding Approval', 1, 0.00, 'ROLE', 'FINANCE_AP', 48, 1),
('scaloz', 'LEASE', 'Manager Review', 1, 0.00, 'REPORTING_MANAGER', NULL, 48, 1),
('scaloz', 'LEASE', 'Finance Controller Approval', 2, 0.00, 'ROLE', 'FINANCE_CONTROLLER', 48, 1),
('scaloz', 'DEPRECIATION_ADJ', 'Finance Controller Approval', 1, 0.00, 'ROLE', 'FINANCE_CONTROLLER', 48, 1),
('scaloz', 'DISPOSAL', 'Manager Approval', 1, 0.00, 'REPORTING_MANAGER', NULL, 48, 1),
('scaloz', 'DISPOSAL', 'Finance Approval', 2, 0.00, 'ROLE', 'FINANCE_CONTROLLER', 48, 1);

DROP PROCEDURE IF EXISTS sp_add_col_if_missing;
DROP PROCEDURE IF EXISTS sp_add_idx_if_missing;
