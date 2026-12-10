package com.register.example.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "asset_acceptance_records",
    uniqueConstraints = {
        @UniqueConstraint(name = "uk_acceptance_record_allocation", columnNames = {"allocation_id"})
    },
    indexes = {
        @Index(name = "idx_acceptance_record_tenant_emp", columnList = "tenant_id, employee_id"),
        @Index(name = "idx_acceptance_record_tenant_accepted", columnList = "tenant_id, accepted_at")
    }
)
public class AssetAcceptanceRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @Column(name = "allocation_id", nullable = false)
    private Long allocationId;

    @Column(name = "asset_id", nullable = false)
    private Long assetId;

    @Column(name = "employee_id", nullable = false, length = 50)
    private String employeeId;

    @Column(name = "employee_name", length = 200)
    private String employeeName;

    @Column(name = "template_id", nullable = false)
    private Long templateId;

    @Column(name = "terms_version", nullable = false)
    private Integer termsVersion;

    @Lob
    @Column(name = "terms_text_snapshot", nullable = false, columnDefinition = "LONGTEXT")
    private String termsTextSnapshot;

    @Column(name = "company_legal_name_snapshot", nullable = false, length = 255)
    private String companyLegalNameSnapshot;

    @Lob
    @Column(name = "asset_snapshot_json", nullable = false, columnDefinition = "LONGTEXT")
    private String assetSnapshotJson;

    @Column(name = "typed_signature", nullable = false, length = 255)
    private String typedSignature;

    @Column(name = "signature_name_verified", nullable = false)
    private Boolean signatureNameVerified = false;

    @Column(name = "accepted_checkbox", nullable = false)
    private Boolean acceptedCheckbox = true;

    @Column(name = "accepted_at", nullable = false)
    private LocalDateTime acceptedAt;

    @Column(name = "ip_address", length = 100)
    private String ipAddress;

    @Column(name = "user_agent", length = 500)
    private String userAgent;

    @Column(name = "pdf_s3_key", length = 500)
    private String pdfS3Key;

    @Column(name = "acceptance_method", length = 30)
    private String acceptanceMethod;

    @PrePersist
    protected void onCreate() {
        if (acceptedAt == null) {
            acceptedAt = LocalDateTime.now();
        }
        if (signatureNameVerified == null) {
            signatureNameVerified = false;
        }
        if (acceptedCheckbox == null) {
            acceptedCheckbox = true;
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public Long getAllocationId() { return allocationId; }
    public void setAllocationId(Long allocationId) { this.allocationId = allocationId; }

    public Long getAssetId() { return assetId; }
    public void setAssetId(Long assetId) { this.assetId = assetId; }

    public String getEmployeeId() { return employeeId; }
    public void setEmployeeId(String employeeId) { this.employeeId = employeeId; }

    public String getEmployeeName() { return employeeName; }
    public void setEmployeeName(String employeeName) { this.employeeName = employeeName; }

    public Long getTemplateId() { return templateId; }
    public void setTemplateId(Long templateId) { this.templateId = templateId; }

    public Integer getTermsVersion() { return termsVersion; }
    public void setTermsVersion(Integer termsVersion) { this.termsVersion = termsVersion; }

    public String getTermsTextSnapshot() { return termsTextSnapshot; }
    public void setTermsTextSnapshot(String termsTextSnapshot) { this.termsTextSnapshot = termsTextSnapshot; }

    public String getCompanyLegalNameSnapshot() { return companyLegalNameSnapshot; }
    public void setCompanyLegalNameSnapshot(String companyLegalNameSnapshot) { this.companyLegalNameSnapshot = companyLegalNameSnapshot; }

    public String getAssetSnapshotJson() { return assetSnapshotJson; }
    public void setAssetSnapshotJson(String assetSnapshotJson) { this.assetSnapshotJson = assetSnapshotJson; }

    public String getTypedSignature() { return typedSignature; }
    public void setTypedSignature(String typedSignature) { this.typedSignature = typedSignature; }

    public Boolean getSignatureNameVerified() { return signatureNameVerified; }
    public void setSignatureNameVerified(Boolean signatureNameVerified) { this.signatureNameVerified = signatureNameVerified; }

    public Boolean getAcceptedCheckbox() { return acceptedCheckbox; }
    public void setAcceptedCheckbox(Boolean acceptedCheckbox) { this.acceptedCheckbox = acceptedCheckbox; }

    public LocalDateTime getAcceptedAt() { return acceptedAt; }
    public void setAcceptedAt(LocalDateTime acceptedAt) { this.acceptedAt = acceptedAt; }

    public String getIpAddress() { return ipAddress; }
    public void setIpAddress(String ipAddress) { this.ipAddress = ipAddress; }

    public String getUserAgent() { return userAgent; }
    public void setUserAgent(String userAgent) { this.userAgent = userAgent; }

    public String getPdfS3Key() { return pdfS3Key; }
    public void setPdfS3Key(String pdfS3Key) { this.pdfS3Key = pdfS3Key; }

    public String getAcceptanceMethod() { return acceptanceMethod; }
    public void setAcceptanceMethod(String acceptanceMethod) { this.acceptanceMethod = acceptanceMethod; }
}
