package com.register.example.controller;

import com.register.example.entity.AssetAllocation;
import com.register.example.entity.AssetMaster;
import com.register.example.service.AssetAllocationService;
import com.register.example.service.AuditService;
import com.register.example.repository.AssetAllocationRepository;

import java.util.Map;
import java.util.HashMap;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import jakarta.servlet.http.HttpServletRequest;

import org.springframework.security.access.prepost.PreAuthorize;

@RestController
// @PreAuthorize("@assetSecurity.hasRole('ADMIN', 'IT_ADMIN')")
@RequestMapping("/api/assets/allocations")
@CrossOrigin(origins = "*")
public class AssetAllocationController {

    private static final String CONST_ALLOCATION_DATE = "allocationDate";
    private static final String CONST_RETURN_DATE = "returnDate";
    private static final String CONST_ALLOCATION_ID = "allocationId";
    private static final String CONST_EXPECTED_RETURN_DATE = "expectedReturnDate";
    private static final String CONST_CONDITION_AT_ISSUE = "conditionAtIssue";
    private static final String CONST_ACCESSORIES_ISSUED = "accessoriesIssued";
    private static final String CONST_CONDITION_AT_RETURN = "conditionAtReturn";
    private static final String CONST_DAMAGE_NOTES = "damageNotes";
    private static final String CONST_VERIFIED_BY = "verifiedBy";
    private static final String CONST_ASSET = "asset";
    private static final String CONST_EMPLOYEE_ID = "employeeId";
    private static final String CONST_EMPLOYEE = "employee";
    private static final String CONST_RETURN_IMAGE = "returnImage";
    private static final String CONST_ASSET_ALLOCATION = "AssetAllocation";
    private static final String CONST_ASSET_ALLOCATION_UPPER = "ASSET_ALLOCATION";
    private static final String CONST_DELETE_ASSET_ALLOCATION = "DELETE_ASSET_ALLOCATION";

    private static final org.slf4j.Logger logger = org.slf4j.LoggerFactory.getLogger(AssetAllocationController.class);

    private final AssetAllocationService allocationService;
    private final AssetAllocationRepository allocationRepository;
    private final AuditService auditService;
    private final com.register.example.service.EmployeeService employeeService;
    private final com.register.example.service.AssetAcceptanceService acceptanceService;
    private final com.register.example.service.AssetAcceptancePdfService acceptancePdfService;

    public AssetAllocationController(
            AssetAllocationService allocationService,
            AssetAllocationRepository allocationRepository,
            AuditService auditService,
            com.register.example.service.EmployeeService employeeService) {
        this(allocationService, allocationRepository, auditService, employeeService, null, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public AssetAllocationController(
            AssetAllocationService allocationService,
            AssetAllocationRepository allocationRepository,
            AuditService auditService,
            com.register.example.service.EmployeeService employeeService,
            com.register.example.service.AssetAcceptanceService acceptanceService,
            com.register.example.service.AssetAcceptancePdfService acceptancePdfService) {
        this.allocationService = allocationService;
        this.allocationRepository = allocationRepository;
        this.auditService = auditService;
        this.employeeService = employeeService;
        this.acceptanceService = acceptanceService;
        this.acceptancePdfService = acceptancePdfService;
    }

    @GetMapping
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public org.springframework.data.domain.Page<java.util.Map<String, Object>> getAllAllocations(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir,
            @RequestParam(required = false) String search,
            HttpServletRequest request) {
        try {
            // Validate sort field to prevent SQL injection
            java.util.Set<String> allowedSortFields = java.util.Set.of("id", CONST_ALLOCATION_ID, CONST_ALLOCATION_DATE,
                    CONST_RETURN_DATE, "active");
            if (!allowedSortFields.contains(sortBy)) {
                sortBy = "id";
            }

            org.springframework.data.domain.Pageable pageable = org.springframework.data.domain.PageRequest.of(
                    page, size,
                    sortDir.equalsIgnoreCase("desc") ? org.springframework.data.domain.Sort.by(sortBy).descending()
                            : org.springframework.data.domain.Sort.by(sortBy).ascending());

            String tenantId = (String) request.getAttribute("X-Tenant-ID");
            org.springframework.data.domain.Page<AssetAllocation> allocations = allocationService
                    .getAllocationsPaginated(pageable, search, tenantId);

            return allocations.map(this::convertAllocationToMap);
        } catch (Exception e) {
            e.printStackTrace();
            throw e;
        }
    }

    private String getDisplayEmployeeId(String id) {
        if (id == null)
            return "";
        if (id.contains("_"))
            return id.substring(id.lastIndexOf('_') + 1);
        if (id.contains("-"))
            return id.substring(id.lastIndexOf('-') + 1);
        return id;
    }

    private java.util.Map<String, Object> convertAllocationToMap(AssetAllocation a) {
        java.util.Map<String, Object> map = new java.util.HashMap<>();
        map.put("id", a.getId());
        map.put(CONST_ALLOCATION_ID, a.getAllocationId());
        map.put(CONST_ALLOCATION_DATE, a.getAllocationDate() != null ? a.getAllocationDate().toString() : null);
        map.put(CONST_EXPECTED_RETURN_DATE,
                a.getExpectedReturnDate() != null ? a.getExpectedReturnDate().toString() : null);
        map.put(CONST_CONDITION_AT_ISSUE, a.getConditionAtIssue());
        map.put(CONST_ACCESSORIES_ISSUED, a.getAccessoriesIssued());
        map.put("active", a.isActive());
        map.put(CONST_RETURN_DATE, a.getReturnDate() != null ? a.getReturnDate().toString() : null);
        map.put(CONST_CONDITION_AT_RETURN, a.getConditionAtReturn());
        map.put(CONST_DAMAGE_NOTES, a.getDamageNotes());
        map.put(CONST_VERIFIED_BY, a.getVerifiedBy());
        map.put("acknowledgementStatus",
                a.getAcknowledgementStatus() != null ? a.getAcknowledgementStatus().name() : "PENDING");
        map.put("acknowledgementTimestamp",
                a.getAcknowledgementTimestamp() != null ? a.getAcknowledgementTimestamp().toString() : null);

        if (a.getAsset() != null) {
            java.util.Map<String, Object> assetMap = new java.util.HashMap<>();
            assetMap.put("id", a.getAsset().getId());
            assetMap.put("assetTag", a.getAsset().getAssetTag());
            assetMap.put("serialNumber", a.getAsset().getSerialNumber());
            assetMap.put("status", a.getAsset().getStatus());
            assetMap.put("location", a.getAsset().getLocation());
            assetMap.put("dynamicValues", a.getAsset().getDynamicValues());

            java.util.Map<String, String> dv = a.getAsset().getDynamicValues();
            String model = null;
            String config = null;
            if (dv != null) {
                for (java.util.Map.Entry<String, String> entry : dv.entrySet()) {
                    String k = entry.getKey().toLowerCase().trim();
                    if (model == null && (k.equals("asset model name") || k.equals("asset model")
                            || k.equals("model name") || k.equals("model") || k.equals("asset name"))) {
                        model = entry.getValue();
                    }
                    if (config == null
                            && (k.equals("configurations") || k.equals("configuration") || k.equals("config"))) {
                        config = entry.getValue();
                    }
                }
            }
            if (model == null && a.getAsset().getNotes() != null && !a.getAsset().getNotes().trim().isEmpty()) {
                model = a.getAsset().getNotes();
            }
            if (model == null && a.getAsset().getSubCategory() != null) {
                model = a.getAsset().getSubCategory().getName();
            } else if (model == null && a.getAsset().getCategory() != null) {
                model = a.getAsset().getCategory().getName();
            }
            assetMap.put("assetModelName", model);
            assetMap.put("configuration", config);
            assetMap.put("notes", a.getAsset().getNotes());

            if (a.getAsset().getCategory() != null) {
                java.util.Map<String, Object> catMap = new java.util.HashMap<>();
                catMap.put("id", a.getAsset().getCategory().getId());
                catMap.put("name", a.getAsset().getCategory().getName());
                assetMap.put("category", catMap);
            }

            if (a.getAsset().getSubCategory() != null) {
                java.util.Map<String, Object> subMap = new java.util.HashMap<>();
                subMap.put("id", a.getAsset().getSubCategory().getId());
                subMap.put("name", a.getAsset().getSubCategory().getName());
                assetMap.put("subCategory", subMap);
            }

            map.put(CONST_ASSET, assetMap);
        }

        if (a.getEmployee() != null) {
            java.util.Map<String, Object> employeeMap = new java.util.HashMap<>();
            employeeMap.put(CONST_EMPLOYEE_ID, a.getEmployee().getEmployeeId());
            employeeMap.put("displayEmployeeId", getDisplayEmployeeId(a.getEmployee().getEmployeeId()));
            employeeMap.put("firstName", a.getEmployee().getFirstName());
            employeeMap.put("lastName", a.getEmployee().getLastName());
            employeeMap.put("email", a.getEmployee().getEmail()); // Add email as well
            map.put(CONST_EMPLOYEE, employeeMap);
        }

        // Add visual evidence images
        map.put("issuedImage", a.getIssuedImageForJson());
        map.put(CONST_RETURN_IMAGE, a.getReturnImageForJson());

        return map;
    }

    @PostMapping
    public ResponseEntity<Object> allocateAsset(@RequestBody Map<String, Object> requestBody,
            @RequestParam(required = false) String userId, HttpServletRequest request) {
        try {
            String resolvedUserId = null;
            org.springframework.security.core.Authentication auth = org.springframework.security.core.context.SecurityContextHolder
                    .getContext().getAuthentication();
            if (auth != null && auth.isAuthenticated() && auth.getPrincipal() != null) {
                String principal = auth.getName();
                if (principal != null && !principal.isBlank()
                        && !"anonymousUser".equalsIgnoreCase(principal)
                        && !"ADMIN".equalsIgnoreCase(principal.trim())) {
                    resolvedUserId = principal.trim();
                }
            }
            if (resolvedUserId == null && userId != null && !userId.isBlank()
                    && !"anonymousUser".equalsIgnoreCase(userId.trim())) {
                resolvedUserId = userId.trim();
            }
            userId = (resolvedUserId != null && !resolvedUserId.isBlank()) ? resolvedUserId : "SYSTEM";

            // Store request details for audit
            Map<String, Object> auditRequest = new HashMap<>();
            auditRequest.put(CONST_ASSET, requestBody.get(CONST_ASSET));
            auditRequest.put(CONST_EMPLOYEE, requestBody.get(CONST_EMPLOYEE));
            auditRequest.put(CONST_CONDITION_AT_ISSUE, requestBody.get(CONST_CONDITION_AT_ISSUE));
            auditRequest.put(CONST_ACCESSORIES_ISSUED, requestBody.get(CONST_ACCESSORIES_ISSUED));
            auditRequest.put(CONST_EXPECTED_RETURN_DATE, requestBody.get(CONST_EXPECTED_RETURN_DATE));

            // Manual mapping from Map to AssetAllocation since it contains an image string
            AssetAllocation allocation = new AssetAllocation();

            // Extract basic fields
            Object assetObj = requestBody.get(CONST_ASSET);
            if (assetObj instanceof Map) {
                Map<String, Object> assetMap = (Map<String, Object>) assetObj;
                AssetMaster asset = new AssetMaster();
                asset.setId(Long.valueOf(assetMap.get("id").toString()));
                allocation.setAsset(asset);
            } else if (assetObj != null) {
                AssetMaster asset = new AssetMaster();
                asset.setId(Long.valueOf(assetObj.toString()));
                allocation.setAsset(asset);
            }

            Object employeeObj = requestBody.get(CONST_EMPLOYEE);
            if (employeeObj instanceof Map) {
                Map<String, Object> employeeMap = (Map<String, Object>) employeeObj;
                com.register.example.entity.Employee employee = new com.register.example.entity.Employee();
                employee.setEmployeeId(employeeMap.get(CONST_EMPLOYEE_ID).toString());
                allocation.setEmployee(employee);
            } else if (employeeObj != null) {
                com.register.example.entity.Employee employee = new com.register.example.entity.Employee();
                employee.setEmployeeId(employeeObj.toString());
                allocation.setEmployee(employee);
            }

            allocation.setConditionAtIssue(
                    requestBody.get(CONST_CONDITION_AT_ISSUE) != null
                            ? requestBody.get(CONST_CONDITION_AT_ISSUE).toString()
                            : null);
            allocation.setAccessoriesIssued(
                    requestBody.get(CONST_ACCESSORIES_ISSUED) != null
                            ? requestBody.get(CONST_ACCESSORIES_ISSUED).toString()
                            : null);

            // Map expectedReturnDate (sent as "yyyy-MM-dd" string from frontend)
            if (requestBody.get(CONST_EXPECTED_RETURN_DATE) != null
                    && !requestBody.get(CONST_EXPECTED_RETURN_DATE).toString().isEmpty()) {
                allocation
                        .setExpectedReturnDate(
                                java.time.LocalDate.parse(requestBody.get(CONST_EXPECTED_RETURN_DATE).toString()));
            }

            String issuedImageBase64 = (String) requestBody.get("issuedImage");

            AssetAllocation result = allocationService.allocateAsset(allocation, issuedImageBase64, userId);

            // Log successful asset allocation
            HashMap<String, Object> allocationResult = new HashMap<>();
            allocationResult.put(CONST_ALLOCATION_ID, result.getId());
            allocationResult.put("assetId", result.getAsset().getId());
            allocationResult.put(CONST_EMPLOYEE_ID, result.getEmployee().getEmployeeId());
            allocationResult.put(CONST_EXPECTED_RETURN_DATE, result.getExpectedReturnDate());

            auditService.logCustomAction("ALLOCATE_ASSET", CONST_ASSET_ALLOCATION_UPPER, CONST_ASSET_ALLOCATION,
                    result.getId(),
                    userId, "USER", "Asset allocated successfully", auditRequest, allocationResult, null, request);

            java.util.Map<String, Object> responseMap = new java.util.HashMap<>();
            responseMap.put("id", result.getId());
            responseMap.put("message", "Success");
            return ResponseEntity.ok(responseMap);
        } catch (Exception e) {
            e.printStackTrace();
            try {
                auditService.logCustomAction("ALLOCATE_ASSET", CONST_ASSET_ALLOCATION_UPPER, CONST_ASSET_ALLOCATION,
                        null,
                        userId, "USER", "Failed to allocate asset - Error: " + e.getMessage(), requestBody, null, null,
                        request);
            } catch (Exception auditEx) {
                logger.error("Audit log failed: {}", auditEx.getMessage());
            }
            return ResponseEntity.internalServerError().body("Error: " + e.getMessage());
        }
    }

    @PostMapping("/{id}/return")
    public ResponseEntity<Object> processReturn(
            @PathVariable Long id,
            @RequestBody java.util.Map<String, String> returnData,
            HttpServletRequest request) {

        String conditionAtReturn = returnData.get(CONST_CONDITION_AT_RETURN);
        String returnImage = returnData.get(CONST_RETURN_IMAGE);
        String damageNotes = returnData.get(CONST_DAMAGE_NOTES);
        String verifiedBy = returnData.get(CONST_VERIFIED_BY);
        String userId = returnData.get("userId");

        try {
            AssetAllocation allocation = allocationRepository.findById(id).orElse(null);
            if (allocation == null) {
                return ResponseEntity.status(404).body("Allocation not found");
            }

            // Store return data for audit
            HashMap<String, Object> returnRequest = new HashMap<>();
            returnRequest.put(CONST_CONDITION_AT_RETURN, conditionAtReturn);
            returnRequest.put(CONST_DAMAGE_NOTES, damageNotes);
            returnRequest.put(CONST_VERIFIED_BY, verifiedBy);
            returnRequest.put(CONST_RETURN_IMAGE, returnImage != null ? "[IMAGE_DATA]" : null);

            AssetAllocation result = allocationService.processReturn(id, conditionAtReturn, returnImage, damageNotes,
                    verifiedBy, userId);

            // Log successful asset return
            HashMap<String, Object> returnResult = new HashMap<>();
            returnResult.put(CONST_ALLOCATION_ID, result.getId());
            returnResult.put(CONST_RETURN_DATE, result.getReturnDate());
            returnResult.put(CONST_CONDITION_AT_RETURN, result.getConditionAtReturn());
            returnResult.put(CONST_DAMAGE_NOTES, result.getDamageNotes());
            returnResult.put(CONST_VERIFIED_BY, result.getVerifiedBy());

            auditService.logCustomAction("RETURN_ASSET", CONST_ASSET_ALLOCATION_UPPER, CONST_ASSET_ALLOCATION, id,
                    userId, "USER", "Asset returned successfully", returnRequest, returnResult, null, request);

            java.util.Map<String, Object> responseMap = new java.util.HashMap<>();
            responseMap.put("id", result.getId());
            responseMap.put("message", "Success");
            return ResponseEntity.ok(responseMap);
        } catch (Exception e) {
            auditService.logCustomAction("RETURN_ASSET", CONST_ASSET_ALLOCATION_UPPER, CONST_ASSET_ALLOCATION, id,
                    userId, "USER", "Failed to return asset - Error: " + e.getMessage(), returnData, null, null,
                    request);
            return ResponseEntity.badRequest()
                    .body(java.util.Map.of("message", "Failed to return asset: " + e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteAllocation(
            @PathVariable Long id,
            @RequestParam String userId,
            HttpServletRequest request) {
        try {
            // Get allocation details before deletion for audit
            AssetAllocation allocation = allocationRepository.findById(id).orElse(null);

            if (allocation == null) {
                auditService.logCustomAction(CONST_DELETE_ASSET_ALLOCATION, CONST_ASSET_ALLOCATION_UPPER,
                        CONST_ASSET_ALLOCATION, id,
                        userId, "USER", "Failed to delete asset allocation - Allocation not found", null, null, null,
                        request);
                return ResponseEntity.notFound().build();
            }

            HashMap<String, Object> deletedAllocation = new HashMap<>();
            deletedAllocation.put(CONST_ALLOCATION_ID, allocation.getId());
            deletedAllocation.put(CONST_ALLOCATION_DATE, allocation.getAllocationDate());
            deletedAllocation.put("assetId", allocation.getAsset().getId());
            deletedAllocation.put(CONST_EMPLOYEE_ID, allocation.getEmployee().getEmployeeId());
            deletedAllocation.put(CONST_CONDITION_AT_ISSUE, allocation.getConditionAtIssue());

            allocationService.deleteAllocation(id, userId);

            // Log successful allocation deletion
            auditService.logCustomAction(CONST_DELETE_ASSET_ALLOCATION, CONST_ASSET_ALLOCATION_UPPER,
                    CONST_ASSET_ALLOCATION, id,
                    userId, "USER", "Asset allocation deleted successfully", deletedAllocation, null, null, request);

            return ResponseEntity.ok(java.util.Map.of("message", "Allocation deleted successfully"));
        } catch (Exception e) {
            auditService.logCustomAction(CONST_DELETE_ASSET_ALLOCATION, CONST_ASSET_ALLOCATION_UPPER,
                    CONST_ASSET_ALLOCATION, id,
                    userId, "USER", "Failed to delete asset allocation - Error: " + e.getMessage(), null, null, null,
                    request);
            return ResponseEntity.badRequest()
                    .body(java.util.Map.of("message", "Failed to delete allocation: " + e.getMessage()));
        }
    }

    @PutMapping("/{assetId}/acknowledge")
    public ResponseEntity<?> acknowledgeAllocation(
            @PathVariable Long assetId,
            @RequestBody(required = false) Map<String, Object> body,
            HttpServletRequest request) {
        try {
            AssetAllocation allocation = allocationService.acknowledgeAllocation(assetId, body, request);
            Map<String, Object> resp = new HashMap<>();
            resp.put("id", allocation.getId());
            resp.put("acknowledgementStatus",
                    allocation.getAcknowledgementStatus() != null ? allocation.getAcknowledgementStatus().name()
                            : "ACKNOWLEDGED");
            resp.put("acknowledgementTimestamp",
                    allocation.getAcknowledgementTimestamp() != null
                            ? allocation.getAcknowledgementTimestamp().toString()
                            : null);
            resp.put("message", "Asset receipt acknowledged successfully");
            return ResponseEntity.ok(resp);
        } catch (org.springframework.web.server.ResponseStatusException e) {
            return ResponseEntity.status(e.getStatusCode())
                    .body(Map.of("message", e.getReason() != null ? e.getReason() : "Unable to acknowledge asset"));
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            return ResponseEntity.status(409)
                    .body(Map.of("message", "Asset allocation is already acknowledged"));
        } catch (Exception e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", e.getMessage() != null ? e.getMessage() : "Unable to acknowledge asset"));
        }
    }

    @GetMapping("/{assetId}/acceptance-preview")
    public ResponseEntity<?> getAcceptancePreview(@PathVariable Long assetId, HttpServletRequest request) {
        try {
            return ResponseEntity.ok(acceptanceService.getAcceptancePreview(assetId, request));
        } catch (org.springframework.web.server.ResponseStatusException e) {
            return ResponseEntity.status(e.getStatusCode())
                    .body(Map.of("message",
                            e.getReason() != null ? e.getReason() : "Unable to load acceptance preview"));
        } catch (Exception e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message",
                            e.getMessage() != null ? e.getMessage() : "Unable to load acceptance preview"));
        }
    }

    @GetMapping("/{assetId}/acceptance-record")
    public ResponseEntity<?> getAcceptanceRecord(@PathVariable Long assetId, HttpServletRequest request) {
        try {
            return ResponseEntity.ok(acceptanceService.getAcceptanceRecordForAsset(assetId, request));
        } catch (org.springframework.web.server.ResponseStatusException e) {
            return ResponseEntity.status(e.getStatusCode())
                    .body(Map.of("message",
                            e.getReason() != null ? e.getReason() : "Unable to load acceptance record"));
        } catch (Exception e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message",
                            e.getMessage() != null ? e.getMessage() : "Unable to load acceptance record"));
        }
    }

    @GetMapping("/{assetId}/acceptance-record/pdf")
    public ResponseEntity<?> downloadAcceptanceRecordPdf(@PathVariable Long assetId, HttpServletRequest request) {
        try {
            com.register.example.service.AssetAcceptanceService.PdfRecordContext ctx =
                    acceptanceService.getAcceptanceRecordAndTemplateForPdf(assetId, request);
            byte[] pdfBytes = acceptancePdfService.generatePdf(ctx.record(), ctx.template());
            String filename = acceptancePdfService.buildSanitizedFilename(ctx.record());

            return ResponseEntity.ok()
                    .contentType(org.springframework.http.MediaType.APPLICATION_PDF)
                    .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                    .header(org.springframework.http.HttpHeaders.CACHE_CONTROL, "no-store")
                    .body(pdfBytes);
        } catch (org.springframework.web.server.ResponseStatusException e) {
            return ResponseEntity.status(e.getStatusCode())
                    .body(Map.of("message", e.getReason() != null ? e.getReason() : "Unable to download signed form"));
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("message", "Unable to generate signed acceptance PDF"));
        }
    }
}
