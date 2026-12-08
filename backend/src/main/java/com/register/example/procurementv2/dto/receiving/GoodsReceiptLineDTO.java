package com.register.example.procurementv2.dto.receiving;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GoodsReceiptLineDTO {
    private Long id;
    private Long purchaseLineId;
    private String itemName;
    private Integer quantityReceived;
    private Integer quantityAccepted;
    private Integer quantityRejected;
    private String itemCondition;
    private List<String> serialNumbers;
}
