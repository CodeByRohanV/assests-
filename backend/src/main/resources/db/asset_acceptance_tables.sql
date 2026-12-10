-- Reference DDL for Asset Acceptance Form tables in scaloz_assets.
-- Do NOT execute manually in local dev if hibernate ddl-auto=update is active;
-- provided for staging/production review.

CREATE TABLE IF NOT EXISTS asset_acceptance_terms_templates (
    id BIGINT NOT NULL AUTO_INCREMENT,
    tenant_id VARCHAR(100) NOT NULL,
    version INT NOT NULL,
    title VARCHAR(255) NOT NULL,
    terms_json LONGTEXT NOT NULL,
    company_legal_name VARCHAR(255) NOT NULL,
    company_address VARCHAR(500) NULL,
    company_email VARCHAR(255) NULL,
    logo_url VARCHAR(500) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    is_test_data TINYINT(1) NOT NULL DEFAULT 0,
    created_by VARCHAR(100) NULL,
    created_at DATETIME NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_acceptance_template_tenant_ver (tenant_id, version),
    INDEX idx_acceptance_template_tenant_active (tenant_id, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS asset_acceptance_records (
    id BIGINT NOT NULL AUTO_INCREMENT,
    tenant_id VARCHAR(100) NOT NULL,
    allocation_id BIGINT NOT NULL,
    asset_id BIGINT NOT NULL,
    employee_id VARCHAR(50) NOT NULL,
    employee_name VARCHAR(200) NULL,
    template_id BIGINT NOT NULL,
    terms_version INT NOT NULL,
    terms_text_snapshot LONGTEXT NOT NULL,
    company_legal_name_snapshot VARCHAR(255) NOT NULL,
    asset_snapshot_json LONGTEXT NOT NULL,
    typed_signature VARCHAR(255) NOT NULL,
    signature_name_verified TINYINT(1) NOT NULL DEFAULT 0,
    accepted_checkbox TINYINT(1) NOT NULL DEFAULT 1,
    accepted_at DATETIME NOT NULL,
    ip_address VARCHAR(100) NULL,
    user_agent VARCHAR(500) NULL,
    pdf_s3_key VARCHAR(500) NULL,
    acceptance_method VARCHAR(30) NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_acceptance_record_allocation (allocation_id),
    INDEX idx_acceptance_record_tenant_emp (tenant_id, employee_id),
    INDEX idx_acceptance_record_tenant_accepted (tenant_id, accepted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
