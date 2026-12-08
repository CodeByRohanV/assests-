package com.register.example.entity.procurementv2;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "fin_goods_receipts", uniqueConstraints = {
        @UniqueConstraint(name = "uk_fin_grn_num", columnNames = {"tenant_id", "grn_number"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
public class FinGoodsReceipt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "purchase_id", nullable = false)
    private FinPurchase purchase;

    @Column(name = "grn_number", nullable = false, length = 50)
    private String grnNumber;

    @Column(name = "delivery_note_number", length = 100)
    private String deliveryNoteNumber;

    @Column(name = "delivery_note_date")
    private LocalDate deliveryNoteDate;

    @Column(name = "receipt_date", nullable = false)
    private LocalDate receiptDate;

    @Column(name = "received_by_id", nullable = false, length = 50)
    private String receivedById;

    @Column(name = "remarks", length = 1000)
    private String remarks;

    @Column(name = "status", nullable = false, length = 30)
    @Builder.Default
    private String status = "POSTED";

    @OneToMany(mappedBy = "goodsReceipt", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<FinGoodsReceiptLine> lines = new ArrayList<>();

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (receiptDate == null) receiptDate = LocalDate.now();
        if (status == null) status = "POSTED";
    }
}
