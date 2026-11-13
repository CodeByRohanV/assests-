package com.register.example.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import java.time.LocalDateTime;

@Data
@EqualsAndHashCode(callSuper = true)
@Entity
@Table(name = "asset_audit_items")
public class AssetAuditItem extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "campaign_id", nullable = false)
    private AssetAuditCampaign campaign;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id", nullable = false)
    private AssetMaster asset;

    @Column(nullable = false)
    private String verificationStatus; // PENDING, VERIFIED, MISSING, LOCATION_MISMATCH, CUSTODIAN_MISMATCH, DAMAGED, NEEDS_INVESTIGATION

    private String expectedLocation;
    private String actualLocation;

    private String expectedCustodian;
    private String actualCustodian;

    private String verifiedBy;
    private LocalDateTime verificationDate;

    @Column(length = 1000)
    private String remarks;
}
