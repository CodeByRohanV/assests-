package com.register.example.procurementv2.dto.receiving;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SupplierInvoiceLineDTO {
    private Long id;
    private Long purchaseLineId;
    private Integer quantity;
    private BigDecimal unitPrice;
    private BigDecimal gstRate;
    private BigDecimal taxAmount;
    private BigDecimal lineTotal;
}
