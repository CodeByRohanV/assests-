package com.register.example.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class VendorSpendReportResponse {
    private String vendorName;
    private Integer totalAssetsPurchased;
    private Double totalSpendAmount;
}
