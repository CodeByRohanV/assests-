package com.register.example.entity.procurementv2;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "fin_disposal_lines", indexes = {
    @Index(name = "idx_dsp_line_dsp", columnList = "disposal_id"),
    @Index(name = "idx_dsp_line_asset", columnList = "tenant_id, asset_id")
})
public class FinDisposalLine {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "disposal_id", nullable = false)
    @JsonIgnore
    private FinDisposal disposal;

    @Column(name = "asset_id", nullable = false)
    private Long assetId;

    @Column(name = "asset_name_snapshot", nullable = false, length = 255)
    private String assetNameSnapshot;

    @Column(name = "serial_or_tag_snapshot", length = 100)
    private String serialOrTagSnapshot;

    @Column(name = "is_it_asset", nullable = false)
    private Boolean isItAsset = true;

    @Column(name = "acquisition_cost", nullable = false, precision = 19, scale = 2)
    private BigDecimal acquisitionCost = BigDecimal.ZERO;

    @Column(name = "accumulated_depreciation", nullable = false, precision = 19, scale = 2)
    private BigDecimal accumulatedDepreciation = BigDecimal.ZERO;

    @Column(name = "book_value", nullable = false, precision = 19, scale = 2)
    private BigDecimal bookValue = BigDecimal.ZERO;

    @Column(name = "planned_sale_value", nullable = false, precision = 19, scale = 2)
    private BigDecimal plannedSaleValue = BigDecimal.ZERO;

    @Column(name = "actual_sale_value", nullable = false, precision = 19, scale = 2)
    private BigDecimal actualSaleValue = BigDecimal.ZERO;

    @Column(name = "gain_loss", nullable = false, precision = 19, scale = 2)
    private BigDecimal gainLoss = BigDecimal.ZERO;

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

    public FinDisposal getDisposal() {
        return disposal;
    }

    public void setDisposal(FinDisposal disposal) {
        this.disposal = disposal;
    }

    public Long getAssetId() {
        return assetId;
    }

    public void setAssetId(Long assetId) {
        this.assetId = assetId;
    }

    public String getAssetNameSnapshot() {
        return assetNameSnapshot;
    }

    public void setAssetNameSnapshot(String assetNameSnapshot) {
        this.assetNameSnapshot = assetNameSnapshot;
    }

    public String getSerialOrTagSnapshot() {
        return serialOrTagSnapshot;
    }

    public void setSerialOrTagSnapshot(String serialOrTagSnapshot) {
        this.serialOrTagSnapshot = serialOrTagSnapshot;
    }

    public Boolean getIsItAsset() {
        return isItAsset;
    }

    public void setIsItAsset(Boolean isItAsset) {
        this.isItAsset = isItAsset;
    }

    public BigDecimal getAcquisitionCost() {
        return acquisitionCost;
    }

    public void setAcquisitionCost(BigDecimal acquisitionCost) {
        this.acquisitionCost = acquisitionCost;
    }

    public BigDecimal getAccumulatedDepreciation() {
        return accumulatedDepreciation;
    }

    public void setAccumulatedDepreciation(BigDecimal accumulatedDepreciation) {
        this.accumulatedDepreciation = accumulatedDepreciation;
    }

    public BigDecimal getBookValue() {
        return bookValue;
    }

    public void setBookValue(BigDecimal bookValue) {
        this.bookValue = bookValue;
    }

    public BigDecimal getPlannedSaleValue() {
        return plannedSaleValue;
    }

    public void setPlannedSaleValue(BigDecimal plannedSaleValue) {
        this.plannedSaleValue = plannedSaleValue;
    }

    public BigDecimal getActualSaleValue() {
        return actualSaleValue;
    }

    public void setActualSaleValue(BigDecimal actualSaleValue) {
        this.actualSaleValue = actualSaleValue;
    }

    public BigDecimal getGainLoss() {
        return gainLoss;
    }

    public void setGainLoss(BigDecimal gainLoss) {
        this.gainLoss = gainLoss;
    }
}
