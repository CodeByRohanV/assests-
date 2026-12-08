package com.register.example.procurementv2.dto.purchase;

import com.register.example.entity.procurementv2.FinApprovalRequest;
import com.register.example.entity.procurementv2.FinProcurementAudit;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PurchaseDetailDTO {
    private Long id;
    private String poNumber;
    private Integer revisionNo;
    private Long legalEntityId;
    private String legalEntityName;
    private Long costCentreId;
    private String costCentreCode;
    private String costCentreName;
    private Long supplierId;
    private String supplierName;
    private String supplierGstin;
    private String supplierState;
    private String requesterId;
    private String requesterName;
    private String purpose;
    private String deliveryLocation;
    private LocalDate neededByDate;
    private String justification;
    private String soleSourceJustification;
    private Long sourceAssetRequestId;
    private LocalDate requestDate;
    private LocalDate orderIssuedDate;
    private BigDecimal subtotalAmount;
    private BigDecimal taxAmount;
    private BigDecimal totalAmount;
    private BigDecimal receivedPercentage;
    private String status;
    private String poPdfPath;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    private List<PurchaseLineDTO> lines;
    private List<PurchaseQuoteDTO> quotes;
    private FinApprovalRequest approvalRequest;
    private List<FinProcurementAudit> auditTrail;
}
