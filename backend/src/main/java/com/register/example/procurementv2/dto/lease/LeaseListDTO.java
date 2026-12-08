package com.register.example.procurementv2.dto.lease;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LeaseListDTO {
    private Long id;
    private String leaseNumber;
    private String assetSummary;
    private String lessorName;
    private String term;
    private LocalDate startDate;
    private LocalDate endDate;
    private BigDecimal monthlyRent;
    private String atEndOption;
    private String status;
}
