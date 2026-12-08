package com.register.example.dto;

import com.register.example.entity.MaintenanceType;
import com.register.example.entity.WorkOrderPriority;
import java.time.LocalDate;
import java.util.List;

public class WorkOrderRequestDTO {
    private Long id;
    private String maintenanceId;
    private Long assetId;
    private String title;
    private MaintenanceType type;
    private String maintenanceType;
    private WorkOrderPriority priority;
    private String description;
    private LocalDate reportedDate;
    private LocalDate scheduledDate;
    private LocalDate dueDate;
    private String status;
    private Double cost;
    private Double estimatedCost;
    private Double estimatedDurationHours;
    private String vendor;
    private Long vendorId;
    private String performedBy;
    private String assignedTechnicianId;
    private String assignedTechnicianName;
    private String assignedTeam;
    private String notes;
    private List<ChecklistItemDTO> checklistItems;
    private List<PartDTO> parts;

    public static class ChecklistItemDTO {
        private Long id;
        private String taskDescription;
        private boolean completed;
        private int displayOrder;

        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }
        public String getTaskDescription() { return taskDescription; }
        public void setTaskDescription(String taskDescription) { this.taskDescription = taskDescription; }
        public boolean isCompleted() { return completed; }
        public void setCompleted(boolean completed) { this.completed = completed; }
        public int getDisplayOrder() { return displayOrder; }
        public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
    }

    public static class PartDTO {
        private Long id;
        private String partName;
        private String partNumber;
        private Integer quantity;
        private Double unitCost;
        private Double totalCost;

        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }
        public String getPartName() { return partName; }
        public void setPartName(String partName) { this.partName = partName; }
        public String getPartNumber() { return partNumber; }
        public void setPartNumber(String partNumber) { this.partNumber = partNumber; }
        public Integer getQuantity() { return quantity; }
        public void setQuantity(Integer quantity) { this.quantity = quantity; }
        public Double getUnitCost() { return unitCost; }
        public void setUnitCost(Double unitCost) { this.unitCost = unitCost; }
        public Double getTotalCost() { return totalCost; }
        public void setTotalCost(Double totalCost) { this.totalCost = totalCost; }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getMaintenanceId() { return maintenanceId; }
    public void setMaintenanceId(String maintenanceId) { this.maintenanceId = maintenanceId; }
    public Long getAssetId() { return assetId; }
    public void setAssetId(Long assetId) { this.assetId = assetId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public MaintenanceType getType() { return type; }
    public void setType(MaintenanceType type) { this.type = type; }
    public String getMaintenanceType() { return maintenanceType; }
    public void setMaintenanceType(String maintenanceType) { this.maintenanceType = maintenanceType; }
    public WorkOrderPriority getPriority() { return priority; }
    public void setPriority(WorkOrderPriority priority) { this.priority = priority; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public LocalDate getReportedDate() { return reportedDate; }
    public void setReportedDate(LocalDate reportedDate) { this.reportedDate = reportedDate; }
    public LocalDate getScheduledDate() { return scheduledDate; }
    public void setScheduledDate(LocalDate scheduledDate) { this.scheduledDate = scheduledDate; }
    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Double getCost() { return cost; }
    public void setCost(Double cost) { this.cost = cost; }
    public Double getEstimatedCost() { return estimatedCost; }
    public void setEstimatedCost(Double estimatedCost) { this.estimatedCost = estimatedCost; }
    public Double getEstimatedDurationHours() { return estimatedDurationHours; }
    public void setEstimatedDurationHours(Double estimatedDurationHours) { this.estimatedDurationHours = estimatedDurationHours; }
    public String getVendor() { return vendor; }
    public void setVendor(String vendor) { this.vendor = vendor; }
    public Long getVendorId() { return vendorId; }
    public void setVendorId(Long vendorId) { this.vendorId = vendorId; }
    public String getPerformedBy() { return performedBy; }
    public void setPerformedBy(String performedBy) { this.performedBy = performedBy; }
    public String getAssignedTechnicianId() { return assignedTechnicianId; }
    public void setAssignedTechnicianId(String assignedTechnicianId) { this.assignedTechnicianId = assignedTechnicianId; }
    public String getAssignedTechnicianName() { return assignedTechnicianName; }
    public void setAssignedTechnicianName(String assignedTechnicianName) { this.assignedTechnicianName = assignedTechnicianName; }
    public String getAssignedTeam() { return assignedTeam; }
    public void setAssignedTeam(String assignedTeam) { this.assignedTeam = assignedTeam; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public List<ChecklistItemDTO> getChecklistItems() { return checklistItems; }
    public void setChecklistItems(List<ChecklistItemDTO> checklistItems) { this.checklistItems = checklistItems; }
    public List<PartDTO> getParts() { return parts; }
    public void setParts(List<PartDTO> parts) { this.parts = parts; }
}
