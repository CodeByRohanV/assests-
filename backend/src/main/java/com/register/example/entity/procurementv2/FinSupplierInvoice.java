package com.register.example.entity.procurementv2;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.register.example.entity.AssetVendor;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "fin_supplier_invoices", uniqueConstraints = {
        @UniqueConstraint(name = "uk_fin_inv_dup", columnNames = {"tenant_id", "supplier_id", "invoice_number"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
public class FinSupplierInvoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "purchase_id", nullable = false)
    private FinPurchase purchase;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "supplier_id", nullable = false)
    private AssetVendor supplier;

    @Column(name = "invoice_number", nullable = false, length = 100)
    private String invoiceNumber;

    @Column(name = "invoice_date", nullable = false)
    private LocalDate invoiceDate;

    @Column(name = "supplier_gstin", length = 15)
    private String supplierGstin;

    @Column(name = "subtotal_amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal subtotalAmount;

    @Column(name = "tax_amount", nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal taxAmount = BigDecimal.ZERO;

    @Column(name = "freight_amount", nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal freightAmount = BigDecimal.ZERO;

    @Column(name = "installation_amount", nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal installationAmount = BigDecimal.ZERO;

    @Column(name = "total_amount", nullable = false, precision = 19, scale = 2)
    private BigDecimal totalAmount;

    @Column(name = "attachment_url", length = 500)
    private String attachmentUrl;

    /**
     * MATCHED, VARIANCE_FLAGGED, PENDING
     */
    @Column(name = "match_status", nullable = false, length = 30)
    @Builder.Default
    private String matchStatus = "PENDING";

    /**
     * SUBMITTED, APPROVED, REJECTED, PAID
     */
    @Column(name = "status", nullable = false, length = 30)
    @Builder.Default
    private String status = "SUBMITTED";

    @Column(name = "created_by", nullable = false, length = 50)
    private String createdBy;

    @Column(name = "approved_by", length = 50)
    private String approvedBy;

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    @OneToMany(mappedBy = "supplierInvoice", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<FinSupplierInvoiceLine> lines = new ArrayList<>();

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (updatedAt == null) updatedAt = LocalDateTime.now();
        if (taxAmount == null) taxAmount = BigDecimal.ZERO;
        if (freightAmount == null) freightAmount = BigDecimal.ZERO;
        if (installationAmount == null) installationAmount = BigDecimal.ZERO;
        if (matchStatus == null) matchStatus = "PENDING";
        if (status == null) status = "SUBMITTED";
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
