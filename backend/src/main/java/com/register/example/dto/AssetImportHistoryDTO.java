package com.register.example.dto;

import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;

@Getter
@Setter
public class AssetImportHistoryDTO {
    private Long id;
    private String batchId;
    private String fileName;
    private String fileType;
    private Long fileSize;
    private String importedBy;
    private LocalDateTime importedAt;
    private Integer totalRows;
    private Integer createdCount;
    private Integer updatedCount;
    private Integer skippedCount;
    private Integer failedCount;
    private String status;
    private String summaryMessage;
    private String optionsJson;
    private String errorReportJson;
    private String createdAssetTagsJson;

    public AssetImportHistoryDTO() {}
}
