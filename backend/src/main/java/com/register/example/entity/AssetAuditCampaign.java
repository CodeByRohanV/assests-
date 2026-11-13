package com.register.example.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import java.time.LocalDate;

@Data
@EqualsAndHashCode(callSuper = true)
@Entity
@Table(name = "asset_audit_campaigns")
public class AssetAuditCampaign extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id")
    private Long tenantId;

    @Column(nullable = false)
    private String auditName;

    @Column(nullable = false)
    private String auditType; // FULL, DEPARTMENT, LOCATION, CATEGORY, RANDOM

    @Column(nullable = false)
    private String status; // DRAFT, SCHEDULED, IN_PROGRESS, COMPLETED, REVIEWED, CLOSED

    @Column(name = "scope_department_id")
    private Long scopeDepartmentId;

    @Column(name = "scope_location_id")
    private Long scopeLocationId;

    @Column(name = "scope_category_id")
    private Long scopeCategoryId;

    private String auditorId;

    private LocalDate startDate;
    private LocalDate dueDate;

    @Column(length = 1000)
    private String notes;

    @Column(nullable = false)
    private Double completionPercentage = 0.0;
}
