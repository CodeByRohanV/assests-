package com.register.example.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "asset_purchase_orders")
public class AssetPurchaseOrder extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String poNumber;

    private Long vendorId;
    
    private String requestedById;
    
    private String approvedById;

    private LocalDate orderDate;

    private LocalDate expectedDeliveryDate;

    private Double totalAmount;

    private String status = "PENDING"; // PENDING, APPROVED, RECEIVED, CANCELLED

    @Column(length = 1000)
    private String notes;

    @OneToMany(cascade = CascadeType.ALL)
    @JoinColumn(name = "purchase_order_id", updatable = false, insertable = false)
    private java.util.List<AssetPurchaseOrderItem> items;

    @Column(name = "tenant_id", length = 64)
    private String tenantId;

    public String getTenantId() {
        return tenantId;
    }

    public void setTenantId(String tenantId) {
        this.tenantId = tenantId;
    }

    // Getters and Setters

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getPoNumber() {
        return poNumber;
    }

    public void setPoNumber(String poNumber) {
        this.poNumber = poNumber;
    }

    public Long getVendorId() {
        return vendorId;
    }

    public void setVendorId(Long vendorId) {
        this.vendorId = vendorId;
    }

    public String getRequestedById() {
        return requestedById;
    }

    public void setRequestedById(String requestedById) {
        this.requestedById = requestedById;
    }

    public String getApprovedById() {
        return approvedById;
    }

    public void setApprovedById(String approvedById) {
        this.approvedById = approvedById;
    }

    public LocalDate getOrderDate() {
        return orderDate;
    }

    public void setOrderDate(LocalDate orderDate) {
        this.orderDate = orderDate;
    }

    public LocalDate getExpectedDeliveryDate() {
        return expectedDeliveryDate;
    }

    public void setExpectedDeliveryDate(LocalDate expectedDeliveryDate) {
        this.expectedDeliveryDate = expectedDeliveryDate;
    }

    public Double getTotalAmount() {
        return totalAmount;
    }

    public void setTotalAmount(Double totalAmount) {
        this.totalAmount = totalAmount;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public java.util.List<AssetPurchaseOrderItem> getItems() {
        return items;
    }

    public void setItems(java.util.List<AssetPurchaseOrderItem> items) {
        this.items = items;
    }

    @jakarta.persistence.Transient
    @com.fasterxml.jackson.annotation.JsonProperty("primaryItemName")
    public String getPrimaryItemName() {
        if (this.items != null && !this.items.isEmpty()) {
            String desc = this.items.get(0).getDescription();
            return desc != null && !desc.trim().isEmpty() ? desc : "Unknown Item";
        }
        return "Unknown Item";
    }
}
