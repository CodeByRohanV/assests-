package com.register.example.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import java.time.LocalDate;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

@Data
@EqualsAndHashCode(callSuper = true)
@Entity
@Table(name = "asset_contracts")
public class AssetContract extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String contractName;

    @Column(nullable = false, unique = true)
    private String contractNumber;

    private String contractType; // PURCHASE, WARRANTY, AMC, LEASE, RENTAL, SERVICE

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "vendor_id")
    @JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
    private AssetVendor vendor;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "purchase_order_id")
    @JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
    private AssetPurchaseOrder purchaseOrder;

    private LocalDate startDate;

    private LocalDate endDate;

    private LocalDate renewalDate;

    private Double cost;
    
    @Column(length = 500)
    private String documentUrl;

    private String status = "ACTIVE"; // DRAFT, ACTIVE, EXPIRING, EXPIRED, RENEWED

    @Column(length = 1000)
    private String notes;

    @Column(name = "tenant_id", length = 64)
    private String tenantId;
}
