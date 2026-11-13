package com.register.example.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class IssueReportResponse {
    private String assetId;
    private String name;
    private String category;
    private String status;
    private String conditionAtStock;
    private String assignedDepartment;
}
