package com.register.example.procurementv2.dto.purchase;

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
public class PurchaseRequestDTO {
    private Long id; // optional for updates
    private Long legalEntityId;
    private Long costCentreId;
    private Long supplierId;
    private String purpose;
    private String deliveryLocation;
    private LocalDate neededByDate;
    private String justification;
    private String soleSourceJustification;
    private Long sourceAssetRequestId;
    private Boolean submitForApproval; // true = submit directly, false = save as draft

    private List<PurchaseLineDTO> lines;
    private List<PurchaseQuoteDTO> quotes;
}
