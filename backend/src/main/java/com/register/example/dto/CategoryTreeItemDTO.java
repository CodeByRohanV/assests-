package com.register.example.dto;

import lombok.*;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CategoryTreeItemDTO {
    private Long id;
    private String name;
    private String code;
    private Long parentId;
    private String parentName;
    private boolean active;
    private int sortOrder;
    private String depreciationMethod;
    private Integer usefulLifeMonths;
    private Double salvageValue;
    private String source; // "template" or "custom"

    // Counts
    private long totalAssets;
    private long availableAssets;
    private long needsAttentionAssets;
    private String attentionReason; // e.g. "1 in maintenance" or null

    private List<CategoryTreeItemDTO> subCategories;
}
