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
public class CapitalisationResultDTO {
    private int assetsCreatedCount;
    private List<String> createdAssetIds;
    private List<String> createdAssetTags;
    private String purchaseStatus;
    private String message;
}
