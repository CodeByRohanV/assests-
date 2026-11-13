package com.register.example.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ProjectCostReportResponse {
    private String projectName;
    private Integer allocatedAssetCount;
    private Double totalAllocatedCost;
}
