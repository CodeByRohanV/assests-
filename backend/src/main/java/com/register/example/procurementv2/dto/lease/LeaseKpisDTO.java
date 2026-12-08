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
public class LeaseKpisDTO {
    private Integer activeLeasesCount;
    private String activeLeasesNote;
    private BigDecimal monthlyOutflow;
    private String monthlyOutflowNote;
    private Integer endingIn90DaysCount;
    private String endingIn90DaysNote;
    private BigDecimal leaseLiability;
    private LocalDate liabilityAsOnDate;
}
