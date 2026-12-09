package com.register.example.service;

import com.register.example.entity.AssetAllocation;
import com.register.example.entity.AssetMaster;
import com.register.example.repository.AssetAllocationRepository;
import com.register.example.dto.EmployeeAssetDTO;
import com.register.example.entity.AssetAllocation;
import com.register.example.repository.AssetMasterRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Map;
import java.util.HashMap;
import java.util.Optional;
import java.util.stream.Collectors;
import com.register.example.entity.Employee;
import com.register.example.repository.EmployeeRepository;

@Service
public class AssetMasterService {

    private static final String CONST_ASSET_TAG = "Asset Tag";
    private static final String CONST_SERIAL_NUMBER = "Serial Number";
    private static final String CONST_STATUS = "Status";
    private static final String TYPE_STATUS = "STATUS";
    private static final String CONST_CONDITION = "Condition";
    private static final String TYPE_CONDITION = "CONDITION";

    @Autowired
    private AssetMasterRepository assetMasterRepository;

    @Autowired
    private AssetAllocationRepository allocationRepository;

    @Autowired
    private com.register.example.repository.AssetAuditLogRepository auditLogRepository;

    @Autowired
    private AssetAuditService auditService;

    @Autowired
    private AssetDropdownOptionService dropdownOptionService;

    @Autowired
    private com.register.example.repository.AssetCategoryRepository categoryRepository;

    @Autowired
    private com.register.example.repository.AssetFieldConfigRepository fieldConfigRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private AssetAllocationService allocationService;

    @Autowired
    private com.register.example.repository.AssetRequestRepository requestRepository;

    @Autowired
    private com.register.example.repository.AssetContractRepository contractRepository;

    @Autowired(required = false)
    private com.register.example.procurementv2.service.NumberSeriesService numberSeriesService;

    @Autowired(required = false)
    private com.register.example.repository.AssetAcceptanceRecordRepository acceptanceRecordRepository;

    @org.springframework.transaction.annotation.Transactional
    public void fixReturnedAssetStatuses() {
        try {
            System.out.println("[AssetFix] Starting asset status integrity check...");
            java.util.List<AssetMaster> assets = assetMasterRepository.findAll();
            int fixedReturned = 0;
            int fixedAllocated = 0;
            for (AssetMaster asset : assets) {
                // Check if this asset has an ACTIVE allocation
                java.util.List<com.register.example.entity.AssetAllocation> activeAllocs = allocationRepository
                        .findByAssetAndActiveTrue(asset);
                boolean hasActiveAllocation = !activeAllocs.isEmpty();

                java.util.Map<String, String> map = asset.getDynamicValues();
                if (map == null)
                    continue;

                if (hasActiveAllocation) {
                    // Asset IS allocated — fix any stale IN_STOCK in dynamicValues
                    boolean hasWrongStatus = false;
                    for (java.util.Map.Entry<String, String> entry : map.entrySet()) {
                        if ((entry.getKey().equalsIgnoreCase("Status")
                                || entry.getKey().equalsIgnoreCase("Asset Status"))
                                && "IN_STOCK".equalsIgnoreCase(entry.getValue())) {
                            hasWrongStatus = true;
                            break;
                        }
                    }
                    if (hasWrongStatus || "IN_STOCK".equalsIgnoreCase(asset.getStatus())) {
                        // Restore correct ALLOCATED state
                        map.keySet().removeIf(k -> k.equalsIgnoreCase("Status") || k.equalsIgnoreCase("Asset Status"));
                        map.put("Status", "ALLOCATED");
                        map.put("Asset Status", "ALLOCATED");
                        asset.setStatus("ALLOCATED");
                        asset.setLifecycleState(com.register.example.entity.AssetLifecycleState.ACCEPTED);
                        assetMasterRepository.save(asset);
                        fixedAllocated++;
                        System.out.println("[AssetFix] Restored ALLOCATED for id=" + asset.getId() + " tag="
                                + asset.getAssetTag());
                    }
                } else if (asset.getAssignedToEmployee() != null) {
                    // Asset has an assigned employee but is missing an active AssetAllocation
                    // record — auto-create it!
                    try {
                        AssetAllocation newAlloc = new AssetAllocation();
                        newAlloc.setAsset(asset);
                        newAlloc.setEmployee(asset.getAssignedToEmployee());
                        newAlloc.setTenantId(asset.getTenantId());
                        newAlloc.setConditionAtIssue(
                                asset.getConditionAtStock() != null ? asset.getConditionAtStock() : "Good");
                        allocationService.allocateAsset(newAlloc, null, "SYSTEM_SYNC");
                        fixedAllocated++;
                        System.out.println("[AssetFix] Auto-created missing allocation for assigned asset: id="
                                + asset.getId() + " tag=" + asset.getAssetTag());
                    } catch (Exception ex) {
                        System.err.println("[AssetFix] Failed to auto-create allocation for asset " + asset.getId()
                                + ": " + ex.getMessage());
                    }
                } else {
                    // Asset is NOT allocated - check if it wrongly has an allocated status
                    String entityStatus = asset.getStatus();
                    boolean hasWrongStatus = false;

                    if ("ALLOCATED".equalsIgnoreCase(entityStatus) || "ACCEPTED".equalsIgnoreCase(entityStatus)
                            || "ASSIGNED".equalsIgnoreCase(entityStatus)
                            || "PENDING_ACCEPTANCE".equalsIgnoreCase(entityStatus)) {
                        hasWrongStatus = true;
                    }
                    com.register.example.entity.AssetLifecycleState lcState = asset.getLifecycleState();
                    if (lcState == com.register.example.entity.AssetLifecycleState.ALLOCATED ||
                            lcState == com.register.example.entity.AssetLifecycleState.ACCEPTED ||
                            lcState == com.register.example.entity.AssetLifecycleState.PENDING_ACCEPTANCE ||
                            lcState == com.register.example.entity.AssetLifecycleState.ASSIGNED) {
                        hasWrongStatus = true;
                    }

                    for (java.util.Map.Entry<String, String> entry : map.entrySet()) {
                        String key = entry.getKey();
                        String val = entry.getValue();
                        if ((key.equalsIgnoreCase("Status") || key.equalsIgnoreCase("Asset Status"))
                                && ("ACCEPTED".equalsIgnoreCase(val) || "ALLOCATED".equalsIgnoreCase(val)
                                        || "ASSIGNED".equalsIgnoreCase(val))) {
                            hasWrongStatus = true;
                            break;
                        }
                    }

                    if (hasWrongStatus) {
                        // Force back to IN_STOCK
                        map.keySet().removeIf(k -> k.equalsIgnoreCase("Status") || k.equalsIgnoreCase("Asset Status"));
                        map.put("Status", "IN_STOCK");
                        map.put("Asset Status", "IN_STOCK");
                        asset.setStatus("IN_STOCK");
                        asset.setLifecycleState(com.register.example.entity.AssetLifecycleState.RETURNED);
                        assetMasterRepository.save(asset);
                        fixedReturned++;
                        System.out.println("[AssetFix] Forced unallocated asset back to IN_STOCK: id=" + asset.getId()
                                + " tag=" + asset.getAssetTag());
                    }
                }
            }
            System.out.println("[AssetFix] Done. Fixed " + fixedReturned + " returned + " + fixedAllocated
                    + " allocated asset(s).");
        } catch (Exception e) {
            System.err.println("[AssetFix] Failed: " + e.getMessage());
            e.printStackTrace();
        }
    }

    public List<AssetMaster> getAllAssets() {
        List<AssetMaster> assets = assetMasterRepository.findByActiveTrue();
        assets.forEach(this::calculateBookValue);
        return assets;
    }

    @Transactional(readOnly = true)
    public List<AssetMaster> getAllAssets(String tenantId) {
        List<AssetMaster> assets;
        if (tenantId != null && !tenantId.isBlank()) {
            assets = assetMasterRepository.findByActiveTrueAndTenantId(tenantId);
        } else {
            assets = java.util.Collections.emptyList();
        }
        assets.forEach(this::calculateBookValue);
        return assets;
    }

    @Transactional(readOnly = true)
    public List<AssetMaster> getDisposedAssets(String tenantId) {
        if (tenantId == null || tenantId.isBlank()) {
            return java.util.Collections.emptyList();
        }
        List<AssetMaster> assets = assetMasterRepository.findDisposedAssetsByTenantId(tenantId);
        assets.forEach(this::calculateBookValue);
        return assets;
    }

    @Transactional(readOnly = true)
    public List<AssetMaster> getDeletedAssets(String tenantId) {
        if (tenantId == null || tenantId.isBlank()) {
            return java.util.Collections.emptyList();
        }
        return assetMasterRepository.findByActiveFalseAndTenantId(tenantId);
    }

    @Transactional(readOnly = true)
    public List<AssetMaster> getAssetsForUserContext(String userId, String context, boolean isManager,
            boolean isITAdmin, String tenantId) {
        List<AssetMaster> result;
        if ("ORG".equalsIgnoreCase(context)) {
            if (isITAdmin) {
                result = getAllAssets(tenantId);
            } else {
                result = new java.util.ArrayList<>();
            }
        } else if ("TEAM".equalsIgnoreCase(context)) {
            if (isManager || isITAdmin) {
                List<Employee> teamMembers = employeeRepository.findByAssignedManagerId(userId);
                List<String> teamIds = teamMembers.stream().map(Employee::getEmployeeId).collect(Collectors.toList());
                List<AssetMaster> allActive = getAllAssets(tenantId);
                result = allActive.stream()
                        .filter(a -> a.getAssignedToEmployee() != null
                                && teamIds.contains(a.getAssignedToEmployee().getEmployeeId()))
                        .collect(Collectors.toList());
                result.forEach(this::calculateBookValue);
            } else {
                result = new java.util.ArrayList<>();
            }
        } else {
            // "MY" context (default)
            if (tenantId != null && !tenantId.isBlank()) {
                result = assetMasterRepository.findByAssignedToEmployee_EmployeeIdAndActiveTrueAndTenantId(userId,
                        tenantId);
            } else {
                result = assetMasterRepository.findByAssignedToEmployee_EmployeeIdAndActiveTrue(userId);
            }
            result.forEach(this::calculateBookValue);
        }
        return result;
    }

    // Backward-compatible overload (no tenant filter — for internal/legacy calls)
    @Transactional(readOnly = true)
    public List<AssetMaster> getAssetsForUserContext(String userId, String context, boolean isManager,
            boolean isITAdmin) {
        return getAssetsForUserContext(userId, context, isManager, isITAdmin, null);
    }

    @Transactional(readOnly = true)
    public List<EmployeeAssetDTO> getAssetsByEmployeeId(String employeeId, String tenantId) {
        if (employeeId == null || employeeId.trim().isEmpty()) {
            return java.util.Collections.emptyList();
        }

        String cleanId = employeeId.trim();
        String shortId = cleanId;
        if (cleanId.contains("_")) {
            shortId = cleanId.substring(cleanId.lastIndexOf("_") + 1);
        } else if (cleanId.contains("-")) {
            shortId = cleanId.substring(cleanId.lastIndexOf("-") + 1);
        }

        List<AssetMaster> assets;
        if (tenantId != null && !tenantId.isBlank()) {
            assets = assetMasterRepository.findByAssignedToEmployee_EmployeeIdAndActiveTrueAndTenantId(cleanId,
                    tenantId);
            if ((assets == null || assets.isEmpty()) && !cleanId.equalsIgnoreCase(shortId)) {
                assets = assetMasterRepository.findByAssignedToEmployee_EmployeeIdAndActiveTrueAndTenantId(shortId,
                        tenantId);
            }
        } else {
            assets = assetMasterRepository.findByAssignedToEmployee_EmployeeIdAndActiveTrue(cleanId);
            if ((assets == null || assets.isEmpty()) && !cleanId.equalsIgnoreCase(shortId)) {
                assets = assetMasterRepository.findByAssignedToEmployee_EmployeeIdAndActiveTrue(shortId);
            }
        }

        if (assets == null) {
            assets = java.util.Collections.emptyList();
        }

        Map<String, String> approverNameCache = new java.util.HashMap<>();

        List<EmployeeAssetDTO> dtoList = assets.stream().map(asset -> {
            EmployeeAssetDTO dto = new EmployeeAssetDTO();
            dto.setId(asset.getId());
            dto.setAssetName(
                    asset.getDynamicValues() != null ? asset.getDynamicValues().get("Asset Model Name") : null);
            Map<String, String> dv = asset.getDynamicValues();
            String resolvedCategory = asset.getCategory() != null ? asset.getCategory().getName() : null;
            if ((resolvedCategory == null || resolvedCategory.isBlank()) && asset.getSubCategory() != null) {
                resolvedCategory = asset.getSubCategory().getName();
            }
            if ((resolvedCategory == null || resolvedCategory.isBlank()) && dv != null) {
                for (String key : new String[] { "Asset Category", "Category", "Sub-category", "Sub Category",
                        "Subcategory" }) {
                    String val = dv.get(key);
                    if (val != null && !val.isBlank()) {
                        resolvedCategory = val;
                        break;
                    }
                }
            }
            dto.setCategoryName(resolvedCategory);
            dto.setAssetTag(asset.getAssetTag() != null ? asset.getAssetTag()
                    : (dv != null ? dv.get("Asset Tag") : null));
            dto.setSerialNumber(asset.getSerialNumber());

            String resolvedCondition = asset.getConditionAtStock();
            if ((resolvedCondition == null || resolvedCondition.isBlank()) && dv != null) {
                for (String key : new String[] { "Asset Condition", "Condition", "Condition At Stock", "condition" }) {
                    String val = dv.get(key);
                    if (val != null && !val.isBlank()) {
                        resolvedCondition = val;
                        break;
                    }
                }
            }
            dto.setCondition(resolvedCondition);
            dto.setWarrantyTill(dv != null ? dv.get("Warranty End Date") : null);
            dto.setDynamicValues(dv);
            dto.setTechnicalSpecs(asset.getTechnicalSpecs());

            String resolvedLocation = (asset.getLocation() != null && !asset.getLocation().isBlank())
                    ? asset.getLocation().trim()
                    : (dv != null && dv.get("Location") != null && !dv.get("Location").isBlank()
                            ? dv.get("Location").trim()
                            : null);
            dto.setLocation(resolvedLocation);

            if (allocationRepository != null) {
                try {
                    List<AssetAllocation> activeAllocations = allocationRepository.findByAssetAndActiveTrue(asset);
                    if (activeAllocations != null && !activeAllocations.isEmpty()) {
                        AssetAllocation allocation = activeAllocations.get(0);
                        dto.setAssignedDate(allocation.getAllocationDate());
                        dto.setAcknowledgementTimestamp(allocation.getAcknowledgementTimestamp());

                        if (acceptanceRecordRepository != null && allocation.getId() != null) {
                            Optional<com.register.example.entity.AssetAcceptanceRecord> accRec =
                                    acceptanceRecordRepository.findByAllocationId(allocation.getId());
                            if (accRec.isPresent()) {
                                dto.setTermsVersion(accRec.get().getTermsVersion());
                                dto.setLegacyAcknowledgement(false);
                            } else if (allocation.getAcknowledgementStatus() == AssetAllocation.AcknowledgementStatus.ACKNOWLEDGED) {
                                dto.setTermsVersion(null);
                                dto.setLegacyAcknowledgement(true);
                            }
                        }
                        if (dto.getCondition() == null || dto.getCondition().isBlank()) {
                            dto.setCondition(allocation.getConditionAtIssue());
                        }
                        dto.setReturnDueDate(allocation.getExpectedReturnDate());

                        String rawAcc = allocation.getAccessoriesIssued();
                        if (rawAcc != null && !rawAcc.isBlank()) {
                            List<String> accList = java.util.Arrays.stream(rawAcc.split(","))
                                    .map(String::trim)
                                    .filter(s -> !s.isEmpty())
                                    .collect(Collectors.toList());
                            dto.setAccessoriesIssued(accList.isEmpty() ? null : accList);
                        }

                        String rawApprovedBy = allocation.getApprovedBy();
                        if (rawApprovedBy != null && !rawApprovedBy.isBlank()) {
                            String trimmedApprover = rawApprovedBy.trim();
                            if ("ADMIN".equalsIgnoreCase(trimmedApprover)) {
                                dto.setAssignedBy("Admin");
                            } else {
                                if (!approverNameCache.containsKey(trimmedApprover)) {
                                    String resolvedApprover = employeeRepository.findByEmployeeId(trimmedApprover)
                                            .filter(emp -> tenantId == null || tenantId.isBlank()
                                                    || tenantId.equalsIgnoreCase(emp.getTenantId()))
                                            .map(emp -> {
                                                String fn = emp.getFirstName() != null ? emp.getFirstName().trim() : "";
                                                String ln = emp.getLastName() != null ? emp.getLastName().trim() : "";
                                                String full = (fn + " " + ln).trim();
                                                return full.isEmpty() ? null : full;
                                            })
                                            .orElse(null);
                                    approverNameCache.put(trimmedApprover, resolvedApprover);
                                }
                                dto.setAssignedBy(approverNameCache.get(trimmedApprover));
                            }
                        }
                    }
                } catch (Exception ignored) {
                }
            }

            if (requestRepository != null) {
                try {
                    java.util.List<com.register.example.entity.AssetRequest> openIssues = requestRepository
                            .findByLinkedAssetIdAndStatusNot(asset.getId(), "APPROVED");
                    if (openIssues != null) {
                        boolean hasIssue = openIssues.stream()
                                .anyMatch(req -> req != null && "ISSUE".equalsIgnoreCase(req.getRequestType())
                                        && !"APPROVED".equalsIgnoreCase(req.getStatus())
                                        && !"REJECTED".equalsIgnoreCase(req.getStatus()));
                        dto.setHasOpenIssue(hasIssue);
                    }
                } catch (Exception ignored) {
                }
            }

            return dto;
        }).collect(Collectors.toList());

        return dtoList;
    }

    @Transactional(readOnly = true)
    public AssetMaster getAssetById(Long id, String tenantId) {
        AssetMaster asset;
        if (tenantId != null && !tenantId.isBlank()) {
            asset = assetMasterRepository.findByIdAndTenantId(id, tenantId).orElse(null);
        } else {
            asset = assetMasterRepository.findById(id).orElse(null);
        }
        if (asset != null) {
            calculateBookValue(asset);
        }
        return asset;
    }

    @Transactional
    @CacheEvict(value = "assetAllocations", allEntries = true)
    public AssetMaster createAsset(AssetMaster asset, String userId) {
        System.out.println("=== CREATE ASSET DEBUG ===");

        normalizeDynamicValues(asset);
        validateAssetDynamicFields(asset.getDynamicValues());
        validateAssetDates(asset.getPurchaseDate(), asset.getWarrantyEndDate());

        System.out.println("Service: Creating asset with dynamic values: " + asset.getDynamicValues());
        System.out.println("Asset object: " + asset);
        System.out.println("Category: " + asset.getCategory());
        System.out.println("Sub-category: " + asset.getSubCategory());

        Map<String, String> dynamicValues = asset.getDynamicValues();
        resolveAndEnsureAssetTag(asset, dynamicValues);
        dynamicValues = asset.getDynamicValues();

        // Sync fixed entity columns from dynamicValues
        autoSyncFixedFields(asset, dynamicValues);

        // Status is only explicitly set if an employee is provided during creation
        if (asset.getStatus() == null || asset.getStatus().trim().isEmpty()) {
            if (asset.getAssignedToEmployee() != null) {
                asset.setStatus(AssetMaster.Constants.ALLOCATED);
            }
        }

        checkUniqueAssetTagAndSerial(asset, dynamicValues);

        boolean autoGeneratedAssetId = (asset.getAssetId() == null || asset.getAssetId().isEmpty());
        ensureCreatedByAndAssetId(asset, userId);
        asset.setActive(true);
        // tenantId is set by controller before calling createAsset; if not set, leave
        // null

        System.out.println("Service: Saving dropdown options for dynamic values...");
        saveDropdownOptionsFromDynamicValues(dynamicValues);

        System.out.println("Service: Persisting asset to repository...");
        validateUniqueFields(asset, null);

        System.out
                .println("Service: Saved Asset Tag: " + (asset.getAssetTag() != null ? asset.getAssetTag() : "FAILED"));

        AssetMaster savedAsset = saveWithAssetIdRetry(asset, autoGeneratedAssetId);

        handleInitialAllocation(savedAsset, userId);

        System.out.println("Service: Logging audit for " + savedAsset.getAssetTag());
        auditService.log("CREATE", savedAsset.getId(), savedAsset.getAssetTag(), userId, null, "Asset Created");
        calculateBookValue(savedAsset);
        return savedAsset;
    }

    @Transactional
    @CacheEvict(value = "assetAllocations", allEntries = true)
    public AssetMaster upsertAssetFromImport(AssetMaster existingAsset, AssetMaster incomingAsset,
            Map<String, String> incomingDynamicValues, String userId) {
        System.out.println("=== UPSERT ASSET FROM IMPORT: " + existingAsset.getAssetTag() + " ===");

        // 1. Update Category if valid and provided
        if (incomingAsset.getCategory() != null
                && !"Uncategorized".equalsIgnoreCase(incomingAsset.getCategory().getName())) {
            existingAsset.setCategory(incomingAsset.getCategory());
        }

        // 2. Update SubCategory if provided
        if (incomingAsset.getSubCategory() != null) {
            existingAsset.setSubCategory(incomingAsset.getSubCategory());
        }

        // 3. Update Price if provided
        if (incomingAsset.getPrice() != null) {
            existingAsset.setPrice(incomingAsset.getPrice());
        }

        // 4. Update Location if provided
        if (incomingAsset.getLocation() != null && !incomingAsset.getLocation().trim().isEmpty()) {
            existingAsset.setLocation(incomingAsset.getLocation().trim());
        }

        // 5. Update Status if provided
        if (incomingAsset.getStatus() != null && !incomingAsset.getStatus().trim().isEmpty()) {
            existingAsset.setStatus(incomingAsset.getStatus().trim());
        }

        // 6. Update Condition if provided
        if (incomingAsset.getConditionAtStock() != null && !incomingAsset.getConditionAtStock().trim().isEmpty()) {
            existingAsset.setConditionAtStock(incomingAsset.getConditionAtStock().trim());
        }

        // 7. Update Notes if provided
        if (incomingAsset.getNotes() != null && !incomingAsset.getNotes().trim().isEmpty()) {
            existingAsset.setNotes(incomingAsset.getNotes().trim());
        }

        // 8. Merge Dynamic Values surgically
        Map<String, String> existingDv = existingAsset.getDynamicValues();
        if (existingDv == null) {
            existingDv = new HashMap<>();
            existingAsset.setDynamicValues(existingDv);
        }
        if (incomingDynamicValues != null) {
            for (Map.Entry<String, String> entry : incomingDynamicValues.entrySet()) {
                String k = entry.getKey();
                String v = entry.getValue();
                if (v != null && !v.trim().isEmpty() && !k.startsWith("_")) {
                    putDynamicValueCaseInsensitive(existingDv, k, v.trim());
                }
            }
        }

        // Guarantee Asset Tag & Serial Number match
        putDynamicValueCaseInsensitive(existingDv, CONST_ASSET_TAG, existingAsset.getAssetTag());
        if (existingAsset.getSerialNumber() != null) {
            putDynamicValueCaseInsensitive(existingDv, CONST_SERIAL_NUMBER, existingAsset.getSerialNumber());
        }

        // 9. Sync fixed fields and employee allocation
        autoSyncFixedFields(existingAsset, existingDv);

        // 10. Recalculate book value
        calculateBookValue(existingAsset);

        // 11. Save
        AssetMaster saved = assetMasterRepository.save(existingAsset);

        // 12. Audit log
        auditService.log("UPDATE", saved.getId(), saved.getAssetTag(), userId, null, "Asset updated via bulk import");

        return saved;
    }

    private void calculateBookValue(AssetMaster asset) {
        try {
            String method = asset.getDepreciationMethod() != null ? asset.getDepreciationMethod()
                    : (asset.getCategory() != null && asset.getCategory().getDepreciationMethod() != null
                            ? asset.getCategory().getDepreciationMethod()
                            : "NONE");
            Integer lifeMonths = asset.getUsefulLifeMonths() != null ? asset.getUsefulLifeMonths()
                    : (asset.getCategory() != null && asset.getCategory().getUsefulLifeMonths() != null
                            ? asset.getCategory().getUsefulLifeMonths()
                            : 0);
            Double salvageValue = asset.getSalvageValue() != null ? asset.getSalvageValue()
                    : (asset.getCategory() != null && asset.getCategory().getSalvageValue() != null
                            ? asset.getCategory().getSalvageValue()
                            : 0.0);

            Double price = 0.0;
            if (asset.getDynamicValues() != null && asset.getDynamicValues().containsKey("Price")) {
                String priceStr = asset.getDynamicValues().get("Price");
                if (priceStr != null && !priceStr.trim().isEmpty()) {
                    price = Double.parseDouble(priceStr.replaceAll("[^\\d.]", ""));
                }
            }

            if ("NONE".equalsIgnoreCase(method) || price == 0.0 || lifeMonths == null || lifeMonths <= 0) {
                asset.setCurrentBookValue(price);
                return;
            }

            java.time.LocalDate purchaseDate = asset.getCreatedAt() != null ? asset.getCreatedAt().toLocalDate()
                    : java.time.LocalDate.now();
            java.time.LocalDate now = java.time.LocalDate.now();
            long monthsElapsed = java.time.temporal.ChronoUnit.MONTHS.between(purchaseDate, now);
            if (monthsElapsed < 0)
                monthsElapsed = 0;
            if (monthsElapsed > lifeMonths)
                monthsElapsed = lifeMonths;

            if ("STRAIGHT_LINE".equalsIgnoreCase(method)) {
                double depreciationPerMonth = (price - salvageValue) / lifeMonths;
                double currentVal = price - (depreciationPerMonth * monthsElapsed);
                asset.setCurrentBookValue(Math.max(currentVal, salvageValue));
            } else if ("DECLINING_BALANCE".equalsIgnoreCase(method)) {
                if (salvageValue <= 0)
                    salvageValue = 1.0; // avoid div by zero or negative base log
                double rate = 1.0 - Math.pow(salvageValue / price, 1.0 / lifeMonths);
                double currentVal = price * Math.pow(1 - rate, monthsElapsed);
                asset.setCurrentBookValue(Math.max(currentVal, salvageValue));
            } else {
                asset.setCurrentBookValue(price);
            }
        } catch (Exception e) {
            System.err.println("Error calculating book value: " + e.getMessage());
        }
    }

    private void normalizeDynamicValues(AssetMaster asset) {
        if (asset.getDynamicValues() != null) {
            Map<String, String> normalized = new HashMap<>();
            asset.getDynamicValues().forEach((k, v) -> {
                String existingKey = normalized.keySet().stream()
                        .filter(nk -> nk.equalsIgnoreCase(k))
                        .findFirst()
                        .orElse(k);
                normalized.put(existingKey, v);
            });
            asset.setDynamicValues(normalized);
        }
    }

    private void resolveAndEnsureAssetTag(AssetMaster asset, Map<String, String> dynamicValues) {
        String assetTag = (dynamicValues != null) ? getDynamicValueCaseInsensitive(dynamicValues, CONST_ASSET_TAG)
                : null;

        if (assetTag == null || assetTag.trim().isEmpty()) {
            assetTag = asset.getAssetTag();
        }

        if (assetTag == null || assetTag.trim().isEmpty()) {
            assetTag = "AST-" + System.currentTimeMillis();
            if (dynamicValues == null) {
                dynamicValues = new HashMap<>();
            }
            putDynamicValueCaseInsensitive(dynamicValues, CONST_ASSET_TAG, assetTag);
            asset.setDynamicValues(dynamicValues);
        } else {
            if (dynamicValues == null) {
                dynamicValues = new HashMap<>();
                asset.setDynamicValues(dynamicValues);
            }
            if (dynamicValues.keySet().stream().noneMatch(k -> k.equalsIgnoreCase(CONST_ASSET_TAG))) {
                putDynamicValueCaseInsensitive(dynamicValues, CONST_ASSET_TAG, assetTag);
            }
        }
    }

    private void checkUniqueAssetTagAndSerial(AssetMaster asset, Map<String, String> dynamicValues) {
        String tenantId = asset.getTenantId();
        String assetTag = asset.getAssetTag();
        if (assetTag != null && !assetTag.trim().isEmpty()) {
            boolean exists;
            if (tenantId != null && !tenantId.isBlank()) {
                exists = assetMasterRepository.existsByAssetTagAndActiveTrueAndTenantId(assetTag, tenantId);
            } else {
                exists = assetMasterRepository.existsByAssetTagAndActiveTrue(assetTag);
            }
            if (exists) {
                throw new IllegalArgumentException("Asset Tag '" + assetTag + "' already exists for this tenant.");
            }
        }

        String serialNumber = asset.getSerialNumber();
        if (serialNumber == null && dynamicValues != null) {
            serialNumber = getDynamicValueCaseInsensitive(dynamicValues, CONST_SERIAL_NUMBER);
        }

        if (serialNumber != null && !serialNumber.trim().isEmpty()) {
            boolean exists;
            if (tenantId != null && !tenantId.isBlank()) {
                exists = assetMasterRepository.existsBySerialNumberAndActiveTrueAndTenantId(serialNumber, tenantId);
            } else {
                exists = assetMasterRepository.existsBySerialNumberAndActiveTrue(serialNumber);
            }
            if (exists) {
                throw new IllegalArgumentException("Serial number already exists for this tenant");
            }
        }
    }

    private void ensureCreatedByAndAssetId(AssetMaster asset, String userId) {
        if (asset.getAssetId() == null || asset.getAssetId().isEmpty()) {
            asset.setAssetId(generateNextAssetId());
        }

        asset.setCreatedBy(userId);
    }

    private void saveDropdownOptionsFromDynamicValues(Map<String, String> dynamicValues) {
        if (dynamicValues != null) {
            String status = dynamicValues.keySet().stream()
                    .filter(k -> k.equalsIgnoreCase(CONST_STATUS))
                    .map(dynamicValues::get)
                    .findFirst()
                    .orElse(null);
            if (status != null) {
                String normalizedStatus = status.toUpperCase().replace(" ", "_");
                putDynamicValueCaseInsensitive(dynamicValues, CONST_STATUS, normalizedStatus);
                dropdownOptionService.addOption(TYPE_STATUS, normalizedStatus);
            }

            String condition = dynamicValues.keySet().stream()
                    .filter(k -> k.equalsIgnoreCase(CONST_CONDITION))
                    .map(dynamicValues::get)
                    .findFirst()
                    .orElse(null);
            if (condition != null) {
                dropdownOptionService.addOption(TYPE_CONDITION, condition);
            }
        }
    }

    private void handleInitialAllocation(AssetMaster savedAsset, String userId) {
        Employee assignedEmployee = savedAsset.getAssignedToEmployee();

        System.out.println("Service: Assignment Check - Employee Provided: " + (assignedEmployee != null));
        if (assignedEmployee != null) {
            System.out.println("Service: Assignment Check - Employee ID: " + assignedEmployee.getEmployeeId());
        }

        if (assignedEmployee != null && assignedEmployee.getEmployeeId() != null) {
            String empId = assignedEmployee.getEmployeeId();
            System.out.println("Service: Attempting to find employee for allocation: " + empId);
            Employee refetchedEmployee = employeeRepository.findByEmployeeId(empId)
                    .orElse(null);

            if (refetchedEmployee == null) {
                System.out.println("Service ERROR: Could not find employee " + empId + " for initial allocation");
            } else {
                System.out.println(
                        "Service: Found employee " + refetchedEmployee.getFirstName() + " for initial allocation");
                savedAsset.setAssignedToEmployee(refetchedEmployee);

                if (savedAsset.getStatus() == null || savedAsset.getStatus().trim().isEmpty()
                        || savedAsset.getStatus().equals("IN_STOCK")) {
                    savedAsset.setStatus(AssetMaster.Constants.ALLOCATED);

                    if (savedAsset.getDynamicValues() == null)
                        savedAsset.setDynamicValues(new HashMap<>());
                    putDynamicValueCaseInsensitive(savedAsset.getDynamicValues(), CONST_STATUS,
                            AssetMaster.Constants.ALLOCATED);
                    putDynamicValueCaseInsensitive(savedAsset.getDynamicValues(), "Asset Status",
                            AssetMaster.Constants.ALLOCATED);
                }

                savedAsset = assetMasterRepository.saveAndFlush(savedAsset);

                AssetAllocation allocation = new AssetAllocation();
                allocation.setAsset(savedAsset);
                allocation.setEmployee(refetchedEmployee);
                allocation.setConditionAtIssue(
                        savedAsset.getConditionAtStock() != null ? savedAsset.getConditionAtStock() : "New");

                System.out.println("Service: Calling allocationService.allocateAsset for " + savedAsset.getAssetTag());
                allocationService.allocateAsset(allocation, null, userId);

                System.out.println("Service: Allocated asset "
                        + (savedAsset.getAssetTag() != null ? savedAsset.getAssetTag() : "null") + " to " + empId
                        + " during creation via centralized service");
            }
        }
    }

    private void validateAssetDates(java.time.LocalDate purchaseDate, java.time.LocalDate warrantyEndDate) {
        if (purchaseDate != null && warrantyEndDate != null && warrantyEndDate.isBefore(purchaseDate)) {
            throw new IllegalArgumentException("Warranty / Expiry Date must be on or after Purchase Date");
        }
    }

    private void validateAssetDynamicFields(Map<String, String> dynamicValues) {
        if (dynamicValues == null)
            return;

        // Enforce positive price
        String priceStr = getDynamicValueCaseInsensitive(dynamicValues, "Price");
        if (priceStr != null && !priceStr.trim().isEmpty()) {
            try {
                double price = Double.parseDouble(priceStr.replaceAll("[^\\d.-]", ""));
                if (price < 0) {
                    throw new IllegalArgumentException("Price cannot be negative.");
                }
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("Invalid price format.");
            }
        }

        // Basic owner/department validation (e.g. non-empty if present)
        String owner = getDynamicValueCaseInsensitive(dynamicValues, "Owner");
        if (owner != null && owner.trim().isEmpty()) {
            throw new IllegalArgumentException("Owner cannot be empty if provided.");
        }

        String dept = getDynamicValueCaseInsensitive(dynamicValues, "Department");
        if (dept != null && dept.trim().isEmpty()) {
            throw new IllegalArgumentException("Department cannot be empty if provided.");
        }
    }

    @Transactional
    @CacheEvict(value = "assetAllocations", allEntries = true)
    public AssetMaster updateAsset(Long id, AssetMaster updatedAsset, String userId, String tenantId) {
        try {
            System.out.println("=== UPDATE ASSET DEBUG ===");

            validateAssetDynamicFields(updatedAsset.getDynamicValues());
            validateAssetDates(updatedAsset.getPurchaseDate(), updatedAsset.getWarrantyEndDate());

            AssetMaster existingAsset;
            if (tenantId != null && !tenantId.isBlank()) {
                existingAsset = assetMasterRepository.findByIdAndTenantId(id, tenantId)
                        .orElseThrow(() -> new RuntimeException("Asset not found"));
            } else {
                existingAsset = assetMasterRepository.findById(id)
                        .orElseThrow(() -> new RuntimeException("Asset not found"));
            }

            // Capture CURRENT assignment BEFORE dynamic value sync overrides it
            Employee oldEmployee = existingAsset.getAssignedToEmployee();

            // Get dynamic values from updated asset
            Map<String, String> updatedDynamicValues = updatedAsset.getDynamicValues();

            if (updatedDynamicValues != null) {
                // 1. Asset Tag uniqueness check
                String updatedAssetTag = getDynamicValueCaseInsensitive(updatedDynamicValues, CONST_ASSET_TAG);
                String existingAssetTag = existingAsset.getDynamicValues() != null
                        ? getDynamicValueCaseInsensitive(existingAsset.getDynamicValues(), CONST_ASSET_TAG)
                        : null;

                if (updatedAssetTag != null && !updatedAssetTag.equals(existingAssetTag)) {
                    boolean existsTag = tenantId != null && !tenantId.isBlank()
                            ? assetMasterRepository.existsByAssetTagAndActiveTrueAndTenantId(updatedAssetTag, tenantId)
                            : assetMasterRepository.existsByAssetTag(updatedAssetTag);
                    if (existsTag) {
                        throw new IllegalArgumentException("Asset Tag already exists: " + updatedAssetTag);
                    }
                }

                // 2. Serial number uniqueness check
                String updatedSerialNumber = getDynamicValueCaseInsensitive(updatedDynamicValues, CONST_SERIAL_NUMBER);
                String existingSerialNumber = existingAsset.getDynamicValues() != null
                        ? getDynamicValueCaseInsensitive(existingAsset.getDynamicValues(), CONST_SERIAL_NUMBER)
                        : null;

                if (updatedSerialNumber != null && !updatedSerialNumber.equals(existingSerialNumber)) {
                    if (!updatedSerialNumber.isEmpty()) {
                        boolean existsSerial = tenantId != null && !tenantId.isBlank()
                                ? assetMasterRepository
                                        .existsBySerialNumberAndActiveTrueAndTenantId(updatedSerialNumber, tenantId)
                                : assetMasterRepository.existsBySerialNumber(updatedSerialNumber);
                        if (existsSerial) {
                            throw new IllegalArgumentException("Serial Number already exists: " + updatedSerialNumber);
                        }
                    }
                }

                // Perform surgical update of dynamic values to avoid duplicate key errors
                Map<String, String> existingMap = existingAsset.getDynamicValues();

                Map<String, String> normalizedUpdates = new HashMap<>();
                updatedDynamicValues.forEach((key, val) -> {
                    String finalKey = key;
                    // Look for existing case-insensitive match
                    for (String existingKey : existingMap.keySet()) {
                        if (existingKey.equalsIgnoreCase(key)) {
                            finalKey = existingKey;
                            break;
                        }
                    }
                    normalizedUpdates.put(finalKey, val);
                });

                // Update existingMap surgically
                // Remove keys no longer present
                existingMap.keySet().removeIf(k -> {
                    return normalizedUpdates.keySet().stream().noneMatch(nk -> nk.equalsIgnoreCase(k));
                });

                // Update and add remaining
                existingMap.putAll(normalizedUpdates);

                // SYNC: Copy dynamic values to fixed entity columns for consistency
                autoSyncFixedFields(existingAsset, existingMap);
            }

            // Category assignment
            if (updatedAsset.getCategory() != null && updatedAsset.getCategory().getId() != null) {
                com.register.example.entity.AssetCategory cat = categoryRepository
                        .findById(updatedAsset.getCategory().getId())
                        .orElseThrow(() -> new RuntimeException("Category not found"));
                existingAsset.setCategory(cat);
            }

            // Sub-category assignment
            if (updatedAsset.getSubCategory() != null && updatedAsset.getSubCategory().getId() != null) {
                com.register.example.entity.AssetCategory subCat = categoryRepository
                        .findById(updatedAsset.getSubCategory().getId())
                        .orElseThrow(() -> new RuntimeException("Sub-category not found"));
                existingAsset.setSubCategory(subCat);
            } else {
                existingAsset.setSubCategory(null);
            }

            // Update notes if provided
            if (updatedAsset.getNotes() != null) {
                existingAsset.setNotes(updatedAsset.getNotes());
            }

            // Update purchase & warranty dates (allow clearing to null)
            existingAsset.setPurchaseDate(updatedAsset.getPurchaseDate());
            existingAsset.setWarrantyEndDate(updatedAsset.getWarrantyEndDate());

            // Ensure status and condition are saved as options from dynamic values
            Map<String, String> dv = existingAsset.getDynamicValues();
            if (dv != null) {
                String status = getDynamicValueCaseInsensitive(dv, CONST_STATUS);
                if (status != null) {
                    String normalizedStatus = status.toUpperCase().replace(" ", "_");
                    putDynamicValueCaseInsensitive(dv, CONST_STATUS, normalizedStatus);
                    dropdownOptionService.addOption(TYPE_STATUS, normalizedStatus);
                }

                String condition = getDynamicValueCaseInsensitive(dv, CONST_CONDITION);
                if (condition != null) {
                    dropdownOptionService.addOption(TYPE_CONDITION, condition);
                }
            }

            // Validate unique dynamic fields before saving (exclude current asset)
            validateUniqueFields(existingAsset, existingAsset.getId());

            // Handle Employee Assignment Sync using the pre-captured oldEmployee
            Employee newEmployee = updatedAsset.getAssignedToEmployee();

            System.out.println("Service: Update Check - Old Employee: "
                    + (oldEmployee != null ? oldEmployee.getEmployeeId() : "NONE"));
            System.out.println("Service: Update Check - New Employee: "
                    + (newEmployee != null ? newEmployee.getEmployeeId() : "NONE (json)"));

            if (newEmployee == null) {
                newEmployee = existingAsset.getAssignedToEmployee();
                System.out.println("Service: Update Check - Synced New Employee from Map: "
                        + (newEmployee != null ? newEmployee.getEmployeeId() : "NONE"));
            }

            if (newEmployee != null && newEmployee.getEmployeeId() != null) {
                String newEmpId = newEmployee.getEmployeeId();
                if (oldEmployee == null || !newEmpId.equals(oldEmployee.getEmployeeId())) {
                    System.out.println("Service: Detected employee change from "
                            + (oldEmployee != null ? oldEmployee.getEmployeeId() : "null") + " to " + newEmpId);

                    // New assignment
                    Employee employee = employeeRepository.findByEmployeeId(newEmpId)
                            .orElseThrow(() -> new RuntimeException("New employee not found: " + newEmpId));

                    // Return old if exists (re-assigning)
                    if (oldEmployee != null) {
                        System.out.println("Service: Processing return for " + oldEmployee.getEmployeeId()
                                + " before re-assigning");
                        List<AssetAllocation> activeAlcList = allocationRepository
                                .findByAssetAndActiveTrue(existingAsset);
                        if (!activeAlcList.isEmpty()) {
                            allocationService.processReturn(activeAlcList.get(0).getId(),
                                    existingAsset.getConditionAtStock() != null ? existingAsset.getConditionAtStock()
                                            : "N/A",
                                    null, "Re-assigned during edit", userId, userId);
                        }
                    }

                    // Perform new allocation via Service
                    AssetAllocation allocation = new AssetAllocation();
                    allocation.setAsset(existingAsset);
                    allocation.setEmployee(employee);
                    allocation.setConditionAtIssue(
                            existingAsset.getConditionAtStock() != null ? existingAsset.getConditionAtStock() : "N/A");

                    System.out.println(
                            "Service: Calling allocationService.allocateAsset for " + existingAsset.getAssetTag());
                    allocationService.allocateAsset(allocation, null, userId);

                    // Double check status synchronization in Map for UI display
                    putDynamicValueCaseInsensitive(existingAsset.getDynamicValues(), CONST_STATUS, "ALLOCATED");
                    putDynamicValueCaseInsensitive(existingAsset.getDynamicValues(), "Asset Status", "ALLOCATED");
                }
            } else if (oldEmployee != null) {
                // Removed assignment explicitly
                List<AssetAllocation> activeAlcList2 = allocationRepository.findByAssetAndActiveTrue(existingAsset);
                if (!activeAlcList2.isEmpty()) {
                    allocationService.processReturn(activeAlcList2.get(0).getId(),
                            existingAsset.getConditionAtStock() != null ? existingAsset.getConditionAtStock() : "N/A",
                            null, "Unassigned during edit", userId, userId);
                }
                existingAsset.setAssignedToEmployee(null);
                existingAsset.setStatus("IN_STOCK");
                putDynamicValueCaseInsensitive(existingAsset.getDynamicValues(), CONST_STATUS, "IN_STOCK");
                putDynamicValueCaseInsensitive(existingAsset.getDynamicValues(), "Asset Status", "IN_STOCK");
            }

            // Deriving final tag safely for audit
            String finalTag = existingAsset.getDynamicValues() != null
                    ? getDynamicValueCaseInsensitive(existingAsset.getDynamicValues(), CONST_ASSET_TAG)
                    : existingAsset.getAssetTag();

            System.out.println("Service: About to save updated asset...");
            AssetMaster savedAsset = assetMasterRepository.saveAndFlush(existingAsset);
            System.out.println("Service: Asset saved successfully with ID: " + savedAsset.getId());
            System.out.println("Service: Final dynamic values after save: " + savedAsset.getDynamicValues());

            auditService.log("UPDATE", savedAsset.getId(), finalTag, userId, "Asset Updated",
                    "Updated details and sync allocations");
            return savedAsset;
        } catch (Exception e) {
            System.err.println("updateAsset: " + e.getMessage());
            e.printStackTrace();
            throw e;
        }
    }

    @Transactional
    public void updateStatus(Long id, String status, String userId, String tenantId) {
        AssetMaster asset;
        if (tenantId != null && !tenantId.isBlank()) {
            asset = assetMasterRepository.findByIdAndTenantId(id, tenantId)
                    .orElseThrow(() -> new RuntimeException("Asset not found"));
        } else {
            asset = assetMasterRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Asset not found"));
        }

        if ("IN_STOCK".equalsIgnoreCase(status) || "INSTOCK".equalsIgnoreCase(status)) {
            List<AssetAllocation> activeAllocList = allocationRepository.findByAssetAndActiveTrue(asset);
            AssetAllocation activeAllocation = activeAllocList.isEmpty() ? null : activeAllocList.get(0);
            if (activeAllocation != null) {
                throw new IllegalArgumentException("Cannot set status to IN_STOCK while asset is actively allocated.");
            }
        }

        String oldStatus = asset.getStatus();
        asset.setStatus(status);

        // Sync dynamic values for UI consistency
        if (asset.getDynamicValues() == null) {
            asset.setDynamicValues(new HashMap<>());
        }
        putDynamicValueCaseInsensitive(asset.getDynamicValues(), CONST_STATUS, status);
        putDynamicValueCaseInsensitive(asset.getDynamicValues(), "Asset Status", status);

        dropdownOptionService.addOption(TYPE_STATUS, status);
        assetMasterRepository.save(asset);

        auditService.log("STATUS_CHANGE", asset.getId(), asset.getAssetTag(), userId, oldStatus, status);
    }

    public Map<String, Long> getSummary() {
        Map<String, Long> summary = new HashMap<>();

        List<Object[]> statusCounts = assetMasterRepository.countByStatusAndActiveTrueGrouped();

        long allocated = 0L;
        long inStock = 0L;
        long total = 0L;

        for (Object[] row : statusCounts) {
            String status = row[0] != null ? row[0].toString() : "UNKNOWN";
            Long count = ((Number) row[1]).longValue();

            total += count;

            String effective = status.trim().toUpperCase().replace(" ", "_");
            if (AssetMaster.Constants.ALLOCATED.equalsIgnoreCase(effective)) {
                allocated += count;
            } else if (AssetMaster.Constants.IN_STOCK.equalsIgnoreCase(effective)
                    || "INSTOCK".equalsIgnoreCase(effective)) {
                inStock += count;
            }
        }

        summary.put("total", total);
        summary.put("allocated", allocated);
        summary.put("inStock", inStock);

        return summary;
    }

    private String getEffectiveStatus(AssetMaster asset) {
        String status = asset.getStatus();
        if (status != null && !status.trim().isEmpty()) {
            return status.trim().toUpperCase().replace(" ", "_");
        }
        if (asset.getDynamicValues() != null) {
            String fromMap = getDynamicValueCaseInsensitive(asset.getDynamicValues(), CONST_STATUS);
            if (fromMap == null) {
                fromMap = getDynamicValueCaseInsensitive(asset.getDynamicValues(), "Asset Status");
            }
            if (fromMap != null && !fromMap.trim().isEmpty()) {
                return fromMap.trim().toUpperCase().replace(" ", "_");
            }
        }
        return null;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getDashboardData(String tenantId) {
        Map<String, Object> data = new HashMap<>();

        // 1. Summary
        data.put("summary", getSummary(tenantId));

        // 2. Assets (all active)
        data.put("assets", getAllAssets(tenantId));

        // 3. Categories
        data.put("categories", categoryRepository.findAll());

        // 4. Employees (active)
        data.put("employees", employeeRepository.findByActive("yes"));

        // 5. Options (STATUS, CONDITION, TEMPLATE_COLUMN)
        Map<String, List<String>> options = new HashMap<>();
        options.put(TYPE_STATUS, dropdownOptionService.getOptionsByType(TYPE_STATUS).stream().map(opt -> opt.getValue())
                .collect(Collectors.toList()));
        options.put(TYPE_CONDITION, dropdownOptionService.getOptionsByType(TYPE_CONDITION).stream()
                .map(opt -> opt.getValue()).collect(Collectors.toList()));

        // Columns with metadata (sorting, mandatory)
        data.put("templateColumns", dropdownOptionService.getOptionsByType("TEMPLATE_COLUMN"));
        data.put("options", options);

        // 6. Allocations
        List<AssetAllocation> allocations = allocationRepository.findAllWithDetails();
        List<Map<String, Object>> mappedAllocations = allocations.stream().map(a -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", a.getId());
            map.put("allocationId", a.getAllocationId());
            map.put("allocationDate", a.getCreatedAt() != null ? a.getCreatedAt().toString() : null);
            if (a.getAllocationDate() != null)
                map.put("allocationDate", a.getAllocationDate().toString());
            map.put("expectedReturnDate",
                    a.getExpectedReturnDate() != null ? a.getExpectedReturnDate().toString() : null);
            map.put("conditionAtIssue", a.getConditionAtIssue());
            map.put("accessoriesIssued", a.getAccessoriesIssued());
            map.put("active", a.isActive());
            map.put("returnDate", a.getReturnDate() != null ? a.getReturnDate().toString() : null);
            map.put("conditionAtReturn", a.getConditionAtReturn());
            map.put("damageNotes", a.getDamageNotes());
            map.put("verifiedBy", a.getVerifiedBy());

            if (a.getAsset() != null) {
                Map<String, Object> assetMap = new HashMap<>();
                assetMap.put("id", a.getAsset().getId());
                assetMap.put("assetTag", a.getAsset().getAssetTag());
                assetMap.put("status", a.getAsset().getStatus());
                if (a.getAsset().getCategory() != null) {
                    Map<String, Object> categoryMap = new HashMap<>();
                    categoryMap.put("name", a.getAsset().getCategory().getName());
                    assetMap.put("category", categoryMap);
                }
                if (a.getAsset().getDynamicValues() != null) {
                    assetMap.put("dynamicValues", a.getAsset().getDynamicValues());
                }
                map.put("asset", assetMap);
            }

            if (a.getEmployee() != null) {
                Map<String, Object> employeeMap = new HashMap<>();
                employeeMap.put("employeeId", a.getEmployee().getEmployeeId());
                employeeMap.put("firstName", a.getEmployee().getFirstName());
                employeeMap.put("lastName", a.getEmployee().getLastName());
                map.put("employee", employeeMap);
            }
            return map;
        }).collect(Collectors.toList());
        data.put("allocations", mappedAllocations);

        return data;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getAvailableAssets(String tenantId) {
        List<AssetMaster> assets = getAllAssets(tenantId);

        return assets.stream()
                .filter(a -> {
                    String s = (a.getDynamicValues() != null)
                            ? getDynamicValueCaseInsensitive(a.getDynamicValues(), CONST_STATUS)
                            : a.getStatus();
                    return s != null && s.toUpperCase().replaceAll("[^A-Z]", "").equals("INSTOCK");
                })
                .map(a -> {
                    Map<String, Object> map = new HashMap<>();
                    map.put("id", a.getId());
                    map.put("assetTag", a.getAssetTag());
                    if (a.getDynamicValues() != null) {
                        map.put("modelName", getDynamicValueCaseInsensitive(a.getDynamicValues(), "Asset Model Name"));
                    }
                    return map;
                })
                .collect(Collectors.toList());
    }

    public List<Map<String, Object>> getAuditLogs(int limit) {
        return auditService.getRecentLogs(limit);
    }

    @Transactional
    @CacheEvict(value = "assetAllocations", allEntries = true)
    public void deleteAsset(Long id, String userId, String tenantId) {
        AssetMaster asset;
        if (tenantId != null && !tenantId.isBlank()) {
            asset = assetMasterRepository.findByIdAndTenantId(id, tenantId)
                    .orElseThrow(() -> new RuntimeException("Asset not found"));
        } else {
            asset = assetMasterRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Asset not found"));
        }

        if (!asset.isActive()) {
            throw new RuntimeException("Asset is already inactive.");
        }

        List<AssetAllocation> activeAllocList = allocationRepository.findByAssetAndActiveTrue(asset);
        AssetAllocation activeAllocation = activeAllocList.isEmpty() ? null : activeAllocList.get(0);

        if (activeAllocation != null) {
            throw new RuntimeException("Cannot delete asset. It is currently allocated to employee: " +
                    activeAllocation.getEmployee().getEmployeeId());
        }

        asset.setActive(false);
        assetMasterRepository.save(asset);

        String effectiveStatus = asset.getStatus();
        if (effectiveStatus == null && asset.getDynamicValues() != null) {
            effectiveStatus = getDynamicValueCaseInsensitive(asset.getDynamicValues(), CONST_STATUS);
            if (effectiveStatus == null) {
                effectiveStatus = getDynamicValueCaseInsensitive(asset.getDynamicValues(), "Asset Status");
            }
        }
        if (effectiveStatus == null) {
            effectiveStatus = "UNKNOWN";
        }

        auditService.log("DELETE", asset.getId(), asset.getAssetTag(), userId,
                effectiveStatus, "Asset deleted (soft delete)");
    }

    private AssetMaster saveWithAssetIdRetry(AssetMaster asset, boolean autoGeneratedAssetId) {
        if (!autoGeneratedAssetId) {
            return assetMasterRepository.save(asset);
        }
        for (int attempt = 0; attempt < 5; attempt++) {
            try {
                return assetMasterRepository.save(asset);
            } catch (org.springframework.dao.DataIntegrityViolationException ex) {
                if (attempt == 4) {
                    throw ex;
                }
                asset.setAssetId(generateNextAssetId());
            }
        }
        return assetMasterRepository.save(asset);
    }

    private String generateNextAssetId() {
        if (numberSeriesService != null) {
            return numberSeriesService.nextAssetId(assetMasterRepository);
        }
        List<String> assetIds = assetMasterRepository.findAllAssetIdsStartingWithAST();
        int maxNum = 0;
        for (String id : assetIds) {
            if (id != null && id.startsWith("AST-")) {
                try {
                    String numStr = id.substring(4);
                    int num = Integer.parseInt(numStr);
                    if (num > maxNum) {
                        maxNum = num;
                    }
                } catch (Exception e) {
                    // Ignore non-numeric suffixes
                }
            }
        }
        return String.format("AST-%04d", maxNum + 1);
    }

    private void validateUniqueFields(AssetMaster asset, Long excludeId) {
        if (asset.getCategory() == null || asset.getDynamicValues() == null || asset.getDynamicValues().isEmpty()) {
            return;
        }

        List<com.register.example.entity.AssetFieldConfig> uniqueFields = fieldConfigRepository
                .findByCategoryAndActiveTrueOrderByDisplayOrderAsc(asset.getCategory())
                .stream()
                .filter(com.register.example.entity.AssetFieldConfig::isUniqueField)
                .collect(Collectors.toList());

        for (com.register.example.entity.AssetFieldConfig field : uniqueFields) {
            String fieldName = field.getFieldName();
            String fieldValue = getDynamicValueCaseInsensitive(asset.getDynamicValues(), fieldName);

            if (fieldValue == null || fieldValue.trim().isEmpty()) {
                continue;
            }

            List<AssetMaster> conflicting = assetMasterRepository.findByCategoryAndDynamicFieldValue(
                    asset.getCategory().getId(), fieldName, fieldValue);

            boolean hasConflict = conflicting.stream()
                    .anyMatch(a -> !a.getId().equals(excludeId));

            if (hasConflict) {
                throw new RuntimeException(
                        "Duplicate value for unique field '" + fieldName + "': '" + fieldValue +
                                "' already exists in another asset of this category.");
            }
        }
    }

    private void autoSyncFixedFields(AssetMaster asset, Map<String, String> dv) {
        if (dv == null)
            return;

        // sync: only SET when value is present and non-empty
        java.util.function.BiConsumer<String, java.util.function.Consumer<String>> sync = (key, setter) -> {
            String match = dv.keySet().stream()
                    .filter(k -> k.equalsIgnoreCase(key))
                    .map(dv::get)
                    .findFirst()
                    .orElse(null);
            if (match != null && !match.trim().isEmpty()) {
                String val = match.trim();
                if (key.toLowerCase().contains("status")) {
                    val = val.toUpperCase().replace(" ", "_");
                    if (val.equals("INSTOCK"))
                        val = "IN_STOCK";
                }
                setter.accept(val);
            }
        };

        // syncClearable: SET when value present, explicitly clear (null) when key is
        // absent or empty
        java.util.function.BiConsumer<String, java.util.function.Consumer<String>> syncClearable = (key, setter) -> {
            String match = dv.keySet().stream()
                    .filter(k -> k.equalsIgnoreCase(key))
                    .map(dv::get)
                    .findFirst()
                    .orElse(null);
            if (match != null && !match.trim().isEmpty()) {
                setter.accept(match.trim());
            } else {
                // Key is absent or empty — clear the field on the entity
                setter.accept(null);
            }
        };

        sync.accept(CONST_ASSET_TAG, asset::setAssetTag);
        syncClearable.accept(CONST_SERIAL_NUMBER, asset::setSerialNumber); // clearable: allows removing serial number
        sync.accept(CONST_STATUS, asset::setStatus);
        sync.accept("Asset Status", asset::setStatus);
        sync.accept(CONST_CONDITION, asset::setConditionAtStock);
        sync.accept("Condition At Stock", asset::setConditionAtStock);
        sync.accept("Location", asset::setLocation);

        String empVal = dv.keySet().stream()
                .filter(k -> k.equalsIgnoreCase("Assign to Employee") || k.equalsIgnoreCase("Assigned to")
                        || k.equalsIgnoreCase("EMP ID") || k.equalsIgnoreCase("Employee ID")
                        || k.equalsIgnoreCase("EmployeeId")
                        || k.equalsIgnoreCase("EMP Name") || k.equalsIgnoreCase("Employee Name"))
                .map(dv::get)
                .findFirst()
                .orElse(null);

        if (empVal != null && !empVal.trim().isEmpty()) {
            String rawId = empVal.trim();
            String searchId = rawId;
            if (rawId.contains("(") && rawId.contains(")")) {
                searchId = rawId.substring(rawId.indexOf("(") + 1, rawId.indexOf(")")).trim();
            } else if (rawId.contains(" ") && (rawId.startsWith("EMP") || rawId.contains("_EMP"))) {
                searchId = rawId.substring(rawId.lastIndexOf(" ") + 1).trim();
            }

            final String finalId = searchId;
            employeeRepository.findByEmployeeId(finalId).ifPresent(asset::setAssignedToEmployee);

            if (asset.getAssignedToEmployee() == null) {
                employeeRepository.findAll().stream()
                        .filter(e -> {
                            String eId = e.getEmployeeId();
                            String shortId = eId;
                            if (eId.contains("_"))
                                shortId = eId.substring(eId.lastIndexOf('_') + 1);
                            else if (eId.contains("-"))
                                shortId = eId.substring(eId.lastIndexOf('-') + 1);

                            String fullName = (e.getFirstName() + " " + e.getLastName()).toLowerCase();
                            return eId.equalsIgnoreCase(finalId) ||
                                    shortId.equalsIgnoreCase(finalId) ||
                                    fullName.equalsIgnoreCase(rawId) ||
                                    fullName.contains(rawId.toLowerCase());
                        })
                        .findFirst()
                        .ifPresent(asset::setAssignedToEmployee);
            }
        }

        String priceStr = dv.keySet().stream()
                .filter(k -> k.equalsIgnoreCase("Price"))
                .map(dv::get)
                .findFirst()
                .orElse(null);

        if (priceStr != null && !priceStr.trim().isEmpty()) {
            try {
                asset.setPrice(Double.parseDouble(priceStr));
            } catch (Exception e) {
                System.err.println("DEBUG: Failed to parse price from dynamic values: " + priceStr);
            }
        }
    }

    private void putDynamicValueCaseInsensitive(Map<String, String> map, String key, String value) {
        if (map == null)
            return;
        String finalKey = key;
        for (String existingKey : new java.util.ArrayList<>(map.keySet())) {
            if (existingKey.equalsIgnoreCase(key)) {
                finalKey = existingKey;
                break;
            }
        }
        map.put(finalKey, value);
    }

    private String getDynamicValueCaseInsensitive(Map<String, String> map, String key) {
        if (map == null || key == null)
            return null;
        return map.keySet().stream()
                .filter(k -> k.equalsIgnoreCase(key))
                .map(map::get)
                .findFirst()
                .orElse(null);
    }

    public String classifyStatusCategory(AssetMaster asset) {
        String effective = getEffectiveStatus(asset);
        String effUpper = (effective != null) ? effective.toUpperCase().replace(" ", "_") : "";

        // 1. Repair / Maintenance
        if (effUpper.contains("REPAIR") || effUpper.contains("MAINTENANCE") ||
                (asset.getLifecycleState() != null && asset.getLifecycleState().name().contains("MAINTENANCE"))) {
            return "UNDER_REPAIR";
        }

        // 2. Allocated / In Use
        if (effUpper.contains("ALLOCAT") || effUpper.contains("ASSIGN") || effUpper.equals("IN_USE")
                || effUpper.equals("INUSE") ||
                (asset.getLifecycleState() != null && asset.getLifecycleState().name().contains("ALLOCAT")) ||
                asset.getAssignedToEmployee() != null) {
            return "ALLOCATED";
        }

        // 3. Damaged / Lost
        if (effUpper.contains("DAMAG")) {
            return "DAMAGED";
        }
        if (effUpper.contains("LOST")) {
            return "LOST";
        }

        // 4. In Stock / Available
        return "IN_STOCK";
    }

    @Transactional(readOnly = true)
    public Map<String, Long> getSummary(String tenantId) {
        Map<String, Long> summary = new HashMap<>();

        List<AssetMaster> assets = getAllAssets(tenantId);

        long allocated = 0L;
        long inStock = 0L;
        long underRepair = 0L;
        long damaged = 0L;

        for (AssetMaster asset : assets) {
            String category = classifyStatusCategory(asset);
            switch (category) {
                case "ALLOCATED":
                    allocated++;
                    break;
                case "UNDER_REPAIR":
                    underRepair++;
                    break;
                case "DAMAGED":
                    damaged++;
                    break;
                case "IN_STOCK":
                default:
                    inStock++;
                    break;
            }
        }

        summary.put("Total", (long) assets.size());
        summary.put("Allocated", allocated);
        summary.put("InStock", inStock);
        summary.put("UnderRepair", underRepair);
        summary.put("Damaged", damaged);

        return summary;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getEnhancedSummary(String tenantId) {
        Map<String, Object> summary = new HashMap<>();

        List<AssetMaster> assets = getAllAssets(tenantId);

        long allocated = 0L;
        long inStock = 0L;
        long underRepair = 0L;
        long damaged = 0L;
        long lost = 0L;
        double totalValue = 0.0;
        long warrantyExpiring = 0L;
        long recentlyAdded = 0L;
        Map<String, Long> categoryDistribution = new HashMap<>();
        Map<String, Long> parentCategoryDistribution = new HashMap<>();
        Map<String, Long> siteDistribution = new HashMap<>();
        Map<String, double[]> availabilityStatsByCat = new HashMap<>(); // [inUseCnt, availCnt, maintCnt, inUseVal,
                                                                        // availVal, maintVal]

        java.time.LocalDate now = java.time.LocalDate.now();
        java.time.LocalDate thirtyDaysFromNow = now.plusDays(30);
        java.time.LocalDateTime thirtyDaysAgo = java.time.LocalDateTime.now().minusDays(30);

        for (AssetMaster asset : assets) {
            String category = classifyStatusCategory(asset);
            switch (category) {
                case "ALLOCATED":
                    allocated++;
                    break;
                case "UNDER_REPAIR":
                    underRepair++;
                    break;
                case "DAMAGED":
                    damaged++;
                    break;
                case "LOST":
                    lost++;
                    break;
                case "IN_STOCK":
                default:
                    inStock++;
                    break;
            }

            // Sum total value
            if (asset.getPrice() != null) {
                totalValue += asset.getPrice();
            }

            // Check warranty expiry from dynamic values
            if (asset.getDynamicValues() != null) {
                String warrantyExpiry = getDynamicValueCaseInsensitive(asset.getDynamicValues(), "Warranty Expiry");
                if (warrantyExpiry == null) {
                    warrantyExpiry = getDynamicValueCaseInsensitive(asset.getDynamicValues(), "Warranty Expiry Date");
                }
                if (warrantyExpiry != null && !warrantyExpiry.trim().isEmpty()) {
                    try {
                        java.time.LocalDate expiryDate = java.time.LocalDate.parse(warrantyExpiry);
                        if (!expiryDate.isBefore(now) && !expiryDate.isAfter(thirtyDaysFromNow)) {
                            warrantyExpiring++;
                        }
                    } catch (Exception ignored) {
                    }
                }
            }

            // Count recently added (last 30 days)
            if (asset.getCreatedAt() != null && asset.getCreatedAt().isAfter(thirtyDaysAgo)) {
                recentlyAdded++;
            }

            // Category distribution
            String resolvedParentCat = "Uncategorized";
            if (asset.getCategory() != null && asset.getCategory().getName() != null) {
                String catName = asset.getCategory().getName();
                categoryDistribution.merge(catName, 1L, Long::sum);
                String parentName = (asset.getCategory().getParentCategory() != null
                        && asset.getCategory().getParentCategory().getName() != null
                        && !asset.getCategory().getParentCategory().getName().trim().isEmpty())
                                ? asset.getCategory().getParentCategory().getName().trim()
                                : catName.trim();
                resolvedParentCat = parentName.isEmpty() ? "Uncategorized" : parentName;
                parentCategoryDistribution.merge(resolvedParentCat, 1L, Long::sum);
            } else {
                String fallbackCat = null;
                if (asset.getDynamicValues() != null) {
                    fallbackCat = getDynamicValueCaseInsensitive(asset.getDynamicValues(), "Asset Category");
                    if (fallbackCat == null || fallbackCat.trim().isEmpty()) {
                        fallbackCat = getDynamicValueCaseInsensitive(asset.getDynamicValues(), "Category");
                    }
                }
                if (fallbackCat != null && !fallbackCat.trim().isEmpty()) {
                    resolvedParentCat = fallbackCat.trim();
                    categoryDistribution.merge(resolvedParentCat, 1L, Long::sum);
                }
                parentCategoryDistribution.merge(resolvedParentCat, 1L, Long::sum);
            }

            // Availability by category (count + value)
            double assetVal = asset.getPrice() != null ? asset.getPrice()
                    : (asset.getAcquisitionCost() != null ? asset.getAcquisitionCost().doubleValue() : 0.0);
            double[] stats = availabilityStatsByCat.computeIfAbsent(resolvedParentCat, k -> new double[6]);
            if ("ALLOCATED".equals(category)) {
                stats[0] += 1;
                stats[3] += assetVal;
            } else if ("IN_STOCK".equals(category)) {
                stats[1] += 1;
                stats[4] += assetVal;
            } else {
                stats[2] += 1;
                stats[5] += assetVal;
            }

            // Site / Location distribution
            String siteName = null;
            if (asset.getDynamicValues() != null) {
                siteName = getDynamicValueCaseInsensitive(asset.getDynamicValues(), "Location");
            }
            if (siteName == null || siteName.trim().isEmpty()) {
                siteName = asset.getLocation();
            }
            String normalizedSite = (siteName != null && !siteName.trim().isEmpty()) ? siteName.trim() : "Unassigned";
            siteDistribution.merge(normalizedSite, 1L, Long::sum);
        }

        summary.put("total", (long) assets.size());
        summary.put("allocated", allocated);
        summary.put("inStock", inStock);
        summary.put("underRepair", underRepair);
        summary.put("damaged", damaged);
        summary.put("lost", lost);
        summary.put("totalValue", totalValue);
        summary.put("warrantyExpiring", warrantyExpiring);
        summary.put("recentlyAdded", recentlyAdded);
        summary.put("categoryDistribution", categoryDistribution);
        summary.put("parentCategoryDistribution", parentCategoryDistribution);
        summary.put("siteDistribution", siteDistribution);

        List<Map<String, Object>> inventoryAvailabilityByCategory = availabilityStatsByCat.entrySet().stream()
                .map(entry -> {
                    double[] s = entry.getValue();
                    Map<String, Object> item = new HashMap<>();
                    item.put("category", entry.getKey());
                    item.put("inUseCount", (long) s[0]);
                    item.put("availableCount", (long) s[1]);
                    item.put("maintenanceOtherCount", (long) s[2]);
                    item.put("totalCount", (long) (s[0] + s[1] + s[2]));
                    item.put("inUseValue", s[3]);
                    item.put("availableValue", s[4]);
                    item.put("maintenanceOtherValue", s[5]);
                    item.put("totalValue", s[3] + s[4] + s[5]);
                    return item;
                })
                .sorted((a, b) -> Long.compare((Long) b.get("totalCount"), (Long) a.get("totalCount")))
                .collect(Collectors.toList());
        summary.put("inventoryAvailabilityByCategory", inventoryAvailabilityByCategory);

        long upcomingRenewals = (tenantId != null && !tenantId.isBlank())
                ? contractRepository.countUpcomingRenewalsByTenantId(tenantId, now, thirtyDaysFromNow)
                : 0L;
        summary.put("upcomingRenewals", upcomingRenewals);

        return summary;
    }

    @Transactional(readOnly = true)
    public com.register.example.dto.NeedsAttentionDTO getNeedsAttentionCounts(String tenantId) {
        java.time.ZoneId ist = java.time.ZoneId.of("Asia/Kolkata");
        java.time.LocalDate today = java.time.LocalDate.now(ist);
        java.time.OffsetDateTime generatedAt = java.time.ZonedDateTime.now(ist).toOffsetDateTime();

        if (tenantId == null || tenantId.isBlank()) {
            return new com.register.example.dto.NeedsAttentionDTO(0, 0, 0, 0, 0, 0, 0, generatedAt);
        }

        List<Object[]> rows = assetMasterRepository.aggregateWarrantyCountsByTenantId(
                tenantId,
                today,
                today.plusDays(30),
                today.plusDays(31),
                today.plusDays(60),
                today.plusDays(61),
                today.plusDays(90));

        long warrantyExpired = 0L;
        long warranty0to30 = 0L;
        long warranty31to60 = 0L;
        long warranty61to90 = 0L;
        long noWarrantyDate = 0L;

        if (rows != null && !rows.isEmpty()) {
            Object[] row = rows.get(0);
            warrantyExpired = row[0] != null ? ((Number) row[0]).longValue() : 0L;
            warranty0to30 = row[1] != null ? ((Number) row[1]).longValue() : 0L;
            warranty31to60 = row[2] != null ? ((Number) row[2]).longValue() : 0L;
            warranty61to90 = row[3] != null ? ((Number) row[3]).longValue() : 0L;
            noWarrantyDate = row[4] != null ? ((Number) row[4]).longValue() : 0L;
        }

        long inRepair = 0L;
        long availableUnassigned = 0L;
        for (AssetMaster asset : getAllAssets(tenantId)) {
            if (isRetiredOrDisposed(asset)) {
                continue;
            }
            String category = classifyStatusCategory(asset);
            if ("UNDER_REPAIR".equals(category)) {
                inRepair++;
            } else if ("IN_STOCK".equals(category)) {
                availableUnassigned++;
            }
        }

        return new com.register.example.dto.NeedsAttentionDTO(
                warrantyExpired,
                warranty0to30,
                warranty31to60,
                warranty61to90,
                noWarrantyDate,
                inRepair,
                availableUnassigned,
                generatedAt);
    }

    private boolean isRetiredOrDisposed(AssetMaster asset) {
        if (asset.getLifecycleState() == com.register.example.entity.AssetLifecycleState.DISPOSED
                || asset.getLifecycleState() == com.register.example.entity.AssetLifecycleState.ARCHIVED) {
            return true;
        }
        String status = asset.getStatus();
        if (status != null) {
            String upper = status.trim().toUpperCase();
            return "DISPOSED".equals(upper) || "RETIRED".equals(upper) || "ARCHIVED".equals(upper);
        }
        return false;
    }

    private static class IdleAssetInfo {
        final AssetMaster asset;
        final java.time.LocalDate idleSince;
        final long daysIdle;
        final String source;
        final String bandKey;
        final double price;

        IdleAssetInfo(AssetMaster asset, java.time.LocalDate idleSince, long daysIdle, String source, String bandKey,
                double price) {
            this.asset = asset;
            this.idleSince = idleSince;
            this.daysIdle = daysIdle;
            this.source = source;
            this.bandKey = bandKey;
            this.price = price;
        }
    }

    /**
     * Shared idle-stock calculation used by both /api/dashboard/idle-stock and
     * /api/assets?status=available&idle=...
     */
    private List<IdleAssetInfo> computeIdleStockAssets(String tenantId) {
        if (tenantId == null || tenantId.isBlank()) {
            return java.util.Collections.emptyList();
        }

        List<AssetMaster> inStockAssets = getAllAssets(tenantId).stream()
                .filter(a -> !isRetiredOrDisposed(a))
                .filter(a -> "IN_STOCK".equals(classifyStatusCategory(a)))
                .collect(Collectors.toList());

        if (inStockAssets.isEmpty()) {
            return java.util.Collections.emptyList();
        }

        List<Long> assetIds = inStockAssets.stream()
                .map(AssetMaster::getId)
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toList());

        Map<Long, java.time.LocalDate> returnDateMap = new HashMap<>();
        if (!assetIds.isEmpty()) {
            for (Object[] row : allocationRepository.findMaxReturnDateByAssetIds(assetIds)) {
                if (row[0] != null && row[1] != null) {
                    returnDateMap.put(((Number) row[0]).longValue(), (java.time.LocalDate) row[1]);
                }
            }
        }

        Map<Long, java.time.LocalDate> statusChangeMap = new HashMap<>();
        if (!assetIds.isEmpty()) {
            for (Object[] row : auditLogRepository.findMaxStatusChangeTimestampByAssetIds(assetIds)) {
                if (row[0] != null && row[1] != null) {
                    java.time.LocalDateTime ts = (java.time.LocalDateTime) row[1];
                    statusChangeMap.put(((Number) row[0]).longValue(), ts.toLocalDate());
                }
            }
        }

        java.time.ZoneId ist = java.time.ZoneId.of("Asia/Kolkata");
        java.time.LocalDate today = java.time.LocalDate.now(ist);

        List<IdleAssetInfo> result = new java.util.ArrayList<>(inStockAssets.size());
        for (AssetMaster asset : inStockAssets) {
            java.time.LocalDate retDate = returnDateMap.get(asset.getId());
            java.time.LocalDate auditDate = statusChangeMap.get(asset.getId());

            java.time.LocalDate idleSince;
            String source;
            if (retDate != null && auditDate != null) {
                if (!retDate.isBefore(auditDate)) {
                    idleSince = retDate;
                    source = "returnDate";
                } else {
                    idleSince = auditDate;
                    source = "statusChange";
                }
            } else if (retDate != null) {
                idleSince = retDate;
                source = "returnDate";
            } else if (auditDate != null) {
                idleSince = auditDate;
                source = "statusChange";
            } else {
                idleSince = asset.getCreatedAt() != null ? asset.getCreatedAt().toLocalDate() : today;
                source = "createdAt";
            }

            long daysIdle = Math.max(0L, java.time.temporal.ChronoUnit.DAYS.between(idleSince, today));
            String bandKey;
            if (daysIdle <= 30) {
                bandKey = "0-30";
            } else if (daysIdle <= 90) {
                bandKey = "31-90";
            } else if (daysIdle <= 180) {
                bandKey = "91-180";
            } else {
                bandKey = "180+";
            }

            double price = asset.getPrice() != null ? asset.getPrice() : 0.0;
            result.add(new IdleAssetInfo(asset, idleSince, daysIdle, source, bandKey, price));
        }
        return result;
    }

    private String normalizeIdleBandParam(String idleBand) {
        if (idleBand == null)
            return null;
        String norm = idleBand.trim().toLowerCase();
        if ("180plus".equals(norm) || "180+".equals(norm))
            return "180+";
        if ("0-30".equals(norm) || "31-90".equals(norm) || "91-180".equals(norm))
            return norm;
        return null;
    }

    @Transactional(readOnly = true)
    public List<AssetMaster> getIdleAssetsByBand(String tenantId, String idleBand) {
        String normalized = normalizeIdleBandParam(idleBand);
        if (normalized == null) {
            return getAllAssets(tenantId).stream()
                    .filter(a -> !isRetiredOrDisposed(a))
                    .filter(a -> "IN_STOCK".equals(classifyStatusCategory(a)))
                    .collect(Collectors.toList());
        }
        return computeIdleStockAssets(tenantId).stream()
                .filter(info -> normalized.equals(info.bandKey))
                .sorted((a, b) -> Long.compare(b.daysIdle, a.daysIdle))
                .map(info -> info.asset)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public com.register.example.dto.IdleStockDTO getIdleStockSummary(String tenantId) {
        java.time.ZoneId ist = java.time.ZoneId.of("Asia/Kolkata");
        java.time.OffsetDateTime generatedAt = java.time.ZonedDateTime.now(ist).toOffsetDateTime();

        List<String> bandOrder = java.util.List.of("0-30", "31-90", "91-180", "180+");
        Map<String, Long> bandCounts = new java.util.LinkedHashMap<>();
        Map<String, Double> bandValues = new java.util.LinkedHashMap<>();
        Map<String, Map<String, Long>> bandSourceCounts = new java.util.LinkedHashMap<>();
        for (String b : bandOrder) {
            bandCounts.put(b, 0L);
            bandValues.put(b, 0.0);
            Map<String, Long> srcMap = new java.util.LinkedHashMap<>();
            srcMap.put("returnDate", 0L);
            srcMap.put("statusChange", 0L);
            srcMap.put("createdAt", 0L);
            bandSourceCounts.put(b, srcMap);
        }

        Map<String, Long> totalSourceCounts = new java.util.LinkedHashMap<>();
        totalSourceCounts.put("returnDate", 0L);
        totalSourceCounts.put("statusChange", 0L);
        totalSourceCounts.put("createdAt", 0L);

        List<IdleAssetInfo> idleList = computeIdleStockAssets(tenantId);
        double totalValue = 0.0;

        for (IdleAssetInfo info : idleList) {
            totalValue += info.price;
            bandCounts.put(info.bandKey, bandCounts.get(info.bandKey) + 1L);
            bandValues.put(info.bandKey, bandValues.get(info.bandKey) + info.price);
            Map<String, Long> bSrc = bandSourceCounts.get(info.bandKey);
            bSrc.put(info.source, bSrc.getOrDefault(info.source, 0L) + 1L);
            totalSourceCounts.put(info.source, totalSourceCounts.getOrDefault(info.source, 0L) + 1L);
        }

        List<com.register.example.dto.IdleStockDTO.IdleBandDTO> bands = new java.util.ArrayList<>();
        for (String b : bandOrder) {
            bands.add(new com.register.example.dto.IdleStockDTO.IdleBandDTO(
                    b,
                    bandCounts.get(b),
                    bandValues.get(b),
                    bandSourceCounts.get(b)));
        }

        List<com.register.example.dto.IdleStockDTO.IdleAssetItemDTO> top5 = idleList.stream()
                .sorted((a, b) -> Long.compare(b.daysIdle, a.daysIdle))
                .limit(5)
                .map(info -> {
                    AssetMaster a = info.asset;
                    String catName = null;
                    String subCatName = null;
                    if (a.getCategory() != null) {
                        if (a.getCategory().getParentCategory() != null) {
                            catName = a.getCategory().getParentCategory().getName();
                            subCatName = a.getCategory().getName();
                        } else {
                            catName = a.getCategory().getName();
                        }
                    }
                    if (a.getSubCategory() != null && a.getSubCategory().getName() != null) {
                        subCatName = a.getSubCategory().getName();
                    }
                    String model = null;
                    if (a.getDynamicValues() != null) {
                        model = getDynamicValueCaseInsensitive(a.getDynamicValues(), "Model Name");
                        if (model == null) {
                            model = getDynamicValueCaseInsensitive(a.getDynamicValues(), "Model");
                        }
                        if (model == null) {
                            model = getDynamicValueCaseInsensitive(a.getDynamicValues(), "Model of my assest");
                        }
                    }
                    return new com.register.example.dto.IdleStockDTO.IdleAssetItemDTO(
                            a.getId(),
                            a.getAssetTag(),
                            catName,
                            subCatName,
                            model,
                            info.daysIdle,
                            info.price);
                })
                .collect(Collectors.toList());

        return new com.register.example.dto.IdleStockDTO(
                idleList.size(),
                totalValue,
                bands,
                top5,
                totalSourceCounts,
                generatedAt);
    }
}
