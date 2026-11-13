# Scaloz Enterprise Asset Inventory - Standalone Backend

This repository contains the dedicated, standalone backend and database assets for the **Scaloz Asset Inventory Portal**. It is completely decoupled from the monolithic `employee-login-backend2`.

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Java 17+** (Eclipse Temurin, OpenJDK, or Oracle JDK)
- **Maven 3.8+**
- **MySQL 8.0+** running locally (or via Docker)

---

### 2. Database Setup

The database schema and initial seed data are provided in `db/`:
- `db/schema.sql`: Full DDL statements for all asset inventory tables, foreign keys, and enterprise indexes.
- `db/data.sql`: Rich seed data (categories, category schemas, dropdown options, sample vendors, mock assets, allocations, maintenance records, contracts, and audit campaigns).

#### Option A: Automatic Initialization
Spring Boot is configured with `spring.jpa.hibernate.ddl-auto: update` which automatically maps all JPA entities. To also seed initial data via Spring Boot:
Set `SPRING_SQL_INIT_MODE=always` in `application.yml` or as an environment variable.

#### Option B: Manual MySQL Import
```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS scaloz_assets CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p scaloz_assets < db/schema.sql
mysql -u root -p scaloz_assets < db/data.sql
```

#### Option C: Docker Compose (All-in-One)
```bash
docker-compose up -d
```
This spins up a dedicated MySQL 8 instance with auto-initialized schemas on port 3306, and runs the standalone backend on port 8082.

---

### 3. Running the Backend Locally

```bash
cd backend
mvn spring-boot:run
```

The server starts on **Port 8082** (matching the frontend's `.env` and `setupProxy.js`).

---

## 📡 API Endpoints Overview

| Base Endpoint | Controller | Purpose |
|---------------|------------|---------|
| `/api/assets` | `AssetMasterController` | Asset CRUD, bulk Excel import, summary, lifecycle state transitions |
| `/api/assets/allocations` | `AssetAllocationController` | Asset assignment, employee acknowledgement, return requests |
| `/api/assets/maintenance` | `AssetMaintenanceController` | Preventive maintenance, service history, repair claims |
| `/api/assets/requests` | `AssetRequestController` | Employee asset requests, manager approvals |
| `/api/team/assets` | `TeamAssetController` | Manager view of team member assets & requests |
| `/api/asset-vendors` | `AssetVendorController` | Supplier & vendor management |
| `/api/asset-purchase-orders` | `AssetPurchaseOrderController` | Procurement purchase orders & item lines |
| `/api/procurement` | `ProcurementWorkflowController` | Goods receipts (GRN) & pending asset registration queue |
| `/api/asset-contracts` | `AssetContractController` | Warranties, AMCs, software leases, asset contract assignments |
| `/api/asset-audit-campaigns` | `AssetAuditCampaignController` | Physical inventory audits & exception workflows |
| `/api/assets/audit-logs` | `AssetAuditController` | System audit logs & timeline history |
| `/api/assets/transfers` | `AssetTransferController` | Inter-employee asset transfers |
| `/api/assets/categories` | `AssetCategoryController` | Category hierarchy & depreciation configuration |
| `/api/v1/schemas` | `AssetCategorySchemaController` | Dynamic category specification schemas |
| `/api/assets/options` | `AssetDropdownOptionController` | Status, condition, location, and column dropdown options |
| `/api/v1/reports` | `ReportController` | Inventory, allocation history, depreciation & compliance reports |
| `/api/employees` | `EmployeeController` | Employee directory lookup for asset allocation dropdowns |

---

## 🔒 Security & Multi-Tenancy

- **Scaloz IAM JWT Support**: Seamlessly validates tokens from Scaloz IAM with zero external network overhead.
- **Local Dev Bypass**: When accessed locally without tokens, automatically applies `ROLE_ADMIN` context with tenant `scaloz` so the UI functions out of the box without requiring the monolithic IAM service.
- **Stateless Architecture**: Built with Spring Security 6 stateless filter chain.
