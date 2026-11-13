package com.register.example.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@EqualsAndHashCode(callSuper = true)
@Entity
@Table(name = "asset_warranty_claims")
public class AssetWarrantyClaim extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "claim_number", nullable = false, unique = true)
    private String claimNumber;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "contract_id", nullable = false)
    private AssetContract contract;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id", nullable = false)
    private AssetMaster asset;

    @Column(name = "issue_description", length = 1000, nullable = false)
    private String issueDescription;

    @Column(name = "claim_date", nullable = false)
    private LocalDate claimDate;

    @Column(name = "resolution_date")
    private LocalDate resolutionDate;

    private String status = "OPEN"; // OPEN, IN_PROGRESS, RESOLVED, REJECTED

    @Column(name = "cost_covered")
    private Double costCovered = 0.0;
    
    @Column(name = "vendor_rma_number")
    private String vendorRmaNumber;
    
    @Column(length = 1000)
    private String notes;
}
