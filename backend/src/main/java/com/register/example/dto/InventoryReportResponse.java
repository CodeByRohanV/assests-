package com.register.example.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class InventoryReportResponse {
    private String assetTag;
    private String name;
    private String category;
    private String ownershipModel;
    private String status;
    private String assignedTo;
    private Double price;
}
