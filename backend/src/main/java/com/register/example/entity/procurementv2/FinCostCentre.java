package com.register.example.entity.procurementv2;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "fin_cost_centres",
       uniqueConstraints = @UniqueConstraint(name = "uk_cc_tenant_code", columnNames = {"tenant_id", "code"}))
public class FinCostCentre {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "code", nullable = false, length = 50)
    private String code;

    @Column(name = "name", nullable = false, length = 150)
    private String name;

    @Column(name = "department", length = 100)
    private String department;

    @Column(name = "legal_entity_id")
    private Long legalEntityId;

    @Column(name = "budget_owner_id", length = 50)
    private String budgetOwnerId;

    @Column(name = "budget_owner_name", length = 150)
    private String budgetOwnerName;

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
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }
    public Long getLegalEntityId() { return legalEntityId; }
    public void setLegalEntityId(Long legalEntityId) { this.legalEntityId = legalEntityId; }
    public String getBudgetOwnerId() { return budgetOwnerId; }
    public void setBudgetOwnerId(String budgetOwnerId) { this.budgetOwnerId = budgetOwnerId; }
    public String getBudgetOwnerName() { return budgetOwnerName; }
    public void setBudgetOwnerName(String budgetOwnerName) { this.budgetOwnerName = budgetOwnerName; }
    public Boolean getActive() { return active; }
    public void setActive(Boolean active) { this.active = active; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
