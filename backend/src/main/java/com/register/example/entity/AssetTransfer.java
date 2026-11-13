package com.register.example.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "asset_transfers")
public class AssetTransfer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "asset_id", nullable = false)
    private AssetMaster asset;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "from_employee_id", nullable = false)
    private Employee fromEmployee;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "to_employee_id", nullable = false)
    private Employee toEmployee;

    private LocalDate transferDate;

    private String status; // PENDING, COMPLETED, REJECTED

    @Column(columnDefinition = "TEXT")
    private String notes;

    public AssetTransfer() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public AssetMaster getAsset() { return asset; }
    public void setAsset(AssetMaster asset) { this.asset = asset; }

    public Employee getFromEmployee() { return fromEmployee; }
    public void setFromEmployee(Employee fromEmployee) { this.fromEmployee = fromEmployee; }

    public Employee getToEmployee() { return toEmployee; }
    public void setToEmployee(Employee toEmployee) { this.toEmployee = toEmployee; }

    public LocalDate getTransferDate() { return transferDate; }
    public void setTransferDate(LocalDate transferDate) { this.transferDate = transferDate; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}
