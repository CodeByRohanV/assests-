package com.register.example.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "asset_requests", indexes = {
    @Index(name = "idx_req_emp", columnList = "employee_id"),
    @Index(name = "idx_req_mgr", columnList = "reporting_manager_id"),
    @Index(name = "idx_req_status", columnList = "status"),
    @Index(name = "idx_req_tenant", columnList = "tenant_id")
})
public class AssetRequest extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "request_number", nullable = false, unique = true, length = 50)
    private String requestNumber;

    @Column(name = "employee_id", nullable = false, length = 50)
    private String employeeId;

    @Column(name = "employee_name", length = 150)
    private String employeeName;

    @Column(length = 100)
    private String department;

    @Column(length = 100)
    private String designation;

    @Column(name = "work_location", length = 100)
    private String workLocation;

    @Column(name = "reporting_manager_id", length = 50)
    private String reportingManagerId;

    @Column(name = "reporting_manager_name", length = 150)
    private String reportingManagerName;

    @Column(name = "created_by_user_id", length = 50)
    private String createdByUserId;

    @Column(name = "created_by_user_name", length = 150)
    private String createdByUserName;

    @Column(name = "is_on_behalf_of")
    private Boolean isOnBehalfOf = false;

    // Request type: NEW_ALLOCATION, REPLACEMENT, ADDITIONAL_ASSET, TEMPORARY_ALLOCATION
    @Column(name = "request_type", nullable = false, length = 50)
    private String requestType = "NEW_ALLOCATION";

    // Category: Laptop, Desktop, Monitor, Mobile Phone, Tablet, Accessories, Software/License, Other
    @Column(nullable = false, length = 100)
    private String category;

    // Reason: NEW_JOINER, EXISTING_EMPLOYEE, DAMAGED_FAULTY, UPGRADE, LOST_STOLEN, OTHER
    @Column(nullable = false, length = 100)
    private String reason;

    @Column(name = "required_by_date")
    private LocalDate requiredByDate;

    // Priority: NORMAL, HIGH, URGENT
    @Column(nullable = false, length = 20)
    private String priority = "NORMAL";

    // Preferred specifications (e.g. OS, RAM, Storage, Model) stored as JSON/Text
    @Column(name = "preferred_specifications", columnDefinition = "JSON")
    private String preferredSpecifications;

    // Business justification (required for upgrades, additional assets, urgent requests, "Other")
    @Column(name = "business_justification", columnDefinition = "TEXT")
    private String businessJustification;

    // Existing asset ID for replacement, upgrade, or damage
    @Column(name = "existing_asset_id")
    private Long existingAssetId;

    @Column(name = "attachment_url", columnDefinition = "TEXT")
    private String attachmentUrl;

    // Workflow status:
    // DRAFT, SUBMITTED, PENDING_MANAGER_APPROVAL, PENDING_IT_ADMIN_REVIEW, APPROVED,
    // AWAITING_PROCUREMENT, ASSET_RESERVED, READY_FOR_COLLECTION, ALLOCATED, REJECTED, CANCELLED, CLOSED
    @Column(nullable = false, length = 50)
    private String status = "SUBMITTED";

    // Manager review fields
    @Column(name = "manager_comments", columnDefinition = "TEXT")
    private String managerComments;

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(name = "manager_action_date")
    private LocalDateTime managerActionDate;

    // IT/Admin review fields
    @Column(name = "it_admin_notes", columnDefinition = "TEXT")
    private String itAdminNotes;

    @Column(name = "it_admin_action_date")
    private LocalDateTime itAdminActionDate;

    // Reservation details
    @Column(name = "reserved_asset_id")
    private Long reservedAssetId;

    @Column(name = "reserved_date")
    private LocalDateTime reservedDate;

    @Column(name = "reserved_by", length = 50)
    private String reservedBy;

    @Column(name = "fulfillment_target_date")
    private LocalDate fulfillmentTargetDate;

    @Column(name = "delivery_collection_details", columnDefinition = "TEXT")
    private String deliveryCollectionDetails;

    // Allocation fulfillment link
    @Column(name = "allocated_asset_id")
    private Long allocatedAssetId;

    @Column(name = "allocation_id", length = 50)
    private String allocationId;

    @Column(name = "allocated_date")
    private LocalDateTime allocatedDate;

    @Column(name = "allocated_by", length = 50)
    private String allocatedBy;

    // Employee acknowledgement
    @Column(name = "acknowledged_date")
    private LocalDateTime acknowledgedDate;

    // Legacy fields compatibility
    @Column(name = "linked_asset_id")
    private Long linkedAssetId;

    @Column(name = "admin_notes", length = 1000)
    private String adminNotes;

    @Column(name = "tenant_id", length = 100)
    private String tenantId;

    @Column(name = "requested_date")
    private LocalDateTime requestedDate;

    @PrePersist
    protected void onCreate() {
        if (this.requestedDate == null) {
            this.requestedDate = LocalDateTime.now();
        }
        if (this.requestNumber == null || this.requestNumber.trim().isEmpty()) {
            int year = LocalDate.now().getYear();
            int rand = (int) (Math.random() * 9000) + 1000;
            this.requestNumber = "REQ-" + year + "-" + rand;
        }
    }

    // Getters and Setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getRequestNumber() {
        return requestNumber;
    }

    public void setRequestNumber(String requestNumber) {
        this.requestNumber = requestNumber;
    }

    public String getEmployeeId() {
        return employeeId;
    }

    public void setEmployeeId(String employeeId) {
        this.employeeId = employeeId;
    }

    public String getEmployeeName() {
        return employeeName;
    }

    public void setEmployeeName(String employeeName) {
        this.employeeName = employeeName;
    }

    public String getDepartment() {
        return department;
    }

    public void setDepartment(String department) {
        this.department = department;
    }

    public String getDesignation() {
        return designation;
    }

    public void setDesignation(String designation) {
        this.designation = designation;
    }

    public String getWorkLocation() {
        return workLocation;
    }

    public void setWorkLocation(String workLocation) {
        this.workLocation = workLocation;
    }

    public String getReportingManagerId() {
        return reportingManagerId;
    }

    public void setReportingManagerId(String reportingManagerId) {
        this.reportingManagerId = reportingManagerId;
    }

    public String getReportingManagerName() {
        return reportingManagerName;
    }

    public void setReportingManagerName(String reportingManagerName) {
        this.reportingManagerName = reportingManagerName;
    }

    public String getRequestType() {
        return requestType;
    }

    public void setRequestType(String requestType) {
        this.requestType = requestType;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }

    public LocalDate getRequiredByDate() {
        return requiredByDate;
    }

    public void setRequiredByDate(LocalDate requiredByDate) {
        this.requiredByDate = requiredByDate;
    }

    public String getPriority() {
        return priority;
    }

    public void setPriority(String priority) {
        this.priority = priority;
    }

    public String getPreferredSpecifications() {
        return preferredSpecifications;
    }

    public void setPreferredSpecifications(String preferredSpecifications) {
        this.preferredSpecifications = preferredSpecifications;
    }

    public String getBusinessJustification() {
        return businessJustification;
    }

    public void setBusinessJustification(String businessJustification) {
        this.businessJustification = businessJustification;
    }

    public Long getExistingAssetId() {
        return existingAssetId;
    }

    public void setExistingAssetId(Long existingAssetId) {
        this.existingAssetId = existingAssetId;
    }

    public String getAttachmentUrl() {
        return attachmentUrl;
    }

    public void setAttachmentUrl(String attachmentUrl) {
        this.attachmentUrl = attachmentUrl;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getManagerComments() {
        return managerComments;
    }

    public void setManagerComments(String managerComments) {
        this.managerComments = managerComments;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public LocalDateTime getManagerActionDate() {
        return managerActionDate;
    }

    public void setManagerActionDate(LocalDateTime managerActionDate) {
        this.managerActionDate = managerActionDate;
    }

    public String getItAdminNotes() {
        return itAdminNotes;
    }

    public void setItAdminNotes(String itAdminNotes) {
        this.itAdminNotes = itAdminNotes;
    }

    public LocalDateTime getItAdminActionDate() {
        return itAdminActionDate;
    }

    public void setItAdminActionDate(LocalDateTime itAdminActionDate) {
        this.itAdminActionDate = itAdminActionDate;
    }

    public Long getReservedAssetId() {
        return reservedAssetId;
    }

    public void setReservedAssetId(Long reservedAssetId) {
        this.reservedAssetId = reservedAssetId;
        this.linkedAssetId = reservedAssetId;
    }

    public LocalDateTime getReservedDate() {
        return reservedDate;
    }

    public void setReservedDate(LocalDateTime reservedDate) {
        this.reservedDate = reservedDate;
    }

    public String getReservedBy() {
        return reservedBy;
    }

    public void setReservedBy(String reservedBy) {
        this.reservedBy = reservedBy;
    }

    public LocalDate getFulfillmentTargetDate() {
        return fulfillmentTargetDate;
    }

    public void setFulfillmentTargetDate(LocalDate fulfillmentTargetDate) {
        this.fulfillmentTargetDate = fulfillmentTargetDate;
    }

    public String getDeliveryCollectionDetails() {
        return deliveryCollectionDetails;
    }

    public void setDeliveryCollectionDetails(String deliveryCollectionDetails) {
        this.deliveryCollectionDetails = deliveryCollectionDetails;
    }

    public Long getAllocatedAssetId() {
        return allocatedAssetId;
    }

    public void setAllocatedAssetId(Long allocatedAssetId) {
        this.allocatedAssetId = allocatedAssetId;
        this.linkedAssetId = allocatedAssetId;
    }

    public String getAllocationId() {
        return allocationId;
    }

    public void setAllocationId(String allocationId) {
        this.allocationId = allocationId;
    }

    public LocalDateTime getAllocatedDate() {
        return allocatedDate;
    }

    public void setAllocatedDate(LocalDateTime allocatedDate) {
        this.allocatedDate = allocatedDate;
    }

    public String getAllocatedBy() {
        return allocatedBy;
    }

    public void setAllocatedBy(String allocatedBy) {
        this.allocatedBy = allocatedBy;
    }

    public LocalDateTime getAcknowledgedDate() {
        return acknowledgedDate;
    }

    public void setAcknowledgedDate(LocalDateTime acknowledgedDate) {
        this.acknowledgedDate = acknowledgedDate;
    }

    public Long getLinkedAssetId() {
        return linkedAssetId != null ? linkedAssetId : (allocatedAssetId != null ? allocatedAssetId : reservedAssetId);
    }

    public void setLinkedAssetId(Long linkedAssetId) {
        this.linkedAssetId = linkedAssetId;
    }

    public String getAdminNotes() {
        return adminNotes != null ? adminNotes : itAdminNotes;
    }

    public void setAdminNotes(String adminNotes) {
        this.adminNotes = adminNotes;
        this.itAdminNotes = adminNotes;
    }

    public String getTenantId() {
        return tenantId;
    }

    public void setTenantId(String tenantId) {
        this.tenantId = tenantId;
    }

    public LocalDateTime getRequestedDate() {
        return requestedDate;
    }

    public void setRequestedDate(LocalDateTime requestedDate) {
        this.requestedDate = requestedDate;
    }

    public String getCreatedByUserId() {
        return createdByUserId;
    }

    public void setCreatedByUserId(String createdByUserId) {
        this.createdByUserId = createdByUserId;
    }

    public String getCreatedByUserName() {
        return createdByUserName;
    }

    public void setCreatedByUserName(String createdByUserName) {
        this.createdByUserName = createdByUserName;
    }

    public Boolean getIsOnBehalfOf() {
        return isOnBehalfOf != null ? isOnBehalfOf : false;
    }

    public void setIsOnBehalfOf(Boolean isOnBehalfOf) {
        this.isOnBehalfOf = isOnBehalfOf;
    }
}
