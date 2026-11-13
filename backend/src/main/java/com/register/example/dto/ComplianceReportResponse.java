package com.register.example.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ComplianceReportResponse {
    private String assetId;
    private String name;
    private String category;
    private String vendor;
    private String expiryDate;
    private String complianceStatus;
}
