package com.register.example.entity.procurementv2;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "fin_approval_steps")
public class FinApprovalStep {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "approval_request_id", nullable = false)
    private Long approvalRequestId;

    @Column(name = "step_order", nullable = false)
    private Integer stepOrder;

    @Column(name = "step_name", nullable = false, length = 120)
    private String stepName;

    @Column(name = "approver_type", nullable = false, length = 40)
    private String approverType;

    @Column(name = "assigned_approver_id", length = 50)
    private String assignedApproverId;

    @Column(name = "assigned_role", length = 50)
    private String assignedRole;

    @Column(name = "delegated_from_id", length = 50)
    private String delegatedFromId;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "WAITING";

    @Column(name = "sla_hours", nullable = false)
    private Integer slaHours = 48;

    @Column(name = "due_at")
    private LocalDateTime dueAt;

    @Column(name = "reminded_at")
    private LocalDateTime remindedAt;

    @Column(name = "escalated_at")
    private LocalDateTime escalatedAt;

    @Column(name = "acted_by_id", length = 50)
    private String actedById;

    @Column(name = "acted_at")
    private LocalDateTime actedAt;

    @Column(name = "comments", length = 1000)
    private String comments;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public Long getApprovalRequestId() { return approvalRequestId; }
    public void setApprovalRequestId(Long approvalRequestId) { this.approvalRequestId = approvalRequestId; }
    public Integer getStepOrder() { return stepOrder; }
    public void setStepOrder(Integer stepOrder) { this.stepOrder = stepOrder; }
    public String getStepName() { return stepName; }
    public void setStepName(String stepName) { this.stepName = stepName; }
    public String getApproverType() { return approverType; }
    public void setApproverType(String approverType) { this.approverType = approverType; }
    public String getAssignedApproverId() { return assignedApproverId; }
    public void setAssignedApproverId(String assignedApproverId) { this.assignedApproverId = assignedApproverId; }
    public String getAssignedRole() { return assignedRole; }
    public void setAssignedRole(String assignedRole) { this.assignedRole = assignedRole; }
    public String getDelegatedFromId() { return delegatedFromId; }
    public void setDelegatedFromId(String delegatedFromId) { this.delegatedFromId = delegatedFromId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Integer getSlaHours() { return slaHours; }
    public void setSlaHours(Integer slaHours) { this.slaHours = slaHours; }
    public LocalDateTime getDueAt() { return dueAt; }
    public void setDueAt(LocalDateTime dueAt) { this.dueAt = dueAt; }
    public LocalDateTime getRemindedAt() { return remindedAt; }
    public void setRemindedAt(LocalDateTime remindedAt) { this.remindedAt = remindedAt; }
    public LocalDateTime getEscalatedAt() { return escalatedAt; }
    public void setEscalatedAt(LocalDateTime escalatedAt) { this.escalatedAt = escalatedAt; }
    public String getActedById() { return actedById; }
    public void setActedById(String actedById) { this.actedById = actedById; }
    public LocalDateTime getActedAt() { return actedAt; }
    public void setActedAt(LocalDateTime actedAt) { this.actedAt = actedAt; }
    public String getComments() { return comments; }
    public void setComments(String comments) { this.comments = comments; }
}
