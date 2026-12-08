# Categories Baseline Documentation (Phase 0 Discovery)

## 1. Overview & Architecture

The Categories module is a foundational taxonomy system in the Asset Inventory Portal. It provides a hierarchical classification (Category -> Sub-category) that drives asset tagging, custom specifications (dynamic field configurations), and depreciation defaults across all asset management modules.

---

## 2. Database Schema

### Table: `asset_categories`
| Column | Type | Nullable | Default | Description / Constraints |
|---|---|---|---|---|
| `id` | `BIGINT AUTO_INCREMENT` | No | PK | Category / Sub-category ID |
| `name` | `VARCHAR(50)` | No | | Unique name constraint: `@UniqueConstraint(columnNames = {"name"})` |
| `parent_category_id` | `BIGINT` | Yes | NULL | FK -> `asset_categories(id)` ON DELETE SET NULL. If NULL, row is a Root Category. If NOT NULL, row is a Sub-Category. |
| `active` | `BOOLEAN` | No | `TRUE` | Soft active/inactive status flag |
| `depreciation_method` | `VARCHAR(50)` | Yes | `'NONE'` | `STRAIGHT_LINE`, `DECLINING_BALANCE`, or `NONE` |
| `useful_life_months` | `INT` | Yes | `0` | Useful lifespan in months |
| `salvage_value` | `DOUBLE` | Yes | `0.0` | Salvage or residual value at end of life |
| `created_at` | `DATETIME` | Yes | `CURRENT_TIMESTAMP` | Audit timestamp |
| `updated_at` | `DATETIME` | Yes | `CURRENT_TIMESTAMP` | Audit timestamp |

### Table: `asset_field_configs`
Configures dynamic specification fields per category:
- `id`: BIGINT PK
- `category_id`: BIGINT (FK -> `asset_categories(id)` ON DELETE CASCADE)
- `field_name`: VARCHAR(50)
- `field_type`: VARCHAR(50) (e.g. `TEXT`, `NUMBER`, `DATE`, `SELECT`)
- `mandatory`: BOOLEAN (default FALSE)
- `unique_field`: BOOLEAN (default FALSE)
- `display_order`: INT (default 0)
- `tenant_id`: VARCHAR(50)

### Table: `asset_category_schema`
Stores dynamic field JSON schemas keyed by category name:
- `id`: BIGINT PK
- `category_name`: VARCHAR(100) UNIQUE
- `schema_definition`: JSON

---

## 3. Current Behavior & Workflows

### a. Root Categories vs Sub-Categories
- Modeled in the **same table** (`asset_categories`) using `parent_category_id`.
- If `parent_category_id` is null -> Root Category.
- If `parent_category_id` is set -> Sub-Category.
- Cascade deletion in JPA: `CascadeType.ALL` on subCategories list in `AssetCategory.java`.

### b. Active vs Inactive Behavior
- Controlled by `active` column (boolean).
- In UI, Inactive categories are styled with an inactive badge.
- When an asset is created/edited in `AssetMaster.js`, active and inactive categories are currently fetched via `GET /api/assets/categories`.
- Existing assets retain their category even if the category is deactivated.

### c. Delete Behavior (CRITICAL RISK)
- **Currently performs a CASCADE HARD DELETE!**
- In `AssetCategoryService.deleteCategory(Long id, String userId)`:
  1. Finds all assets linked to the category (`findByCategory`) and sub-category (`findBySubCategory`).
  2. If any asset has status `ALLOCATED`, deletion is blocked with an error: *"Cannot delete category. N assets are currently allocated. Please return them first: ..."*
  3. **Otherwise, all linked assets are HARD DELETED via `assetMasterRepository.delete(asset)`!**
  4. The category itself is then hard deleted from `asset_categories`.
  5. Audit log is written to `asset_audit_logs`.
- **Target Upgrade Safety Rule**: Phase 1 must introduce a soft-delete column (`deleted_at`), block deletion when *any* assets exist (allocated or not) with a message ("Has N assets. Move them first."), and provide a 10-second Undo toast.

### d. Category Counts Computation
- Currently computed in memory in React (`AssetCategoryManagement.js`) and `AssetDashboardNew.js`:
  - Categories are fetched via `GET /api/assets/categories`.
  - Sub-categories are obtained from the `subCategories` array on each parent category.
  - Asset count per category is calculated on the frontend by filtering `assets` list by `category.id` or `subCategory.id`.

### e. Asset Numbering / Asset ID Generation
- Identified exact generation rule in `AssetMasterService.java` (`generateNextAssetId()`):
  ```java
  List<String> assetIds = assetMasterRepository.findAllAssetIdsStartingWithAST();
  int maxNum = 0;
  for (String id : assetIds) {
      if (id != null && id.startsWith("AST-")) {
          // parses integer after prefix AST-
          // maxNum = Math.max(maxNum, num);
      }
  }
  return String.format("AST-%04d", maxNum + 1);
  ```
- **Pattern**: `AST-%04d` (e.g. `AST-0001`, `AST-0002`, `AST-2026-0001` in seed data).
- The user-facing "Asset Tag" is either manually entered or defaults from dynamic values. Custom labels like "HDS-TST-0006" or "LEN-TST-0008" observed in spreadsheets/mocks represent user-supplied or vendor asset tags, **NOT** an automatic category-based generator.
- **Rule confirmed**: The Numbering tab in the new drawer will display the real existing pattern `AST-XXXX` read-only with a live preview of the next ID.

---

## 4. API Endpoints Map

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/assets/categories` | Returns all categories with subCategories and parent references |
| `GET` | `/api/assets/categories/roots` | Returns all root categories (`parentCategory IS NULL`) |
| `POST` | `/api/assets/categories` | Create single category (`AssetCategoryDTO`) |
| `POST` | `/api/assets/categories/bulk` | Bulk create categories |
| `PUT` | `/api/assets/categories/{id}` | Update category name, active status, parent, and fieldConfigs |
| `DELETE` | `/api/assets/categories/{id}?userId={userId}` | Delete category and all unallocated assets |
| `GET` | `/api/asset-category-schema/{categoryName}` | Get dynamic schema definition for category |
| `POST` | `/api/asset-category-schema` | Save dynamic schema definition for category |

---

## 5. Codebase Consumers of Categories

### Backend:
1. `AssetCategoryController.java` & `AssetCategoryService.java`: CRUD endpoints.
2. `AssetCategorySchemaController.java` & `AssetCategorySchemaService.java`: Category-specific dynamic field schemas.
3. `AssetMaster.java`: Entity has foreign keys `category_id` and `sub_category_id` pointing to `AssetCategory`.
4. `AssetMasterService.java`: Validates category dynamic fields (`validateUniqueFields`), populates category in DTOs, filters assets by category.
5. `AssetImportService.java`: Validates category and sub-category names during CSV/Excel import; maps names to category entities.
6. `AssetBulkService.java`: Bulk updates and exports involving categories.
7. `AssetPurchaseOrderItem.java` & `ProcurementWorkflowController.java`: Associates purchase order items with categories (`category_id`).
8. `AssetAuditCampaign.java`: Audit campaigns scoped by category (`scope_category_id`).
9. `ReportService.java`: Generates compliance, valuation, and depreciation reports grouped by category.

### Frontend:
1. `AssetCategoryManagement.js`: Current categories management UI (`/assets/categories`).
2. `AssetSettingsTab.js`: Renders category management under Settings.
3. `AssetMaster.js`: Add/Edit asset modal, category filter dropdown, column definitions.
4. `AssetImportModule.js`: Step 2 column mapping and Step 3 validation matching spreadsheet category values.
5. `AssetDashboardNew.js`: Category breakdown widgets and charts.
6. `AssetReportsTab.js` & `InventoryReportFilterModal.js`: Filtering reports by category.
7. `AssetPurchaseOrdersList.js` & `AssetGoodsReceiptsList.js`: Category selection on procurement items.
8. `AssetRequestDrawer.js` & `TeamAssetRequests.js`: Category selection for employee asset requests.
9. `AssetLayout.js`: Navigation link to Categories.

---

## 6. Risks & Mitigation Strategies

| Risk | Impact | Mitigation Strategy |
|---|---|---|
| **Hard deletion cascades to assets** | Critical data loss if empty check fails | Disable Delete button if asset count > 0 ("Has N assets. Move them first."). Implement soft delete `deleted_at` column. Never hard delete assets when deleting a category in V2. |
| **Breaking existing Add/Edit Asset modal** | Broken asset creation | Keep existing schema and endpoints 100% backward compatible. Add new columns as nullable/defaulted. Gate new page with `categories_v2` feature flag. |
| **Name uniqueness collisions** | API 409 error | Current DB has unique constraint on `name`. V2 will enforce case-insensitive uniqueness within parent scope, while maintaining compatibility with existing unique constraint. |
| **Asset ID Generator assumption** | Breaking existing ID sequences | Retain existing `AST-XXXX` generation in `AssetMasterService`. Show real existing sequence read-only in the Numbering drawer tab. |
| **Sub-category reassignment** | Orphaned children or circular loops | Validate move/merge transactions to prohibit selecting self or descendants as parent. |
