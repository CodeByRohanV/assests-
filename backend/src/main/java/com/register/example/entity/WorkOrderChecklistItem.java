package com.register.example.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "work_order_checklist_items")
public class WorkOrderChecklistItem extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "maintenance_id", insertable = false, updatable = false)
    private Long maintenanceId;

    @Transient
    @com.fasterxml.jackson.annotation.JsonIgnore
    private AssetMaintenance maintenance;

    @Column(nullable = false, length = 500)
    private String taskDescription;

    private boolean completed = false;

    private String completedBy;

    private LocalDateTime completedAt;

    private int displayOrder = 0;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getMaintenanceId() {
        return maintenanceId;
    }

    public void setMaintenanceId(Long maintenanceId) {
        this.maintenanceId = maintenanceId;
    }

    public AssetMaintenance getMaintenance() {
        return maintenance;
    }

    public void setMaintenance(AssetMaintenance maintenance) {
        this.maintenance = maintenance;
        if (maintenance != null) {
            this.maintenanceId = maintenance.getId();
        }
    }

    public String getTaskDescription() {
        return taskDescription;
    }

    public void setTaskDescription(String taskDescription) {
        this.taskDescription = taskDescription;
    }

    public boolean isCompleted() {
        return completed;
    }

    public void setCompleted(boolean completed) {
        this.completed = completed;
    }

    public String getCompletedBy() {
        return completedBy;
    }

    public void setCompletedBy(String completedBy) {
        this.completedBy = completedBy;
    }

    public LocalDateTime getCompletedAt() {
        return completedAt;
    }

    public void setCompletedAt(LocalDateTime completedAt) {
        this.completedAt = completedAt;
    }

    public int getDisplayOrder() {
        return displayOrder;
    }

    public void setDisplayOrder(int displayOrder) {
        this.displayOrder = displayOrder;
    }
}
