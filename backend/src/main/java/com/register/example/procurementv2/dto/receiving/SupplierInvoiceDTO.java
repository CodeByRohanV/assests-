package com.register.example.procurementv2.dto.receiving;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SupplierInvoiceDTO {
    private Long id;
    private Long purchaseId;
    private Long supplierId;
    private String invoiceNumber;
    private LocalDate invoiceDate;
    private String supplierGstin;
    private BigDecimal subtotalAmount;
    private BigDecimal taxAmount;
    private BigDecimal freightAmount;
    private BigDecimal installationAmount;
    private BigDecimal totalAmount;
    private String matchStatus; // MATCHED, VARIANCE_FLAGGED
    private String status; // SUBMITTED, APPROVED
    private List<SupplierInvoiceLineDTO> lines;
}
