package com.register.example.dto;

import lombok.Getter;
import lombok.Setter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Getter
@Setter
public class ImportExecutionResponseDTO {
    private Long importId;
    private String batchId;
    private int totalProcessed = 0;
    private int createdCount = 0;
    private int updatedCount = 0;
    private int skippedCount = 0;
    private int failedCount = 0;
    private String status = "COMPLETED"; // COMPLETED, COMPLETED_WITH_ERRORS, FAILED
    private String summaryMessage;
    private List<String> createdAssetTags = new ArrayList<>();
    private List<Map<String, Object>> errors = new ArrayList<>();

    public ImportExecutionResponseDTO() {}
}
