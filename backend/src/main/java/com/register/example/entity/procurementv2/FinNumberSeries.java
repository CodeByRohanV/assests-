package com.register.example.entity.procurementv2;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "fin_number_series",
       uniqueConstraints = @UniqueConstraint(name = "uk_num_series", columnNames = {"tenant_id", "series_type", "financial_year"}))
public class FinNumberSeries {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "series_type", nullable = false, length = 40)
    private String seriesType;

    @Column(name = "financial_year", nullable = false, length = 10)
    private String financialYear;

    @Column(name = "prefix", nullable = false, length = 20)
    private String prefix;

    @Column(name = "year_code", nullable = false, length = 10)
    private String yearCode;

    @Column(name = "next_seq", nullable = false)
    private Long nextSeq = 1L;

    @Column(name = "pad_length", nullable = false)
    private Integer padLength = 4;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    @PreUpdate
    protected void touch() {
        updatedAt = LocalDateTime.now();
        if (nextSeq == null) nextSeq = 1L;
        if (padLength == null) padLength = 4;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getSeriesType() { return seriesType; }
    public void setSeriesType(String seriesType) { this.seriesType = seriesType; }
    public String getFinancialYear() { return financialYear; }
    public void setFinancialYear(String financialYear) { this.financialYear = financialYear; }
    public String getPrefix() { return prefix; }
    public void setPrefix(String prefix) { this.prefix = prefix; }
    public String getYearCode() { return yearCode; }
    public void setYearCode(String yearCode) { this.yearCode = yearCode; }
    public Long getNextSeq() { return nextSeq; }
    public void setNextSeq(Long nextSeq) { this.nextSeq = nextSeq; }
    public Integer getPadLength() { return padLength; }
    public void setPadLength(Integer padLength) { this.padLength = padLength; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
