package com.register.example.entity.procurementv2;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "fin_purchase_revisions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
public class FinPurchaseRevision {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "purchase_id", nullable = false)
    @JsonIgnore
    private FinPurchase purchase;

    @Column(name = "revision_no", nullable = false)
    private Integer revisionNo;

    @Column(name = "previous_total", nullable = false, precision = 19, scale = 2)
    private BigDecimal previousTotal;

    @Column(name = "new_total", nullable = false, precision = 19, scale = 2)
    private BigDecimal newTotal;

    @Column(name = "change_summary", nullable = false, length = 1000)
    private String changeSummary;

    @Column(name = "requires_reapproval", nullable = false)
    @Builder.Default
    private Boolean requiresReapproval = false;

    @Column(name = "created_by", nullable = false, length = 50)
    private String createdBy;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (requiresReapproval == null) requiresReapproval = false;
    }
}
