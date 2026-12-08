package com.register.example.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "work_order_parts")
public class WorkOrderPart extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "maintenance_id", insertable = false, updatable = false)
    private Long maintenanceId;

    @Transient
    @com.fasterxml.jackson.annotation.JsonIgnore
    private AssetMaintenance maintenance;

    @Column(nullable = false, length = 200)
    private String partName;

    @Column(length = 100)
    private String partNumber;

    @Column(nullable = false)
    private Integer quantity = 1;

    private Double unitCost = 0.0;

    private Double totalCost = 0.0;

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

    public String getPartName() {
        return partName;
    }

    public void setPartName(String partName) {
        this.partName = partName;
    }

    public String getPartNumber() {
        return partNumber;
    }

    public void setPartNumber(String partNumber) {
        this.partNumber = partNumber;
    }

    public Integer getQuantity() {
        return quantity;
    }

    public void setQuantity(Integer quantity) {
        this.quantity = quantity;
        calculateTotalCost();
    }

    public Double getUnitCost() {
        return unitCost;
    }

    public void setUnitCost(Double unitCost) {
        this.unitCost = unitCost;
        calculateTotalCost();
    }

    public Double getTotalCost() {
        return totalCost;
    }

    public void setTotalCost(Double totalCost) {
        this.totalCost = totalCost;
    }

    private void calculateTotalCost() {
        if (this.quantity != null && this.unitCost != null) {
            this.totalCost = this.quantity * this.unitCost;
        }
    }
}
