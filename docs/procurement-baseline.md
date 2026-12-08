# Procurement & Financials Baseline Documentation (Phase 0 Discovery)

## 1. Purpose & Scope
This document maps the existing **Procurement**, **Asset Register**, **Vendor**, **Permission/Audit**, **Approval/Workflow**, and **Cross-Module Integration** surfaces in the Scaloz Asset Inventory Portal before building the `procurement_v2` ("Procurement & Financials") upgrade.

**Runtime Stack Observed:**
- **Backend:** Java 17+ (compiled on JDK 19), Spring Boot `3.3.5`, Spring Data JPA / Hibernate 6, Spring Security (stateless JWT + dev fallback), ShedLock `5.13.0`, Apache POI `5.2.5`, MySQL 8 (`scaloz_assets` on port `3306`), API server on port `8084` (`backend/src/main/resources/application.yml`).
- **Frontend:** React `19.1.0`, React Router `7.6.3`, Bootstrap `5.3.8`, Axios `1.10.0`, Recharts `3.2.1`, React Icons `5.5.0`, running on port `3004` (`frontend/.env`) with dev proxy `/api -> http://localhost:8084` (`frontend/src/setupProxy.js`).
- **Feature Flag Pattern Already Used:** `categories_v2` via `features.categories_v2` in `backend/src/main/resources/application.yml` and `REACT_APP_CATEGORIES_V2` in `frontend/.env`.

---

## 2. Current Procurement Module

### 2.1 Database Tables (`backend/db/schema.sql` & live `scaloz_assets`)
| Table | Purpose | Key Columns & Constraints | Live Row Count |
|---|---|---|---|
| `asset_vendors` | Hardware/software vendors & service providers | `id` PK, `vendor_id` UNIQUE, `vendor_name`, `contact_person`, `email`, `phone`, `tax_id`, `status` (`ACTIVE`), `address`, `notes`, `tenant_id`, `created_at`, `updated_at` | 6 |
| `asset_purchase_orders` | Purchase orders | `id` PK, `po_number` UNIQUE, `vendor_id` FK -> `asset_vendors(id)` ON DELETE SET NULL, `requested_by_id`, `approved_by_id`, `order_date`, `expected_delivery_date`, `total_amount` (`DOUBLE`), `status` (`PENDING`), `notes`, `created_at`, `updated_at` | 2 |
| `asset_purchase_order_items` | Line items on a PO | `id` PK, `purchase_order_id` FK -> `asset_purchase_orders(id)` ON DELETE CASCADE, `category_id`, `quantity_ordered`, `unit_price` (`DOUBLE`), `quantity_received` (default `0`), `description`, `total_price` (`DOUBLE`), `created_at`, `updated_at` | 2 |
| `asset_goods_receipts` | Goods Receipt Notes (GRN) | `id` PK, `purchase_order_id` FK -> `asset_purchase_orders(id)` ON DELETE CASCADE, `receipt_date`, `invoice_reference`, `remarks`, `status` (`PROCESSED`), `created_by`, `created_at`, `updated_at` | 0 |
| `asset_goods_receipt_items` | Quantities received per GRN | `id` PK, `goods_receipt_id` FK -> `asset_goods_receipts(id)` ON DELETE CASCADE, `purchase_order_item_id` FK -> `asset_purchase_order_items(id)` ON DELETE CASCADE, `received_quantity` | 0 |
| `asset_pending_registrations` | 1-row-per-unit queue created on GRN for asset tagging | `id` PK, `goods_receipt_id`, `purchase_order_id`, `purchase_order_item_id`, `vendor_id`, `category_id`, `po_number`, `unit_price` (`DOUBLE`), `purchase_date`, `warranty_end_date`, `status` (`PENDING` / `REGISTERED`), `created_by` | 0 |
| `asset_contracts` | Warranties, AMCs, SLAs, Leases, Rentals, Purchase agreements | `id` PK, `contract_name`, `contract_number` UNIQUE, `contract_type`, `vendor_id` FK, `purchase_order_id` FK, `start_date`, `end_date`, `renewal_date`, `cost` (`DOUBLE`), `document_url`, `status` (`ACTIVE`), `notes` | 2 |
| `asset_contract_assignments` | Links assets to contracts | `id` PK, `asset_id` FK -> `asset_master(id)` ON DELETE CASCADE, `contract_id` FK -> `asset_contracts(id)` ON DELETE CASCADE, `relationship_type`, `effective_from`, `effective_to`, `status`, `assigned_by`, `assigned_date`, `notes` | 0 |
| `asset_warranty_claims` | Warranty claims/RMAs under contracts | `id` PK, `claim_number` UNIQUE, `contract_id` FK, `asset_id` FK, `issue_description`, `claim_date`, `resolution_date`, `status` (`OPEN`), `cost_covered`, `vendor_rma_number`, `notes` | 0 |

### 2.2 Backend APIs
| Controller | Base Path | Endpoints | Notes / Gaps |
|---|---|---|---|
| `AssetVendorController` | `/api/asset-vendors` | `GET /`, `POST /`, `PUT /{id}`, `DELETE /{id}` | Tenant-filtered (`X-Tenant-ID`, falls back to `"scaloz"`). Enforces `vendorName` regex `^[a-zA-Z\s]+$` (blocks digits/punctuation like `Pvt. Ltd.`, `&`). |
| `AssetPurchaseOrderController` | `/api/asset-purchase-orders` | `GET /`, `POST /`, `PUT /{id}/status`, `GET /{id}/items`, `POST /{poId}/items/{itemId}/receive` | No tenant scoping (`findAll()`). Generates `PO-<System.currentTimeMillis()>`. Uses `Double` for money. `receiveItem` only increments `receivedQuantity` without creating GRN or assets. |
| `ProcurementWorkflowController` | `/api/procurement` | `POST /goods-receipts`, `GET /pending-registrations`, `POST /pending-registrations/{id}/complete`, `POST /pending-registrations/bulk-complete` | Creates GRN, creates 1 `AssetPendingRegistration` per unit, updates PO status (`RECEIVED` / `PARTIALLY_RECEIVED`). On registration completion, creates `AssetMaster` with `AST-<millis>-<rand>` (bypasses `AST-%04d`) and auto-attaches contracts linked to the PO. |
| `AssetContractController` | `/api/asset-contracts` | `GET /`, `POST /`, `DELETE /{id}`, `GET /assignments/asset/{assetId}`, `POST /{id}/renew`, `GET /kpis` | No tenant scoping. Must remain intact and reachable when `procurement_v2` is enabled. |

### 2.3 Frontend Pages & Hooks
- **Sidebar entry:** `frontend/src/components/AssetLayout.js` (`{ id: 'procurement', path: '/procurement', label: 'Procurement', icon: FiShoppingBag }`).
- **Route:** `/procurement -> <AssetProcurementTab />` (`frontend/src/App.js`).
- **Sub-tabs in `AssetProcurementTab.js`:**
  1. `vendors` -> `AssetVendorsList.js` (uses `useVendors` hook `frontend/src/hooks/useVendors.js`)
  2. `purchase_orders` -> `AssetPurchaseOrdersList.js`
  3. `contracts` -> `AssetContractsList.js`
  4. `goods_receipts` -> `AssetGoodsReceiptsList.js`
  5. `pending_registrations` -> `AssetPendingRegistrationsList.js`

---

## 3. Asset Register Baseline

### 3.1 Tables & Schema Differences
- **Primary table:** `asset_master` (151 rows in live MySQL).
- **Dynamic attributes:** `asset_dynamic_values` (`@ElementCollection` EAGER map of `field_name -> field_value`), `asset_categories` (38 rows), `asset_field_configs`, `asset_category_schema`, `asset_conditions`, `asset_saved_views`, `asset_import_history`.
- **Important Live Schema Observation (`SHOW CREATE TABLE asset_master`):**
  The live MySQL `asset_master` table already contains several columns not yet mapped in `AssetMaster.java`:
  - `is_consumable TINYINT(1) DEFAULT 0`
  - `next_service_date DATE DEFAULT NULL`
  - `last_verified_date DATE DEFAULT NULL`
  - `legal_entity VARCHAR(100) DEFAULT 'Orion Technologies Pvt Ltd'`
  - `cost_centre VARCHAR(50) DEFAULT NULL`
  - `custodian_team VARCHAR(100) DEFAULT NULL`
  Additive migrations in Stage 1 must inspect `INFORMATION_SCHEMA` / handle existing columns cleanly (`ADD COLUMN IF NOT EXISTS` or guarded DDL) and keep all existing columns intact.

### 3.2 Statuses & Lifecycle State Machine
- **Fixed status constants (`AssetMaster.Constants`):** `IN_STOCK`, `ALLOCATED`, `DAMAGED`, `LOST`, `UNDER_REPAIR`.
- **Lifecycle enum (`AssetLifecycleState`):** `REQUESTED`, `PENDING_APPROVAL`, `APPROVED`, `IN_PROCUREMENT`, `RECEIVED`, `IN_INVENTORY`, `ALLOCATED`, `PENDING_ACCEPTANCE`, `ACCEPTED`, `IN_MAINTENANCE`, `UNDER_MAINTENANCE`, `IN_TRANSFER`, `RETURNED`, `IN_AUDIT`, `DISPOSED`, `ARCHIVED`, `IN_STOCK`, `INSTOCK`, `AVAILABLE`, `ASSIGNED`, `ASSET_RESERVED`, `RESERVED`.
- **Live DB values observed:**
  - `status`: `ACTIVE`, `ALLOCATED`, `AVAILABLE`, `IN_STOCK`, `IN_USE`, `MAINTENANCE`, `RESERVED`
  - `lifecycle_state`: `ALLOCATED`, `ASSET_RESERVED`, `IN_INVENTORY`, `IN_MAINTENANCE`, `PENDING_ACCEPTANCE`, `RETURNED`, `UNDER_MAINTENANCE`
- **State Machine (`AssetStateMachineService.java`):** Enforces allowed transitions and synchronizes `lifecycleState`, `active` (`false` for `DISPOSED`/`ARCHIVED`), `status`, and `dynamicValues["Status"]` / `dynamicValues["Asset Status"]`. Blocks `DISPOSED` if currently `ALLOCATED`, `ACCEPTED`, `PENDING_ACCEPTANCE`, or `IN_TRANSFER`.
- **Existing Disposal Endpoint:** `POST /api/assets/{id}/dispose?userId=...` (`AssetMasterController.java` -> transitions to `DISPOSED`, called from `AssetMaster.js` `submitDispose`). Must continue working untouched for direct asset register disposal / `procurement_v2 = false`.

### 3.3 Asset ID Generation
- **Canonical Asset ID Generator (`AssetMasterService.generateNextAssetId()`):**
  Queries `assetMasterRepository.findAllAssetIdsStartingWithAST()` (`WHERE a.assetId LIKE 'AST-%'`), parses integer suffixes after `"AST-"` (ignoring non-numeric suffixes like `AST-TAG-...`), and formats `String.format("AST-%04d", maxNum + 1)`.
  - Latest numeric ID in live DB: `AST-0034` (plus seeded/E2E IDs `AST-2026-0001`, `AST-ROH-0001`, `AST-TAG-E2E-*`).
- **Rule for V2:** Asset creation from Goods Receipt / Capitalisation MUST reuse `AssetMasterService` / `AST-%04d` generation rather than `ProcurementWorkflowController`'s legacy `"AST-" + System.currentTimeMillis() + "-" + random`.

### 3.4 Existing Depreciation Calculation
- `AssetMaster` stores `depreciationMethod`, `usefulLifeMonths`, `salvageValue` (falling back to `AssetCategory` defaults), plus `@Transient currentBookValue` (`asset_master.current_book_value` column exists in DB, though `@Transient` in `AssetMaster.java` computes on read).
- `AssetMasterService.calculateBookValue()` currently reads `dynamicValues.get("Price")` (note: ignores `asset.price` if absent from `dynamicValues`) and computes `STRAIGHT_LINE` or `DECLINING_BALANCE` from `createdAt` to `LocalDate.now()`.

---

## 4. Existing Vendor Data Baseline

Live rows in `scaloz_assets.asset_vendors`:
| `id` | `vendor_id` | `vendor_name` | `tax_id` | `status` | `tenant_id` |
|---|---|---|---|---|---|
| 2 | `VEND-002` | Apple India Commercial | `27BBBBB1111B2Z8` | `ACTIVE` | `scaloz` |
| 3 | `VEND-003` | Lenovo Corporate Sales | `07CCCCC2222C3Z1` | `ACTIVE` | `scaloz` |
| 4 | `VEND-004` | Cisco Systems Networks | `29DDDDD3333D4Z4` | `ACTIVE` | `scaloz` |
| 5 | `VEND-005` | Amazon Web Services India | `29EEEEE4444E5Z7` | `ACTIVE` | `scaloz` |
| 11 | `VND-ROH-001` | Apple India Enterprise | `NULL` | `ACTIVE` | `rohan-local-dev` |
| 12 | `VND-ROH-002` | Dell Technologies Direct | `NULL` | `ACTIVE` | `rohan-local-dev` |

Live rows in `scaloz_assets.asset_purchase_orders` & `asset_contracts`:
- POs (`rohan_EMP001`, tenant implicitly via vendor): `PO-2026-001` (`APPROVED`, ₹4,50,000, vendor 11, 3× MacBook Pro 16-inch M3 Max, 1 received), `PO-2026-002` (`DRAFT`, ₹1,80,000, vendor 12, 6× Dell UltraSharp 27-inch 4K Monitors, 0 received).
- Contracts: `CNT-APPL-2026-01` (`WARRANTY`, vendor 2, ₹1,20,000), `CNT-DELL-2026-02` (`AMC`, vendor NULL, ₹85,000).

**Design Note for Stage 1:** Extending `asset_vendors` additively (new nullable/defaulted columns: legal name, GSTIN, PAN, state, payment terms, documents, bank details, approval status, etc.) cleanly preserves all 6 existing vendor records and keeps `AssetVendorController`, `useVendors.js`, `AssetMaster.js`, `AssetMaintenanceTab.js`, `AssetImportService.java`, and `AssetContractsList.js` working without data migration or breaking foreign keys. Note that `AssetVendorController` / `AssetVendorsList` regex `^[a-zA-Z\s]+$` will need relaxation on V2 supplier creation/editing while keeping V1 behavior intact if desired.

---

## 5. Authentication, Tenant Isolation, Permissions & Audit Mechanisms

### 5.1 Authentication & Multi-Tenancy
- **SSO & JWT:** Frontend `SSOHandler.js` receives `?scaloz_token=` from Scaloz IAM (`REACT_APP_IAM_URL=http://localhost:3001`), stores token and decoded claims (`employeeId`, `employeeName`, `role`, `tenantId`, `isSubAdmin`) in `sessionStorage`. `api.js` injects `Authorization: Bearer <token>` and `X-Tenant-ID` / `tenant-id` (`utils/tenant.js` resolves subdomain, defaulting on `localhost` to `sessionStorage.tenantId || "rohan-local-dev"`).
- **Backend Filters (`SecurityConfig.java`):**
  1. `ApiKeyFilter`: validates Bearer JWT on `/api/external/**` (except exit-management).
  2. `JwtAuthenticationFilter`: validates HMAC-SHA256 JWT via `JwtTokenProvider` (`jwt.secret`, `jwt.issuer=scaloz-iam`), extracts `employeeId`, `role`, `isSubAdmin`, `tenant`/`tenantId`, and sets Spring `SecurityContext` (`ROLE_<ROLE>`, plus `ROLE_SUB_ADMIN`).
  3. **Dev/Standalone Fallback:** Missing token or `standalone-dev-token` populates `ROLE_ADMIN` (`"ADMIN"` / `"rohan_EMP001"`) and defaults tenant to `"scaloz"` if header missing.
  4. **Route Matcher:** Currently `/api/assets/**`, `/api/asset-vendors/**`, `/api/asset-purchase-orders/**`, `/api/procurement/**`, `/api/asset-contracts/**`, `/api/employees/**` are `.permitAll()` in `SecurityConfig` and all `@PreAuthorize("@assetSecurity.hasRole('ADMIN', 'IT_ADMIN')")` annotations are commented out (no `assetSecurity` bean exists).

### 5.2 Permissions Gap & Target Design
- Currently, fine-grained permission enforcement does **not** exist in the backend or frontend; `Employee` only has `role` (`ADMIN`, `MANAGER`, `HR`, `EMPLOYEE`) and `isSubAdmin`.
- Stage 1 will introduce method/endpoint authorization integrated with `SecurityContext` + `Employee` role/permission resolution (preserving `.permitAll()` compatibility for existing unmodified endpoints while enforcing new `procurement_v2` permissions server-side and hiding unauthorized actions in the UI).

### 5.3 Audit Mechanisms
Three audit layers exist in the codebase:
1. **`audit_logs` (`AuditService.java` + `@AuditLog`):** System-wide ledger (`action_type`, `module`, `entity_name`, `entity_id`, `user_id`, `user_type`, `description`, `old_value`, `new_value`, `ip_address`, `user_agent`, `status`, `error_message`, `reference_id`, `timestamp`). Uses `Propagation.REQUIRES_NEW` and a 5-second in-memory deduplication window. **Note:** `AuditService` deduplicates by `userId|actionType|module|entityId|referenceId` within 5 seconds—important when logging multiple rapid transitions or line changes on the same entity (use distinct `referenceId` or dedicated history when needed).
2. **`asset_audit_logs` (`AssetAuditService.java`):** Asset-specific log (`action_type`, `asset_tag`, `asset_id`, `user_id`, `old_value`, `new_value`, `ip_address`, `timestamp`), displayed in `AssetDetailModal` Timeline tab (`/api/assets/audit-logs`).
3. **Module-specific workflow trails:** `asset_request_audit` (`AssetRequestAudit`) and `work_order_history` (`WorkOrderHistory`).

---

## 6. Existing Approval & Workflow Mechanisms

1. **Employee Asset Requests (`AssetRequestService` & `AssetRequestController`):**
   - Hardcoded flow: `DRAFT -> SUBMITTED / PENDING_MANAGER_APPROVAL -> PENDING_IT_ADMIN_REVIEW -> APPROVED / AWAITING_PROCUREMENT -> ASSET_RESERVED -> ALLOCATED -> CLOSED` (or `REJECTED` / `CANCELLED`).
   - Enforces self-approval prevention (`managerId != employeeId`), mandatory rejection reason, manager lookup via `Employee.assignedManagerId`, and `NotificationService`.
2. **Maintenance Work Orders (`AssetMaintenanceServiceImpl`):**
   - Status transitions (`DRAFT -> SUBMITTED -> UNDER_REVIEW -> APPROVED -> SCHEDULED -> IN_PROGRESS -> ON_HOLD -> COMPLETED -> VERIFIED -> CLOSED`) with `WorkOrderHistory`.
3. **Reusable Approval Engine Assessment:**
   - **None exists.** Existing flows are hardcoded per entity. Stage 1 will build a reusable rule-driven approval engine (rules by document type/amount/category, step resolvers including `Employee.assignedManagerId`, cost-centre budget owner, role, or named user, SLA/reminders/escalation/delegation, and full audit history).

---

## 7. Cross-Module Consumers of Procurement Data

Every place Procurement, Vendor, Contract, or Depreciation data is read outside the Procurement tab:

### Backend Consumers
1. `AssetImportService.java`: Injects `AssetVendorRepository` (`findAll()`) to warn if imported `"Vendor"` values do not match `asset_vendors`; reads `"Purchase Date"`, `"Price"`, `"Warranty Duration"`.
2. `AssetMasterService.java`: Injects `AssetContractRepository` (`countUpcomingRenewals`) for `getEnhancedSummary()`; calculates transient `currentBookValue` from asset/category depreciation settings.
3. `SupportingEndpointsController.java`: Exposes `/api/v1/dashboard/kpis` backed by `AssetMasterService.getEnhancedSummary()`.
4. `ReportService.java` & `ReportController.java`:
   - `/api/v1/reports/depreciation/export` reads `AssetMaster.price` / `dynamicValues["Price"]`, `currentBookValue`, `usefulLifeMonths`, `"Purchase Date"`.
   - `/api/v1/reports/vendor-spend/export` aggregates spend by `dynamicValues["Vendor"]` / `"Vendor Name"`.
   - `/api/v1/reports/compliance/export` reads `"Vendor"` and warranty/license expiry dates.
5. `AssetCategoryController.java` & `AssetCategoryService.java`: Manage category-level depreciation defaults (`depreciation_method`, `useful_life_months`, `salvage_value`).

### Frontend Consumers
1. `AssetMaster.js`:
   - Calls `useVendors()` (`/api/asset-vendors`) for the Vendor `<Select>` in Add/Edit Asset and resolves vendor name by ID in the View Asset modal ("Financial & procurement details": Cost/price, Vendor, Purchase Order (PO), Invoice, Warranty, Purchase date).
   - Contains legacy `mockContracts` constant (lines 18–23, unused in render) and `submitDispose` (`POST /api/assets/{id}/dispose`).
2. `AssetDetailModal.js`:
   - Displays "Procurement Origin" (`sourceSystem`, `PO Number`, `Purchase Date`).
   - Fetches `/api/asset-contracts/assignments/asset/{id}` and `/api/assets/maintenance/claims/asset/{id}`.
3. `AssetMaintenanceTab.js`:
   - Calls `useVendors()` (`/api/asset-vendors`) to populate Vendor dropdowns in both Work Order and Maintenance Plan modals, and searches/displays `wo.vendor`.
4. `AssetDashboardNew.js`:
   - Computes `rentalCount`, `leaseCount`, and `calculatedTotalValue` from `allAssets`, and reads `dashboardKpis` (`/api/v1/dashboard/kpis` which includes `upcomingRenewals` from `asset_contracts`).
5. `AssetLayout.js` & `App.js`:
   - Sidebar item `procurement` -> `/procurement`.

---

## 8. Risks, Gaps & Stage 1 Prerequisites

| Risk / Gap | Impact | Mitigation |
|---|---|---|
| **Missing Reference Images** | Visual specification cites 4 attached reference images ("Purchases and Suppliers", "Depreciation and Book Value", "Leases", "Disposal Workflow"), which were not attached to the workspace/prompt | Request the 4 reference images before Stage 2 UI implementation; use prompt specs + `CategoriesV2` design tokens in the meantime |
| **`AssetVendor.vendorName` strict regex (`^[a-zA-Z\s]+$`)** | Real Indian corporate supplier names (`Dell Technologies Pvt. Ltd.`, `HP India Sales & Services`) fail V1 validation | Keep V1 validation compatible for V1 calls if needed, and allow realistic legal names + GSTIN/PAN validation in V2 supplier APIs |
| **Live `asset_master` unmapped columns** | Live MySQL already has `is_consumable`, `legal_entity`, `cost_centre`, `custodian_team`, `next_service_date`, `last_verified_date` | Use idempotent additive DDL / Hibernate-safe mappings; never drop or alter existing columns |
| **`Double` used for money in V1 tables/DTOs** | Floating-point rounding errors | All V2 financial tables & DTOs will use `DECIMAL(19,2)` / `BigDecimal` |
| **No backend test suite yet** | `backend/src/test` did not exist prior to Phase 0 | Added backend regression tests in Stage 0 alongside frontend Jest regression tests |
| **`ProcurementWorkflowController` ID generation** | Uses `AST-<millis>-<rand>` instead of `AST-%04d` | Stage 3 asset creation will invoke `AssetMasterService` `AST-%04d` sequential logic |
