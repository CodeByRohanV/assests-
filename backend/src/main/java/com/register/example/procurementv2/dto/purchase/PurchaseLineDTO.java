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
public class PurchaseLineDTO {
    private Long id;
    private Integer lineNo;
    private Long categoryId;
    private String categoryName;
    private String itemName;
    private String specification;
    private Boolean isConsumable;
    private Integer quantity;
    private BigDecimal unitPrice;
    private BigDecimal gstRate;
    private Boolean gstRecoverable;
    private BigDecimal lineSubtotal;
    private BigDecimal cgstAmount;
    private BigDecimal sgstAmount;
    private BigDecimal igstAmount;
    private BigDecimal lineTotal;
    private Integer quantityReceived;
    private Integer quantityAccepted;
    private Integer quantityRejected;
    private Integer quantityCapitalised;
    private Integer quantityRemainingToReceive;
    private Integer quantityRemainingToCapitalise;
}
