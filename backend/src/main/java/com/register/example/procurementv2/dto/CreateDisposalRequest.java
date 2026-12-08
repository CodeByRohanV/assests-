package com.register.example.procurementv2.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public class CreateDisposalRequest {
    private String disposalType;
    private String reason;
    private String buyerName;
    private LocalDate disposalDate;
    private List<LineItem> items;

    public static class LineItem {
        private Long assetId;
        private String assetName;
        private String serialOrTag;
        private Boolean isItAsset;
        private BigDecimal acquisitionCost;
        private BigDecimal accumulatedDepreciation;
        private BigDecimal bookValue;
        private BigDecimal plannedSaleValue;

        public Long getAssetId() {
            return assetId;
        }

        public void setAssetId(Long assetId) {
            this.assetId = assetId;
        }

        public String getAssetName() {
            return assetName;
        }

        public void setAssetName(String assetName) {
            this.assetName = assetName;
        }

        public String getSerialOrTag() {
            return serialOrTag;
        }

        public void setSerialOrTag(String serialOrTag) {
            this.serialOrTag = serialOrTag;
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

    public LocalDate getDisposalDate() {
        return disposalDate;
    }

    public void setDisposalDate(LocalDate disposalDate) {
        this.disposalDate = disposalDate;
    }

    public List<LineItem> getItems() {
        return items;
    }

    public void setItems(List<LineItem> items) {
        this.items = items;
    }
}
