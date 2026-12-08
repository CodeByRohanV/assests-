package com.register.example.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "asset_maintenance")
public class AssetMaintenance extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String maintenanceId;

    private Long assetId;

    @Transient
    private AssetMaster asset;

    @Column(length = 255)
    private String title;

    @Enumerated(EnumType.STRING)
    private MaintenanceType type = MaintenanceType.CORRECTIVE;

    private String maintenanceType;

    @Enumerated(EnumType.STRING)
    private WorkOrderPriority priority = WorkOrderPriority.MEDIUM;

    @Column(length = 2000)
    private String description;

    private LocalDate reportedDate = LocalDate.now();

    private LocalDate scheduledDate;

    private LocalDate dueDate;

    private LocalDate completedDate;

    private LocalDate verifiedDate;

    private LocalDate closedDate;

    @Column(length = 50, nullable = false)
    private String status = "SCHEDULED"; // WorkOrderStatus values: DRAFT, SUBMITTED, UNDER_REVIEW, APPROVED, SCHEDULED, IN_PROGRESS, ON_HOLD, COMPLETED, VERIFIED, CLOSED, REJECTED, CANCELLED

    private Double cost; // Actual or total cost

    private Double actualCost;

    private Double estimatedCost;

    private Double estimatedDurationHours;

    private Double actualLaborHours;

    private String vendor;

    private Long vendorId;

    private String performedBy;

    @Column(length = 100)
    private String assignedTechnicianId;

    @Column(length = 150)
    private String assignedTechnicianName;

    @Column(length = 100)
    private String assignedTeam;

    private String createdBy;

    @Column(length = 2000)
    private String workPerformed;

    @Column(length = 2000)
    private String findingsRootCause;

    @Column(length = 50)
    private String assetConditionAfter; // EXCELLENT, GOOD, FAIR, POOR

    @Column(length = 2000)
    private String technicianNotes;

    @Column(length = 2000)
    private String verificationNotes;

    @Column(length = 100)
    private String verifiedBy;

    @Column(length = 1000)
    private String rejectionReason;

    private Long maintenancePlanId;

    // Historical asset snapshot to never show "Unknown Asset" even if asset is deleted/reassigned
    @Column(length = 100)
    private String assetTagSnapshot;

    @Column(length = 255)
    private String assetNameSnapshot;

    @Column(length = 255)
    private String assetLocationSnapshot;

    @Column(length = 2000)
    private String notes;

    @Column(name = "tenant_id", length = 50)
    private String tenantId;

    private boolean active = true;

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @JoinColumn(name = "maintenance_id", nullable = false)
    @OrderBy("displayOrder ASC")
    private List<WorkOrderChecklistItem> checklistItems = new ArrayList<>();

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @JoinColumn(name = "maintenance_id", nullable = false)
    private List<WorkOrderPart> parts = new ArrayList<>();

    @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @JoinColumn(name = "maintenance_id", nullable = false)
    @OrderBy("timestamp DESC")
    private List<WorkOrderHistory> history = new ArrayList<>();

    // Getters and Setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getMaintenanceId() {
        return maintenanceId;
    }

    public void setMaintenanceId(String maintenanceId) {
        this.maintenanceId = maintenanceId;
    }

    public Long getAssetId() {
        return assetId;
    }

    public void setAssetId(Long assetId) {
        this.assetId = assetId;
    }

    public AssetMaster getAsset() {
        return asset;
    }

    public void setAsset(AssetMaster asset) {
        this.asset = asset;
        if (asset != null) {
            this.assetId = asset.getId();
        }
    }

    public Double getActualCost() {
        return actualCost != null ? actualCost : cost;
    }

    public void setActualCost(Double actualCost) {
        this.actualCost = actualCost;
        if (actualCost != null && (this.cost == null || this.cost == 0.0)) {
            this.cost = actualCost;
        }
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public MaintenanceType getType() {
        return type;
    }

    public void setType(MaintenanceType type) {
        this.type = type;
        if (type != null) {
            this.maintenanceType = type.name();
        }
    }

    public String getMaintenanceType() {
        return maintenanceType;
    }

    public void setMaintenanceType(String maintenanceType) {
        this.maintenanceType = maintenanceType;
        if (maintenanceType != null) {
            try {
                this.type = MaintenanceType.valueOf(maintenanceType);
            } catch (Exception ignored) {}
        }
    }

    public WorkOrderPriority getPriority() {
        return priority;
    }

    public void setPriority(WorkOrderPriority priority) {
        this.priority = priority;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public LocalDate getReportedDate() {
        return reportedDate;
    }

    public void setReportedDate(LocalDate reportedDate) {
        this.reportedDate = reportedDate;
    }

    public LocalDate getScheduledDate() {
        return scheduledDate;
    }

    public void setScheduledDate(LocalDate scheduledDate) {
        this.scheduledDate = scheduledDate;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public void setDueDate(LocalDate dueDate) {
        this.dueDate = dueDate;
    }

    public LocalDate getCompletedDate() {
        return completedDate;
    }

    public void setCompletedDate(LocalDate completedDate) {
        this.completedDate = completedDate;
    }

    public LocalDate getVerifiedDate() {
        return verifiedDate;
    }

    public void setVerifiedDate(LocalDate verifiedDate) {
        this.verifiedDate = verifiedDate;
    }

    public LocalDate getClosedDate() {
        return closedDate;
    }

    public void setClosedDate(LocalDate closedDate) {
        this.closedDate = closedDate;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Double getCost() {
        return cost;
    }

    public void setCost(Double cost) {
        this.cost = cost;
    }

    public Double getEstimatedCost() {
        return estimatedCost;
    }

    public void setEstimatedCost(Double estimatedCost) {
        this.estimatedCost = estimatedCost;
    }

    public Double getEstimatedDurationHours() {
        return estimatedDurationHours;
    }

    public void setEstimatedDurationHours(Double estimatedDurationHours) {
        this.estimatedDurationHours = estimatedDurationHours;
    }

    public Double getActualLaborHours() {
        return actualLaborHours;
    }

    public void setActualLaborHours(Double actualLaborHours) {
        this.actualLaborHours = actualLaborHours;
    }

    public String getVendor() {
        return vendor;
    }

    public void setVendor(String vendor) {
        this.vendor = vendor;
    }

    public Long getVendorId() {
        return vendorId;
    }

    public void setVendorId(Long vendorId) {
        this.vendorId = vendorId;
    }

    public String getPerformedBy() {
        return performedBy;
    }

    public void setPerformedBy(String performedBy) {
        this.performedBy = performedBy;
    }

    public String getAssignedTechnicianId() {
        return assignedTechnicianId;
    }

    public void setAssignedTechnicianId(String assignedTechnicianId) {
        this.assignedTechnicianId = assignedTechnicianId;
    }

    public String getAssignedTechnicianName() {
        return assignedTechnicianName;
    }

    public void setAssignedTechnicianName(String assignedTechnicianName) {
        this.assignedTechnicianName = assignedTechnicianName;
    }

    public String getAssignedTeam() {
        return assignedTeam;
    }

    public void setAssignedTeam(String assignedTeam) {
        this.assignedTeam = assignedTeam;
    }

    public String getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(String createdBy) {
        this.createdBy = createdBy;
    }

    public String getWorkPerformed() {
        return workPerformed;
    }

    public void setWorkPerformed(String workPerformed) {
        this.workPerformed = workPerformed;
    }

    public String getFindingsRootCause() {
        return findingsRootCause;
    }

    public void setFindingsRootCause(String findingsRootCause) {
        this.findingsRootCause = findingsRootCause;
    }

    public String getAssetConditionAfter() {
        return assetConditionAfter;
    }

    public void setAssetConditionAfter(String assetConditionAfter) {
        this.assetConditionAfter = assetConditionAfter;
    }

    public String getTechnicianNotes() {
        return technicianNotes;
    }

    public void setTechnicianNotes(String technicianNotes) {
        this.technicianNotes = technicianNotes;
    }

    public String getVerificationNotes() {
        return verificationNotes;
    }

    public void setVerificationNotes(String verificationNotes) {
        this.verificationNotes = verificationNotes;
    }

    public String getVerifiedBy() {
        return verifiedBy;
    }

    public void setVerifiedBy(String verifiedBy) {
        this.verifiedBy = verifiedBy;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public void setRejectionReason(String rejectionReason) {
        this.rejectionReason = rejectionReason;
    }

    public Long getMaintenancePlanId() {
        return maintenancePlanId;
    }

    public void setMaintenancePlanId(Long maintenancePlanId) {
        this.maintenancePlanId = maintenancePlanId;
    }

    public String getAssetTagSnapshot() {
        return assetTagSnapshot;
    }

    public void setAssetTagSnapshot(String assetTagSnapshot) {
        this.assetTagSnapshot = assetTagSnapshot;
    }

    public String getAssetNameSnapshot() {
        return assetNameSnapshot;
    }

    public void setAssetNameSnapshot(String assetNameSnapshot) {
        this.assetNameSnapshot = assetNameSnapshot;
    }

    public String getAssetLocationSnapshot() {
        return assetLocationSnapshot;
    }

    public void setAssetLocationSnapshot(String assetLocationSnapshot) {
        this.assetLocationSnapshot = assetLocationSnapshot;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public String getTenantId() {
        return tenantId;
    }

    public void setTenantId(String tenantId) {
        this.tenantId = tenantId;
    }

    public List<WorkOrderChecklistItem> getChecklistItems() {
        return checklistItems;
    }

    public void setChecklistItems(List<WorkOrderChecklistItem> checklistItems) {
        this.checklistItems = checklistItems;
    }

    public List<WorkOrderPart> getParts() {
        return parts;
    }

    public void setParts(List<WorkOrderPart> parts) {
        this.parts = parts;
    }

    public List<WorkOrderHistory> getHistory() {
        return history;
    }

    public void setHistory(List<WorkOrderHistory> history) {
        this.history = history;
    }
}
