package com.register.example.entity.procurementv2;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "fin_leases",
       uniqueConstraints = @UniqueConstraint(name = "uk_fin_lease_num", columnNames = {"tenant_id", "lease_number"}),
       indexes = @Index(name = "idx_fin_lease_list", columnList = "tenant_id, status, end_date"))
@Getter
@Setter
public class FinLease {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "lease_number", nullable = false, length = 50)
    private String leaseNumber;

    @Column(name = "legal_entity_id")
    private Long legalEntityId;

    @Column(name = "cost_centre_id")
    private Long costCentreId;

    @Column(name = "lessor_id")
    private Long lessorId;

    @Column(name = "lessor_name", nullable = false, length = 200)
    private String lessorName;

    @Column(name = "asset_summary", nullable = false, length = 255)
    private String assetSummary;

    @Column(name = "asset_category", length = 100)
    private String assetCategory;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "monthly_rent", nullable = false, precision = 19, scale = 2)
    private BigDecimal monthlyRent = BigDecimal.ZERO;

    @Column(name = "escalation_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal escalationPct = BigDecimal.ZERO;

    @Column(name = "security_deposit", nullable = false, precision = 19, scale = 2)
    private BigDecimal securityDeposit = BigDecimal.ZERO;

    @Column(name = "discount_rate_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal discountRatePct = new BigDecimal("8.50");

    @Column(name = "at_end_option", nullable = false, length = 60)
    private String atEndOption = "Renew";

    @Column(name = "lease_liability", nullable = false, precision = 19, scale = 2)
    private BigDecimal leaseLiability = BigDecimal.ZERO;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "Active"; // Active, Expiring, Terminated

    @Column(name = "owner_id", length = 50)
    private String ownerId;

    @Column(name = "notes", length = 1000)
    private String notes;

    @Column(name = "parent_lease_id")
    private Long parentLeaseId;

    @Column(name = "buyout_purchase_id")
    private Long buyoutPurchaseId;

    @Column(name = "created_by", nullable = false, length = 50)
    private String createdBy;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    public void onPrePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (updatedAt == null) updatedAt = LocalDateTime.now();
        if (monthlyRent == null) monthlyRent = BigDecimal.ZERO;
        if (escalationPct == null) escalationPct = BigDecimal.ZERO;
        if (securityDeposit == null) securityDeposit = BigDecimal.ZERO;
        if (discountRatePct == null) discountRatePct = new BigDecimal("8.50");
        if (leaseLiability == null) leaseLiability = BigDecimal.ZERO;
        if (atEndOption == null) atEndOption = "Renew";
        if (status == null) status = "Active";
    }

    @PreUpdate
    public void onPreUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
