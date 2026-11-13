# Scaloz Enterprise Asset Inventory Portal

A decoupled, full-stack enterprise asset management system featuring a **Spring Boot 3 REST API backend** and a **React 19 single-page application frontend**.

---

## 📂 Project Architecture & Directory Structure

All frontend and backend files are strictly separated into dedicated subdirectories with their own configurations, dependencies, and documentation:

```text
asset-inventory-portal/
├── backend/                        # Standalone Spring Boot 3 Backend
│   ├── db/                         # Database schema & seed SQL files
│   │   ├── schema.sql              # Table DDL & indexes
│   │   └── data.sql                # Initial seed data
│   ├── src/                        # Java source code & resources
│   ├── Dockerfile                  # Backend container specification
│   ├── docker-compose.yml          # MySQL 8 + Backend compose definition
│   ├── pom.xml                     # Maven project configuration
│   └── README.md                   # Dedicated backend documentation
│
├── frontend/                       # Dedicated React 19 Frontend
│   ├── public/                     # Static HTML & template assets
│   ├── src/                        # React source (pages, components, auth, api)
│   ├── .env                        # Active environment variables
│   ├── .env.example                # Example environment template
│   ├── package.json                # Frontend npm configuration & scripts
│   ├── package-lock.json           # npm lockfile
│   └── README.md                   # Dedicated frontend documentation
│
├── .gitignore                      # Comprehensive Git ignore rules
├── run-all.bat                     # Windows one-click launcher (starts both in separate windows)
├── run-backend.bat                 # Windows quick launcher for backend
├── run-frontend.bat                # Windows quick launcher for frontend
└── README.md                       # Main project documentation (this file)
```

---

## ⚙️ Prerequisites

| Component | Minimum Version | Notes |
|---|---|---|
| **Java** | OpenJDK / Temurin 17+ | Required for backend |
| **Maven** | 3.8+ | Backend build tool |
| **MySQL** | 8.0+ | Database (`scaloz_assets`) |
| **Node.js** | 18+ (LTS recommended) | Required for frontend |
| **npm** | 9+ | Package manager |
| **Docker** *(Optional)* | Docker Desktop | If running MySQL via docker-compose |

---

## 🚀 Running Commands

### Option A: One-Click Windows Launchers (Easiest)

- **Launch Both Backend & Frontend:** Double-click or run:
  ```powershell
  .\run-all.bat
  ```
  *(Opens backend in one window, frontend in another).*

- **Run Frontend only:**
  ```powershell
  .\run-frontend.bat
  ```

- **Run Backend only:**
  ```powershell
  .\run-backend.bat
  ```

---

### Option B: Running Manually in Separate Terminals

#### Terminal 1 — Backend (Port 8082):
```bash
# 1. Navigate to the backend directory
cd backend

# 2. Run the Spring Boot application via Maven
mvn spring-boot:run
```
> **Backend Base URL:** `http://localhost:8082`  
> **Health / API Endpoints:** `http://localhost:8082/api/assets`

---

#### Terminal 2 — Frontend (Port 3002):
```bash
# 1. Navigate to the frontend directory
cd frontend

# 2. Install dependencies (first time only)
npm install

# 3. Start the React development server
npm start
```
> **Frontend Web App URL:** `http://localhost:3002`

---

### Option C: Running Backend & MySQL via Docker Compose

If you prefer to run MySQL and the backend inside containers:

```bash
cd backend
docker-compose up -d
```
This automatically boots:
- **MySQL 8** on port `3306` with schema & seed data pre-loaded
- **Spring Boot Backend** on port `8082`

Then in a second terminal, simply start the frontend:
```bash
cd frontend
npm start
```

---

## 🗄️ Database Setup

The backend connects to MySQL database `scaloz_assets`.

### 1. Database Credentials (Default)
- **Host:** `localhost:3306`
- **Database:** `scaloz_assets`
- **Username:** `root`
- **Password:** `root` *(configurable in `backend/src/main/resources/application.yml`)*

### 2. Manual SQL Import (if not using Docker)
```bash
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS scaloz_assets CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p scaloz_assets < backend/db/schema.sql
mysql -u root -p scaloz_assets < backend/db/data.sql
```

---

## 🌐 Network Ports Reference

| Service | Port | Description |
|---|---|---|
| **Frontend UI** | `3002` | React Single Page Application |
| **Backend API** | `8082` | Spring Boot REST Endpoints |
| **MySQL Database** | `3306` | MySQL server instance |
