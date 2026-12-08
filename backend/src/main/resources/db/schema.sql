-- =============================================================================
-- SCALOZ ENTERPRISE ASSET INVENTORY MANAGEMENT - DATABASE SCHEMA DDL
-- Compatible with MySQL 8.0+ / MariaDB 10.5+
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- -----------------------------------------------------------------------------
-- Table: employee_portal (Employee directory for asset assignments & custodians)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS employee_portal (
    employee_id VARCHAR(50) NOT NULL PRIMARY KEY,
    id BIGINT UNIQUE AUTO_INCREMENT,
    applicant_id VARCHAR(50),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100),
    email VARCHAR(150) NOT NULL,
    contact_no VARCHAR(50),
    personal_mail VARCHAR(150),
    department VARCHAR(100),
    role VARCHAR(50),
    work_location VARCHAR(100),
    assigned_manager_id VARCHAR(50),
    assigned_admin_id VARCHAR(50),
    assigned_hr_id VARCHAR(50),
    assigned_finance_id VARCHAR(50),
    reviewer_id VARCHAR(50),
    travel_admin VARCHAR(50),
    joining_date DATE,
    employee_type VARCHAR(50),
    probation_status VARCHAR(50),
    gender VARCHAR(20),
    designation VARCHAR(100),
    password VARCHAR(255),
    tax_regime VARCHAR(50),
    failed_attempts INT DEFAULT 0,
    account_locked BOOLEAN DEFAULT FALSE,
    must_change_password BOOLEAN DEFAULT TRUE,
    is_sub_admin BOOLEAN DEFAULT FALSE,
    active VARCHAR(20) DEFAULT 'yes',
    profile_pic TEXT,
    aadhar_no VARCHAR(50),
    pan_no VARCHAR(50),
    address TEXT,
    tenant_id VARCHAR(100),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_emp_tenant_id (tenant_id),
    INDEX idx_emp_assigned_manager_id (assigned_manager_id),
    INDEX idx_emp_department (department),
    INDEX idx_emp_role (role),
    INDEX idx_emp_email (email),
    INDEX idx_emp_work_location (work_location),
    INDEX idx_emp_active (active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_categories (Category & Sub-category taxonomy with depreciation)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_categories (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    code VARCHAR(50),
    sort_order INT DEFAULT 0,
    parent_category_id BIGINT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    depreciation_method VARCHAR(50) DEFAULT 'NONE',
    useful_life_months INT DEFAULT 0,
    salvage_value DOUBLE DEFAULT 0.0,
    deleted_at DATETIME DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_category_id) REFERENCES asset_categories(id) ON DELETE SET NULL,
    INDEX idx_cat_name (name),
    INDEX idx_cat_code (code),
    INDEX idx_cat_parent (parent_category_id),
    INDEX idx_cat_active (active),
    INDEX idx_cat_deleted (deleted_at),
    INDEX idx_cat_sort (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_category_schema (Dynamic field specifications per category)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_category_schema (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL UNIQUE,
    schema_definition JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_schema_cat_name (category_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_conditions (Dropdown master: STATUS, CONDITION, LOCATION, etc.)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_conditions (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    type VARCHAR(50) NOT NULL,
    value VARCHAR(50) NOT NULL,
    sort_order INT DEFAULT 0,
    mandatory BOOLEAN NOT NULL DEFAULT FALSE,
    show_in_inventory BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_cond_type (type),
    INDEX idx_cond_value (value),
    INDEX idx_cond_sort (sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_field_configs (Custom field configuration per category)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_field_configs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    category_id BIGINT,
    field_name VARCHAR(50) NOT NULL,
    field_type VARCHAR(50) NOT NULL,
    mandatory BOOLEAN NOT NULL DEFAULT FALSE,
    unique_field BOOLEAN NOT NULL DEFAULT FALSE,
    display_order INT DEFAULT 0,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    tenant_id VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES asset_categories(id) ON DELETE CASCADE,
    INDEX idx_field_cfg_cat (category_id),
    INDEX idx_field_cfg_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_master (Core physical and digital IT/Enterprise assets)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_master (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    asset_id VARCHAR(50) NOT NULL UNIQUE,
    asset_tag VARCHAR(50),
    serial_number VARCHAR(50),
    category_id BIGINT,
    sub_category_id BIGINT,
    status VARCHAR(50),
    condition_at_stock VARCHAR(50),
    price DOUBLE,
    location VARCHAR(50),
    assigned_to_employee_id VARCHAR(50),
    notes VARCHAR(1000),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    lifecycle_state VARCHAR(50) DEFAULT 'IN_INVENTORY',
    depreciation_method VARCHAR(50),
    useful_life_months INT,
    salvage_value DOUBLE,
    current_book_value DOUBLE,
    created_by VARCHAR(50),
    tenant_id VARCHAR(100),
    creation_mode VARCHAR(50) DEFAULT 'MANUAL',
    source_system VARCHAR(50),
    external_asset_id VARCHAR(50),
    dynamic_values JSON,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES asset_categories(id) ON DELETE SET NULL,
    FOREIGN KEY (sub_category_id) REFERENCES asset_categories(id) ON DELETE SET NULL,
    FOREIGN KEY (assigned_to_employee_id) REFERENCES employee_portal(employee_id) ON DELETE SET NULL,
    INDEX idx_asset_tag (asset_tag),
    INDEX idx_asset_serial (serial_number),
    INDEX idx_asset_status (status),
    INDEX idx_asset_tenant (tenant_id),
    INDEX idx_asset_lifecycle (lifecycle_state),
    INDEX idx_asset_emp (assigned_to_employee_id),
    INDEX idx_asset_location (location)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_allocations (Asset issuance, return, and employee acknowledgement)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_allocations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    allocation_id VARCHAR(50) NOT NULL UNIQUE,
    asset_id BIGINT NOT NULL,
    employee_id VARCHAR(50) NOT NULL,
    allocation_date DATE NOT NULL,
    expected_return_date DATE,
    condition_at_issue VARCHAR(50) NOT NULL,
    accessories_issued VARCHAR(50),
    issued_image LONGBLOB,
    approved_by VARCHAR(50),
    acknowledgement_status VARCHAR(50) DEFAULT 'PENDING',
    acknowledgement_timestamp DATETIME,
    return_date DATE,
    condition_at_return VARCHAR(50),
    return_image LONGBLOB,
    damage_notes TEXT,
    verified_by VARCHAR(50),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    tenant_id VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (asset_id) REFERENCES asset_master(id) ON DELETE CASCADE,
    FOREIGN KEY (employee_id) REFERENCES employee_portal(employee_id) ON DELETE CASCADE,
    INDEX idx_alloc_asset (asset_id),
    INDEX idx_alloc_emp (employee_id),
    INDEX idx_alloc_ack (acknowledgement_status),
    INDEX idx_alloc_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_maintenance (Service, repairs, preventive maintenance)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_maintenance (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    maintenance_id VARCHAR(50) NOT NULL UNIQUE,
    asset_id BIGINT NOT NULL,
    type VARCHAR(50),
    maintenance_type VARCHAR(50),
    description TEXT,
    scheduled_date DATE,
    completed_date DATE,
    status VARCHAR(50) DEFAULT 'SCHEDULED',
    cost DOUBLE,
    vendor VARCHAR(255),
    vendor_id BIGINT,
    performed_by VARCHAR(100),
    created_by VARCHAR(100),
    notes VARCHAR(1000),
    tenant_id VARCHAR(50),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_maint_asset (asset_id),
    INDEX idx_maint_status (status),
    INDEX idx_maint_date (scheduled_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_requests (Employee requests for assets, upgrades, returns)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    employee_id VARCHAR(50) NOT NULL,
    employee_name VARCHAR(150),
    request_type VARCHAR(50) NOT NULL,
    linked_asset_id BIGINT,
    category VARCHAR(100),
    priority VARCHAR(50) DEFAULT 'MEDIUM',
    reason VARCHAR(1000),
    status VARCHAR(50) DEFAULT 'PENDING',
    admin_notes VARCHAR(1000),
    tenant_id VARCHAR(50),
    requested_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_req_emp (employee_id),
    INDEX idx_req_status (status),
    INDEX idx_req_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_transfers (Inter-employee / Department asset transfers)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_transfers (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    asset_id BIGINT NOT NULL,
    from_employee_id VARCHAR(50) NOT NULL,
    to_employee_id VARCHAR(50) NOT NULL,
    transfer_date DATE,
    status VARCHAR(50) DEFAULT 'PENDING',
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (asset_id) REFERENCES asset_master(id) ON DELETE CASCADE,
    FOREIGN KEY (from_employee_id) REFERENCES employee_portal(employee_id),
    FOREIGN KEY (to_employee_id) REFERENCES employee_portal(employee_id),
    INDEX idx_trans_asset (asset_id),
    INDEX idx_trans_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_vendors (Hardware/Software vendors, suppliers, and service providers)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_vendors (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    vendor_id VARCHAR(50) NOT NULL UNIQUE,
    vendor_name VARCHAR(255) NOT NULL,
    contact_person VARCHAR(150),
    email VARCHAR(150),
    phone VARCHAR(50),
    tax_id VARCHAR(100),
    status VARCHAR(50) DEFAULT 'ACTIVE',
    address VARCHAR(1000),
    notes VARCHAR(1000),
    tenant_id VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_vendor_name (vendor_name),
    INDEX idx_vendor_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_purchase_orders (Procurement purchase orders)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_purchase_orders (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    po_number VARCHAR(100) NOT NULL UNIQUE,
    vendor_id BIGINT,
    requested_by_id VARCHAR(50),
    approved_by_id VARCHAR(50),
    order_date DATE,
    expected_delivery_date DATE,
    total_amount DOUBLE,
    status VARCHAR(50) DEFAULT 'PENDING',
    notes VARCHAR(1000),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (vendor_id) REFERENCES asset_vendors(id) ON DELETE SET NULL,
    INDEX idx_po_num (po_number),
    INDEX idx_po_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_purchase_order_items (Line items per purchase order)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_purchase_order_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    purchase_order_id BIGINT NOT NULL,
    category_id BIGINT NOT NULL,
    quantity_ordered INT NOT NULL,
    unit_price DOUBLE NOT NULL,
    quantity_received INT NOT NULL DEFAULT 0,
    description VARCHAR(255),
    total_price DOUBLE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (purchase_order_id) REFERENCES asset_purchase_orders(id) ON DELETE CASCADE,
    INDEX idx_poi_po (purchase_order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_goods_receipts (Goods Receipt Notes - GRN)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_goods_receipts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    purchase_order_id BIGINT NOT NULL,
    receipt_date DATE NOT NULL,
    invoice_reference VARCHAR(255),
    remarks VARCHAR(1000),
    status VARCHAR(50) DEFAULT 'PROCESSED',
    created_by VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (purchase_order_id) REFERENCES asset_purchase_orders(id) ON DELETE CASCADE,
    INDEX idx_grn_po (purchase_order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_goods_receipt_items (Line items received per GRN)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_goods_receipt_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    goods_receipt_id BIGINT NOT NULL,
    purchase_order_item_id BIGINT NOT NULL,
    received_quantity INT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (goods_receipt_id) REFERENCES asset_goods_receipts(id) ON DELETE CASCADE,
    FOREIGN KEY (purchase_order_item_id) REFERENCES asset_purchase_order_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_pending_registrations (Received items queued for Asset Tagging)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_pending_registrations (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    goods_receipt_id BIGINT NOT NULL,
    goods_receipt_item_id BIGINT NOT NULL,
    purchase_order_id BIGINT NOT NULL,
    purchase_order_item_id BIGINT NOT NULL,
    vendor_id BIGINT,
    category_id BIGINT,
    po_number VARCHAR(255),
    unit_price DOUBLE,
    purchase_date DATE,
    warranty_end_date DATE,
    status VARCHAR(50) DEFAULT 'PENDING',
    created_by VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_pend_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_contracts (Leases, AMCs, SLAs, Warranties, Licenses)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_contracts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    contract_name VARCHAR(255) NOT NULL,
    contract_number VARCHAR(100) NOT NULL UNIQUE,
    contract_type VARCHAR(50) NOT NULL,
    vendor_id BIGINT,
    purchase_order_id BIGINT,
    start_date DATE,
    end_date DATE,
    renewal_date DATE,
    cost DOUBLE,
    document_url VARCHAR(500),
    status VARCHAR(50) DEFAULT 'ACTIVE',
    notes VARCHAR(1000),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (vendor_id) REFERENCES asset_vendors(id) ON DELETE SET NULL,
    FOREIGN KEY (purchase_order_id) REFERENCES asset_purchase_orders(id) ON DELETE SET NULL,
    INDEX idx_contract_num (contract_number),
    INDEX idx_contract_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_contract_assignments (Mapping of assets to contracts)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_contract_assignments (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    asset_id BIGINT NOT NULL,
    contract_id BIGINT NOT NULL,
    relationship_type VARCHAR(50) NOT NULL,
    effective_from DATE,
    effective_to DATE,
    status VARCHAR(50) DEFAULT 'ACTIVE',
    assigned_by VARCHAR(50),
    notes VARCHAR(1000),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (asset_id) REFERENCES asset_master(id) ON DELETE CASCADE,
    FOREIGN KEY (contract_id) REFERENCES asset_contracts(id) ON DELETE CASCADE,
    INDEX idx_ca_asset (asset_id),
    INDEX idx_ca_contract (contract_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_warranty_claims (Warranty claims, RMAs, repairs under contract)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_warranty_claims (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    claim_number VARCHAR(100) NOT NULL UNIQUE,
    contract_id BIGINT NOT NULL,
    asset_id BIGINT NOT NULL,
    issue_description VARCHAR(1000) NOT NULL,
    claim_date DATE NOT NULL,
    resolution_date DATE,
    status VARCHAR(50) DEFAULT 'OPEN',
    cost_covered DOUBLE DEFAULT 0.0,
    vendor_rma_number VARCHAR(100),
    notes VARCHAR(1000),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (contract_id) REFERENCES asset_contracts(id) ON DELETE CASCADE,
    FOREIGN KEY (asset_id) REFERENCES asset_master(id) ON DELETE CASCADE,
    INDEX idx_claim_num (claim_number),
    INDEX idx_claim_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_audit_campaigns (Scheduled physical inventory audits)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_audit_campaigns (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    tenant_id BIGINT,
    audit_name VARCHAR(255) NOT NULL,
    audit_type VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'DRAFT',
    scope_department_id BIGINT,
    scope_location_id BIGINT,
    scope_category_id BIGINT,
    auditor_id VARCHAR(50),
    start_date DATE,
    due_date DATE,
    notes VARCHAR(1000),
    completion_percentage DOUBLE NOT NULL DEFAULT 0.0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_audit_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_audit_items (Items targeted for verification in an audit)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_audit_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    campaign_id BIGINT NOT NULL,
    asset_id BIGINT NOT NULL,
    verification_status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    expected_location VARCHAR(100),
    actual_location VARCHAR(100),
    expected_custodian VARCHAR(100),
    actual_custodian VARCHAR(100),
    verified_by VARCHAR(50),
    verification_date DATETIME,
    remarks VARCHAR(1000),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (campaign_id) REFERENCES asset_audit_campaigns(id) ON DELETE CASCADE,
    FOREIGN KEY (asset_id) REFERENCES asset_master(id) ON DELETE CASCADE,
    INDEX idx_aitem_campaign (campaign_id),
    INDEX idx_aitem_asset (asset_id),
    INDEX idx_aitem_status (verification_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_audit_logs (Specific lifecycle audit logs for assets)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    action_type VARCHAR(50) NOT NULL,
    asset_tag VARCHAR(50),
    asset_id BIGINT,
    user_id VARCHAR(50) NOT NULL,
    old_value TEXT,
    newValue TEXT,
    ip_address VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_aal_asset (asset_id),
    INDEX idx_aal_user (user_id),
    INDEX idx_aal_action (action_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: audit_logs (Enterprise system-wide audit event ledger)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    action_type VARCHAR(50) NOT NULL,
    module VARCHAR(100) NOT NULL,
    entity_name VARCHAR(100) NOT NULL,
    entity_id BIGINT,
    user_id VARCHAR(100),
    user_type VARCHAR(50),
    description TEXT,
    old_value TEXT,
    newValue TEXT,
    ip_address VARCHAR(45),
    user_agent VARCHAR(255),
    status VARCHAR(50) DEFAULT 'SUCCESS',
    error_message TEXT,
    reference_id VARCHAR(100),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_audit_module (module),
    INDEX idx_audit_user (user_id),
    INDEX idx_audit_action (action_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_requests (Workflow requests by employees, approved by managers & fulfilled by IT)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_requests (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    request_number VARCHAR(50) NOT NULL UNIQUE,
    employee_id VARCHAR(50) NOT NULL,
    employee_name VARCHAR(150),
    department VARCHAR(100),
    designation VARCHAR(100),
    work_location VARCHAR(100),
    reporting_manager_id VARCHAR(50),
    reporting_manager_name VARCHAR(150),
    request_type VARCHAR(50) NOT NULL,
    category VARCHAR(100) NOT NULL,
    reason VARCHAR(100) NOT NULL,
    required_by_date DATE,
    priority VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
    preferred_specifications JSON,
    business_justification TEXT,
    existing_asset_id BIGINT,
    attachment_url TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'SUBMITTED',
    manager_comments TEXT,
    rejection_reason TEXT,
    manager_action_date DATETIME,
    it_admin_notes TEXT,
    it_admin_action_date DATETIME,
    reserved_asset_id BIGINT,
    reserved_date DATETIME,
    reserved_by VARCHAR(50),
    fulfillment_target_date DATE,
    delivery_collection_details TEXT,
    allocated_asset_id BIGINT,
    allocation_id VARCHAR(50),
    allocated_date DATETIME,
    allocated_by VARCHAR(50),
    acknowledged_date DATETIME,
    tenant_id VARCHAR(100),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_req_emp (employee_id),
    INDEX idx_req_mgr (reporting_manager_id),
    INDEX idx_req_status (status),
    INDEX idx_req_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_request_audit (Complete timestamped audit trail of request actions)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_request_audit (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    request_id BIGINT NOT NULL,
    from_status VARCHAR(50),
    to_status VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    actor_id VARCHAR(50) NOT NULL,
    actor_name VARCHAR(150),
    actor_role VARCHAR(50),
    comments TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_req_audit_req_id (request_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- Table: asset_import_history (Audit history of asset imports)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS asset_import_history (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    batch_id VARCHAR(60) NOT NULL UNIQUE,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(30),
    file_size BIGINT,
    imported_by VARCHAR(100),
    imported_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total_rows INT DEFAULT 0,
    created_count INT DEFAULT 0,
    updated_count INT DEFAULT 0,
    skipped_count INT DEFAULT 0,
    failed_count INT DEFAULT 0,
    status VARCHAR(50) NOT NULL,
    tenant_id VARCHAR(100),
    summary_message VARCHAR(1000),
    options_json VARCHAR(2000),
    error_report_json LONGTEXT,
    created_asset_tags_json LONGTEXT,
    INDEX idx_import_batch_id (batch_id),
    INDEX idx_import_tenant_id (tenant_id),
    INDEX idx_import_date (imported_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
