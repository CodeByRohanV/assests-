package com.register.example.dto;

import java.time.OffsetDateTime;

/**
 * Aggregated counts for the Dashboard "Needs Attention" panel.
 */
public class NeedsAttentionDTO {

    private long warrantyExpired;
    private long warranty0to30;
    private long warranty31to60;
    private long warranty61to90;
    private long noWarrantyDate;
    private long inRepair;
    private long availableUnassigned;
    private OffsetDateTime generatedAt;

    public NeedsAttentionDTO() {
    }

    public NeedsAttentionDTO(
            long warrantyExpired,
            long warranty0to30,
            long warranty31to60,
            long warranty61to90,
            long noWarrantyDate,
            long inRepair,
            long availableUnassigned,
            OffsetDateTime generatedAt) {
        this.warrantyExpired = warrantyExpired;
        this.warranty0to30 = warranty0to30;
        this.warranty31to60 = warranty31to60;
        this.warranty61to90 = warranty61to90;
        this.noWarrantyDate = noWarrantyDate;
        this.inRepair = inRepair;
        this.availableUnassigned = availableUnassigned;
        this.generatedAt = generatedAt;
    }

    public long getWarrantyExpired() {
        return warrantyExpired;
    }

    public void setWarrantyExpired(long warrantyExpired) {
        this.warrantyExpired = warrantyExpired;
    }

    public long getWarranty0to30() {
        return warranty0to30;
    }

    public void setWarranty0to30(long warranty0to30) {
        this.warranty0to30 = warranty0to30;
    }

    public long getWarranty31to60() {
        return warranty31to60;
    }

    public void setWarranty31to60(long warranty31to60) {
        this.warranty31to60 = warranty31to60;
    }

    public long getWarranty61to90() {
        return warranty61to90;
    }

    public void setWarranty61to90(long warranty61to90) {
        this.warranty61to90 = warranty61to90;
    }

    public long getNoWarrantyDate() {
        return noWarrantyDate;
    }

    public void setNoWarrantyDate(long noWarrantyDate) {
        this.noWarrantyDate = noWarrantyDate;
    }

    public long getInRepair() {
        return inRepair;
    }

    public void setInRepair(long inRepair) {
        this.inRepair = inRepair;
    }

    public long getAvailableUnassigned() {
        return availableUnassigned;
    }

    public void setAvailableUnassigned(long availableUnassigned) {
        this.availableUnassigned = availableUnassigned;
    }

    public OffsetDateTime getGeneratedAt() {
        return generatedAt;
    }

    public void setGeneratedAt(OffsetDateTime generatedAt) {
        this.generatedAt = generatedAt;
    }
}
