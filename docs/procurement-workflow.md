# Procurement Module — Current Workflow, Data Accuracy Audit & Target Flow

> **Status Update:**
> - The module has been standardized to **Procurement** across the sidebar (`AssetLayout.js`), pages, and Settings.
> - **Legacy V1 Procurement UI** (`AssetProcurementTab.js`, `AssetVendorsList.js`, `AssetPurchaseOrdersList.js`, `AssetGoodsReceiptsList.js`, `AssetPendingRegistrationsList.js`) has been **removed**, and the new **Procurement** module is now **enabled by default** (`REACT_APP_PROCUREMENT_V2=true` in `frontend/.env`, `features.procurement_v2=true` in `application.yml`).
> - Automatic dummy data seeding and hardcoded KPI/overview values in `PurchaseService`, `DepreciationService`, `LeaseService`, `DisposalService`, and `DisposalDetailPage.js` have been replaced with live database queries and proper empty states.

---

## 1. Current Architecture: V1 vs V2 Feature Flag Split

The application currently contains **two parallel Procurement implementations** controlled by a feature flag:

| Layer | Flag | Current Value | Effect |
|---|---|---|---|
| Frontend (`frontend/.env`) | `REACT_APP_PROCUREMENT_V2` | `false` | Renders legacy `AssetProcurementTab` (`/procurement`) instead of V2 sub-pages |
| Backend (`backend/src/main/resources/application.yml`) | `features.procurement_v2` | `false` (via `${PROCUREMENT_V2:false}`) | Gates `/api/procurement-v2/**` endpoints via `ProcurementV2FlagInterceptor` |

Because both flags default to `false`, the running portal uses **Legacy V1** unless explicitly overridden, while **V2** houses the newer Purchases, Suppliers, Depreciation, Leases, Disposal, and Settings workflows.

---

## 2. How the Workflow Currently Works

### 2.1 Legacy V1 Workflow (`procurement_v2 = false`)
- **UI Entry:** `AssetProcurementTab.js` (`/procurement`) with 5 tabs:
  1. **Vendor Directory** (`AssetVendorsList.js`) -> `/api/asset-vendors` (`AssetVendorController`)
  2. **Purchase Orders** (`AssetPurchaseOrdersList.js`) -> `/api/asset-purchase-orders` (`AssetPurchaseOrderController`)
  3. **Contracts** (`AssetContractsList.js`) -> `/api/asset-contracts` (`AssetContractController`)
  4. **Goods Receipts** (`AssetGoodsReceiptsList.js`) -> `/api/procurement/goods-receipts` (`ProcurementWorkflowController`)
  5. **Pending Registration** (`AssetPendingRegistrationsList.js`) -> `/api/procurement/pending-registrations`
- **V1 Limitations:**
  - No multi-step approval engine or budget check on POs.
  - `AssetPurchaseOrderController` lacks tenant scoping (`findAll()`) and uses `Double` for currency.
  - `ProcurementWorkflowController` generates legacy IDs (`AST-<millis>-<rand>`) instead of canonical `AST-%04d` IDs from `AssetMasterService`.
  - No depreciation runs, lease tracking, or disposal approval workflow.

### 2.2 V2 Workflow (`procurement_v2 = true`)
When enabled, `/procurement` redirects to `/procurement/purchases` and exposes 5 sub-areas plus Settings:

1. **Purchases & Receiving** (`PurchasesPage.js`, `PurchaseRequestModal.js`, `PurchaseDetailDrawer.js` -> `PurchaseController`, `ReceivingController`)
   - **Flow:** `DRAFT` -> `PENDING_APPROVAL` (via `ApprovalEngineService` rules by amount/budget owner/finance controller) -> `APPROVED` -> `ORDERED` -> `PARTIALLY_RECEIVED` / `RECEIVED` (`POST /api/procurement-v2/receiving/goods-receipts`) -> Supplier Invoice (`fin_vendor_invoices`) -> **Capitalisation** (`ReceivingAndCapitalisationService` creates `AssetMaster` records).
2. **Suppliers** (`SuppliersPage.js`, `SupplierDrawer.js` -> `SupplierV2Controller`, `SupplierV2Service`)
   - Extends `asset_vendors` with GSTIN/PAN validation, Indian state-code derivation, masked bank details, duplicate checks, and KYC approval status.
3. **Depreciation** (`DepreciationPage.js` -> `DepreciationController`, `DepreciationService`)
   - Stores policies (`fin_depreciation_policies`), monthly runs (`fin_depreciation_runs`), and per-asset entries (`fin_depreciation_entries`).
4. **Leases** (`LeasesPage.js` -> `LeaseController`, `LeaseService`)
   - Tracks leased real estate, IT, and vehicles (`fin_leases`, `fin_lease_events`).
5. **Disposal** (`DisposalDetailPage.js` -> `DisposalController`, `DisposalService`)
   - Tracks asset write-offs/scrap sales (`fin_disposals`, `fin_disposal_lines`, `fin_wipe_certificates`) through `PENDING_APPROVAL` -> `APPROVED` -> `SALE_RECORDED` -> `WIPED` -> `CLOSED`.
6. **Governance & Accounting Outbox** (`ProcurementFinanceSettingsPage.js` -> `ProcurementSettingsController`, `ApprovalController`, `AccountingOutboxController`, `ProcurementAuditController`)
   - Configures legal entities, cost centres, budgets, approval rules/delegations, number series, role permissions (`fin_user_roles`), audit logs (`fin_procurement_audit`), and accounting events (`fin_accounting_events`, defaulting to `CSV_FALLBACK`).

---

## 3. Why the Data Is Inaccurate (Dummy & Hardcoded Data Audit)

An inspection of the V2 backend services and frontend components confirms that **dummy seed data and hardcoded KPI/overview values** are actively returned to the UI:

### 3.1 Purchases (`PurchaseService.java`)
- **Auto-Seeding Fake Orders (`ensureSeededIfEmpty`, lines 449–518):** Whenever `fin_purchases` is empty, the service automatically inserts 41 fake purchase orders (`PO-2026-0318` through `PO-2026-0301` plus 33 generated `"Standard IT Peripherals Pack"` orders) and 8 fake vendors (`Dell India`, `Featherlite Furniture`, `Cisco Partner Networks`, etc.).
- **Hardcoded KPI Strings & Fallbacks (`getKpis`, lines 84–124):**
  - `committedAmountFormatted` is hardcoded to `"₹52.4 L committed"` regardless of actual DB totals.
  - `spendThisQuarterFormatted` is hardcoded to `"₹1.26 Cr"` and `spendBudgetNote` to `"Within 92% of budget"`.
  - `awaitingApprovalNote` (`"Over budget owner limit"`) and `receivedToCapitaliseNote` (`"Create asset records"`) are static strings.
  - When DB counts/sums are `0`, it falls back to fake defaults: `14` open orders, `₹52,40,000` committed, `4` awaiting approval, `6` received to capitalise, and `₹1,26,00,000` quarterly spend.

### 3.2 Depreciation (`DepreciationService.java`)
- **100% Hardcoded Overview (`getOverview`, lines 94–185):**
  - Returns static mock totals (`acquisitionCost = ₹42.8 Cr`, `assetCount = 2486`, `accumulatedDepreciation = ₹15.45 Cr` / `36.00%`, `netBookValue = ₹27.35 Cr`, `depreciationThisYear = ₹5.12 Cr`, `asOnDate = 2026-10-22`, `depreciationStatusNote = "Posted to Scaloz Books"`).
  - Returns a hardcoded 6-row asset class breakdown (`IT Equipment`, `Furniture`, `Office Equipment`, `Facilities`, `Vehicles`, `Tools & Safety`) and a hardcoded 6-month trend (`May`–`Oct`). None of these numbers are queried from `asset_master` or `fin_depreciation_entries`.
- **Hardcoded Run Assumptions (`runDepreciation`, lines 222–240):**
  - Uses a fixed 4-year Straight Line life and 5% residual value for all capitalised assets instead of reading `fin_depreciation_policies` or `AssetCategory` settings.

### 3.3 Leases (`LeaseService.java`)
- **Auto-Seeding Fake Leases (`seedDefaultLeasesIfEmpty`, lines 49–122):** Automatically inserts 18 fake leases (`LSE-0012` Office Building A, `LSE-0019` Pune Office, `LSE-0034` Chennai Warehouse, etc.) and 3 fake upcoming events whenever `fin_leases` is empty for a tenant.
- **100% Hardcoded KPIs (`getKpis`, lines 163–176):** Always returns `activeLeasesCount = 18`, `monthlyOutflow = ₹28.6 L`, `endingIn90DaysCount = 2`, `leaseLiability = ₹9.82 Cr`, and `liabilityAsOnDate = 2026-10-22` without querying `fin_leases`.

### 3.4 Disposal (`DisposalService.java` & `DisposalDetailPage.js`)
- **Auto-Seeding Fake Disposal (`seedDefaultDisposalIfEmpty`, lines 61–120):** Automatically creates `DSP-2026-0041` (`GreenLoop E-Waste Pvt Ltd`, `Vikram Desai`, `₹3,60,000` total cost) with 4 hardcoded asset lines (`assetId` `1L`, `2L`, etc.) that may not match real assets in `asset_master`.
- **Frontend Fallback (`DisposalDetailPage.js`, lines 115–134):** Defines a hardcoded fallback `disp` object (`DSP-2026-0041`) that displays fake disposal data whenever the API is loading or returns an error.

---

## 4. Plan to Make Procurement a Proper End-to-End Workflow

To turn Procurement into an accurate, production-ready workflow:

1. **Remove Automatic Dummy Seeding:**
   - Remove `ensureSeededIfEmpty()`, `seedDefaultLeasesIfEmpty()`, and `seedDefaultDisposalIfEmpty()` from production service paths (or move them behind an explicit `dev-seed` Spring profile / CLI script).
2. **Replace All Hardcoded KPIs & Overviews with Live Queries:**
   - `PurchaseService.getKpis()`: Compute `committedAmountFormatted` and `spendThisQuarterFormatted` dynamically from `fin_purchases` and `fin_budgets`; return `0` / `₹0` when empty instead of `14` / `₹52.4 L` / `₹1.26 Cr`.
   - `DepreciationService.getOverview()`: Aggregate `acquisitionCost`, `accumulatedDepreciation`, `netBookValue`, `assetCount`, class breakdown, and monthly trends directly from `asset_master`, `fin_depreciation_runs`, and `fin_depreciation_entries`.
   - `DepreciationService.runDepreciation()`: Resolve method, useful life, and residual % from `fin_depreciation_policies` / `AssetCategory` rather than a hardcoded 4-year / 5% formula.
   - `LeaseService.getKpis()`: Compute active lease count, monthly rent sum, 90-day expiries, and total liability directly from `fin_leases`.
   - `DisposalDetailPage.js`: Remove the hardcoded `DSP-2026-0041` fallback object; show proper loading, empty, and error states instead.
3. **Unify V1 and V2 Into One Flow:**
   - Enable `features.procurement_v2=true` and `REACT_APP_PROCUREMENT_V2=true` once live data queries are in place.
   - Retire or redirect legacy V1 `AssetProcurementTab` and `ProcurementWorkflowController` so all POs, GRNs, and Asset Registrations go through one consistent pipeline.
4. **Connect Cross-Module Lifecycle End-to-End:**
   - **Employee Request -> PR/PO:** Link `AssetRequestService` (`AWAITING_PROCUREMENT`) directly to creating a draft `FinPurchase` request.
   - **PO -> GRN -> Capitalisation -> Asset Register:** Ensure every received item capitalises into `asset_master` with canonical `AST-%04d` IDs, `acquisition_cost`, `put_to_use_date`, and `cost_centre_id`.
   - **Asset Register -> Depreciation -> Disposal:** Ensure capitalised assets automatically enter monthly depreciation runs and can be selected into `FinDisposal` batches with real NBV, accumulated depreciation, and gain/loss calculations.
