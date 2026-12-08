package com.register.example.dto;

import lombok.*;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CategoriesTreeResponseDTO {
    private long totalCategories;
    private long activeCategories;
    private long inactiveCategories;
    private long withNoAssets;
    private long needsAttention;
    private String attentionSummary; // e.g. "Inactive with assets · no depreciation set"

    private long totalSubCategories;
    private long totalAssets;

    private List<CategoryTreeItemDTO> categories;
}
