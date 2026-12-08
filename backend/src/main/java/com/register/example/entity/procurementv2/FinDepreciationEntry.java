package com.register.example.entity.procurementv2;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "fin_depreciation_entries",
       indexes = {
           @Index(name = "idx_dep_ent_run", columnList = "run_id"),
           @Index(name = "idx_dep_ent_asset", columnList = "tenant_id, asset_id, period_year, period_month")
       })
@Getter
@Setter
public class FinDepreciationEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "run_id", nullable = false)
    @JsonIgnore
    private FinDepreciationRun run;

    @Column(name = "asset_id", nullable = false)
    private Long assetId;

    @Column(name = "asset_class", nullable = false, length = 100)
    private String assetClass;

    @Column(name = "opening_nbv", nullable = false, precision = 19, scale = 2)
    private BigDecimal openingNbv;

    @Column(name = "depreciation_amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal depreciationAmount;

    @Column(name = "accumulated_depreciation", nullable = false, precision = 19, scale = 2)
    private BigDecimal accumulatedDepreciation;

    @Column(name = "closing_nbv", nullable = false, precision = 19, scale = 2)
    private BigDecimal closingNbv;

    @Column(name = "period_year", nullable = false)
    private Integer periodYear;

    @Column(name = "period_month", nullable = false)
    private Integer periodMonth;

    @Column(name = "is_reversed", nullable = false)
    private Boolean isReversed = false;

    @PrePersist
    public void onPrePersist() {
        if (isReversed == null) isReversed = false;
    }
}
