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
INSERT INTO asset_categories (id, name, code, sort_order, parent_category_id, active, depreciation_method, useful_life_months, salvage_value) VALUES
(1, 'Hardware', 'HDW', 1, NULL, TRUE, 'STRAIGHT_LINE', 36, 5000.0),
(2, 'Software Licenses', 'SFT', 2, NULL, TRUE, 'NONE', 12, 0.0),
(3, 'Peripherals', 'PER', 3, NULL, TRUE, 'STRAIGHT_LINE', 24, 500.0),
(4, 'Office Furniture', 'FUR', 4, NULL, TRUE, 'STRAIGHT_LINE', 60, 2000.0),
(5, 'Laptops', 'LAP', 1, 1, TRUE, 'STRAIGHT_LINE', 36, 10000.0),
(6, 'Desktops', 'DSK', 2, 1, TRUE, 'STRAIGHT_LINE', 48, 8000.0),
(7, 'Monitors', 'MON', 3, 1, TRUE, 'STRAIGHT_LINE', 36, 2000.0),
(8, 'Keyboards & Mice', 'KBM', 1, 3, TRUE, 'STRAIGHT_LINE', 24, 300.0),
(9, 'Ergonomic Chairs', 'ECH', 1, 4, TRUE, 'STRAIGHT_LINE', 60, 1500.0),
(10, 'Cloud Infrastructure', 'CLD', 5, NULL, TRUE, 'NONE', 12, 0.0),
(11, 'Network Devices', 'NET', 6, NULL, TRUE, 'STRAIGHT_LINE', 36, 1000.0),
(12, 'Mobile Devices', 'MOB', 7, NULL, TRUE, 'STRAIGHT_LINE', 24, 2000.0),
(13, 'Facilities & Tools', 'FAC', 8, NULL, TRUE, 'STRAIGHT_LINE', 60, 5000.0),
(14, 'Vehicles', 'VEH', 9, NULL, TRUE, 'STRAIGHT_LINE', 84, 50000.0),
(15, 'Cloud Compute / VMs', 'CVM', 1, 10, TRUE, 'NONE', 12, 0.0),
(16, 'Cloud Storage / Databases', 'CDB', 2, 10, TRUE, 'NONE', 12, 0.0),
(17, 'Routers & Gateways', 'RTG', 1, 11, TRUE, 'STRAIGHT_LINE', 48, 1000.0),
(18, 'Network Switches', 'NSW', 2, 11, TRUE, 'STRAIGHT_LINE', 48, 1500.0),
(19, 'Access Points', 'NAP', 3, 11, TRUE, 'STRAIGHT_LINE', 36, 500.0),
(20, 'Smartphones', 'MSP', 1, 12, TRUE, 'STRAIGHT_LINE', 24, 3000.0),
(21, 'Tablets & iPads', 'MIP', 2, 12, TRUE, 'STRAIGHT_LINE', 36, 4000.0),
(22, 'Power / UPS Systems', 'UPS', 1, 13, TRUE, 'STRAIGHT_LINE', 60, 2000.0),
(23, 'Projectors & AV', 'AVP', 2, 13, TRUE, 'STRAIGHT_LINE', 48, 3000.0),
(24, 'Company Fleet Cars', 'CAR', 1, 14, TRUE, 'STRAIGHT_LINE', 84, 50000.0),
(35, 'SaaS & Cloud Subscriptions', 'SAS', 1, 2, TRUE, 'NONE', 12, 0.0),
(36, 'Productivity & Office Suites', 'OFF', 2, 2, TRUE, 'NONE', 12, 0.0),
(37, 'Developer Tools & IDEs', 'DEV', 3, 2, TRUE, 'NONE', 12, 0.0),
(38, 'Security & Antivirus', 'SEC', 4, 2, TRUE, 'NONE', 12, 0.0),
(39, 'Operating Systems', 'OPS', 5, 2, TRUE, 'NONE', 12, 0.0),
(40, 'Design & Multimedia', 'DSN', 6, 2, TRUE, 'NONE', 12, 0.0)
ON DUPLICATE KEY UPDATE name=VALUES(name), code=VALUES(code), sort_order=VALUES(sort_order);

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
]'),
(4, 'Desktops', '[
  {"name": "Processor", "type": "text", "placeholder": "e.g., Intel Core i9-13900 / AMD Ryzen 9"},
  {"name": "RAM", "type": "text", "placeholder": "e.g., 32GB / 64GB DDR5"},
  {"name": "Storage", "type": "text", "placeholder": "e.g., 1TB NVMe SSD + 2TB HDD"},
  {"name": "Graphics Card", "type": "text", "placeholder": "e.g., NVIDIA RTX 4080 16GB"},
  {"name": "Operating System", "type": "text", "placeholder": "e.g., Windows 11 Enterprise / Ubuntu 22.04"}
]'),
(5, 'Keyboards & Mice', '[
  {"name": "Connectivity", "type": "text", "placeholder": "e.g., Bluetooth / Wireless 2.4GHz / USB-C"},
  {"name": "Form Factor", "type": "text", "placeholder": "e.g., Full Size / Tenkeyless / Ergonomic"},
  {"name": "Battery Type", "type": "text", "placeholder": "e.g., Rechargeable Li-Ion / AA Batteries"}
]'),
(6, 'Ergonomic Chairs', '[
  {"name": "Material", "type": "text", "placeholder": "e.g., Breathable Mesh / Leather"},
  {"name": "Adjustable Lumbar", "type": "text", "placeholder": "e.g., Yes / 4D Adjustable"},
  {"name": "Weight Capacity", "type": "text", "placeholder": "e.g., 150 kg"}
]'),
(7, 'Cloud Infrastructure', '[
  {"name": "Cloud Provider", "type": "text", "placeholder": "e.g., AWS / Azure / Google Cloud"},
  {"name": "Region", "type": "text", "placeholder": "e.g., ap-south-1 / us-east-1"},
  {"name": "Instance Type / Tier", "type": "text", "placeholder": "e.g., t3.2xlarge / Standard_D4s_v5"},
  {"name": "Account ID / Subscription", "type": "text", "placeholder": "e.g., AWS Account ID: 1234-5678-9012"}
]'),
(8, 'Cloud Compute / VMs', '[
  {"name": "Cloud Provider", "type": "text", "placeholder": "e.g., AWS EC2 / Azure VM"},
  {"name": "vCPU Count", "type": "number", "placeholder": "e.g., 8"},
  {"name": "RAM (GB)", "type": "number", "placeholder": "e.g., 32"},
  {"name": "Public IP / DNS", "type": "text", "placeholder": "e.g., 13.233.10.45"}
]'),
(9, 'Network Devices', '[
  {"name": "Port Count", "type": "number", "placeholder": "e.g., 24 / 48"},
  {"name": "Throughput / Speed", "type": "text", "placeholder": "e.g., 10 Gbps / 1 Gbps PoE+"},
  {"name": "Management IP", "type": "text", "placeholder": "e.g., 192.168.1.1"},
  {"name": "Firmware Version", "type": "text", "placeholder": "e.g., v15.2.4 Enterprise"}
]'),
(10, 'Routers & Gateways', '[
  {"name": "WAN Interface", "type": "text", "placeholder": "e.g., Dual SFP+ / 10G Gigabit WAN"},
  {"name": "VPN Support", "type": "text", "placeholder": "e.g., IPsec / WireGuard / OpenVPN"},
  {"name": "Firmware Version", "type": "text", "placeholder": "e.g., v4.5.1"}
]'),
(11, 'Mobile Devices', '[
  {"name": "Screen Size", "type": "text", "placeholder": "e.g., 6.7 inch OLED"},
  {"name": "Storage Capacity", "type": "text", "placeholder": "e.g., 256GB / 512GB"},
  {"name": "IMEI Number", "type": "text", "placeholder": "e.g., 356938035643809"},
  {"name": "OS / Platform", "type": "text", "placeholder": "e.g., iOS 17 / Android 14"}
]'),
(12, 'Smartphones', '[
  {"name": "Storage Capacity", "type": "text", "placeholder": "e.g., 256GB"},
  {"name": "IMEI Number", "type": "text", "placeholder": "e.g., 356938035643809"},
  {"name": "SIM Type", "type": "text", "placeholder": "e.g., Dual eSIM / Physical Nano SIM"}
]'),
(13, 'Tablets & iPads', '[
  {"name": "Screen Size", "type": "text", "placeholder": "e.g., 11 inch Liquid Retina"},
  {"name": "Storage Capacity", "type": "text", "placeholder": "e.g., 128GB / 256GB"},
  {"name": "Connectivity", "type": "text", "placeholder": "e.g., Wi-Fi + Cellular 5G"}
]'),
(14, 'Facilities & Tools', '[
  {"name": "Power Rating / Capacity", "type": "text", "placeholder": "e.g., 10 kVA / 2000W"},
  {"name": "Maintenance Frequency", "type": "text", "placeholder": "e.g., Quarterly / Semi-Annual"},
  {"name": "Room / Floor Location", "type": "text", "placeholder": "e.g., Server Room 2B / 3rd Floor East"}
]'),
(15, 'Vehicles', '[
  {"name": "License Plate Number", "type": "text", "placeholder": "e.g., KA-01-MJ-5021"},
  {"name": "Fuel / Engine Type", "type": "text", "placeholder": "e.g., Electric EV / Hybrid / Diesel"},
  {"name": "Odometer (KM)", "type": "number", "placeholder": "e.g., 14500"},
  {"name": "Insurance Expiry Date", "type": "date", "placeholder": "YYYY-MM-DD"}
]'),
(16, 'Company Fleet Cars', '[
  {"name": "License Plate Number", "type": "text", "placeholder": "e.g., KA-05-EV-1234"},
  {"name": "Battery / Fuel Capacity", "type": "text", "placeholder": "e.g., 60 kWh / 45 Liters"},
  {"name": "Seating Capacity", "type": "number", "placeholder": "e.g., 5"}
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
