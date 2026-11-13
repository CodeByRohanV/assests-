package com.register.example.service;

import com.register.example.entity.*;
import com.register.example.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class AssetRequestService {

    @Autowired
    private AssetRequestRepository requestRepository;

    @Autowired
    private AssetRequestAuditRepository auditRepository;

    @Autowired
    private AssetMasterRepository assetMasterRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private AssetAllocationRepository allocationRepository;

    @Autowired
    private AssetAllocationService allocationService;

    @Autowired
    private AssetStateMachineService stateMachineService;

    @Autowired
    private NotificationService notificationService;

    /**
     * Create or update a request as Draft
     */
    @Transactional
    public AssetRequest saveDraft(AssetRequest request, String employeeId, String tenantId) {
        populateEmployeeDetails(request, employeeId, tenantId);
        request.setStatus("DRAFT");
        if (tenantId != null && !tenantId.isBlank()) {
            request.setTenantId(tenantId);
        }

        AssetRequest saved = requestRepository.save(request);
        recordAudit(saved.getId(), null, "DRAFT", "SAVE_DRAFT", employeeId, saved.getEmployeeName(), "EMPLOYEE", "Saved request draft");
        return saved;
    }

    /**
     * Submit request into the approval workflow
     */
    @Transactional
    public AssetRequest submitRequest(AssetRequest request, String employeeId, String tenantId) {
        populateEmployeeDetails(request, employeeId, tenantId);

        // Validation: Required fields
        if (request.getCategory() == null || request.getCategory().trim().isEmpty()) {
            throw new IllegalArgumentException("Asset category is required");
        }
        if (request.getReason() == null || request.getReason().trim().isEmpty()) {
            throw new IllegalArgumentException("Reason is required");
        }

        // Conditional validation
        boolean isUrgent = "URGENT".equalsIgnoreCase(request.getPriority());
        boolean requiresJustification = isUrgent || 
                "UPGRADE".equalsIgnoreCase(request.getReason()) || 
                "ADDITIONAL_ASSET".equalsIgnoreCase(request.getRequestType()) || 
                "OTHER".equalsIgnoreCase(request.getReason());

        if (requiresJustification && (request.getBusinessJustification() == null || request.getBusinessJustification().trim().isEmpty())) {
            throw new IllegalArgumentException("Business justification is required for urgent requests, upgrades, additional assets, or other reasons");
        }

        String previousStatus = request.getId() != null ? 
                requestRepository.findById(request.getId()).map(AssetRequest::getStatus).orElse("NEW") : "NEW";

        // Every employee asset request requires manager approval first
        String initialStatus = "PENDING_MANAGER_APPROVAL";
        request.setStatus(initialStatus);

        if (tenantId != null && !tenantId.isBlank()) {
            request.setTenantId(tenantId);
        }

        AssetRequest saved = requestRepository.save(request);

        String auditMsg = "Submitted request for manager approval";

        recordAudit(saved.getId(), previousStatus, initialStatus, "SUBMIT", employeeId, saved.getEmployeeName(), 
            Boolean.TRUE.equals(saved.getIsOnBehalfOf()) ? "HR_PROXY" : "EMPLOYEE", auditMsg);

        // Notify manager of new pending request
        if (saved.getReportingManagerId() != null) {
            notificationService.sendWorkflowNotification(
                saved.getReportingManagerId(),
                "New asset request " + saved.getRequestNumber() + " submitted for " + saved.getEmployeeName()
            );
        }

        return saved;
    }

    /**
     * Cancel a request before allocation
     */
    @Transactional
    public AssetRequest cancelRequest(Long requestId, String actorId, String reason) {
        AssetRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found with ID: " + requestId));

        if ("CLOSED".equalsIgnoreCase(req.getStatus()) || "ALLOCATED".equalsIgnoreCase(req.getStatus())) {
            throw new IllegalStateException("Cannot cancel an already allocated or closed request");
        }

        String oldStatus = req.getStatus();

        // Release any reserved asset
        if (req.getReservedAssetId() != null) {
            releaseAssetInternal(req.getReservedAssetId(), req.getId());
            req.setReservedAssetId(null);
        }

        req.setStatus("CANCELLED");
        AssetRequest saved = requestRepository.save(req);

        recordAudit(saved.getId(), oldStatus, "CANCELLED", "CANCEL_REQUEST", actorId, req.getEmployeeName(), "USER", 
                reason != null && !reason.isBlank() ? reason : "Request cancelled by user");

        return saved;
    }

    /**
     * Manager approves or rejects the request
     */
    @Transactional
    public AssetRequest managerReview(Long requestId, String managerId, boolean approved, String comments, String rejectionReason) {
        AssetRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found with ID: " + requestId));

        if (!"PENDING_MANAGER_APPROVAL".equalsIgnoreCase(req.getStatus()) && !"SUBMITTED".equalsIgnoreCase(req.getStatus())) {
            throw new IllegalStateException("Request is not in a state awaiting manager review. Current status: " + req.getStatus());
        }

        // Prevent requesters from approving their own requests
        if (managerId != null && managerId.equalsIgnoreCase(req.getEmployeeId())) {
            throw new IllegalStateException("Requesters cannot approve their own asset requests");
        }

        String oldStatus = req.getStatus();
        req.setManagerActionDate(LocalDateTime.now());
        req.setManagerComments(comments);

        if (approved) {
            req.setStatus("PENDING_IT_ADMIN_REVIEW");
            AssetRequest saved = requestRepository.save(req);

            recordAudit(saved.getId(), oldStatus, "PENDING_IT_ADMIN_REVIEW", "MANAGER_APPROVE", managerId, 
                    req.getReportingManagerName(), "MANAGER", comments != null ? comments : "Approved by manager");

            notificationService.sendWorkflowNotification(
                req.getEmployeeId(), 
                "Your asset request " + req.getRequestNumber() + " was approved by your manager and routed to IT/Admin."
            );
            return saved;
        } else {
            if (rejectionReason == null || rejectionReason.trim().isEmpty()) {
                throw new IllegalArgumentException("A rejection reason is mandatory when declining a request");
            }
            req.setStatus("REJECTED");
            req.setRejectionReason(rejectionReason);
            AssetRequest saved = requestRepository.save(req);

            recordAudit(saved.getId(), oldStatus, "REJECTED", "MANAGER_REJECT", managerId, 
                    req.getReportingManagerName(), "MANAGER", "Rejection Reason: " + rejectionReason);

            notificationService.sendWorkflowNotification(
                req.getEmployeeId(), 
                "Your asset request " + req.getRequestNumber() + " was rejected by your manager. Reason: " + rejectionReason
            );
            return saved;
        }
    }

    /**
     * IT/Admin review: validate inventory, route to procurement, or reject
     */
    @Transactional
    public AssetRequest itAdminReview(Long requestId, String adminId, String decision, String notes) {
        AssetRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found with ID: " + requestId));

        String oldStatus = req.getStatus();
        req.setItAdminActionDate(LocalDateTime.now());
        req.setItAdminNotes(notes);

        if ("AWAITING_PROCUREMENT".equalsIgnoreCase(decision)) {
            req.setStatus("AWAITING_PROCUREMENT");
            recordAudit(req.getId(), oldStatus, "AWAITING_PROCUREMENT", "ROUTE_PROCUREMENT", adminId, null, "IT_ADMIN", notes);
        } else if ("REJECT".equalsIgnoreCase(decision)) {
            if (notes == null || notes.trim().isEmpty()) {
                throw new IllegalArgumentException("Rejection notes are required");
            }
            req.setStatus("REJECTED");
            req.setRejectionReason(notes);
            recordAudit(req.getId(), oldStatus, "REJECTED", "IT_ADMIN_REJECT", adminId, null, "IT_ADMIN", notes);
        } else {
            req.setStatus("APPROVED");
            recordAudit(req.getId(), oldStatus, "APPROVED", "IT_ADMIN_APPROVE", adminId, null, "IT_ADMIN", notes);
        }

        return requestRepository.save(req);
    }

    /**
     * Atomically reserve inventory equipment for a request
     */
    @Transactional
    public AssetRequest reserveAsset(Long requestId, Long assetId, String adminId, LocalDate fulfillmentTargetDate, String notes) {
        AssetRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found with ID: " + requestId));

        // Workflow Integrity: Manager must approve before IT can reserve
        if ("PENDING_MANAGER_APPROVAL".equalsIgnoreCase(req.getStatus()) || "SUBMITTED".equalsIgnoreCase(req.getStatus())) {
            throw new IllegalStateException("Cannot reserve asset: Request #" + req.getRequestNumber() + " is awaiting manager approval. The manager must approve it first.");
        }
        if ("REJECTED".equalsIgnoreCase(req.getStatus())) {
            throw new IllegalStateException("Cannot reserve asset: Request #" + req.getRequestNumber() + " was rejected by manager.");
        }

        AssetMaster asset = assetMasterRepository.findById(assetId)
                .orElseThrow(() -> new IllegalArgumentException("Asset not found with ID: " + assetId));

        // Atomic check: Ensure asset is available and not reserved for another request
        if (asset.getReservedForRequestId() != null && !asset.getReservedForRequestId().equals(requestId)) {
            throw new IllegalStateException("Asset " + asset.getAssetId() + " is already reserved for request #" + asset.getReservedForRequestId());
        }

        // Transition asset state to ASSET_RESERVED
        stateMachineService.transitionState(assetId, AssetLifecycleState.ASSET_RESERVED);
        asset.setReservedForRequestId(requestId);
        assetMasterRepository.save(asset);

        String oldStatus = req.getStatus();
        req.setReservedAssetId(assetId);
        req.setReservedDate(LocalDateTime.now());
        req.setReservedBy(adminId);
        req.setFulfillmentTargetDate(fulfillmentTargetDate);
        if (notes != null && !notes.isBlank()) {
            req.setItAdminNotes(notes);
        }
        req.setStatus("ASSET_RESERVED");

        AssetRequest saved = requestRepository.save(req);

        recordAudit(saved.getId(), oldStatus, "ASSET_RESERVED", "RESERVE_ASSET", adminId, null, "IT_ADMIN", 
                "Reserved asset tag " + (asset.getAssetTag() != null ? asset.getAssetTag() : asset.getAssetId()));

        notificationService.sendWorkflowNotification(
            req.getEmployeeId(), 
            "An asset has been reserved for your request " + req.getRequestNumber() + ". Target fulfillment date: " + fulfillmentTargetDate
        );

        return saved;
    }

    /**
     * Release a reservation without completing allocation
     */
    @Transactional
    public AssetRequest releaseReservation(Long requestId, String adminId, String reason) {
        AssetRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found with ID: " + requestId));

        if (req.getReservedAssetId() == null) {
            throw new IllegalStateException("No asset is currently reserved for this request");
        }

        releaseAssetInternal(req.getReservedAssetId(), req.getId());

        String oldStatus = req.getStatus();
        req.setReservedAssetId(null);
        req.setStatus("APPROVED");

        AssetRequest saved = requestRepository.save(req);
        recordAudit(saved.getId(), oldStatus, "APPROVED", "RELEASE_RESERVATION", adminId, null, "IT_ADMIN", reason);
        return saved;
    }

    /**
     * Final allocation of asset to requester
     */
    @Transactional
    public AssetRequest allocateAsset(Long requestId, Long assetId, String conditionAtIssue, String accessories, 
                                     LocalDate expectedReturnDate, String deliveryDetails, String adminId) {
        AssetRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found with ID: " + requestId));

        // Enforce strict workflow integrity: Manager must have approved before IT can allocate
        if ("PENDING_MANAGER_APPROVAL".equalsIgnoreCase(req.getStatus()) || "SUBMITTED".equalsIgnoreCase(req.getStatus())) {
            throw new IllegalStateException("Cannot assign asset: Request #" + req.getRequestNumber() + " is awaiting manager approval. The manager must approve it first.");
        }
        if ("REJECTED".equalsIgnoreCase(req.getStatus())) {
            throw new IllegalStateException("Cannot assign asset: Request #" + req.getRequestNumber() + " was rejected by manager.");
        }

        Long targetAssetId = assetId != null ? assetId : req.getReservedAssetId();
        if (targetAssetId == null) {
            throw new IllegalArgumentException("Please select an available in-stock asset to assign to this candidate.");
        }

        AssetMaster asset = assetMasterRepository.findById(targetAssetId)
                .orElseThrow(() -> new IllegalArgumentException("Asset not found with ID: " + targetAssetId));

        Employee employee = employeeRepository.findByEmployeeId(req.getEmployeeId())
                .orElseGet(() -> {
                    // Fallback to create minimal active employee profile if missing
                    Employee newEmp = new Employee();
                    newEmp.setEmployeeId(req.getEmployeeId());
                    newEmp.setFirstName(req.getEmployeeName() != null ? req.getEmployeeName() : "Employee");
                    newEmp.setLastName("");
                    newEmp.setDepartment(req.getDepartment() != null ? req.getDepartment() : "General");
                    newEmp.setActive(true);
                    newEmp.setTenantId(req.getTenantId() != null ? req.getTenantId() : "rohan-local-dev");
                    return employeeRepository.save(newEmp);
                });

        // Create AssetAllocation entry
        AssetAllocation allocation = new AssetAllocation();
        allocation.setAsset(asset);
        allocation.setEmployee(employee);
        allocation.setAllocationDate(LocalDate.now());
        allocation.setExpectedReturnDate(expectedReturnDate);
        allocation.setConditionAtIssue(conditionAtIssue != null && !conditionAtIssue.isBlank() ? conditionAtIssue : "GOOD");
        allocation.setAccessoriesIssued(accessories != null ? accessories : "None");
        allocation.setApprovedBy(adminId);
        allocation.setAcknowledgementStatus(AssetAllocation.AcknowledgementStatus.PENDING);

        allocationService.allocateAsset(allocation, null, adminId);

        // Clear reservation link from asset
        asset.setReservedForRequestId(null);
        assetMasterRepository.save(asset);

        // Update request record
        String oldStatus = req.getStatus();
        req.setAllocatedAssetId(targetAssetId);
        req.setAllocationId(allocation.getAllocationId());
        req.setAllocatedDate(LocalDateTime.now());
        req.setAllocatedBy(adminId);
        req.setDeliveryCollectionDetails(deliveryDetails);
        req.setStatus("ALLOCATED");

        AssetRequest saved = requestRepository.save(req);

        recordAudit(saved.getId(), oldStatus, "ALLOCATED", "ALLOCATE_ASSET", adminId, null, "IT_ADMIN", 
                "Asset " + (asset.getAssetTag() != null ? asset.getAssetTag() : asset.getAssetId()) + " allocated successfully. Allocation ID: " + allocation.getAllocationId());

        notificationService.sendWorkflowNotification(
            req.getEmployeeId(), 
            "Asset " + (asset.getAssetTag() != null ? asset.getAssetTag() : asset.getAssetId()) + " has been allocated to you. Please confirm receipt in My Assets."
        );

        return saved;
    }

    /**
     * Employee confirms receipt and closes the workflow
     */
    @Transactional
    public AssetRequest acknowledgeReceipt(Long requestId, String employeeId, String notes) {
        AssetRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found with ID: " + requestId));

        if (!req.getEmployeeId().equalsIgnoreCase(employeeId)) {
            throw new IllegalStateException("Only the requesting employee can acknowledge receipt");
        }

        String oldStatus = req.getStatus();
        req.setAcknowledgedDate(LocalDateTime.now());
        req.setStatus("CLOSED");

        // Sync with AssetAllocation if present
        if (req.getAllocationId() != null) {
            allocationRepository.findByAllocationId(req.getAllocationId()).ifPresent(alloc -> {
                alloc.setAcknowledgementStatus(AssetAllocation.AcknowledgementStatus.ACKNOWLEDGED);
                alloc.setAcknowledgementTimestamp(LocalDateTime.now());
                allocationRepository.save(alloc);
            });
        }

        AssetRequest saved = requestRepository.save(req);

        recordAudit(saved.getId(), oldStatus, "CLOSED", "ACKNOWLEDGE_RECEIPT", employeeId, req.getEmployeeName(), "EMPLOYEE", 
                notes != null && !notes.isBlank() ? notes : "Asset receipt confirmed by employee");

        return saved;
    }

    /**
     * Get detail of a request including audit history
     */
    public Map<String, Object> getRequestDetail(Long requestId) {
        AssetRequest req = requestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("Request not found with ID: " + requestId));

        List<AssetRequestAudit> audits = auditRepository.findByRequestIdOrderByCreatedAtAsc(requestId);

        Map<String, Object> response = new HashMap<>();
        response.put("request", req);
        response.put("auditTimeline", audits);

        if (req.getReservedAssetId() != null) {
            assetMasterRepository.findById(req.getReservedAssetId()).ifPresent(asset -> {
                Map<String, Object> assetSummary = new HashMap<>();
                assetSummary.put("id", asset.getId());
                assetSummary.put("assetId", asset.getAssetId());
                assetSummary.put("assetTag", asset.getAssetTag());
                assetSummary.put("serialNumber", asset.getSerialNumber());
                assetSummary.put("categoryName", asset.getCategory() != null ? asset.getCategory().getName() : null);
                assetSummary.put("dynamicValues", asset.getDynamicValues());
                response.put("reservedAsset", assetSummary);
            });
        }

        if (req.getAllocatedAssetId() != null) {
            assetMasterRepository.findById(req.getAllocatedAssetId()).ifPresent(asset -> {
                Map<String, Object> assetSummary = new HashMap<>();
                assetSummary.put("id", asset.getId());
                assetSummary.put("assetId", asset.getAssetId());
                assetSummary.put("assetTag", asset.getAssetTag());
                assetSummary.put("serialNumber", asset.getSerialNumber());
                assetSummary.put("categoryName", asset.getCategory() != null ? asset.getCategory().getName() : null);
                assetSummary.put("dynamicValues", asset.getDynamicValues());
                response.put("allocatedAsset", assetSummary);
            });
        }

        return response;
    }

    public List<AssetRequest> getMyRequests(String employeeId, String tenantId) {
        if (tenantId != null && !tenantId.isBlank()) {
            List<AssetRequest> list = requestRepository.findByEmployeeIdAndTenantIdOrderByRequestedDateDesc(employeeId, tenantId);
            if (!list.isEmpty()) return list;
            List<AssetRequest> devList = requestRepository.findByEmployeeIdAndTenantIdOrderByRequestedDateDesc(employeeId, "rohan-local-dev");
            if (!devList.isEmpty()) return devList;
        }
        return requestRepository.findByEmployeeIdOrderByRequestedDateDesc(employeeId);
    }

    public List<AssetRequest> getTeamRequests(String managerId, String tenantId) {
        // Collect manager variations and reporting team members
        Set<String> mgrAliases = new LinkedHashSet<>();
        if (managerId != null && !managerId.isBlank()) {
            String mId = managerId.trim();
            mgrAliases.add(mId);
            mgrAliases.add(mId.toLowerCase());
            if (mId.contains("_")) {
                mgrAliases.add(mId.substring(mId.lastIndexOf("_") + 1));
            }
            if (mId.contains("-")) {
                mgrAliases.add(mId.substring(mId.lastIndexOf("-") + 1));
            }
        }

        List<Employee> teamMembers = employeeRepository.findByAssignedManagerIdIn(mgrAliases);
        Set<String> teamIds = new LinkedHashSet<>();
        if (teamMembers != null) {
            for (Employee e : teamMembers) {
                if (e.getEmployeeId() != null) teamIds.add(e.getEmployeeId());
            }
        }

        if (teamIds.isEmpty()) {
            // Also try direct reporting manager lookup in requests
            if (tenantId != null && !tenantId.isBlank()) {
                List<AssetRequest> list = requestRepository.findByReportingManagerIdAndTenantIdOrderByRequestedDateDesc(managerId, tenantId);
                if (!list.isEmpty()) return list;
                List<AssetRequest> devList = requestRepository.findByReportingManagerIdAndTenantIdOrderByRequestedDateDesc(managerId, "rohan-local-dev");
                if (!devList.isEmpty()) return devList;
            }
            return requestRepository.findByReportingManagerIdOrderByRequestedDateDesc(managerId);
        }

        List<String> teamIdList = new ArrayList<>(teamIds);
        if (tenantId != null && !tenantId.isBlank()) {
            List<AssetRequest> list = requestRepository.findByEmployeeIdInAndTenantIdOrderByRequestedDateDesc(teamIdList, tenantId);
            if (!list.isEmpty()) return list;
            List<AssetRequest> devList = requestRepository.findByEmployeeIdInAndTenantIdOrderByRequestedDateDesc(teamIdList, "rohan-local-dev");
            if (!devList.isEmpty()) return devList;
        }
        return requestRepository.findByEmployeeIdIn(teamIdList);
    }

    public List<AssetRequest> getAllRequests(String tenantId, String status) {
        if (tenantId != null && !tenantId.isBlank()) {
            if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
                List<AssetRequest> filtered = requestRepository.findByStatusAndTenantIdOrderByRequestedDateDesc(status, tenantId);
                if (!filtered.isEmpty()) return filtered;
                return requestRepository.findByStatusAndTenantIdOrderByRequestedDateDesc(status, "rohan-local-dev");
            }
            List<AssetRequest> list = requestRepository.findAllByTenantIdOrderByRequestedDateDesc(tenantId);
            if (!list.isEmpty()) {
                return list;
            }
            List<AssetRequest> devList = requestRepository.findAllByTenantIdOrderByRequestedDateDesc("rohan-local-dev");
            if (!devList.isEmpty()) {
                return devList;
            }
        }
        return requestRepository.findAllByOrderByRequestedDateDesc();
    }

    private void releaseAssetInternal(Long assetId, Long requestId) {
        assetMasterRepository.findById(assetId).ifPresent(asset -> {
            if (requestId.equals(asset.getReservedForRequestId())) {
                asset.setReservedForRequestId(null);
                stateMachineService.transitionState(assetId, AssetLifecycleState.IN_INVENTORY);
                assetMasterRepository.save(asset);
            }
        });
    }

    private void populateEmployeeDetails(AssetRequest request, String actorId, String tenantId) {
        String targetEmpId = (request.getEmployeeId() != null && !request.getEmployeeId().isBlank()) ? 
                request.getEmployeeId() : actorId;

        if (!targetEmpId.equalsIgnoreCase(actorId)) {
            request.setIsOnBehalfOf(true);
            request.setCreatedByUserId(actorId);
        } else {
            request.setCreatedByUserId(actorId);
        }

        request.setEmployeeId(targetEmpId);
        employeeRepository.findByEmployeeId(targetEmpId).ifPresent(emp -> {
            if (request.getEmployeeName() == null || request.getEmployeeName().isBlank()) {
                String full = (emp.getFirstName() != null ? emp.getFirstName() : "") + 
                             (emp.getLastName() != null ? " " + emp.getLastName() : "");
                request.setEmployeeName(full.trim());
            }
            if (request.getDepartment() == null) request.setDepartment(emp.getDepartment());
            if (request.getDesignation() == null) request.setDesignation(emp.getDesignation());
            if (request.getWorkLocation() == null) request.setWorkLocation(emp.getWorkLocation());
            if (request.getReportingManagerId() == null) {
                request.setReportingManagerId(emp.getAssignedManagerId());
                if (emp.getAssignedManagerId() != null) {
                    employeeRepository.findByEmployeeId(emp.getAssignedManagerId())
                        .ifPresent(mgr -> request.setReportingManagerName((mgr.getFirstName() + " " + (mgr.getLastName() != null ? mgr.getLastName() : "")).trim()));
                }
            }
        });
    }

    private void recordAudit(Long requestId, String fromStatus, String toStatus, String action, 
                            String actorId, String actorName, String actorRole, String comments) {
        AssetRequestAudit audit = new AssetRequestAudit(requestId, fromStatus, toStatus, action, actorId, actorName, actorRole, comments);
        auditRepository.save(audit);
    }
}
