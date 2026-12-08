package com.register.example.controller;

import com.register.example.entity.AssetCategory;
import com.register.example.service.AssetCategoryService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

import org.springframework.security.access.prepost.PreAuthorize;

@RestController
// @PreAuthorize("@assetSecurity.hasRole('ADMIN', 'IT_ADMIN')")
@RequestMapping("/api/assets/categories")
@CrossOrigin(origins = "*")
public class AssetCategoryController {

    private final AssetCategoryService categoryService;
    private final jakarta.servlet.http.HttpServletRequest servletRequest;
    private final com.register.example.service.EmployeeService employeeService;

    public AssetCategoryController(
            AssetCategoryService categoryService,
            jakarta.servlet.http.HttpServletRequest servletRequest,
            com.register.example.service.EmployeeService employeeService) {
        this.categoryService = categoryService;
        this.servletRequest = servletRequest;
        this.employeeService = employeeService;
    }

    @GetMapping
    public List<AssetCategory> getAllCategories() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        return categoryService.getAllCategories(tenantId);
    }

    @GetMapping("/tree")
    public com.register.example.dto.CategoriesTreeResponseDTO getCategoriesTree() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        return categoryService.getCategoriesTreeWithCounts(tenantId);
    }

    @GetMapping("/roots")
    public List<AssetCategory> getParentCategories() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        return categoryService.getParentCategories(tenantId);
    }

    @PostMapping
    public ResponseEntity<Object> createCategory(
            @RequestBody com.register.example.payload.AssetCategoryDTO categoryDto) {
        try {
            String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
            AssetCategory category = convertToEntity(categoryDto);
            if (category.getTenantId() == null || category.getTenantId().isBlank()) {
                category.setTenantId(tenantId);
            }
            return ResponseEntity.ok(categoryService.createCategory(category));
        } catch (RuntimeException e) {
            if ("Category already exists".equals(e.getMessage())) {
                return ResponseEntity.status(409)
                        .body(java.util.Map.of("message", "Category with this name already exists."));
            }
            return ResponseEntity.badRequest().body(java.util.Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/bulk")
    public ResponseEntity<List<AssetCategory>> createCategories(
            @RequestBody List<com.register.example.payload.AssetCategoryDTO> categoriesDto) {
        List<AssetCategory> categories = categoriesDto.stream().map(this::convertToEntity).toList();
        return ResponseEntity.ok(categoryService.createCategories(categories));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Object> updateCategory(@PathVariable Long id,
            @RequestBody com.register.example.payload.AssetCategoryDTO categoryDto) {
        try {
            AssetCategory category = convertToEntity(categoryDto);
            return ResponseEntity.ok(categoryService.updateCategory(id, category));
        } catch (RuntimeException e) {
            if ("Category already exists".equals(e.getMessage())) {
                return ResponseEntity.status(409)
                        .body(java.util.Map.of("message", "Category with this name already exists."));
            }
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Object> deleteCategory(@PathVariable Long id, @RequestParam String userId) {
        try {
            categoryService.deleteCategory(id, userId);
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(java.util.Map.of("message", e.getMessage()));
        }
    }

    @org.springframework.beans.factory.annotation.Value("${spring.datasource.url:}")
    private String datasourceUrl;

    @PostMapping("/reset-dev")
    public ResponseEntity<Object> resetCategoriesForLocalDev(
            @RequestBody(required = false) java.util.Map<String, String> customOverrides) {
        try {
            String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
            return ResponseEntity.ok(categoryService.resetCategoriesForLocalDev(tenantId, datasourceUrl, customOverrides));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(java.util.Map.of("message", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(java.util.Map.of("message", e.getMessage()));
        }
    }

    private AssetCategory convertToEntity(com.register.example.payload.AssetCategoryDTO dto) {
        if (dto == null) {
            return null;
        }
        AssetCategory entity = new AssetCategory();
        entity.setId(dto.getId());
        entity.setName(dto.getName());
        entity.setCode(dto.getCode());
        entity.setSortOrder(dto.getSortOrder() != null ? dto.getSortOrder() : 0);
        entity.setActive(!Boolean.FALSE.equals(dto.getActive()));
        entity.setTenantId(dto.getTenantId());
        if (dto.getSource() != null && !dto.getSource().isBlank()) {
            entity.setSource(dto.getSource());
        }
        if (dto.getMetadata() != null) {
            entity.setMetadata(dto.getMetadata());
        }
        if (dto.getDepreciationMethod() != null) {
            entity.setDepreciationMethod(dto.getDepreciationMethod());
        }
        if (dto.getUsefulLifeMonths() != null) {
            entity.setUsefulLifeMonths(dto.getUsefulLifeMonths());
        }
        if (dto.getSalvageValue() != null) {
            entity.setSalvageValue(dto.getSalvageValue());
        }
        entity.setDeletedAt(dto.getDeletedAt());

        if (dto.getParentCategory() != null) {
            AssetCategory parent = new AssetCategory();
            parent.setId(dto.getParentCategory().getId());
            parent.setName(dto.getParentCategory().getName());
            parent.setCode(dto.getParentCategory().getCode());
            parent.setActive(!Boolean.FALSE.equals(dto.getParentCategory().getActive()));
            entity.setParentCategory(parent);
        }

        if (dto.getFieldConfigs() != null) {
            entity.setFieldConfigs(mapFieldConfigs(dto.getFieldConfigs(), entity));
        }

        return entity;
    }

    private java.util.List<com.register.example.entity.AssetFieldConfig> mapFieldConfigs(
            java.util.List<com.register.example.payload.AssetCategoryDTO.AssetFieldConfigDTO> configsDto,
            AssetCategory category) {
        java.util.List<com.register.example.entity.AssetFieldConfig> configs = new java.util.ArrayList<>();
        for (com.register.example.payload.AssetCategoryDTO.AssetFieldConfigDTO configDto : configsDto) {
            com.register.example.entity.AssetFieldConfig config = new com.register.example.entity.AssetFieldConfig();
            config.setId(configDto.getId());
            config.setFieldName(configDto.getFieldName());
            config.setFieldType(configDto.getFieldType());
            config.setMandatory(Boolean.TRUE.equals(configDto.getMandatory()));
            config.setUniqueField(Boolean.TRUE.equals(configDto.getUniqueField()));
            config.setDisplayOrder(configDto.getDisplayOrder());
            config.setActive(!Boolean.FALSE.equals(configDto.getActive()));
            config.setCategory(category);
            configs.add(config);
        }
        return configs;
    }
}
