package com.register.example.service;

import com.register.example.entity.AssetAllocation;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.Employee;
import com.register.example.repository.AssetAllocationRepository;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.repository.EmployeeRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Service
public class AssetAllocationService {

    @Autowired
    private AssetAllocationRepository allocationRepository;

    @Autowired
    private AssetMasterRepository assetMasterRepository;

    @Autowired
    private AssetAuditService auditService;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private EmailService emailService;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private com.register.example.repository.TenantRepository tenantRepository;

    @Autowired
    private AssetStateMachineService stateMachineService;

    @Autowired
    private AssetAcceptanceService assetAcceptanceService;

    @Autowired
    private TeamSecurityHelper teamSecurityHelper;

    @org.springframework.beans.factory.annotation.Value("${asset.acceptance.enforced:false}")
    private boolean acceptanceEnforced;

    @Cacheable(value = "assetAllocations", key = "#pageable.pageNumber + '-' + #pageable.pageSize + '-' + #pageable.sort.toString() + '-' + (#search != null ? #search : '') + '-' + (#tenantId != null ? #tenantId : 'global')")
    public org.springframework.data.domain.Page<AssetAllocation> getAllocationsPaginated(
            org.springframework.data.domain.Pageable pageable, String search, String tenantId) {
        
        if (tenantId != null && !tenantId.isBlank()) {
            org.springframework.data.domain.Page<AssetAllocation> page;
            if (search != null && !search.trim().isEmpty()) {
                page = allocationRepository.searchAllocationsAndTenantId(search.trim(), tenantId, pageable);
            } else {
                page = allocationRepository.findAllWithDetailsPaginatedAndTenantId(tenantId, pageable);
            }
            if (!page.isEmpty() || "scaloz".equalsIgnoreCase(tenantId)) {
                return page;
            }
            if (search != null && !search.trim().isEmpty()) {
                return allocationRepository.searchAllocationsAndTenantId(search.trim(), "scaloz", pageable);
            }
            return allocationRepository.findAllWithDetailsPaginatedAndTenantId("scaloz", pageable);
        } else {
            if (search != null && !search.trim().isEmpty()) {
                return allocationRepository.searchAllocations(search.trim(), pageable);
            }
            return allocationRepository.findAllWithDetailsPaginated(pageable);
        }
    }
    
    public java.util.List<AssetAllocation> getAllAllocations() {
        return allocationRepository.findAllWithDetails();
    }

    private static final String CONST_STATUS = "Status";
    private static final String CONST_ASSET_STATUS = "Asset Status";

    @CacheEvict(value = "assetAllocations", allEntries = true)

    @Transactional
    public AssetAllocation allocateAsset(AssetAllocation allocation, String issuedImageBase64, String userId) {
        if (allocation.getExpectedReturnDate() != null && allocation.getExpectedReturnDate().isBefore(java.time.LocalDate.now())) {
            throw new IllegalArgumentException("Expected return date cannot be in the past");
        }

        // Fetch full employee details first to avoid detached entity exceptions
        Employee employee = employeeRepository.findByEmployeeId(allocation.getEmployee().getEmployeeId())
                .orElseThrow(() -> new RuntimeException("Employee not found with ID: " + allocation.getEmployee().getEmployeeId()));

        AssetMaster asset = stateMachineService.transitionState(allocation.getAsset().getId(), com.register.example.entity.AssetLifecycleState.PENDING_ACCEPTANCE);

        asset.setAssignedToEmployee(employee);
        
        // Sync dynamic values for UI consistency (which prioritizes the map)
        java.util.Map<String, String> currentDynamicValues = asset.getDynamicValues();
        if (currentDynamicValues == null) {
            currentDynamicValues = new java.util.HashMap<>();
        }
        putDynamicValueCaseInsensitive(currentDynamicValues, CONST_STATUS, "ALLOCATED");
        putDynamicValueCaseInsensitive(currentDynamicValues, CONST_ASSET_STATUS, "ALLOCATED");
        
        String empDisplay = employee.getFirstName() + " " + employee.getLastName() + " (" + employee.getEmployeeId() + ")";
        putDynamicValueCaseInsensitive(currentDynamicValues, "Assigned To", empDisplay);
        putDynamicValueCaseInsensitive(currentDynamicValues, "Assign to Employee", empDisplay);
        putDynamicValueCaseInsensitive(currentDynamicValues, "EMP ID", employee.getEmployeeId());
        putDynamicValueCaseInsensitive(currentDynamicValues, "Employee ID", employee.getEmployeeId());
        String fullName = (employee.getFirstName() + " " + (employee.getLastName() != null ? employee.getLastName() : "")).trim();
        putDynamicValueCaseInsensitive(currentDynamicValues, "EMP Name", fullName);
        putDynamicValueCaseInsensitive(currentDynamicValues, "Employee Name", fullName);
        putDynamicValueCaseInsensitive(currentDynamicValues, "Allocated Date", LocalDate.now().toString());
        
        asset.setDynamicValues(currentDynamicValues);
        asset.setStatus("ALLOCATED");
        if (allocation.getConditionAtIssue() != null && !allocation.getConditionAtIssue().isBlank()) {
            asset.setConditionAtStock(allocation.getConditionAtIssue());
        }
        
        // Prevent validation errors on legacy assets with missing tags
        if (asset.getAssetTag() == null || asset.getAssetTag().trim().isEmpty()) {
            asset.setAssetTag("AST-AUTO-" + asset.getId());
        }
        
        assetMasterRepository.save(asset);

        // Set managed entities back to allocation to ensure proper JPA persistence
        allocation.setAsset(asset);
        allocation.setEmployee(employee);
        allocation.setTenantId(asset.getTenantId());

        // Set allocation details
        allocation.setAllocationId(generateAllocationId());
        allocation.setAllocationDate(LocalDate.now());
        allocation.setApprovedBy(userId); // Set the allocator ID
        allocation.setAcknowledgementStatus(AssetAllocation.AcknowledgementStatus.PENDING);
        allocation.setActive(true);

        if (issuedImageBase64 != null && !issuedImageBase64.isEmpty()) {
            allocation.setIssuedImage(decodeBase64(issuedImageBase64));
        }

        AssetAllocation savedAllocation = allocationRepository.save(allocation);

        // Send Notification
        String categoryName = asset.getCategory() != null ? asset.getCategory().getName() : "Asset";
        String notificationMessage = String.format("A new asset (%s - %s) has been assigned to you. Please review the asset details in the Asset Management module.",
                categoryName, asset.getAssetTag());
        notificationService.sendWorkflowNotification(employee.getEmployeeId(), notificationMessage);

        // Fetch Tenant details for dynamic company/branding info
        String resolvedTenantName = "our company";

        // Send HTML Email
        String emailSubject = "Asset Allocation Confirmation - " + savedAllocation.getAllocationId();
        String formattedDate = savedAllocation.getAllocationDate() != null ? savedAllocation.getAllocationDate().format(java.time.format.DateTimeFormatter.ofPattern("dd-MM-yyyy")) : "N/A";
        
        String emailBodyHtml = String.format(
            "<div style=\"font-family: Arial, sans-serif; font-size: 14px; line-height: 1.6; color: #333333;\">\n" +
            "  <p style=\"margin-top: 0;\">Dear %s %s,</p>\n" +
            "  <p>We are pleased to inform you that an asset has been successfully assigned to you. Please find the allocation details below:</p>\n" +
            "  <table style=\"width: 100%%; border-collapse: collapse; margin: 20px 0; border: 1px solid #dddddd; background-color: #f9f9f9;\">\n" +
            "    <thead>\n" +
            "      <tr style=\"background-color: #f2f2f2;\">\n" +
            "        <th colspan=\"2\" style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; text-align: left; font-size: 15px; color: #333333;\">Asset Details</th>\n" +
            "      </tr>\n" +
            "    </thead>\n" +
            "    <tbody>\n" +
            "      <tr>\n" +
            "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; font-weight: bold; color: #555555; width: 35%%;\">Category</td>\n" +
            "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; color: #333333;\">%s</td>\n" +
            "      </tr>\n" +
            "      <tr>\n" +
            "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; font-weight: bold; color: #555555;\">Asset Tag</td>\n" +
            "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; color: #333333;\">%s</td>\n" +
            "      </tr>\n" +
            "      <tr>\n" +
            "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; font-weight: bold; color: #555555;\">Allocation Date</td>\n" +
            "        <td style=\"padding: 12px 15px; border-bottom: 1px solid #dddddd; color: #333333;\">%s</td>\n" +
            "      </tr>\n" +
            "      <tr>\n" +
            "        <td style=\"padding: 12px 15px; font-weight: bold; color: #555555;\">Condition at Issue</td>\n" +
            "        <td style=\"padding: 12px 15px; color: #333333;\">%s</td>\n" +
            "      </tr>\n" +
            "    </tbody>\n" +
            "  </table>\n" +
            "  <p>Kindly log in to the Scaloz People to review the asset details and acknowledge receipt of the assigned asset at your earliest convenience.</p>\n" +
            "  <p>If you have any questions or notice any discrepancies with the asset, please contact the IT Team for assistance.</p>\n" +
            "  <p>Thank you for your cooperation.</p>\n" +
            "  <p style=\"margin-bottom: 0;\">\n" +
            "    Best regards,<br/>\n" +
            "    <strong>IT Team</strong><br/>\n" +
            "    <strong>%s</strong>\n" +
            "  </p>\n" +
            "  <hr style=\"border: none; border-top: 1px solid #dddddd; margin: 20px 0 10px 0;\" />\n" +
            "  <p style=\"font-size: 11px; color: #888888; margin: 0; line-height: 1.4;\">\n" +
            "    This is an automated notification from Scaloz People. Please do not reply to this email.\n" +
            "  </p>\n" +
            "</div>",
            employee.getFirstName(), employee.getLastName(),
            categoryName, asset.getAssetTag(), formattedDate, savedAllocation.getConditionAtIssue(),
            resolvedTenantName
        );
        emailService.sendHtmlEmail(employee.getEmail(), emailSubject, emailBodyHtml);

        System.out.println("? Asset allocated and notification triggered for " + employee.getEmployeeId());

        auditService.log("ALLOCATE", asset.getId(), asset.getAssetTag(), userId, AssetMaster.Constants.IN_STOCK,
                "ALLOCATED to Employee: " + allocation.getEmployee().getEmployeeId());

        return savedAllocation;
    }

    private String resolveRawStatus(AssetMaster asset) {
        String rawStatus = asset.getStatus();
        if (rawStatus == null || rawStatus.trim().isEmpty()) {
            if (asset.getDynamicValues() != null) {
                rawStatus = getDynamicValueCaseInsensitive(asset.getDynamicValues(), CONST_STATUS);
                if (rawStatus == null) {
                    rawStatus = getDynamicValueCaseInsensitive(asset.getDynamicValues(), CONST_ASSET_STATUS);
                }
            }
        }
        if (rawStatus == null || rawStatus.trim().isEmpty()) {
            rawStatus = "IN_STOCK";
        }
        return rawStatus;
    }

    @CacheEvict(value = "assetAllocations", allEntries = true)
    @Transactional
    public AssetAllocation processReturn(Long allocationId, String conditionAtReturn, String returnImageBase64,
            String damageNotes,
            String verifiedBy, String userId) {
        AssetAllocation allocation = allocationRepository.findById(allocationId)
                .orElseThrow(() -> new RuntimeException("Allocation record not found"));

        if (!allocation.isActive()) {
            throw new RuntimeException("Allocation is already closed.");
        }

        // Transition the asset state properly through the state machine
        AssetMaster asset;
        try {
            asset = stateMachineService.transitionState(allocation.getAsset().getId(), com.register.example.entity.AssetLifecycleState.RETURNED);
        } catch (Exception e) {
            // Fallback for edge cases where asset is not in an expected state for returning
            asset = allocation.getAsset();
            asset.setLifecycleState(com.register.example.entity.AssetLifecycleState.RETURNED);
        }

        // Update allocation record
        allocation.setActive(false);
        allocation.setReturnDate(LocalDate.now());
        allocation.setConditionAtReturn(conditionAtReturn);
        if (returnImageBase64 != null && !returnImageBase64.isEmpty()) {
            allocation.setReturnImage(decodeBase64(returnImageBase64));
        }
        allocation.setDamageNotes(damageNotes);
        allocation.setVerifiedBy(verifiedBy);

        // Update asset status based on return condition
        String newStatus;
        if (conditionAtReturn != null && conditionAtReturn.toUpperCase().contains("DAMAGED")) {
            newStatus = AssetMaster.Constants.DAMAGED;
        } else {
            newStatus = AssetMaster.Constants.IN_STOCK;
            asset.setAssignedToEmployee(null); // Clear assignment
        }
        
        asset.setStatus(newStatus);
        
        // Sync dynamic values for UI consistency
        java.util.Map<String, String> currentDynamicValues = asset.getDynamicValues();
        if (currentDynamicValues == null) {
            currentDynamicValues = new java.util.HashMap<>();
        }
        
        // Remove all variants to prevent casing issues
        currentDynamicValues.keySet().removeIf(k -> k.equalsIgnoreCase(CONST_STATUS) || k.equalsIgnoreCase(CONST_ASSET_STATUS));
        
        currentDynamicValues.put(CONST_STATUS, newStatus);
        currentDynamicValues.put(CONST_ASSET_STATUS, newStatus);
        
        // Ensure lifecycle state is explicitly returned
        asset.setLifecycleState(com.register.example.entity.AssetLifecycleState.RETURNED);
        
        // Remove Assigned To properties if we are clearing assignment
        if (newStatus.equals(AssetMaster.Constants.IN_STOCK) || newStatus.equals(AssetMaster.Constants.DAMAGED)) {
            currentDynamicValues.remove("Assigned To");
            currentDynamicValues.remove("Assign to Employee");
            currentDynamicValues.keySet().removeIf(k -> k.equalsIgnoreCase("Assigned To") || k.equalsIgnoreCase("Assign to Employee"));
        }
        
        asset.setDynamicValues(currentDynamicValues);
        assetMasterRepository.save(asset);

        AssetAllocation savedAllocation = allocationRepository.save(allocation);

        auditService.log("RETURN", asset.getId(), asset.getAssetTag(), userId, AssetMaster.Constants.ALLOCATED,
                "RETURNED. Condition: " + conditionAtReturn);

        return savedAllocation;
    }

    private byte[] decodeBase64(String base64Str) {
        try {
            if (base64Str.contains(",")) {
                base64Str = base64Str.split(",")[1];
            }
            return java.util.Base64.getDecoder().decode(base64Str);
        } catch (Exception e) {
            System.err.println("Error decoding base64 image: " + e.getMessage());
            return null;
        }
    }

    @CacheEvict(value = "assetAllocations", allEntries = true)
    @Transactional
    public void deleteAllocation(Long allocationId, String userId) {
        AssetAllocation allocation = allocationRepository.findById(allocationId)
                .orElseThrow(() -> new RuntimeException("Allocation record not found"));

        if (!allocation.isActive()) {
            throw new RuntimeException("Allocation is already inactive/closed.");
        }

        AssetMaster asset = allocation.getAsset();

        // Update allocation record
        allocation.setActive(false);
        allocation.setReturnDate(LocalDate.now());
        allocation.setConditionAtReturn("DELETED");
        allocation.setVerifiedBy(userId);

        // Transition the asset state properly through the state machine back to RETURNED
        try {
            asset = stateMachineService.transitionState(allocation.getAsset().getId(), com.register.example.entity.AssetLifecycleState.RETURNED);
        } catch (IllegalStateException e) {
            // Fallback for edge cases
            asset = allocation.getAsset();
            asset.setLifecycleState(com.register.example.entity.AssetLifecycleState.RETURNED);
        }

        // Update asset status back to IN_STOCK and clear assignment
        asset.setStatus(AssetMaster.Constants.IN_STOCK);
        asset.setAssignedToEmployee(null);
        // Sync dynamic values for UI consistency
        java.util.Map<String, String> currentDynamicValues = asset.getDynamicValues();
        if (currentDynamicValues == null) {
            currentDynamicValues = new java.util.HashMap<>();
        } else {
            
        }
        putDynamicValueCaseInsensitive(currentDynamicValues, CONST_STATUS, AssetMaster.Constants.IN_STOCK);
        putDynamicValueCaseInsensitive(currentDynamicValues, CONST_ASSET_STATUS, AssetMaster.Constants.IN_STOCK);
        
        
        assetMasterRepository.save(asset);

        allocationRepository.save(allocation);

        auditService.log("DELETE", asset.getId(), asset.getAssetTag(), userId, "ALLOCATED",
                "ALLOCATION DELETED - Asset returned to stock");
    }

    @Transactional
    @CacheEvict(value = "assetAllocations", allEntries = true)
    public AssetAllocation acknowledgeAllocation(Long assetId,
                                                 java.util.Map<String, Object> body,
                                                 jakarta.servlet.http.HttpServletRequest request) {
        String callerId = teamSecurityHelper.getAuthenticatedEmployeeId();
        if (callerId == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.UNAUTHORIZED, "Unauthorized");
        }
        String tenantId = teamSecurityHelper.getVerifiedTenantId(request);
        if (tenantId == null) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN, "Tenant context is required");
        }

        AssetAllocation allocation = assetAcceptanceService.resolveCallerActiveAllocation(assetId, callerId, tenantId);

        if (allocation.getAcknowledgementStatus() == AssetAllocation.AcknowledgementStatus.ACKNOWLEDGED) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "Asset allocation is already acknowledged");
        }

        boolean hasBody = body != null && !body.isEmpty();
        if (acceptanceEnforced && !hasBody) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "Asset acceptance form submission is required");
        }

        if (acceptanceEnforced || hasBody) {
            Boolean accepted = body.get("accepted") instanceof Boolean b ? b : null;
            String typedSignature = body.get("typedSignature") != null ? body.get("typedSignature").toString() : null;
            Integer termsVersion = null;
            Object tvObj = body.get("termsVersion");
            if (tvObj instanceof Number n) {
                termsVersion = n.intValue();
            } else if (tvObj != null) {
                try {
                    termsVersion = Integer.parseInt(tvObj.toString().trim());
                } catch (NumberFormatException ignored) {
                }
            }
            assetAcceptanceService.createAndPersistRecord(
                    allocation, callerId, tenantId, accepted, typedSignature, termsVersion, request);
        }

        // Use state machine to transition to ACCEPTED
        AssetMaster asset = stateMachineService.transitionState(assetId, com.register.example.entity.AssetLifecycleState.ACCEPTED);

        allocation.setAcknowledgementStatus(AssetAllocation.AcknowledgementStatus.ACKNOWLEDGED);
        allocation.setAcknowledgementTimestamp(java.time.LocalDateTime.now());

        // Sync dynamic values to indicate it's fully allocated/accepted for backward compatibility
        java.util.Map<String, String> currentDynamicValues = asset.getDynamicValues();
        if (currentDynamicValues == null) {
            currentDynamicValues = new java.util.HashMap<>();
        }

        putDynamicValueCaseInsensitive(currentDynamicValues, CONST_STATUS, "ACCEPTED");
        putDynamicValueCaseInsensitive(currentDynamicValues, CONST_ASSET_STATUS, "ACCEPTED");

        asset.setDynamicValues(currentDynamicValues);
        assetMasterRepository.save(asset);

        AssetAllocation saved = allocationRepository.save(allocation);

        String empId = allocation.getRawEmployeeId() != null ? allocation.getRawEmployeeId() : callerId;
        auditService.log("ACKNOWLEDGE", asset.getId(), asset.getAssetTag(), empId,
                "PENDING_ACCEPTANCE", "ACCEPTED - Asset receipt acknowledged");

        return saved;
    }

    private String generateAllocationId() {
        String year = String.valueOf(LocalDate.now().getYear());
        String prefix = "ALOC-" + year + "-";

        // Fetch the absolute last allocation to ensure sequence continuity regardless of format
        Optional<AssetAllocation> lastAllocation = Optional.ofNullable(allocationRepository.findTopByOrderByIdDesc());

        int nextSequence = 1;
        if (lastAllocation.isPresent()) {
            String lastId = lastAllocation.get().getAllocationId();
            try {
                String sequenceStr = lastId.substring(lastId.lastIndexOf("-") + 1);
                nextSequence = Integer.parseInt(sequenceStr) + 1;
            } catch (Exception e) {
                // Fallback if parsing fails
                nextSequence = (int) (allocationRepository.count() + 1);
            }
        }

        return String.format("%s%03d", prefix, nextSequence);
    }

    private void putDynamicValueCaseInsensitive(java.util.Map<String, String> map, String key, String value) {
        if (map == null) return;
        String finalKey = key;
        for (String existingKey : new java.util.ArrayList<>(map.keySet())) {
            if (existingKey.equalsIgnoreCase(key)) {
                finalKey = existingKey;
                break;
            }
        }
        map.put(finalKey, value);
    }

    private String getDynamicValueCaseInsensitive(java.util.Map<String, String> map, String key) {
        if (map == null || key == null) return null;
        return map.keySet().stream()
            .filter(k -> k.equalsIgnoreCase(key))
            .map(map::get)
            .findFirst()
            .orElse(null);
    }
}
