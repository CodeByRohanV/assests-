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
public class PurchaseQuoteDTO {
    private Long id;
    private Long supplierId;
    private String supplierName;
    private String quoteReference;
    private LocalDate quoteDate;
    private BigDecimal quotedAmount;
    private Boolean isSelected;
    private String attachmentUrl;
    private String notes;
}
