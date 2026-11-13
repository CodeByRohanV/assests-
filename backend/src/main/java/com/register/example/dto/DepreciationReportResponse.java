package com.register.example.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class DepreciationReportResponse {
    private String assetId;
    private String name;
    private String category;
    private String purchaseDate;
    private Double purchasePrice;
    private Double currentBookValue;
    private String depreciationStatus;
}
