package com.register.example.procurementv2.dto.depreciation;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RunDepreciationRequestDTO {
    private Long legalEntityId;
    private String financialYear;
    private Integer periodMonth;
    private Integer periodYear;
}
