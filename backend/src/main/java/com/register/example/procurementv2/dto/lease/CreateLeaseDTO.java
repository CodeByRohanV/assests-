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
public class CreateLeaseDTO {
    private String assetSummary;
    private String assetCategory;
    private String lessorName;
    private Long lessorId;
    private LocalDate startDate;
    private LocalDate endDate;
    private BigDecimal monthlyRent;
    private BigDecimal escalationPct;
    private BigDecimal securityDeposit;
    private String atEndOption;
    private String notes;
}
