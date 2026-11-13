# Scaloz Asset Inventory Portal - Architecture

Refer to the complete architectural specification with interactive Mermaid diagrams in:
- System Architecture Specification: [project_architecture.md](file:///C:/Users/Rohan/.gemini/antigravity-ide/brain/31265052-6774-4049-96a3-d0deaf371a5d/project_architecture.md)

---

## Architecture Summary

```mermaid
graph TD
    Client["Browser Client (e.g. rohan-local-dev.localhost:3002)"]
    
    subgraph Frontend ["Frontend (React 19 - Port 3002)"]
        UI["UI Layer (App.js, AssetLayout)"]
        Modules["Modules: Master, Allocations, Maintenance, Procurement, Reports, Settings"]
        Axios["Axios Client (api.js) + Tenant Resolver (tenant.js)"]
    end
    
    subgraph Backend ["Backend (Spring Boot 3.3.5 - Port 8082)"]
        Security["Security Chain (JwtAuthenticationFilter & ApiKeyFilter)"]
        Controllers["Controllers (18 REST Endpoints)"]
        Services["Service Layer (Multi-tenant Fallback, State Machines, Depreciation)"]
        Repos["JPA Repositories (Hibernate 6)"]
    end
    
    subgraph Database ["Database (MySQL 8 - Port 3306)"]
        MySQL[("Database: scaloz_assets (Discriminator column: tenant_id)")]
    end

    Client --> UI
    UI --> Modules
    Modules --> Axios
    Axios -->|REST API + X-Tenant-ID Header| Security
    Security --> Controllers
    Controllers --> Services
    Services --> Repos
    Repos --> MySQL
```

### Key Architectural Pillars:
1. **Frontend Architecture**: React 19 Single Page Application with dynamic subdomain routing (`rohan-local-dev.localhost:3002`), modular tabbed interfaces, and centralized Axios interceptors ([api.js](file:///c:/Users/Rohan/Downloads/asset-inventory-portal/frontend/src/api.js)).
2. **Backend Architecture**: Layered Spring Boot 3 microservice ([AssetInventoryBackendApplication.java](file:///c:/Users/Rohan/Downloads/asset-inventory-portal/backend/src/main/java/com/register/example/AssetInventoryBackendApplication.java)) enforcing stateless token authentication, CORS pre-flight validation, and transactional service boundaries.
3. **Multi-Tenancy**: Column-level discriminator (`tenant_id`) ensuring data segregation across organizations with intelligent fallback to default baseline records for initial setup.
4. **Lifecycle State Machine**: Strict status transitions (`IN_INVENTORY` -> `ALLOCATED` -> `UNDER_MAINTENANCE` -> `RETIRED` -> `DISPOSED`).
5. **Persistence**: MySQL 8 with Hikari connection pooling, JPA / Hibernate 6 entity mappings, and ShedLock distributed scheduling locks.
