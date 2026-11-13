package com.register.example.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

public class EmployeeAssetDTO {
    private Long id;
    private String assetName; // e.g., MacBook Pro 14
    private String categoryName;
    private String assetTag;
    private String serialNumber;
    private String condition;
    private LocalDate assignedDate;
    private String warrantyTill;
    private LocalDateTime acknowledgementTimestamp;
    private boolean hasOpenIssue;
    private String assignedToName;
    private String assignedToId;

    public String getAssignedToName() {
        return assignedToName;
    }

    public void setAssignedToName(String assignedToName) {
        this.assignedToName = assignedToName;
    }

    public String getAssignedToId() {
        return assignedToId;
    }

    public void setAssignedToId(String assignedToId) {
        this.assignedToId = assignedToId;
    }

    // Getters and Setters
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getAssetName() {
        return assetName;
    }

    public void setAssetName(String assetName) {
        this.assetName = assetName;
    }

    public String getCategoryName() {
        return categoryName;
    }

    public void setCategoryName(String categoryName) {
        this.categoryName = categoryName;
    }

    public String getAssetTag() {
        return assetTag;
    }

    public void setAssetTag(String assetTag) {
        this.assetTag = assetTag;
    }

    public String getSerialNumber() {
        return serialNumber;
    }

    public void setSerialNumber(String serialNumber) {
        this.serialNumber = serialNumber;
    }

    public String getCondition() {
        return condition;
    }

    public void setCondition(String condition) {
        this.condition = condition;
    }

    public LocalDate getAssignedDate() {
        return assignedDate;
    }

    public void setAssignedDate(LocalDate assignedDate) {
        this.assignedDate = assignedDate;
    }

    public String getWarrantyTill() {
        return warrantyTill;
    }

    public void setWarrantyTill(String warrantyTill) {
        this.warrantyTill = warrantyTill;
    }

    public LocalDateTime getAcknowledgementTimestamp() {
        return acknowledgementTimestamp;
    }

    public void setAcknowledgementTimestamp(LocalDateTime acknowledgementTimestamp) {
        this.acknowledgementTimestamp = acknowledgementTimestamp;
    }

    public boolean isHasOpenIssue() {
        return hasOpenIssue;
    }

    public void setHasOpenIssue(boolean hasOpenIssue) {
        this.hasOpenIssue = hasOpenIssue;
    }

    private java.util.Map<String, String> dynamicValues;

    public java.util.Map<String, String> getDynamicValues() {
        return dynamicValues;
    }

    public void setDynamicValues(java.util.Map<String, String> dynamicValues) {
        this.dynamicValues = dynamicValues;
    }

    private java.util.Map<String, Object> technicalSpecs;

    public java.util.Map<String, Object> getTechnicalSpecs() {
        return technicalSpecs;
    }

    public void setTechnicalSpecs(java.util.Map<String, Object> technicalSpecs) {
        this.technicalSpecs = technicalSpecs;
    }
}
