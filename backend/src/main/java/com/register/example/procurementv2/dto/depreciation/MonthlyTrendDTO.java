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
public class MonthlyTrendDTO {
    private String month;
    private Integer monthIndex;
    private BigDecimal netBookValue;
    private BigDecimal depreciation;
}
