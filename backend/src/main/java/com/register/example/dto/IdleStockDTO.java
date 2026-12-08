package com.register.example.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

/**
 * Aggregated analytics for the Dashboard "Idle stock" widget.
 */
public class IdleStockDTO {

    private long totalIdleCount;
    private double totalIdleValue;
    private List<IdleBandDTO> bands;
    private List<IdleAssetItemDTO> topLongestIdle;
    private Map<String, Long> idleDateSource;
    private OffsetDateTime generatedAt;

    public IdleStockDTO() {
    }

    public IdleStockDTO(
            long totalIdleCount,
            double totalIdleValue,
            List<IdleBandDTO> bands,
            List<IdleAssetItemDTO> topLongestIdle,
            Map<String, Long> idleDateSource,
            OffsetDateTime generatedAt) {
        this.totalIdleCount = totalIdleCount;
        this.totalIdleValue = totalIdleValue;
        this.bands = bands;
        this.topLongestIdle = topLongestIdle;
        this.idleDateSource = idleDateSource;
        this.generatedAt = generatedAt;
    }

    public long getTotalIdleCount() {
        return totalIdleCount;
    }

    public void setTotalIdleCount(long totalIdleCount) {
        this.totalIdleCount = totalIdleCount;
    }

    public double getTotalIdleValue() {
        return totalIdleValue;
    }

    public void setTotalIdleValue(double totalIdleValue) {
        this.totalIdleValue = totalIdleValue;
    }

    public List<IdleBandDTO> getBands() {
        return bands;
    }

    public void setBands(List<IdleBandDTO> bands) {
        this.bands = bands;
    }

    public List<IdleAssetItemDTO> getTopLongestIdle() {
        return topLongestIdle;
    }

    public void setTopLongestIdle(List<IdleAssetItemDTO> topLongestIdle) {
        this.topLongestIdle = topLongestIdle;
    }

    public Map<String, Long> getIdleDateSource() {
        return idleDateSource;
    }

    public void setIdleDateSource(Map<String, Long> idleDateSource) {
        this.idleDateSource = idleDateSource;
    }

    public OffsetDateTime getGeneratedAt() {
        return generatedAt;
    }

    public void setGeneratedAt(OffsetDateTime generatedAt) {
        this.generatedAt = generatedAt;
    }

    public static class IdleBandDTO {
        private String band;
        private long count;
        private double value;
        private Map<String, Long> sourceCounts;

        public IdleBandDTO() {
        }

        public IdleBandDTO(String band, long count, double value, Map<String, Long> sourceCounts) {
            this.band = band;
            this.count = count;
            this.value = value;
            this.sourceCounts = sourceCounts;
        }

        public String getBand() {
            return band;
        }

        public void setBand(String band) {
            this.band = band;
        }

        public long getCount() {
            return count;
        }

        public void setCount(long count) {
            this.count = count;
        }

        public double getValue() {
            return value;
        }

        public void setValue(double value) {
            this.value = value;
        }

        public Map<String, Long> getSourceCounts() {
            return sourceCounts;
        }

        public void setSourceCounts(Map<String, Long> sourceCounts) {
            this.sourceCounts = sourceCounts;
        }
    }

    public static class IdleAssetItemDTO {
        private Long id;
        private String assetTag;
        private String category;
        private String subCategory;
        private String model;
        private long daysIdle;
        private double price;

        public IdleAssetItemDTO() {
        }

        public IdleAssetItemDTO(
                Long id,
                String assetTag,
                String category,
                String subCategory,
                String model,
                long daysIdle,
                double price) {
            this.id = id;
            this.assetTag = assetTag;
            this.category = category;
            this.subCategory = subCategory;
            this.model = model;
            this.daysIdle = daysIdle;
            this.price = price;
        }

        public Long getId() {
            return id;
        }

        public void setId(Long id) {
            this.id = id;
        }

        public String getAssetTag() {
            return assetTag;
        }

        public void setAssetTag(String assetTag) {
            this.assetTag = assetTag;
        }

        public String getCategory() {
            return category;
        }

        public void setCategory(String category) {
            this.category = category;
        }

        public String getSubCategory() {
            return subCategory;
        }

        public void setSubCategory(String subCategory) {
            this.subCategory = subCategory;
        }

        public String getModel() {
            return model;
        }

        public void setModel(String model) {
            this.model = model;
        }

        public long getDaysIdle() {
            return daysIdle;
        }

        public void setDaysIdle(long daysIdle) {
            this.daysIdle = daysIdle;
        }

        public double getPrice() {
            return price;
        }

        public void setPrice(double price) {
            this.price = price;
        }
    }
}
