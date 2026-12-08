package com.register.example.procurementv2.dto.receiving;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GoodsReceiptDTO {
    private Long id;
    private Long purchaseId;
    private String grnNumber;
    private String deliveryNoteNumber;
    private LocalDate deliveryNoteDate;
    private LocalDate receiptDate;
    private String remarks;
    private List<GoodsReceiptLineDTO> lines;
}
