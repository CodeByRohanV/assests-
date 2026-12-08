package com.register.example.procurementv2.dto.depreciation;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DepreciationOverviewDTO {
    private String financialYear;
    private String legalEntityName;
    private BigDecimal acquisitionCost;
    private Integer assetCount;
    private BigDecimal accumulatedDepreciation;
    private BigDecimal accumulatedDepreciationPct;
    private BigDecimal netBookValue;
    private LocalDate asOnDate;
    private BigDecimal depreciationThisYear;
    private String depreciationStatusNote;
    private List<AssetClassDepreciationDTO> classes;
    private List<MonthlyTrendDTO> trends;
}
