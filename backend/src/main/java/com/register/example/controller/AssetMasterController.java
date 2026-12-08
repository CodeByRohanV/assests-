package com.register.example.controller;

import com.register.example.entity.AssetMaster;
import com.register.example.dto.EmployeeAssetDTO;
import com.register.example.service.AssetBulkService;
import com.register.example.service.AssetMasterService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

import org.springframework.security.access.prepost.PreAuthorize;

@RestController
// @PreAuthorize("@assetSecurity.hasRole('ADMIN', 'IT_ADMIN')")
@RequestMapping("/api/assets")
@CrossOrigin(origins = "*")
public class AssetMasterController {

    private static final org.slf4j.Logger logger = org.slf4j.LoggerFactory.getLogger(AssetMasterController.class);

    private final AssetMasterService assetMasterService;
    private final AssetBulkService assetBulkService;
    private final com.register.example.service.AssetStateMachineService assetStateMachineService;
    private final jakarta.servlet.http.HttpServletRequest servletRequest;
    private final com.register.example.service.EmployeeService employeeService;
    private final com.register.example.repository.EmployeeRepository employeeRepository;
    private final com.register.example.repository.AssetMasterRepository assetMasterRepository;
    private final com.register.example.repository.AssetAllocationRepository allocationRepository;

    public AssetMasterController(
            AssetMasterService assetMasterService,
            AssetBulkService assetBulkService,
            jakarta.servlet.http.HttpServletRequest servletRequest,
            com.register.example.service.EmployeeService employeeService,
            com.register.example.repository.EmployeeRepository employeeRepository,
            com.register.example.repository.AssetMasterRepository assetMasterRepository,
            com.register.example.repository.AssetAllocationRepository allocationRepository,
            com.register.example.service.AssetStateMachineService assetStateMachineService) {
        this.assetMasterService = assetMasterService;
        this.assetBulkService = assetBulkService;
        this.servletRequest = servletRequest;
        this.employeeService = employeeService;
        this.employeeRepository = employeeRepository;
        this.assetMasterRepository = assetMasterRepository;
        this.allocationRepository = allocationRepository;
        this.assetStateMachineService = assetStateMachineService;
    }

    @GetMapping("/template")
    public ResponseEntity<byte[]> downloadTemplate(@RequestParam(required = false) List<String> columns) {
        try {
            byte[] report = assetBulkService.generateTemplate(columns);
            return ResponseEntity.ok()
                    .header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                    .header("Content-Disposition", "attachment; filename=asset_template.xlsx")
                    .body(report);
        } catch (Exception e) {
            return ResponseEntity.status(500).build();
        }
    }

    @PostMapping("/import")
    public ResponseEntity<Object> importAssets(
            @RequestParam("file") org.springframework.web.multipart.MultipartFile file,
            @RequestParam String userId) {
        try {
            String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
            return assetBulkService.importAssets(file, userId, tenantId);
        } catch (Exception e) {
            return ResponseEntity.status(500).body("Import failed: " + e.getMessage());
        }
    }

    @GetMapping
    public ResponseEntity<Object> getAllAssets(
            @RequestParam(required = false) String userId,
            @RequestParam(required = false) String viewContext,
            @RequestParam(required = false) Boolean isManager,
            @RequestParam(required = false) Boolean isITAdmin,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String idle) {

        // Extract tenant from JWT-injected request attribute
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");

        if (viewContext == null) {
            if (idle != null && !idle.isBlank()) {
                List<AssetMaster> idleAssets = assetMasterService.getIdleAssetsByBand(tenantId, idle);
                return ResponseEntity.ok(idleAssets);
            }
            List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId);
            return ResponseEntity.ok(assets);
        }

        List<AssetMaster> assets = assetMasterService.getAssetsForUserContext(
                userId,
                viewContext,
                isManager != null ? isManager : false,
                isITAdmin != null ? isITAdmin : false,
                tenantId);
        return ResponseEntity.ok(assets);
    }

    @GetMapping("/disposed")
    public ResponseEntity<List<AssetMaster>> getDisposedAssets() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        List<AssetMaster> assets = assetMasterService.getDisposedAssets(tenantId);
        return ResponseEntity.ok(assets != null ? assets : java.util.Collections.emptyList());
    }

    @GetMapping("/deleted")
    public ResponseEntity<List<AssetMaster>> getDeletedAssets() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        List<AssetMaster> assets = assetMasterService.getDeletedAssets(tenantId);
        return ResponseEntity.ok(assets != null ? assets : java.util.Collections.emptyList());
    }

    @GetMapping("/employee/{employeeId}")
    public ResponseEntity<?> getAssetsByEmployeeId(@PathVariable String employeeId) {
        ResponseEntity<?> authError = teamSecurityHelper.authorizeEmployeeAssetsAccess(
                employeeId, servletRequest, employeeRepository, orgChartRepository);
        if (authError != null) {
            return authError;
        }
        try {
            String tenantId = teamSecurityHelper.getVerifiedTenantId(servletRequest);
            List<EmployeeAssetDTO> assets = assetMasterService.getAssetsByEmployeeId(employeeId, tenantId);
            return ResponseEntity.ok(assets != null ? assets : java.util.Collections.emptyList());
        } catch (Exception e) {
            logger.error("Error fetching assets for employee {}: {}", employeeId, e.getMessage());
            return ResponseEntity.ok(java.util.Collections.emptyList());
        }
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.register.example.repository.OrgChartRepository orgChartRepository;

    @org.springframework.beans.factory.annotation.Autowired
    private com.register.example.service.TeamSecurityHelper teamSecurityHelper;

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    @GetMapping("/team/{managerId}")
    public ResponseEntity<?> getTeamAssets(@PathVariable String managerId) {
        com.register.example.service.TeamSecurityHelper.TeamAuthContext ctx =
                teamSecurityHelper.authorizeTeamAccess(managerId, servletRequest, employeeRepository);
        if (ctx.errorResponse != null) {
            return ctx.errorResponse;
        }

        List<com.register.example.entity.Employee> allMembers =
                teamSecurityHelper.resolveDirectReports(ctx, employeeRepository, orgChartRepository, false);
        if (allMembers.isEmpty()) {
            return ResponseEntity.ok(java.util.Collections.emptyMap());
        }

        List<String> teamEmployeeIds = allMembers.stream()
                .map(com.register.example.entity.Employee::getEmployeeId)
                .collect(java.util.stream.Collectors.toList());

        List<AssetMaster> teamAssets = assetMasterRepository
                .findByAssignedToEmployee_EmployeeIdInAndActiveTrueAndTenantId(teamEmployeeIds, ctx.tenantId);
        if (teamAssets == null) {
            teamAssets = java.util.Collections.emptyList();
        }

        // Convert to DTO
        List<EmployeeAssetDTO> dtos = teamAssets.stream()
                .map(a -> {
                    EmployeeAssetDTO dto = new EmployeeAssetDTO();
                    dto.setId(a.getId());
                    dto.setAssetTag(a.getAssetTag());
                    dto.setSerialNumber(a.getSerialNumber());
                    dto.setCategoryName(a.getCategory() != null ? a.getCategory().getName() : null);
                    String modelName = null;
                    if (a.getDynamicValues() != null) {
                        modelName = a.getDynamicValues().get("Asset Model Name");
                        if (modelName == null)
                            modelName = a.getDynamicValues().get("Asset Model");
                        if (modelName == null)
                            modelName = a.getDynamicValues().get("Model");
                        if (modelName == null)
                            modelName = a.getDynamicValues().get("Asset Name");
                    }
                    dto.setAssetName(modelName);
                    dto.setWarrantyTill(
                            a.getDynamicValues() != null ? a.getDynamicValues().get("Warranty Expiration Date") : null);
                    dto.setCondition(a.getConditionAtStock());
                    dto.setDynamicValues(teamSecurityHelper.allowListedDynamicValues(a.getDynamicValues()));
                    dto.setTechnicalSpecs(teamSecurityHelper.sanitizeTechnicalSpecs(a.getTechnicalSpecs()));
                    dto.setHasOpenIssue(false);
                    dto.setAssignedToName(a.getAssignedToEmployee() != null
                            ? (a.getAssignedToEmployee().getFirstName() + " " + a.getAssignedToEmployee().getLastName())
                                    .trim()
                            : "Unknown");
                    dto.setAssignedToId(
                            a.getAssignedToEmployee() != null ? a.getAssignedToEmployee().getEmployeeId() : null);

                    try {
                        java.util.List<com.register.example.entity.AssetAllocation> activeAllocations = allocationRepository
                                .findByAssetAndActiveTrue(a);
                        if (!activeAllocations.isEmpty()) {
                            com.register.example.entity.AssetAllocation allocation = activeAllocations.get(0);
                            dto.setAssignedDate(allocation.getAllocationDate());
                            dto.setAcknowledgementTimestamp(allocation.getAcknowledgementTimestamp());
                        }
                    } catch (Exception ignored) {
                    }

                    return dto;
                })
                .collect(java.util.stream.Collectors.toList());

        // Initialize map with all team members so even those without assets are
        // included
        Map<String, List<EmployeeAssetDTO>> groupedByEmployee = new java.util.HashMap<>();
        for (com.register.example.entity.Employee member : allMembers) {
            String name = ((member.getFirstName() != null ? member.getFirstName() : "") + " "
                    + (member.getLastName() != null ? member.getLastName() : "")).trim();
            if (name.isEmpty())
                name = member.getEmployeeId();
            groupedByEmployee.put(name, new java.util.ArrayList<>());
        }

        // Add assets to the respective employee
        for (EmployeeAssetDTO dto : dtos) {
            String name = dto.getAssignedToName();
            groupedByEmployee.computeIfAbsent(name, k -> new java.util.ArrayList<>()).add(dto);
        }

        return ResponseEntity.ok(groupedByEmployee);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Object> getAssetById(@PathVariable Long id) {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        AssetMaster asset = assetMasterService.getAssetById(id, tenantId);
        if (asset == null) {
            return ResponseEntity.status(404).body("Asset not found with id: " + id);
        }
        return ResponseEntity.ok(asset);
    }

    @PostMapping
    public ResponseEntity<Object> createAsset(@RequestBody com.register.example.payload.AssetMasterDTO assetDto,
            @RequestParam String userId) {
        AssetMaster asset = convertToEntity(assetDto);
        // Stamp the tenantId from the JWT so assets are scoped to the creating tenant
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        if (tenantId != null && !tenantId.isBlank()) {
            asset.setTenantId(tenantId);
        }
        try {
            AssetMaster created = assetMasterService.createAsset(asset, userId);
            return ResponseEntity.ok(created);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(java.util.Collections.singletonMap("error", e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<AssetMaster> updateAsset(@PathVariable Long id,
            @RequestBody com.register.example.payload.AssetMasterDTO assetDto,
            @RequestParam String userId) {
        logger.info("Controller: Received PUT request for asset ID: {} from user: {}", id, userId);
        AssetMaster asset = convertToEntity(assetDto);
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        return ResponseEntity.ok(assetMasterService.updateAsset(id, asset, userId, tenantId));
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<String> updateStatus(@PathVariable Long id, @RequestParam String status,
            @RequestParam String userId) {
        try {
            String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
            assetMasterService.updateStatus(id, status, userId, tenantId);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/summary")
    public ResponseEntity<java.util.Map<String, Long>> getSummary() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        return ResponseEntity.ok(assetMasterService.getSummary(tenantId));
    }

    @GetMapping("/dashboard-data")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public ResponseEntity<Object> getDashboardData() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        return ResponseEntity.ok(assetMasterService.getDashboardData(tenantId));
    }

    @GetMapping("/available")
    public ResponseEntity<List<Map<String, Object>>> getAvailableAssets() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        return ResponseEntity.ok(assetMasterService.getAvailableAssets(tenantId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteAsset(@PathVariable Long id, @RequestParam String userId) {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        assetMasterService.deleteAsset(id, userId, tenantId);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/enhanced-summary")
    public ResponseEntity<java.util.Map<String, Object>> getEnhancedSummary() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        return ResponseEntity.ok(assetMasterService.getEnhancedSummary(tenantId));
    }

    private AssetMaster convertToEntity(com.register.example.payload.AssetMasterDTO dto) {
        if (dto == null) {
            return null;
        }
        AssetMaster entity = new AssetMaster();
        entity.setId(dto.getId());
        entity.setAssetId(dto.getAssetId());
        entity.setAssetTag(dto.getAssetTag());
        entity.setSerialNumber(dto.getSerialNumber());
        entity.setStatus(dto.getStatus());
        entity.setConditionAtStock(dto.getConditionAtStock());
        entity.setPrice(dto.getPrice());
        entity.setLocation(dto.getLocation());
        entity.setNotes(dto.getNotes());
        entity.setActive(!Boolean.FALSE.equals(dto.getActive()));
        entity.setCreatedBy(dto.getCreatedBy());
        entity.setSourceSystem(dto.getSourceSystem());
        entity.setExternalAssetId(dto.getExternalAssetId());
        entity.setPurchaseDate(dto.getPurchaseDate());
        entity.setWarrantyEndDate(dto.getWarrantyEndDate());
        if (dto.getCreationMode() != null) {
            try {
                entity.setCreationMode(AssetMaster.CreationMode.valueOf(dto.getCreationMode()));
            } catch (Exception e) {
                entity.setCreationMode(AssetMaster.CreationMode.MANUAL);
            }
        }
        if (dto.getDynamicValues() != null) {
            entity.setDynamicValues(dto.getDynamicValues());
        }
        if (dto.getTechnicalSpecs() != null) {
            entity.setTechnicalSpecs(dto.getTechnicalSpecs());
        }

        // Category mapping
        if (dto.getCategoryId() != null) {
            com.register.example.entity.AssetCategory category = new com.register.example.entity.AssetCategory();
            category.setId(dto.getCategoryId());
            entity.setCategory(category);
        }

        // Subcategory mapping
        if (dto.getSubCategoryId() != null) {
            com.register.example.entity.AssetCategory subCategory = new com.register.example.entity.AssetCategory();
            subCategory.setId(dto.getSubCategoryId());
            entity.setSubCategory(subCategory);
        }

        // Employee mapping
        // Employee mapping
        if (dto.getAssignedToEmployeeId() != null) {
            com.register.example.entity.Employee emp = new com.register.example.entity.Employee();
            emp.setEmployeeId(dto.getAssignedToEmployeeId());
            entity.setAssignedToEmployee(emp);
        }

        return entity;
    }

    @PostMapping("/{id}/dispose")
    public ResponseEntity<?> disposeAsset(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> payload,
            @RequestParam(required = false) String userId) {
        try {
            String method = payload != null && payload.get("method") != null
                    ? String.valueOf(payload.get("method")).trim()
                    : "";
            String reason = payload != null && payload.get("reason") != null
                    ? String.valueOf(payload.get("reason")).trim()
                    : "";
            String notes = payload != null && payload.get("notes") != null ? String.valueOf(payload.get("notes")).trim()
                    : null;

            if (method.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Disposal method is required"));
            }
            if (reason.isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Disposal reason is required"));
            }

            java.math.BigDecimal disposalValue = null;
            if (payload != null && payload.get("disposalValue") != null
                    && !String.valueOf(payload.get("disposalValue")).trim().isEmpty()) {
                try {
                    disposalValue = new java.math.BigDecimal(String.valueOf(payload.get("disposalValue")).trim());
                } catch (NumberFormatException ex) {
                    return ResponseEntity.badRequest().body(Map.of("message", "Invalid sale value"));
                }
            }
            if ("SOLD".equalsIgnoreCase(method)
                    && (disposalValue == null || disposalValue.compareTo(java.math.BigDecimal.ZERO) <= 0)) {
                return ResponseEntity.badRequest()
                        .body(Map.of("message", "Sale value is required when disposal method is Sold"));
            }

            java.time.LocalDate disposalDate = null;
            if (payload != null && payload.get("disposalDate") != null
                    && !String.valueOf(payload.get("disposalDate")).trim().isEmpty()) {
                try {
                    disposalDate = java.time.LocalDate.parse(String.valueOf(payload.get("disposalDate")).trim());
                } catch (Exception ex) {
                    return ResponseEntity.badRequest().body(Map.of("message", "Invalid disposal date"));
                }
            }

            String actor = (userId != null && !userId.trim().isEmpty()) ? userId.trim() : "ADMIN";
            AssetMaster updatedAsset = assetStateMachineService.disposeAsset(
                    id, method, reason, notes, disposalValue, disposalDate, actor);
            return ResponseEntity.ok(updatedAsset);
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.NOT_FOUND)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/{id}/archive")
    public ResponseEntity<AssetMaster> archiveAsset(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> payload,
            @RequestParam String userId) {
        try {
            AssetMaster updatedAsset = assetStateMachineService.transitionState(id,
                    com.register.example.entity.AssetLifecycleState.ARCHIVED);
            return ResponseEntity.ok(updatedAsset);
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }
}
