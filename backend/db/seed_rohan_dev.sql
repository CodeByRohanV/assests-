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
