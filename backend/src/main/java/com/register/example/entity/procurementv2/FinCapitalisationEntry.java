package com.register.example.entity.procurementv2;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.register.example.entity.AssetMaster;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "fin_capitalisation_entries")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
public class FinCapitalisationEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "purchase_id", nullable = false)
    private Long purchaseId;

    @Column(name = "supplier_invoice_id")
    private Long supplierInvoiceId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "purchase_line_id", nullable = false)
    private FinPurchaseLine purchaseLine;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id")
    private AssetMaster asset;

    @Column(name = "base_cost", nullable = false, precision = 19, scale = 2)
    private BigDecimal baseCost;

    @Column(name = "non_recoverable_tax", nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal nonRecoverableTax = BigDecimal.ZERO;

    @Column(name = "allocated_freight", nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal allocatedFreight = BigDecimal.ZERO;

    @Column(name = "allocated_installation", nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal allocatedInstallation = BigDecimal.ZERO;

    @Column(name = "total_capitalised_cost", nullable = false, precision = 19, scale = 2)
    private BigDecimal totalCapitalisedCost;

    @Column(name = "put_to_use_date", nullable = false)
    private LocalDate putToUseDate;

    @Column(name = "expensed_below_threshold", nullable = false)
    @Builder.Default
    private Boolean expensedBelowThreshold = false;

    @Column(name = "created_by", nullable = false, length = 50)
    private String createdBy;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (putToUseDate == null) putToUseDate = LocalDate.now();
        if (nonRecoverableTax == null) nonRecoverableTax = BigDecimal.ZERO;
        if (allocatedFreight == null) allocatedFreight = BigDecimal.ZERO;
        if (allocatedInstallation == null) allocatedInstallation = BigDecimal.ZERO;
        if (expensedBelowThreshold == null) expensedBelowThreshold = false;
    }
}
