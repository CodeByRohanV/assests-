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
public class CapitalisationRequestDTO {
    private Long purchaseId;
    private Long purchaseLineId;
    private LocalDate putToUseDate;
    private String custodianId;
    private String location;
    private List<String> serialNumbers; // one asset created per serial number
    private Integer quantity; // if serialNumbers not supplied, creates quantity assets with auto-serial
}
