package com.register.example.procurementv2.dto.purchase;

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
public class PurchaseListDTO {
    private Long id;
    private String poNumber;
    private String itemSummary; // e.g. "Dell Latitude 5450 × 12 (+2 more)"
    private String firstItemName;
    private Integer firstItemQty;
    private Integer additionalLinesCount;
    private Long supplierId;
    private String supplierName;
    private String requestedBy;
    private LocalDate date;
    private BigDecimal amount;
    private String status; // Received, In progress, Pending approval, Approved, Capitalised, Draft, Rejected
    private BigDecimal receivedPercentage;
    private Long linesToCapitaliseCount;
}
