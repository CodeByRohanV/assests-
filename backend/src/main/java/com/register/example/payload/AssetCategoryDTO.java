package com.register.example.payload;

import lombok.*;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@ToString
public class AssetCategoryDTO {

    private Long id;
    private String name;
    private String code;
    private Integer sortOrder;
    private AssetCategoryDTO parentCategory;
    private Boolean active;
    private List<AssetFieldConfigDTO> fieldConfigs;
    private String depreciationMethod;
    private Integer usefulLifeMonths;
    private Double salvageValue;
    private java.time.LocalDateTime deletedAt;
    private String tenantId;
    private String source;
    private java.util.Map<String, Object> metadata;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    @ToString
    public static class AssetFieldConfigDTO {
        private Long id;
        private String fieldName;
        private String fieldType;
        private Boolean mandatory;
        private Boolean uniqueField;
        private Integer displayOrder;
        private Boolean active;
        private String tenantId;
    }
}
