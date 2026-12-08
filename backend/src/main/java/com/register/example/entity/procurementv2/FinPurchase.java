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
@Table(name = "fin_purchases", uniqueConstraints = {
        @UniqueConstraint(name = "uk_fin_po_num", columnNames = {"tenant_id", "po_number"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
public class FinPurchase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "po_number", nullable = false, length = 50)
    private String poNumber;

    @Column(name = "revision_no", nullable = false)
    @Builder.Default
    private Integer revisionNo = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "legal_entity_id")
    private FinLegalEntity legalEntity;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cost_centre_id")
    private FinCostCentre costCentre;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "supplier_id")
    private AssetVendor supplier;

    @Column(name = "requester_id", nullable = false, length = 50)
    private String requesterId;

    @Column(name = "requester_name", length = 150)
    private String requesterName;

    @Column(name = "purpose", length = 500)
    private String purpose;

    @Column(name = "delivery_location", length = 200)
    private String deliveryLocation;

    @Column(name = "needed_by_date")
    private LocalDate neededByDate;

    @Column(name = "justification", columnDefinition = "TEXT")
    private String justification;

    @Column(name = "sole_source_justification", columnDefinition = "TEXT")
    private String soleSourceJustification;

    @Column(name = "source_asset_request_id")
    private Long sourceAssetRequestId;

    @Column(name = "request_date", nullable = false)
    private LocalDate requestDate;

    @Column(name = "order_issued_date")
    private LocalDate orderIssuedDate;

    @Column(name = "subtotal_amount", nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal subtotalAmount = BigDecimal.ZERO;

    @Column(name = "tax_amount", nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal taxAmount = BigDecimal.ZERO;

    @Column(name = "total_amount", nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal totalAmount = BigDecimal.ZERO;

    @Column(name = "received_percentage", nullable = false, precision = 5, scale = 2)
    @Builder.Default
    private BigDecimal receivedPercentage = BigDecimal.ZERO;

    /**
     * DRAFT, PENDING_APPROVAL, APPROVED, ORDERED, IN_PROGRESS, PARTIALLY_RECEIVED, RECEIVED, CAPITALISED, CANCELLED, REJECTED
     */
    @Column(name = "status", nullable = false, length = 40)
    @Builder.Default
    private String status = "DRAFT";

    @Column(name = "po_pdf_path", length = 500)
    private String poPdfPath;

    @OneToMany(mappedBy = "purchase", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    @OrderBy("lineNo ASC")
    private List<FinPurchaseLine> lines = new ArrayList<>();

    @OneToMany(mappedBy = "purchase", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<FinPurchaseQuote> quotes = new ArrayList<>();

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (updatedAt == null) updatedAt = LocalDateTime.now();
        if (requestDate == null) requestDate = LocalDate.now();
        if (status == null) status = "DRAFT";
        if (subtotalAmount == null) subtotalAmount = BigDecimal.ZERO;
        if (taxAmount == null) taxAmount = BigDecimal.ZERO;
        if (totalAmount == null) totalAmount = BigDecimal.ZERO;
        if (receivedPercentage == null) receivedPercentage = BigDecimal.ZERO;
        if (revisionNo == null) revisionNo = 0;
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
