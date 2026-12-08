package com.register.example.entity.procurementv2;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "fin_disposals", indexes = {
    @Index(name = "idx_dsp_tenant_status", columnList = "tenant_id, status"),
    @Index(name = "idx_dsp_tenant_number", columnList = "tenant_id, disposal_number")
})
public class FinDisposal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "disposal_number", nullable = false, length = 50)
    private String disposalNumber;

    @Column(name = "legal_entity_id")
    private Long legalEntityId;

    @Column(name = "disposal_type", nullable = false, length = 50)
    private String disposalType;

    @Column(name = "reason", nullable = false, length = 500)
    private String reason;

    @Column(name = "buyer_name", length = 200)
    private String buyerName;

    @Column(name = "sale_document_url", length = 500)
    private String saleDocumentUrl;

    @Column(name = "police_report_url", length = 500)
    private String policeReportUrl;

    @Column(name = "raised_by_id", nullable = false, length = 50)
    private String raisedById;

    @Column(name = "raised_by_name", length = 150)
    private String raisedByName;

    @Column(name = "request_date", nullable = false)
    private LocalDate requestDate;

    @Column(name = "disposal_date")
    private LocalDate disposalDate;

    @Column(name = "total_cost", nullable = false, precision = 19, scale = 2)
    private BigDecimal totalCost = BigDecimal.ZERO;

    @Column(name = "total_accum_dep", nullable = false, precision = 19, scale = 2)
    private BigDecimal totalAccumDep = BigDecimal.ZERO;

    @Column(name = "total_nbv", nullable = false, precision = 19, scale = 2)
    private BigDecimal totalNbv = BigDecimal.ZERO;

    @Column(name = "total_sale_proceeds", nullable = false, precision = 19, scale = 2)
    private BigDecimal totalSaleProceeds = BigDecimal.ZERO;

    @Column(name = "total_gain_loss", nullable = false, precision = 19, scale = 2)
    private BigDecimal totalGainLoss = BigDecimal.ZERO;

    @Column(name = "status", nullable = false, length = 40)
    private String status = "PENDING_APPROVAL";

    @Column(name = "wipe_completed", nullable = false)
    private Boolean wipeCompleted = false;

    @Column(name = "asset_status_updated", nullable = false)
    private Boolean assetStatusUpdated = false;

    @Column(name = "writeoff_posted", nullable = false)
    private Boolean writeoffPosted = false;

    @Column(name = "closed_at")
    private LocalDateTime closedAt;

    @Column(name = "closed_by", length = 50)
    private String closedBy;

    @Column(name = "reversal_reason", length = 500)
    private String reversalReason;

    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();

    @OneToMany(mappedBy = "disposal", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<FinDisposalLine> lines = new ArrayList<>();

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getTenantId() {
        return tenantId;
    }

    public void setTenantId(String tenantId) {
        this.tenantId = tenantId;
    }

    public String getDisposalNumber() {
        return disposalNumber;
    }

    public void setDisposalNumber(String disposalNumber) {
        this.disposalNumber = disposalNumber;
    }

    public Long getLegalEntityId() {
        return legalEntityId;
    }

    public void setLegalEntityId(Long legalEntityId) {
        this.legalEntityId = legalEntityId;
    }

    public String getDisposalType() {
        return disposalType;
    }

    public void setDisposalType(String disposalType) {
        this.disposalType = disposalType;
    }

    public String getReason() {
        return reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }

    public String getBuyerName() {
        return buyerName;
    }

    public void setBuyerName(String buyerName) {
        this.buyerName = buyerName;
    }

    public String getSaleDocumentUrl() {
        return saleDocumentUrl;
    }

    public void setSaleDocumentUrl(String saleDocumentUrl) {
        this.saleDocumentUrl = saleDocumentUrl;
    }

    public String getPoliceReportUrl() {
        return policeReportUrl;
    }

    public void setPoliceReportUrl(String policeReportUrl) {
        this.policeReportUrl = policeReportUrl;
    }

    public String getRaisedById() {
        return raisedById;
    }

    public void setRaisedById(String raisedById) {
        this.raisedById = raisedById;
    }

    public String getRaisedByName() {
        return raisedByName;
    }

    public void setRaisedByName(String raisedByName) {
        this.raisedByName = raisedByName;
    }

    public LocalDate getRequestDate() {
        return requestDate;
    }

    public void setRequestDate(LocalDate requestDate) {
        this.requestDate = requestDate;
    }

    public LocalDate getDisposalDate() {
        return disposalDate;
    }

    public void setDisposalDate(LocalDate disposalDate) {
        this.disposalDate = disposalDate;
    }

    public BigDecimal getTotalCost() {
        return totalCost;
    }

    public void setTotalCost(BigDecimal totalCost) {
        this.totalCost = totalCost;
    }

    public BigDecimal getTotalAccumDep() {
        return totalAccumDep;
    }

    public void setTotalAccumDep(BigDecimal totalAccumDep) {
        this.totalAccumDep = totalAccumDep;
    }

    public BigDecimal getTotalNbv() {
        return totalNbv;
    }

    public void setTotalNbv(BigDecimal totalNbv) {
        this.totalNbv = totalNbv;
    }

    public BigDecimal getTotalSaleProceeds() {
        return totalSaleProceeds;
    }

    public void setTotalSaleProceeds(BigDecimal totalSaleProceeds) {
        this.totalSaleProceeds = totalSaleProceeds;
    }

    public BigDecimal getTotalGainLoss() {
        return totalGainLoss;
    }

    public void setTotalGainLoss(BigDecimal totalGainLoss) {
        this.totalGainLoss = totalGainLoss;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Boolean getWipeCompleted() {
        return wipeCompleted;
    }

    public void setWipeCompleted(Boolean wipeCompleted) {
        this.wipeCompleted = wipeCompleted;
    }

    public Boolean getAssetStatusUpdated() {
        return assetStatusUpdated;
    }

    public void setAssetStatusUpdated(Boolean assetStatusUpdated) {
        this.assetStatusUpdated = assetStatusUpdated;
    }

    public Boolean getWriteoffPosted() {
        return writeoffPosted;
    }

    public void setWriteoffPosted(Boolean writeoffPosted) {
        this.writeoffPosted = writeoffPosted;
    }

    public LocalDateTime getClosedAt() {
        return closedAt;
    }

    public void setClosedAt(LocalDateTime closedAt) {
        this.closedAt = closedAt;
    }

    public String getClosedBy() {
        return closedBy;
    }

    public void setClosedBy(String closedBy) {
        this.closedBy = closedBy;
    }

    public String getReversalReason() {
        return reversalReason;
    }

    public void setReversalReason(String reversalReason) {
        this.reversalReason = reversalReason;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public List<FinDisposalLine> getLines() {
        return lines;
    }

    public void setLines(List<FinDisposalLine> lines) {
        this.lines = lines;
    }

    public void addLine(FinDisposalLine line) {
        this.lines.add(line);
        line.setDisposal(this);
    }
}
