package com.register.example.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;

@Entity
@Table(name = "asset_import_history", indexes = {
    @Index(name = "idx_import_batch_id", columnList = "batch_id"),
    @Index(name = "idx_import_tenant_id", columnList = "tenant_id"),
    @Index(name = "idx_import_date", columnList = "imported_at")
})
@Getter
@Setter
public class AssetImportHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "batch_id", nullable = false, unique = true, length = 60)
    private String batchId;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "file_type", length = 30)
    private String fileType;

    @Column(name = "file_size")
    private Long fileSize;

    @Column(name = "imported_by", length = 100)
    private String importedBy;

    @Column(name = "imported_at", nullable = false)
    private LocalDateTime importedAt = LocalDateTime.now();

    @Column(name = "total_rows")
    private Integer totalRows = 0;

    @Column(name = "created_count")
    private Integer createdCount = 0;

    @Column(name = "updated_count")
    private Integer updatedCount = 0;

    @Column(name = "skipped_count")
    private Integer skippedCount = 0;

    @Column(name = "failed_count")
    private Integer failedCount = 0;

    @Column(name = "status", nullable = false, length = 50)
    private String status; // "COMPLETED", "COMPLETED_WITH_ERRORS", "FAILED"

    @Column(name = "tenant_id", length = 100)
    private String tenantId;

    @Column(name = "summary_message", length = 1000)
    private String summaryMessage;

    @Column(name = "options_json", length = 2000)
    private String optionsJson;

    @Lob
    @Column(name = "error_report_json", columnDefinition = "LONGTEXT")
    private String errorReportJson;

    @Lob
    @Column(name = "created_asset_tags_json", columnDefinition = "LONGTEXT")
    private String createdAssetTagsJson;
}
