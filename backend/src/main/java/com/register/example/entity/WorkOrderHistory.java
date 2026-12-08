package com.register.example.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "work_order_history")
public class WorkOrderHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "maintenance_id", insertable = false, updatable = false)
    private Long maintenanceId;

    @Transient
    @com.fasterxml.jackson.annotation.JsonIgnore
    private AssetMaintenance maintenance;

    @Column(length = 50)
    private String fromStatus;

    @Column(length = 50, nullable = false)
    private String toStatus;

    @Column(length = 100, nullable = false)
    private String action;

    @Column(length = 100)
    private String performedBy;

    @Column(length = 2000)
    private String comments;

    @Column(nullable = false)
    private LocalDateTime timestamp = LocalDateTime.now();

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

    public String getFromStatus() {
        return fromStatus;
    }

    public void setFromStatus(String fromStatus) {
        this.fromStatus = fromStatus;
    }

    public String getToStatus() {
        return toStatus;
    }

    public void setToStatus(String toStatus) {
        this.toStatus = toStatus;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String action) {
        this.action = action;
    }

    public String getPerformedBy() {
        return performedBy;
    }

    public void setPerformedBy(String performedBy) {
        this.performedBy = performedBy;
    }

    public String getComments() {
        return comments;
    }

    public void setComments(String comments) {
        this.comments = comments;
    }

    public LocalDateTime getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(LocalDateTime timestamp) {
        this.timestamp = timestamp;
    }
}
