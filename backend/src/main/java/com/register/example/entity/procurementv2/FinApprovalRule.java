package com.register.example.entity.procurementv2;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "fin_approval_rules",
       uniqueConstraints = @UniqueConstraint(name = "uk_app_rule_unique", columnNames = {"tenant_id", "document_type", "step_order", "min_amount"}))
public class FinApprovalRule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "document_type", nullable = false, length = 40)
    private String documentType;

    @Column(name = "rule_name", nullable = false, length = 120)
    private String ruleName;

    @Column(name = "step_order", nullable = false)
    private Integer stepOrder;

    @Column(name = "min_amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal minAmount = BigDecimal.ZERO;

    @Column(name = "max_amount", precision = 19, scale = 2)
    private BigDecimal maxAmount;

    @Column(name = "category_id")
    private Long categoryId;

    @Column(name = "approver_type", nullable = false, length = 40)
    private String approverType;

    @Column(name = "approver_value", length = 100)
    private String approverValue;

    @Column(name = "sla_hours", nullable = false)
    private Integer slaHours = 48;

    @Column(name = "escalation_target_type", length = 40)
    private String escalationTargetType;

    @Column(name = "escalation_target_value", length = 100)
    private String escalationTargetValue;

    @Column(name = "active", nullable = false)
    private Boolean active = true;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
        if (minAmount == null) minAmount = BigDecimal.ZERO;
        if (slaHours == null) slaHours = 48;
        if (active == null) active = true;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getDocumentType() { return documentType; }
    public void setDocumentType(String documentType) { this.documentType = documentType; }
    public String getRuleName() { return ruleName; }
    public void setRuleName(String ruleName) { this.ruleName = ruleName; }
    public Integer getStepOrder() { return stepOrder; }
    public void setStepOrder(Integer stepOrder) { this.stepOrder = stepOrder; }
    public BigDecimal getMinAmount() { return minAmount; }
    public void setMinAmount(BigDecimal minAmount) { this.minAmount = minAmount; }
    public BigDecimal getMaxAmount() { return maxAmount; }
    public void setMaxAmount(BigDecimal maxAmount) { this.maxAmount = maxAmount; }
    public Long getCategoryId() { return categoryId; }
    public void setCategoryId(Long categoryId) { this.categoryId = categoryId; }
    public String getApproverType() { return approverType; }
    public void setApproverType(String approverType) { this.approverType = approverType; }
    public String getApproverValue() { return approverValue; }
    public void setApproverValue(String approverValue) { this.approverValue = approverValue; }
    public Integer getSlaHours() { return slaHours; }
    public void setSlaHours(Integer slaHours) { this.slaHours = slaHours; }
    public String getEscalationTargetType() { return escalationTargetType; }
    public void setEscalationTargetType(String escalationTargetType) { this.escalationTargetType = escalationTargetType; }
    public String getEscalationTargetValue() { return escalationTargetValue; }
    public void setEscalationTargetValue(String escalationTargetValue) { this.escalationTargetValue = escalationTargetValue; }
    public Boolean getActive() { return active; }
    public void setActive(Boolean active) { this.active = active; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
