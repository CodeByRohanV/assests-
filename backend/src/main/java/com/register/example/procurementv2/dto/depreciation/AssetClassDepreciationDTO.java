package com.register.example.procurementv2.dto.depreciation;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AssetClassDepreciationDTO {
    private String assetClass;
    private String method;
    private BigDecimal cost;
    private BigDecimal depreciationFy;
    private BigDecimal netBookValue;
}
