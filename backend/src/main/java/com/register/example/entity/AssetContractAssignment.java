package com.register.example.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.EqualsAndHashCode;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@EqualsAndHashCode(callSuper = true)
@Entity
@Table(name = "asset_contract_assignments")
public class AssetContractAssignment extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id", nullable = false)
    private AssetMaster asset;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "contract_id", nullable = false)
    private AssetContract contract;

    @Column(name = "relationship_type", nullable = false)
    private String relationshipType; // PURCHASE_CONTRACT, MANUFACTURER_WARRANTY, EXTENDED_WARRANTY, AMC, SLA, LEASE, RENTAL

    @Column(name = "effective_from")
    private LocalDate effectiveFrom;

    @Column(name = "effective_to")
    private LocalDate effectiveTo;

    private String status = "ACTIVE"; // ACTIVE, EXPIRED, TERMINATED

    @Column(name = "assigned_by")
    private String assignedBy;

    @Column(name = "assigned_date")
    private LocalDateTime assignedDate = LocalDateTime.now();

    @Column(length = 1000)
    private String notes;
}
