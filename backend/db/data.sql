-- =============================================================================
-- SCALOZ ENTERPRISE ASSET INVENTORY MANAGEMENT - SEED DATA SCRIPT
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- -----------------------------------------------------------------------------
-- Seed Employees (For assignment dropdowns and manager approvals)
-- -----------------------------------------------------------------------------
INSERT INTO employee_portal 
(employee_id, first_name, last_name, email, department, role, work_location, active, assigned_manager_id, tenant_id)
VALUES 
('EMP-1001', 'Rohan', 'Sharma', 'rohan.sharma@scaloz.com', 'Engineering', 'ADMIN', 'Bangalore Tech Hub', 'yes', 'EMP-1005', 'scaloz'),
('EMP-1002', 'Priya', 'Patel', 'priya.patel@scaloz.com', 'Human Resources', 'HR', 'Mumbai Office', 'yes', 'EMP-1005', 'scaloz'),
('EMP-1003', 'Aarav', 'Verma', 'aarav.verma@scaloz.com', 'Engineering', 'EMPLOYEE', 'Bangalore Tech Hub', 'yes', 'EMP-1001', 'scaloz'),
('EMP-1004', 'Sneha', 'Reddy', 'sneha.reddy@scaloz.com', 'IT Support', 'ADMIN', 'Hyderabad Branch', 'yes', 'EMP-1001', 'scaloz'),
('EMP-1005', 'Vikram', 'Malhotra', 'vikram.malhotra@scaloz.com', 'Operations', 'MANAGER', 'Delhi HQ', 'yes', NULL, 'scaloz')
ON DUPLICATE KEY UPDATE first_name=VALUES(first_name), email=VALUES(email);

-- -----------------------------------------------------------------------------
-- Seed Asset Categories & Sub-categories
-- -----------------------------------------------------------------------------
INSERT INTO asset_categories (id, name, parent_category_id, active, depreciation_method, useful_life_months, salvage_value) VALUES
(1, 'Hardware', NULL, TRUE, 'STRAIGHT_LINE', 36, 5000.0),
(2, 'Software Licenses', NULL, TRUE, 'NONE', 12, 0.0),
(3, 'Peripherals', NULL, TRUE, 'STRAIGHT_LINE', 24, 500.0),
(4, 'Office Furniture', NULL, TRUE, 'STRAIGHT_LINE', 60, 2000.0),
(5, 'Laptops', 1, TRUE, 'STRAIGHT_LINE', 36, 10000.0),
(6, 'Desktops', 1, TRUE, 'STRAIGHT_LINE', 48, 8000.0),
(7, 'Monitors', 1, TRUE, 'STRAIGHT_LINE', 36, 2000.0),
(8, 'Keyboards & Mice', 3, TRUE, 'STRAIGHT_LINE', 24, 300.0),
(9, 'Ergonomic Chairs', 4, TRUE, 'STRAIGHT_LINE', 60, 1500.0)
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- -----------------------------------------------------------------------------
-- Seed Asset Category Schemas (Dynamic attribute schemas)
-- -----------------------------------------------------------------------------
INSERT INTO asset_category_schema (id, category_name, schema_definition) VALUES
(1, 'Laptops', '[
  {"name": "Processor", "type": "text", "placeholder": "e.g., Apple M2 Pro / Intel Core i7-13700H"},
  {"name": "RAM", "type": "text", "placeholder": "e.g., 16GB / 32GB Unified Memory"},
  {"name": "Storage", "type": "text", "placeholder": "e.g., 512GB NVMe SSD"},
  {"name": "MAC Address", "type": "text", "placeholder": "e.g., 3A:8B:20:D4:56:01"},
  {"name": "Operating System", "type": "text", "placeholder": "e.g., macOS Sonoma / Windows 11 Pro"}
]'),
(2, 'Monitors', '[
  {"name": "Screen Size", "type": "number", "placeholder": "e.g., 27"},
  {"name": "Resolution", "type": "text", "placeholder": "e.g., 3840x2160 (4K UHD)"},
  {"name": "Panel Type", "type": "text", "placeholder": "e.g., IPS / OLED"},
  {"name": "Refresh Rate", "type": "text", "placeholder": "e.g., 60Hz / 144Hz"}
]'),
(3, 'Software Licenses', '[
  {"name": "License Key", "type": "text", "placeholder": "e.g., XXXX-YYYY-ZZZZ-WWWW"},
  {"name": "Max Seats", "type": "number", "placeholder": "e.g., 50"},
  {"name": "Subscription Type", "type": "text", "placeholder": "e.g., Annual Enterprise SaaS"}
]')
ON DUPLICATE KEY UPDATE schema_definition=VALUES(schema_definition);

-- -----------------------------------------------------------------------------
-- Seed Master Dropdown Options (STATUS, CONDITION, LOCATION, FIELD_TYPE, TEMPLATE_COLUMN)
-- -----------------------------------------------------------------------------
INSERT INTO asset_conditions (type, value, sort_order, mandatory, show_in_inventory) VALUES
-- Status options
('STATUS', 'AVAILABLE', 1, TRUE, TRUE),
('STATUS', 'ACTIVE', 2, TRUE, TRUE),
('STATUS', 'IN_USE', 3, TRUE, TRUE),
('STATUS', 'IN_STOCK', 4, TRUE, TRUE),
('STATUS', 'MAINTENANCE', 5, FALSE, TRUE),
('STATUS', 'UNDER_REPAIR', 6, FALSE, TRUE),
('STATUS', 'DISPOSED', 7, FALSE, TRUE),
('STATUS', 'RESERVED', 8, FALSE, TRUE),

-- Condition options
('CONDITION', 'EXCELLENT', 1, TRUE, TRUE),
('CONDITION', 'GOOD', 2, TRUE, TRUE),
('CONDITION', 'FAIR', 3, FALSE, TRUE),
('CONDITION', 'POOR', 4, FALSE, TRUE),
('CONDITION', 'DAMAGED', 5, FALSE, TRUE),

-- Location options
('LOCATION', 'Bangalore Tech Hub', 1, TRUE, TRUE),
('LOCATION', 'Mumbai Office', 2, TRUE, TRUE),
('LOCATION', 'Delhi HQ', 3, TRUE, TRUE),
('LOCATION', 'Hyderabad Branch', 4, TRUE, TRUE),
('LOCATION', 'Remote / Work from Home', 5, TRUE, TRUE),

-- Field Type options
('FIELD_TYPE', 'text', 1, TRUE, TRUE),
('FIELD_TYPE', 'number', 2, TRUE, TRUE),
('FIELD_TYPE', 'date', 3, TRUE, TRUE),
('FIELD_TYPE', 'select', 4, TRUE, TRUE),
('FIELD_TYPE', 'textarea', 5, FALSE, TRUE),

-- Template Column options
('TEMPLATE_COLUMN', 'assetTag', 1, TRUE, TRUE),
('TEMPLATE_COLUMN', 'serialNumber', 2, TRUE, TRUE),
('TEMPLATE_COLUMN', 'category', 3, TRUE, TRUE),
('TEMPLATE_COLUMN', 'status', 4, TRUE, TRUE),
('TEMPLATE_COLUMN', 'location', 5, TRUE, TRUE),
('TEMPLATE_COLUMN', 'price', 6, FALSE, TRUE)
ON DUPLICATE KEY UPDATE sort_order=VALUES(sort_order);

-- -----------------------------------------------------------------------------
-- Seed Asset Vendors
-- -----------------------------------------------------------------------------
INSERT INTO asset_vendors 
(id, vendor_id, vendor_name, contact_person, email, phone, tax_id, status, address, tenant_id)
VALUES 
(1, 'VEND-001', 'Dell Enterprise Direct', 'Karan Mehta', 'enterprise@dell-india.com', '+91 80 4123 4567', '29AAAAA0000A1Z5', 'ACTIVE', 'Divyasree Greens, Inner Ring Rd, Bangalore', 'scaloz'),
(2, 'VEND-002', 'Apple India Commercial', 'Ananya Sengupta', 'b2b@apple.in', '+91 22 6789 0123', '27BBBBB1111B2Z8', 'ACTIVE', 'BKC Tower 2, Bandra East, Mumbai', 'scaloz'),
(3, 'VEND-003', 'Lenovo Corporate Sales', 'Vikramaditya Roy', 'corporate@lenovo.in', '+91 11 2345 6789', '07CCCCC2222C3Z1', 'ACTIVE', 'Barakhamba Road, Connaught Place, New Delhi', 'scaloz'),
(4, 'VEND-004', 'Cisco Systems Networks', 'Siddharth Iyer', 'india-sales@cisco.com', '+91 80 4426 0000', '29DDDDD3333D4Z4', 'ACTIVE', 'Cessna Business Park, Kadubeesanahalli, Bangalore', 'scaloz'),
(5, 'VEND-005', 'Amazon Web Services India', 'Cloud Procurement', 'aws-procure@amazon.com', '+91 80 6787 0000', '29EEEEE4444E5Z7', 'ACTIVE', 'World Trade Center, Malleshwaram, Bangalore', 'scaloz')
ON DUPLICATE KEY UPDATE vendor_name=VALUES(vendor_name);

-- -----------------------------------------------------------------------------
-- Seed Asset Master Records
-- -----------------------------------------------------------------------------
INSERT INTO asset_master 
(id, asset_id, asset_tag, serial_number, category_id, sub_category_id, status, condition_at_stock, price, location, assigned_to_employee_id, notes, active, lifecycle_state, depreciation_method, useful_life_months, salvage_value, current_book_value, created_by, tenant_id, dynamic_values)
VALUES
(1, 'AST-2026-0001', 'TAG-LP-101', 'SN-MBP-98214', 1, 5, 'IN_USE', 'EXCELLENT', 185000.0, 'Bangalore Tech Hub', 'EMP-1001', 'MacBook Pro 16" M2 Pro issued to Tech Lead', TRUE, 'ALLOCATED', 'STRAIGHT_LINE', 36, 15000.0, 160000.0, 'ADMIN', 'scaloz', '{"RAM": "32GB Unified", "Processor": "Apple M2 Pro (12-core)", "Storage": "1TB SSD", "Operating System": "macOS Sonoma"}'),
(2, 'AST-2026-0002', 'TAG-LP-102', 'SN-DELL-55210', 1, 5, 'AVAILABLE', 'EXCELLENT', 125000.0, 'Bangalore Tech Hub', NULL, 'Dell Latitude 7440 Core i7 ready for deployment', TRUE, 'IN_INVENTORY', 'STRAIGHT_LINE', 36, 10000.0, 115000.0, 'ADMIN', 'scaloz', '{"RAM": "16GB DDR5", "Processor": "Intel Core i7-1365U", "Storage": "512GB NVMe SSD", "Operating System": "Windows 11 Pro"}'),
(3, 'AST-2026-0003', 'TAG-MN-201', 'SN-DELL-U2723QE', 1, 7, 'IN_USE', 'GOOD', 42000.0, 'Mumbai Office', 'EMP-1002', 'Dell Ultrasharp 27" 4K USB-C Monitor', TRUE, 'ALLOCATED', 'STRAIGHT_LINE', 36, 2000.0, 36000.0, 'ADMIN', 'scaloz', '{"Screen Size": 27, "Resolution": "3840x2160 (4K)", "Panel Type": "IPS Black"}'),
(4, 'AST-2026-0004', 'TAG-LP-103', 'SN-THINK-X1-44', 1, 5, 'MAINTENANCE', 'FAIR', 140000.0, 'Hyderabad Branch', NULL, 'Keyboard trackpad service ticket pending with Lenovo', TRUE, 'UNDER_MAINTENANCE', 'STRAIGHT_LINE', 36, 12000.0, 95000.0, 'ADMIN', 'scaloz', '{"RAM": "16GB", "Processor": "Intel Core i7-1260P", "Storage": "512GB SSD"}'),
(5, 'AST-2026-0005', 'TAG-SW-301', 'LIC-AWS-ENT-001', 2, NULL, 'ACTIVE', 'EXCELLENT', 500000.0, 'Bangalore Tech Hub', NULL, 'AWS Enterprise Cloud Architecture Support Tier', TRUE, 'IN_INVENTORY', 'NONE', 12, 0.0, 500000.0, 'ADMIN', 'scaloz', '{"Max Seats": 100, "Subscription Type": "Annual Prepaid"}')
ON DUPLICATE KEY UPDATE asset_tag=VALUES(asset_tag);

-- -----------------------------------------------------------------------------
-- Seed Asset Allocations
-- -----------------------------------------------------------------------------
INSERT INTO asset_allocations 
(id, allocation_id, asset_id, employee_id, allocation_date, expected_return_date, condition_at_issue, accessories_issued, approved_by, acknowledgement_status, active, tenant_id)
VALUES 
(1, 'ALC-2026-001', 1, 'EMP-1001', '2026-01-15', '2027-01-15', 'EXCELLENT', 'MagSafe Charger, USB-C Cable, Laptop Sleeve', 'ADMIN', 'ACCEPTED', TRUE, 'scaloz'),
(2, 'ALC-2026-002', 3, 'EMP-1002', '2026-02-01', '2027-02-01', 'GOOD', 'DisplayPort Cable, Power Cable', 'ADMIN', 'ACCEPTED', TRUE, 'scaloz')
ON DUPLICATE KEY UPDATE allocation_id=VALUES(allocation_id);

-- -----------------------------------------------------------------------------
-- Seed Asset Maintenance Records
-- -----------------------------------------------------------------------------
INSERT INTO asset_maintenance 
(id, maintenance_id, asset_id, type, maintenance_type, description, scheduled_date, status, cost, vendor, vendor_id, performed_by, created_by, notes, tenant_id)
VALUES 
(1, 'MNT-2026-001', 4, 'HARDWARE_REPAIR', 'HARDWARE_REPAIR', 'Trackpad responsiveness failure and replacement under warranty', '2026-03-10', 'IN_PROGRESS', 0.0, 'Lenovo Corporate Sales', 3, 'Lenovo Authorized Engineer', 'ADMIN', 'Covered under premier manufacturer warranty', 'scaloz')
ON DUPLICATE KEY UPDATE maintenance_id=VALUES(maintenance_id);

-- -----------------------------------------------------------------------------
-- Seed Asset Contracts & Warranties
-- -----------------------------------------------------------------------------
INSERT INTO asset_contracts 
(id, contract_name, contract_number, contract_type, vendor_id, start_date, end_date, renewal_date, cost, status, notes)
VALUES 
(1, 'AppleCare+ for Enterprise Fleet', 'CNT-APPL-2026-01', 'WARRANTY', 2, '2026-01-01', '2029-01-01', '2028-11-01', 120000.0, 'ACTIVE', '3-year 24/7 priority support and accidental damage cover for all Apple fleet'),
(2, 'Dell ProSupport Plus AMC', 'CNT-DELL-2026-02', 'AMC', 1, '2026-01-15', '2028-01-15', '2027-11-15', 85000.0, 'ACTIVE', 'Next-business-day on-site response for monitors and enterprise laptops')
ON DUPLICATE KEY UPDATE contract_name=VALUES(contract_name);

-- -----------------------------------------------------------------------------
-- Seed Asset Audit Campaign
-- -----------------------------------------------------------------------------
INSERT INTO asset_audit_campaigns 
(id, audit_name, audit_type, status, scope_location_id, auditor_id, start_date, due_date, completion_percentage, notes)
VALUES 
(1, 'Q1 2026 IT Asset Verification Campaign', 'FULL', 'IN_PROGRESS', 1, 'EMP-1004', '2026-03-01', '2026-03-31', 65.0, 'Routine quarterly verification of physical IT hardware across all branches')
ON DUPLICATE KEY UPDATE audit_name=VALUES(audit_name);

SET FOREIGN_KEY_CHECKS = 1;
-- Seed data for tenant: rohan-local-dev

INSERT IGNORE INTO tenant (id, tenant_id, tenant_name, admin_email, created_at, updated_at) 
VALUES (2, 'rohan-local-dev', 'Scaloz Local Dev', 'rohan.admin@scaloz.com', NOW(), NOW());

INSERT IGNORE INTO employee_portal (employee_id, first_name, last_name, email, role, department, work_location, active, tenant_id)
VALUES 
('rohan_EMP001', 'Rohan', 'Admin', 'rohan.admin@scaloz.com', 'ADMIN', 'Engineering', 'Bangalore Tech Hub', 'yes', 'rohan-local-dev'),
('EMP-1001-DEV', 'Rohan', 'Sharma', 'rohan.sharma.dev@scaloz.com', 'ADMIN', 'Engineering', 'Bangalore Tech Hub', 'yes', 'rohan-local-dev'),
('EMP-1002-DEV', 'Priya', 'Patel', 'priya.patel.dev@scaloz.com', 'HR', 'Human Resources', 'Mumbai Office', 'yes', 'rohan-local-dev'),
('EMP-1003-DEV', 'Aarav', 'Verma', 'aarav.verma.dev@scaloz.com', 'EMPLOYEE', 'Design', 'Bangalore Tech Hub', 'yes', 'rohan-local-dev');

INSERT IGNORE INTO asset_master 
(id, asset_id, asset_tag, serial_number, category_id, sub_category_id, status, condition_at_stock, price, location, assigned_to_employee_id, notes, active, lifecycle_state, depreciation_method, useful_life_months, salvage_value, current_book_value, created_by, tenant_id, creation_mode)
VALUES 
(11, 'AST-ROH-0001', 'TAG-LP-101', 'SN-MBP-98821', 1, 5, 'IN_USE', 'EXCELLENT', 185000.0, 'Bangalore Tech Hub', 'rohan_EMP001', 'MacBook Pro 16 M2 Pro issued to Tech Lead', 1, 'ALLOCATED', 'STRAIGHT_LINE', 36, 15000.0, 0.0, 'ADMIN', 'rohan-local-dev', 'MANUAL'),
(12, 'AST-ROH-0002', 'TAG-LP-102', 'SN-DELL-55210', 1, 5, 'AVAILABLE', 'EXCELLENT', 125000.0, 'Bangalore Tech Hub', NULL, 'Dell Latitude 7440 Core i7 ready for deployment', 1, 'IN_INVENTORY', 'STRAIGHT_LINE', 36, 10000.0, 0.0, 'ADMIN', 'rohan-local-dev', 'MANUAL'),
(13, 'AST-ROH-0003', 'TAG-MN-201', 'SN-DELL-U2723QE', 1, 7, 'IN_USE', 'GOOD', 42000.0, 'Mumbai Office', 'EMP-1002-DEV', 'Dell Ultrasharp 27 4K USB-C Monitor', 1, 'ALLOCATED', 'STRAIGHT_LINE', 36, 2000.0, 0.0, 'ADMIN', 'rohan-local-dev', 'MANUAL'),
(14, 'AST-ROH-0004', 'TAG-LP-103', 'SN-THINK-X1-44', 1, 5, 'MAINTENANCE', 'FAIR', 140000.0, 'Hyderabad Branch', NULL, 'Keyboard trackpad service ticket pending with Lenovo', 1, 'UNDER_MAINTENANCE', 'STRAIGHT_LINE', 36, 12000.0, 0.0, 'ADMIN', 'rohan-local-dev', 'MANUAL'),
(15, 'AST-ROH-0005', 'TAG-SW-301', 'LIC-AWS-ENT-001', 2, NULL, 'ACTIVE', 'EXCELLENT', 500000.0, 'Bangalore Tech Hub', NULL, 'AWS Enterprise Cloud Architecture Support Tier', 1, 'IN_INVENTORY', 'NONE', 12, 0.0, 0.0, 'ADMIN', 'rohan-local-dev', 'MANUAL');

INSERT IGNORE INTO asset_allocations 
(id, allocation_id, asset_id, employee_id, allocation_date, expected_return_date, condition_at_issue, accessories_issued, approved_by, acknowledgement_status, active, tenant_id)
VALUES 
(11, 'ALC-ROH-001', 11, 'rohan_EMP001', '2026-01-15', '2027-01-15', 'EXCELLENT', 'MagSafe Charger, USB-C Cable, Laptop Sleeve', 'ADMIN', 'ACCEPTED', 1, 'rohan-local-dev'),
(12, 'ALC-ROH-002', 13, 'EMP-1002-DEV', '2026-02-01', '2027-02-01', 'GOOD', 'DisplayPort Cable, Power Cable', 'ADMIN', 'ACCEPTED', 1, 'rohan-local-dev');

INSERT IGNORE INTO asset_maintenance 
(id, maintenance_id, asset_id, maintenance_type, scheduled_date, description, cost, status, performed_by, tenant_id)
VALUES 
(11, 'MNT-ROH-001', 14, 'CORRECTIVE', '2026-03-01', 'Keyboard trackpad replacement and thermal paste refresh', 8500.0, 'IN_PROGRESS', 'Lenovo Authorized Service', 'rohan-local-dev');

INSERT IGNORE INTO asset_requests 
(id, employee_id, employee_name, request_type, category, priority, reason, status, tenant_id)
VALUES 
(11, 'rohan_EMP001', 'Rohan Admin', 'NEW_ASSET', 'Laptops', 'HIGH', 'Need secondary high-spec machine for Docker microservices & AI build pipeline', 'PENDING', 'rohan-local-dev'),
(12, 'EMP-1003-DEV', 'Aarav Verma', 'UPGRADE', 'Monitors', 'MEDIUM', 'Requesting 4K external display for Figma and UI design work', 'APPROVED', 'rohan-local-dev');

INSERT IGNORE INTO asset_vendors 
(id, vendor_id, vendor_name, contact_person, email, phone, address, status, tenant_id)
VALUES 
(11, 'VND-ROH-001', 'Apple India Enterprise', 'Rajesh Nair', 'enterprise@apple.in', '+91 80 4000 1100', 'UB City, Bangalore', 'ACTIVE', 'rohan-local-dev'),
(12, 'VND-ROH-002', 'Dell Technologies Direct', 'Sunita Rao', 'sales@dell.co.in', '+91 80 2500 2200', 'Inner Ring Road, Bangalore', 'ACTIVE', 'rohan-local-dev');
