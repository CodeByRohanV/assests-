package com.register.example.dto;

import lombok.Data;
import java.time.LocalDate;
import java.util.List;

@Data
public class InventoryReportRequest {
    private List<String> categories;
    private List<String> ownershipModels;
    private List<String> statuses;
    private String departmentId; // Will map to Employee's department string
    private LocalDate startDate;
    private LocalDate endDate;
}
