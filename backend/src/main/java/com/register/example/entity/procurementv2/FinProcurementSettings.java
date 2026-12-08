package com.register.example.entity.procurementv2;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "fin_procurement_settings")
public class FinProcurementSettings {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, unique = true, length = 100)
    private String tenantId;

    @Column(name = "quote_mandatory_threshold", nullable = false, precision = 19, scale = 2)
    private BigDecimal quoteMandatoryThreshold = new BigDecimal("100000.00");

    @Column(name = "min_quotes_required", nullable = false)
    private Integer minQuotesRequired = 3;

    @Column(name = "capitalisation_threshold", nullable = false, precision = 19, scale = 2)
    private BigDecimal capitalisationThreshold = new BigDecimal("5000.00");

    @Column(name = "invoice_match_tolerance_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal invoiceMatchTolerancePct = new BigDecimal("2.00");

    @Column(name = "over_receipt_tolerance_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal overReceiptTolerancePct = new BigDecimal("0.00");

    @Column(name = "budget_block_on_exceed", nullable = false)
    private Boolean budgetBlockOnExceed = false;

    @Column(name = "separation_of_duties_enabled", nullable = false)
    private Boolean separationOfDutiesEnabled = true;

    @Column(name = "disposal_wipe_before_sale", nullable = false)
    private Boolean disposalWipeBeforeSale = false;

    @Column(name = "prorata_first_month_depreciation", nullable = false)
    private Boolean prorataFirstMonthDepreciation = true;

    @Column(name = "default_residual_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal defaultResidualPct = new BigDecimal("5.00");

    @Column(name = "po_approval_manager_limit", nullable = false, precision = 19, scale = 2)
    private BigDecimal poApprovalManagerLimit = BigDecimal.ZERO;

    @Column(name = "po_approval_budget_owner_limit", nullable = false, precision = 19, scale = 2)
    private BigDecimal poApprovalBudgetOwnerLimit = new BigDecimal("50000.00");

    @Column(name = "po_approval_finance_controller_limit", nullable = false, precision = 19, scale = 2)
    private BigDecimal poApprovalFinanceControllerLimit = new BigDecimal("500000.00");

    @Column(name = "po_prefix", nullable = false, length = 20)
    private String poPrefix = "PO";

    @Column(name = "disposal_prefix", nullable = false, length = 20)
    private String disposalPrefix = "DSP";

    @Column(name = "lease_prefix", nullable = false, length = 20)
    private String leasePrefix = "LSE";

    @Column(name = "supplier_prefix", nullable = false, length = 20)
    private String supplierPrefix = "SUP";

    @Column(name = "books_adapter_mode", nullable = false, length = 30)
    private String booksAdapterMode = "CSV_FALLBACK";

    @Column(name = "books_api_url", length = 500)
    private String booksApiUrl;

    @JsonIgnore
    @Column(name = "books_api_key", length = 255)
    private String booksApiKey;

    @Column(name = "books_csv_export_dir", length = 500)
    private String booksCsvExportDir = "./exports/scaloz-books";

    @Column(name = "updated_by", length = 100)
    private String updatedBy;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public BigDecimal getQuoteMandatoryThreshold() { return quoteMandatoryThreshold; }
    public void setQuoteMandatoryThreshold(BigDecimal quoteMandatoryThreshold) { this.quoteMandatoryThreshold = quoteMandatoryThreshold; }
    public Integer getMinQuotesRequired() { return minQuotesRequired; }
    public void setMinQuotesRequired(Integer minQuotesRequired) { this.minQuotesRequired = minQuotesRequired; }
    public BigDecimal getCapitalisationThreshold() { return capitalisationThreshold; }
    public void setCapitalisationThreshold(BigDecimal capitalisationThreshold) { this.capitalisationThreshold = capitalisationThreshold; }
    public BigDecimal getInvoiceMatchTolerancePct() { return invoiceMatchTolerancePct; }
    public void setInvoiceMatchTolerancePct(BigDecimal invoiceMatchTolerancePct) { this.invoiceMatchTolerancePct = invoiceMatchTolerancePct; }
    public BigDecimal getOverReceiptTolerancePct() { return overReceiptTolerancePct; }
    public void setOverReceiptTolerancePct(BigDecimal overReceiptTolerancePct) { this.overReceiptTolerancePct = overReceiptTolerancePct; }
    public Boolean getBudgetBlockOnExceed() { return budgetBlockOnExceed; }
    public void setBudgetBlockOnExceed(Boolean budgetBlockOnExceed) { this.budgetBlockOnExceed = budgetBlockOnExceed; }
    public Boolean getSeparationOfDutiesEnabled() { return separationOfDutiesEnabled; }
    public void setSeparationOfDutiesEnabled(Boolean separationOfDutiesEnabled) { this.separationOfDutiesEnabled = separationOfDutiesEnabled; }
    public Boolean getDisposalWipeBeforeSale() { return disposalWipeBeforeSale; }
    public void setDisposalWipeBeforeSale(Boolean disposalWipeBeforeSale) { this.disposalWipeBeforeSale = disposalWipeBeforeSale; }
    public Boolean getProrataFirstMonthDepreciation() { return prorataFirstMonthDepreciation; }
    public void setProrataFirstMonthDepreciation(Boolean prorataFirstMonthDepreciation) { this.prorataFirstMonthDepreciation = prorataFirstMonthDepreciation; }
    public BigDecimal getDefaultResidualPct() { return defaultResidualPct; }
    public void setDefaultResidualPct(BigDecimal defaultResidualPct) { this.defaultResidualPct = defaultResidualPct; }
    public BigDecimal getPoApprovalManagerLimit() { return poApprovalManagerLimit; }
    public void setPoApprovalManagerLimit(BigDecimal poApprovalManagerLimit) { this.poApprovalManagerLimit = poApprovalManagerLimit; }
    public BigDecimal getPoApprovalBudgetOwnerLimit() { return poApprovalBudgetOwnerLimit; }
    public void setPoApprovalBudgetOwnerLimit(BigDecimal poApprovalBudgetOwnerLimit) { this.poApprovalBudgetOwnerLimit = poApprovalBudgetOwnerLimit; }
    public BigDecimal getPoApprovalFinanceControllerLimit() { return poApprovalFinanceControllerLimit; }
    public void setPoApprovalFinanceControllerLimit(BigDecimal poApprovalFinanceControllerLimit) { this.poApprovalFinanceControllerLimit = poApprovalFinanceControllerLimit; }
    public String getPoPrefix() { return poPrefix; }
    public void setPoPrefix(String poPrefix) { this.poPrefix = poPrefix; }
    public String getDisposalPrefix() { return disposalPrefix; }
    public void setDisposalPrefix(String disposalPrefix) { this.disposalPrefix = disposalPrefix; }
    public String getLeasePrefix() { return leasePrefix; }
    public void setLeasePrefix(String leasePrefix) { this.leasePrefix = leasePrefix; }
    public String getSupplierPrefix() { return supplierPrefix; }
    public void setSupplierPrefix(String supplierPrefix) { this.supplierPrefix = supplierPrefix; }
    public String getBooksAdapterMode() { return booksAdapterMode; }
    public void setBooksAdapterMode(String booksAdapterMode) { this.booksAdapterMode = booksAdapterMode; }
    public String getBooksApiUrl() { return booksApiUrl; }
    public void setBooksApiUrl(String booksApiUrl) { this.booksApiUrl = booksApiUrl; }
    public String getBooksApiKey() { return booksApiKey; }
    public void setBooksApiKey(String booksApiKey) { this.booksApiKey = booksApiKey; }
    public String getBooksCsvExportDir() { return booksCsvExportDir; }
    public void setBooksCsvExportDir(String booksCsvExportDir) { this.booksCsvExportDir = booksCsvExportDir; }
    public String getUpdatedBy() { return updatedBy; }
    public void setUpdatedBy(String updatedBy) { this.updatedBy = updatedBy; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
