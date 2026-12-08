package com.register.example.entity.procurementv2;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "fin_depreciation_runs",
       uniqueConstraints = @UniqueConstraint(name = "uk_dep_run_num", columnNames = {"tenant_id", "run_number"}),
       indexes = @Index(name = "idx_dep_run_period", columnList = "tenant_id, legal_entity_id, book_type, period_year, period_month, status"))
@Getter
@Setter
public class FinDepreciationRun {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "run_number", nullable = false, length = 50)
    private String runNumber;

    @Column(name = "legal_entity_id", nullable = false)
    private Long legalEntityId;

    @Column(name = "book_type", nullable = false, length = 30)
    private String bookType = "COMPANY_ACT";

    @Column(name = "financial_year", nullable = false, length = 10)
    private String financialYear;

    @Column(name = "period_month", nullable = false)
    private Integer periodMonth;

    @Column(name = "period_year", nullable = false)
    private Integer periodYear;

    @Column(name = "period_end_date", nullable = false)
    private LocalDate periodEndDate;

    @Column(name = "total_charge", nullable = false, precision = 19, scale = 2)
    private BigDecimal totalCharge = BigDecimal.ZERO;

    @Column(name = "asset_count", nullable = false)
    private Integer assetCount = 0;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "DRAFT"; // DRAFT, REVIEWED, POSTED, REVERSED

    @Column(name = "posted_by", length = 50)
    private String postedBy;

    @Column(name = "posted_at")
    private LocalDateTime postedAt;

    @Column(name = "reversed_by", length = 50)
    private String reversedBy;

    @Column(name = "reversed_at")
    private LocalDateTime reversedAt;

    @Column(name = "reversal_reason", length = 500)
    private String reversalReason;

    @Column(name = "created_by", nullable = false, length = 50)
    private String createdBy;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "run", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<FinDepreciationEntry> entries = new ArrayList<>();

    @PrePersist
    public void onPrePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (totalCharge == null) totalCharge = BigDecimal.ZERO;
        if (assetCount == null) assetCount = 0;
        if (status == null) status = "DRAFT";
        if (bookType == null) bookType = "COMPANY_ACT";
    }
}
