package com.register.example.entity.procurementv2;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "fin_depreciation_policies",
       indexes = @Index(name = "idx_dep_pol_lookup", columnList = "tenant_id, book_type, asset_class, effective_from"))
@Getter
@Setter
public class FinDepreciationPolicy {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "asset_class", nullable = false, length = 100)
    private String assetClass;

    @Column(name = "category_id")
    private Long categoryId;

    @Column(name = "book_type", nullable = false, length = 30)
    private String bookType = "COMPANY_ACT";

    @Column(name = "method", nullable = false, length = 30)
    private String method; // STRAIGHT_LINE, WRITTEN_DOWN

    @Column(name = "useful_life_years")
    private Integer usefulLifeYears;

    @Column(name = "wdv_annual_rate_pct", precision = 5, scale = 2)
    private BigDecimal wdvAnnualRatePct;

    @Column(name = "residual_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal residualPct = new BigDecimal("5.00");

    @Column(name = "start_convention", nullable = false, length = 30)
    private String startConvention = "PUT_TO_USE_PRO_RATA";

    @Column(name = "effective_from", nullable = false)
    private LocalDate effectiveFrom;

    @Column(name = "active", nullable = false)
    private Boolean active = true;

    @Column(name = "created_by", length = 50)
    private String createdBy;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void onPrePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (residualPct == null) residualPct = new BigDecimal("5.00");
        if (bookType == null) bookType = "COMPANY_ACT";
        if (startConvention == null) startConvention = "PUT_TO_USE_PRO_RATA";
        if (active == null) active = true;
    }
}
