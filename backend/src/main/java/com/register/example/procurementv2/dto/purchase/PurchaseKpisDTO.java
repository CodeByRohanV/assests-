package com.register.example.procurementv2.dto.purchase;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PurchaseKpisDTO {
    // Card 1: Open purchase orders
    private long openOrdersCount;
    private BigDecimal committedAmount;
    private String committedAmountFormatted;

    // Card 2: Awaiting approval
    private long awaitingApprovalCount;
    private String awaitingApprovalNote;

    // Card 3: Received, to capitalise
    private long receivedToCapitaliseCount;
    private String receivedToCapitaliseNote;

    // Card 4: Spend this quarter
    private BigDecimal spendThisQuarter;
    private String spendThisQuarterFormatted;
    private String spendBudgetNote; // e.g. "Within 92% of budget"
}
