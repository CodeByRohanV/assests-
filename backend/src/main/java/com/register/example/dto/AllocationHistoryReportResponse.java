package com.register.example.dto;

import lombok.Builder;
import lombok.Data;
import java.time.LocalDate;

@Data
@Builder
public class AllocationHistoryReportResponse {
    private String assetId;
    private String assetName;
    private String employeeId;
    private String employeeName;
    private LocalDate checkOutDate;
    private LocalDate checkInDate;
    private String conditionAtIssue;
    private String conditionAtReturn;
}
