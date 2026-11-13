# 🚀 Scaloz Asset Inventory Portal - Local Setup & Execution Guide

This document provides a complete guide to running the **Scaloz Enterprise Asset Inventory Portal** locally on Windows, covering backend (Spring Boot 3), frontend (React 19), database (MySQL 8), and verification scripts.

---

## 📌 Project Overview

| Layer | Technology | Local Port | URL |
|---|---|---|---|
| **Backend API** | Spring Boot 3.3.5 / Java 17+ | `8082` | [http://localhost:8082](http://localhost:8082) |
| **Frontend UI** | React 19 / Bootstrap 5 / React Router 7 | `3002` | [http://localhost:3002](http://localhost:3002) |
| **Database** | MySQL 8.0+ | `3306` | `scaloz_assets` |
| **API Endpoints** | RESTful JSON API | `8082` | [http://localhost:8082/api/assets](http://localhost:8082/api/assets) |

---

## ⚡ 5 Essential Commands to Run Locally

Here are the **5 primary commands** to set up, run, and verify the entire project:

### 1️⃣ Ensure MySQL Database is Ready
Verify MySQL is running on port 3306 and the database exists:
```cmd
mysql -u root -prohan321 -e "CREATE DATABASE IF NOT EXISTS scaloz_assets CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```
*(Default credentials in `application.yml`: username `root`, password `rohan321`).*

---

### 2️⃣ Start Backend (Spring Boot 3 REST API on Port 8082)
From the project root:
```cmd
cd backend && mvn spring-boot:run
```
*(Or run `.\run-backend.bat` directly from Windows).*

---

### 3️⃣ Start Frontend (React 19 Portal on Port 3002)
In a second terminal window from the project root:
```cmd
cd frontend && npm start
```
*(Or run `.\run-frontend.bat` directly from Windows).*

---

### 4️⃣ One-Click Launch (Starts Backend & Frontend Simultaneously)
From the project root, start both services in separate dedicated windows:
```cmd
.\run-all.bat
```

---

### 5️⃣ Run Complete End-to-End Test Suite
Run the automated verification script that tests all 11 core subsystems:
```powershell
powershell -ExecutionPolicy Bypass -File .\test-e2e.ps1
```

---

## 📂 Project Architecture & Directory Structure

```text
asset-inventory-portal/
├── backend/                        # Standalone Spring Boot 3 Backend
│   ├── db/                         # Database schema & seed SQL files
│   │   ├── schema.sql              # Table DDL & indexes
│   │   └── data.sql                # Initial seed data
│   ├── src/                        # Java source code & resources
│   │   ├── main/java/com/register/example/
│   │   │   ├── config/             # Security, CORS, ShedLock configs
│   │   │   ├── controller/         # 18 REST Controllers
│   │   │   ├── entity/             # JPA Entities
│   │   │   ├── repository/         # 25 JPA Repositories
│   │   │   └── service/            # Core business & multi-tenant logic
│   │   └── main/resources/
│   │       ├── application.yml     # DB and server configuration
│   │       └── db/                 # DB schema & data classpath copies
│   ├── pom.xml                     # Maven project configuration
│   └── README.md                   # Backend documentation
│
├── frontend/                       # Dedicated React 19 Frontend
│   ├── public/                     # Static HTML & template assets
│   ├── src/
│   │   ├── api.js                  # Centralized Axios client & interceptors
│   │   ├── App.js                  # Main navigation & routing
│   │   ├── pages/                  # Asset Master, Allocations, Maintenance, etc.
│   │   ├── components/             # Reusable UI components & modals
│   │   └── setupProxy.js           # Dev proxy pointing to http://localhost:8082
│   ├── .env                        # Port 3002, backend URL configs
│   ├── package.json                # Dependencies & scripts
│   └── README.md                   # Frontend documentation
│
├── run-all.bat                     # Windows one-click launcher for both services
├── run-backend.bat                 # Windows quick launcher for backend
├── run-frontend.bat                # Windows quick launcher for frontend
├── test-e2e.ps1                    # Automated 11-step E2E verification test suite
├── PROJECT_RUN_GUIDE.md            # Complete local execution guide (this file)
└── README.md                       # Main repository overview
```

---

## 🛠️ Detailed Step-by-Step Instructions

### Step 1: Database Setup
1. **Host**: `localhost:3306`
2. **Database**: `scaloz_assets`
3. **User**: `root`
4. **Password**: `rohan321` *(configured in `backend/src/main/resources/application.yml`)*
5. The application is configured with `spring.jpa.hibernate.ddl-auto: update` and automatically creates all required tables and constraints on startup.
6. Optional initial seed data:
   ```cmd
   mysql -u root -prohan321 scaloz_assets < backend\db\schema.sql
   mysql -u root -prohan321 scaloz_assets < backend\db\data.sql
   ```

### Step 2: Backend Configuration & Execution
- Spring Boot starts on port `8082`.
- Handles CORS for frontend origins (`http://localhost:3002`, `http://*.localhost:3002`).
- Default local tenant fallback is `rohan-local-dev` or `scaloz`, allowing immediate local usage without external IAM dependencies.
- Command to compile and run:
  ```cmd
  cd backend
  mvn clean compile
  mvn spring-boot:run
  ```

### Step 3: Frontend Configuration & Execution
- Frontend uses `react-scripts` configured for port `3002`.
- Proxies `/api/*` requests directly to backend port `8082` via `setupProxy.js`.
- Command to run:
  ```cmd
  cd frontend
  npm start
  ```

---

## 🧪 Automated E2E Verification Results

Running `.\test-e2e.ps1` validates the following 11 subsystems:

| # | Test Name | Target Endpoint | Verified Result |
|---|---|---|---|
| 1 | Backend Connectivity & DB Query | `GET /api/assets` | **PASS** - Successfully retrieved asset list |
| 2 | Employee Directory API | `GET /api/employees` | **PASS** - Active employee records found |
| 3 | Categories & Dynamic Schemas | `GET /api/assets/categories` | **PASS** - 24 categories & 16 schemas verified |
| 4 | Asset Creation CRUD | `POST /api/assets` | **PASS** - Created asset with tag |
| 5 | Asset Allocation Lifecycle | `POST /api/assets/allocations` | **PASS** - Allocated asset to employee |
| 6 | Asset Return Workflow | `POST /api/assets/allocations/{id}/return` | **PASS** - Returned asset to inventory |
| 7 | Maintenance Ticket | `POST /api/assets/maintenance` | **PASS** - Maintenance record logged |
| 8 | Employee Asset Request | `POST /api/assets/requests` | **PASS** - Asset request submitted |
| 9 | Procurement & Contracts | `GET /api/asset-vendors`, `contracts` | **PASS** - Vendors, POs, Contracts verified |
| 10 | Inventory Report Engine | `POST /api/v1/reports/inventory` | **PASS** - PDF/Excel/JSON report generated |
| 11 | Frontend Web Application | `GET http://localhost:3002` | **PASS** - HTTP 200 OK React bundle served |

---

## 🔍 Troubleshooting & Useful Tips

- **Port Conflict on 8082:**
  If port 8082 is occupied by an old process, run:
  ```cmd
  for /f "tokens=5" %a in ('netstat -aon ^| findstr ":8082" ^| findstr "LISTENING"') do taskkill /F /PID %a
  ```
- **Port Conflict on 3002:**
  ```cmd
  for /f "tokens=5" %a in ('netstat -aon ^| findstr ":3002" ^| findstr "LISTENING"') do taskkill /F /PID %a
  ```
- **Custom Database Password:**
  Override the password without modifying code via environment variable:
  ```cmd
  set SPRING_DATASOURCE_PASSWORD=your_mysql_password
  mvn spring-boot:run
  ```
