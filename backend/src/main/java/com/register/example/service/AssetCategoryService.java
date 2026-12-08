package com.register.example.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.register.example.entity.AssetCategory;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.Tenant;
import com.register.example.repository.AssetCategoryRepository;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.repository.TenantRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.io.InputStream;
import java.util.List;
import java.util.Map;

@Service
public class AssetCategoryService {

    @Autowired
    private AssetCategoryRepository categoryRepository;

    @Autowired
    private AssetMasterRepository assetMasterRepository;

    @Autowired
    private AssetMasterService assetMasterService;

    @Autowired
    private AssetAuditService auditService;

    @Autowired(required = false)
    private TenantRepository tenantRepository;

    @Autowired(required = false)
    private ObjectMapper objectMapper;

    @Autowired(required = false)
    private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    private static final java.util.Map<String, String> KNOWN_CATEGORY_CODES = java.util.Map.ofEntries(
            java.util.Map.entry("hardware", "HDW"),
            java.util.Map.entry("software licenses", "SFT"),
            java.util.Map.entry("peripherals", "PER"),
            java.util.Map.entry("office furniture", "FUR"),
            java.util.Map.entry("laptops", "LAP"),
            java.util.Map.entry("desktops", "DSK"),
            java.util.Map.entry("monitors", "MON"),
            java.util.Map.entry("keyboards & mice", "KBM"),
            java.util.Map.entry("ergonomic chairs", "ECH"),
            java.util.Map.entry("cloud infrastructure", "CLD"),
            java.util.Map.entry("network devices", "NET"),
            java.util.Map.entry("mobile devices", "MOB"),
            java.util.Map.entry("facilities & tools", "FAC"),
            java.util.Map.entry("vehicles", "VEH"),
            java.util.Map.entry("cloud compute / vms", "CVM"),
            java.util.Map.entry("cloud storage / databases", "CDB"),
            java.util.Map.entry("routers & gateways", "RTG"),
            java.util.Map.entry("network switches", "NSW"),
            java.util.Map.entry("access points", "NAP"),
            java.util.Map.entry("smartphones", "MSP"),
            java.util.Map.entry("tablets & ipads", "MIP"),
            java.util.Map.entry("power / ups systems", "UPS"),
            java.util.Map.entry("projectors & av", "AVP"),
            java.util.Map.entry("company fleet cars", "CAR"),
            java.util.Map.entry("saas & cloud subscriptions", "SAS"),
            java.util.Map.entry("productivity & office suites", "OFF"),
            java.util.Map.entry("developer tools & ides", "DEV"),
            java.util.Map.entry("security & antivirus", "SEC"),
            java.util.Map.entry("operating systems", "OPS"),
            java.util.Map.entry("design & multimedia", "DSN"));

    @org.springframework.context.event.EventListener(org.springframework.boot.context.event.ApplicationReadyEvent.class)
    @Transactional
    public void backfillCategoryCodesAndSortOrder() {
        // Drop legacy single-column unique index on `name` so multi-tenant (tenant_id,
        // name) works
        if (jdbcTemplate != null) {
            try {
                List<String> legacyIndexes = jdbcTemplate.queryForList(
                        "SELECT INDEX_NAME FROM information_schema.statistics " +
                                "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'asset_categories' AND NON_UNIQUE = 0 "
                                +
                                "GROUP BY INDEX_NAME HAVING COUNT(*) = 1 AND MAX(COLUMN_NAME) = 'name'",
                        String.class);
                for (String idx : legacyIndexes) {
                    if (idx != null && idx.matches("[A-Za-z0-9_]+")) {
                        jdbcTemplate.execute("ALTER TABLE asset_categories DROP INDEX " + idx);
                    }
                }
            } catch (Exception ignored) {
                // Non-MySQL / unit test environment
            }
        }

        List<AssetCategory> all = categoryRepository.findAll();
        if (all.isEmpty())
            return;

        java.util.Set<String> usedCodes = new java.util.HashSet<>();
        for (AssetCategory cat : all) {
            if (cat.getCode() != null && !cat.getCode().isBlank()) {
                usedCodes.add(cat.getCode().trim().toUpperCase());
            }
        }

        int rootOrder = 1;
        java.util.Map<Long, Integer> childOrderMap = new java.util.HashMap<>();
        List<AssetCategory> toSave = new java.util.ArrayList<>();

        all.sort(java.util.Comparator.comparing(AssetCategory::getId));
        for (AssetCategory cat : all) {
            boolean changed = false;

            if (cat.getCode() == null || cat.getCode().isBlank()) {
                String generated = generateUniqueCode(cat.getName(), usedCodes);
                cat.setCode(generated);
                usedCodes.add(generated);
                changed = true;
            }

            if (cat.getSortOrder() == null || cat.getSortOrder() == 0) {
                if (cat.getParentCategory() == null) {
                    cat.setSortOrder(rootOrder++);
                } else {
                    Long parentId = cat.getParentCategory().getId();
                    int nextChildOrder = childOrderMap.getOrDefault(parentId, 1);
                    cat.setSortOrder(nextChildOrder);
                    childOrderMap.put(parentId, nextChildOrder + 1);
                }
                changed = true;
            }

            if (changed) {
                toSave.add(cat);
            }
        }

        if (!toSave.isEmpty()) {
            categoryRepository.saveAll(toSave);
        }

        // Backfill missing source / tenantId on legacy rows
        List<AssetCategory> legacyRows = categoryRepository.findAll();
        List<Tenant> tenants = tenantRepository != null ? tenantRepository.findAll()
                : java.util.Collections.emptyList();
        String defaultTenantId = tenants.stream()
                .map(Tenant::getTenantId)
                .filter(t -> "rohan-local-dev".equals(t))
                .findFirst()
                .orElse(tenants.isEmpty() ? null : tenants.get(0).getTenantId());
        List<AssetCategory> backfillList = new java.util.ArrayList<>();
        for (AssetCategory cat : legacyRows) {
            boolean ch = false;
            if (cat.getSource() == null || cat.getSource().isBlank()) {
                cat.setSource("custom");
                ch = true;
            }
            if ((cat.getTenantId() == null || cat.getTenantId().isBlank()) && defaultTenantId != null) {
                cat.setTenantId(defaultTenantId);
                ch = true;
            }
            if (ch)
                backfillList.add(cat);
        }
        if (!backfillList.isEmpty()) {
            categoryRepository.saveAll(backfillList);
        }

        // One-time backfill: seed template for any existing organization with 0
        // categories
        for (Tenant tenant : tenants) {
            if (tenant.getTenantId() != null && !tenant.getTenantId().isBlank()) {
                seedCategoryTemplate(tenant.getTenantId());
            }
        }
    }

    /**
     * Idempotently seeds the predefined enterprise category template for an
     * organization.
     * Does nothing if the organization already has at least one non-deleted
     * category.
     */
    @Transactional
    public synchronized int seedCategoryTemplate(String tenantId) {
        if (tenantId == null || tenantId.isBlank()) {
            return 0;
        }
        if (categoryRepository.countByTenantIdAndDeletedAtIsNull(tenantId) > 0) {
            return 0;
        }
        return insertTemplateCategories(tenantId);
    }

    private int insertTemplateCategories(String tenantId) {
        try {
            ObjectMapper mapper = this.objectMapper != null ? this.objectMapper : new ObjectMapper();
            ClassPathResource resource = new ClassPathResource("templates/category-template.json");
            if (!resource.exists()) {
                return 0;
            }
            List<Map<String, Object>> templateDefs;
            try (InputStream is = resource.getInputStream()) {
                templateDefs = mapper.readValue(is, new TypeReference<List<Map<String, Object>>>() {
                });
            }

            int createdCount = 0;
            for (Map<String, Object> def : templateDefs) {
                AssetCategory root = new AssetCategory();
                root.setTenantId(tenantId);
                root.setName(String.valueOf(def.get("name")));
                root.setCode(def.get("code") != null ? String.valueOf(def.get("code")) : null);
                root.setActive(def.get("isActive") == null || Boolean.TRUE.equals(def.get("isActive")));
                root.setSortOrder(def.get("sortOrder") instanceof Number n ? n.intValue() : 0);
                root.setSource("template");

                @SuppressWarnings("unchecked")
                Map<String, Object> meta = def.get("metadata") instanceof Map<?, ?> m
                        ? (Map<String, Object>) m
                        : null;
                root.setMetadata(meta);
                if (meta != null && meta.get("defaultUsefulLifeYears") instanceof Number years) {
                    root.setUsefulLifeMonths(years.intValue() * 12);
                    root.setDepreciationMethod("STRAIGHT_LINE");
                }

                AssetCategory savedRoot = categoryRepository.save(root);
                createdCount++;

                if (def.get("subCategories") instanceof List<?> subList) {
                    for (Object subObj : subList) {
                        if (!(subObj instanceof Map<?, ?> subMap))
                            continue;
                        AssetCategory sub = new AssetCategory();
                        sub.setTenantId(tenantId);
                        sub.setParentCategory(savedRoot);
                        sub.setName(String.valueOf(subMap.get("name")));
                        sub.setCode(subMap.get("code") != null ? String.valueOf(subMap.get("code")) : null);
                        sub.setActive(true);
                        sub.setSortOrder(subMap.get("sortOrder") instanceof Number sn ? sn.intValue() : 0);
                        sub.setSource("template");
                        sub.setMetadata(meta);
                        if (savedRoot.getUsefulLifeMonths() != null && savedRoot.getUsefulLifeMonths() > 0) {
                            sub.setUsefulLifeMonths(savedRoot.getUsefulLifeMonths());
                            sub.setDepreciationMethod(savedRoot.getDepreciationMethod());
                        }
                        categoryRepository.save(sub);
                        createdCount++;
                    }
                }
            }
            return createdCount;
        } catch (Exception e) {
            throw new RuntimeException("Failed to seed category template for tenant " + tenantId, e);
        }
    }

    private String generateUniqueCode(String name, java.util.Set<String> usedCodes) {
        String key = name != null ? name.trim().toLowerCase() : "";
        String candidate = KNOWN_CATEGORY_CODES.get(key);
        if (candidate == null) {
            String cleaned = key.replaceAll("[^a-z0-9]", "").toUpperCase();
            if (cleaned.length() >= 3) {
                candidate = cleaned.substring(0, 3);
            } else if (!cleaned.isEmpty()) {
                candidate = String.format("%-3s", cleaned).replace(' ', 'X');
            } else {
                candidate = "CAT";
            }
        }
        String unique = candidate;
        int suffix = 2;
        while (usedCodes.contains(unique)) {
            unique = candidate + suffix++;
        }
        return unique;
    }

    public List<AssetCategory> getAllCategories() {
        return getAllCategories(null);
    }

    public List<AssetCategory> getAllCategories(String tenantId) {
        if (tenantId != null && !tenantId.isBlank()) {
            seedCategoryTemplate(tenantId);
            return categoryRepository.findByTenantIdAndDeletedAtIsNullOrderBySortOrderAscIdAsc(tenantId);
        }
        return categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
    }

    public List<AssetCategory> getParentCategories() {
        return getParentCategories(null);
    }

    public List<AssetCategory> getParentCategories(String tenantId) {
        if (tenantId != null && !tenantId.isBlank()) {
            seedCategoryTemplate(tenantId);
            return categoryRepository
                    .findByTenantIdAndParentCategoryIsNullAndDeletedAtIsNullOrderBySortOrderAscIdAsc(tenantId);
        }
        return categoryRepository.findByParentCategoryIsNullAndDeletedAtIsNullOrderBySortOrderAscIdAsc();
    }

    public com.register.example.dto.CategoriesTreeResponseDTO getCategoriesTreeWithCounts() {
        return getCategoriesTreeWithCounts(null);
    }

    public com.register.example.dto.CategoriesTreeResponseDTO getCategoriesTreeWithCounts(String tenantId) {
        List<AssetCategory> allActiveCategories;
        if (tenantId != null && !tenantId.isBlank()) {
            seedCategoryTemplate(tenantId);
            allActiveCategories = categoryRepository.findByTenantIdAndDeletedAtIsNullOrderBySortOrderAscIdAsc(tenantId);
        } else {
            allActiveCategories = categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
        }
        // Use active assets matching All Assets module (excludes soft-deleted
        // active=false rows)
        List<AssetMaster> allAssets = assetMasterService.getAllAssets(tenantId);

        java.util.Set<Long> subCategoryIds = allActiveCategories.stream()
                .filter(c -> c.getParentCategory() != null)
                .map(AssetCategory::getId)
                .collect(java.util.stream.Collectors.toSet());

        // Map assets to their effective sub-category (if any) or directly to their root
        // category
        java.util.Map<Long, java.util.List<AssetMaster>> assetsBySubCat = new java.util.HashMap<>();
        java.util.Map<Long, java.util.List<AssetMaster>> directAssetsByRootCat = new java.util.HashMap<>();

        for (AssetMaster a : allAssets) {
            if (a.getSubCategory() != null && a.getSubCategory().getId() != null) {
                assetsBySubCat.computeIfAbsent(a.getSubCategory().getId(), k -> new java.util.ArrayList<>()).add(a);
            } else if (a.getCategory() != null && a.getCategory().getId() != null) {
                Long catId = a.getCategory().getId();
                if (subCategoryIds.contains(catId)) {
                    assetsBySubCat.computeIfAbsent(catId, k -> new java.util.ArrayList<>()).add(a);
                } else {
                    directAssetsByRootCat.computeIfAbsent(catId, k -> new java.util.ArrayList<>()).add(a);
                }
            }
        }

        List<AssetCategory> roots = allActiveCategories.stream()
                .filter(c -> c.getParentCategory() == null)
                .toList();

        List<com.register.example.dto.CategoryTreeItemDTO> rootDtos = new java.util.ArrayList<>();
        long totalRootCategories = roots.size();
        long activeRootCount = 0;
        long inactiveRootCount = 0;
        long withNoAssetsCount = 0;
        long needsAttentionCount = 0;
        long totalSubCategoriesCount = 0;
        long totalAssetsCount = allAssets.size();

        boolean hasInactiveWithAssets = false;
        boolean hasNoDepreciation = false;
        boolean hasAssetIssues = false;

        for (AssetCategory root : roots) {
            if (root.isActive()) {
                activeRootCount++;
            } else {
                inactiveRootCount++;
            }

            List<AssetCategory> children = allActiveCategories.stream()
                    .filter(c -> c.getParentCategory() != null && c.getParentCategory().getId().equals(root.getId()))
                    .sorted(java.util.Comparator.comparingInt(c -> (c.getSortOrder() != null ? c.getSortOrder() : 0)))
                    .toList();

            totalSubCategoriesCount += children.size();

            List<com.register.example.dto.CategoryTreeItemDTO> childDtos = new java.util.ArrayList<>();
            java.util.List<AssetMaster> allRootAssets = new java.util.ArrayList<>(
                    directAssetsByRootCat.getOrDefault(root.getId(), java.util.Collections.emptyList()));

            for (AssetCategory child : children) {
                List<AssetMaster> childAssets = assetsBySubCat.getOrDefault(child.getId(),
                        java.util.Collections.emptyList());
                allRootAssets.addAll(childAssets);

                long childTotal = childAssets.size();
                long childAvailable = childAssets.stream().filter(this::isAvailableAsset).count();
                long childNeedsAttention = childAssets.stream().filter(this::needsAttentionAsset).count();
                String childReason = buildAttentionReason(childAssets, childNeedsAttention);

                childDtos.add(com.register.example.dto.CategoryTreeItemDTO.builder()
                        .id(child.getId())
                        .name(child.getName())
                        .code(child.getCode())
                        .parentId(root.getId())
                        .parentName(root.getName())
                        .active(child.isActive())
                        .sortOrder(child.getSortOrder() != null ? child.getSortOrder() : 0)
                        .depreciationMethod(child.getDepreciationMethod())
                        .usefulLifeMonths(child.getUsefulLifeMonths())
                        .salvageValue(child.getSalvageValue())
                        .source(child.getSource() != null ? child.getSource() : "custom")
                        .totalAssets(childTotal)
                        .availableAssets(childAvailable)
                        .needsAttentionAssets(childNeedsAttention)
                        .attentionReason(childReason)
                        .subCategories(java.util.Collections.emptyList())
                        .build());
            }

            long rootTotalAssets = allRootAssets.size();
            long rootAvailableAssets = allRootAssets.stream().filter(this::isAvailableAsset).count();
            long rootNeedsAttentionAssets = allRootAssets.stream().filter(this::needsAttentionAsset).count();
            String rootAttentionReason = buildAttentionReason(allRootAssets, rootNeedsAttentionAssets);

            if (rootTotalAssets == 0) {
                withNoAssetsCount++;
            }

            boolean rootAttention = false;
            if (!root.isActive() && rootTotalAssets > 0) {
                rootAttention = true;
                hasInactiveWithAssets = true;
            }
            if (rootNeedsAttentionAssets > 0) {
                rootAttention = true;
                hasAssetIssues = true;
            }
            if (rootTotalAssets > 0 && ("NONE".equalsIgnoreCase(root.getDepreciationMethod())
                    || root.getDepreciationMethod() == null)) {
                rootAttention = true;
                hasNoDepreciation = true;
            }

            if (rootAttention) {
                needsAttentionCount++;
            }

            rootDtos.add(com.register.example.dto.CategoryTreeItemDTO.builder()
                    .id(root.getId())
                    .name(root.getName())
                    .code(root.getCode())
                    .parentId(null)
                    .parentName(null)
                    .active(root.isActive())
                    .sortOrder(root.getSortOrder() != null ? root.getSortOrder() : 0)
                    .depreciationMethod(root.getDepreciationMethod())
                    .usefulLifeMonths(root.getUsefulLifeMonths())
                    .salvageValue(root.getSalvageValue())
                    .source(root.getSource() != null ? root.getSource() : "custom")
                    .totalAssets(rootTotalAssets)
                    .availableAssets(rootAvailableAssets)
                    .needsAttentionAssets(rootNeedsAttentionAssets)
                    .attentionReason(rootAttentionReason)
                    .subCategories(childDtos)
                    .build());
        }

        java.util.List<String> summaryParts = new java.util.ArrayList<>();
        if (hasAssetIssues)
            summaryParts.add("In maintenance");
        if (hasInactiveWithAssets)
            summaryParts.add("Inactive w/ assets");
        if (hasNoDepreciation)
            summaryParts.add("No depreciation");
        String attentionSummary = summaryParts.isEmpty()
                ? "All categories healthy"
                : String.join(" · ", summaryParts);

        return com.register.example.dto.CategoriesTreeResponseDTO.builder()
                .totalCategories(totalRootCategories)
                .activeCategories(activeRootCount)
                .inactiveCategories(inactiveRootCount)
                .withNoAssets(withNoAssetsCount)
                .needsAttention(needsAttentionCount)
                .attentionSummary(attentionSummary)
                .totalSubCategories(totalSubCategoriesCount)
                .totalAssets(totalAssetsCount)
                .categories(rootDtos)
                .build();
    }

    private boolean isAvailableAsset(AssetMaster asset) {
        if (asset == null)
            return false;
        return "IN_STOCK".equals(assetMasterService.classifyStatusCategory(asset));
    }

    private boolean needsAttentionAsset(AssetMaster asset) {
        if (asset == null)
            return false;
        String cls = assetMasterService.classifyStatusCategory(asset);
        return "UNDER_REPAIR".equals(cls) || "DAMAGED".equals(cls) || "LOST".equals(cls);
    }

    private String buildAttentionReason(List<AssetMaster> assets, long attentionCount) {
        if (attentionCount <= 0 || assets.isEmpty())
            return null;
        long maint = assets.stream()
                .filter(a -> "UNDER_REPAIR".equals(assetMasterService.classifyStatusCategory(a)))
                .count();
        if (maint > 0)
            return maint + " in maintenance";
        long damaged = assets.stream()
                .filter(a -> "DAMAGED".equals(assetMasterService.classifyStatusCategory(a)))
                .count();
        if (damaged > 0)
            return damaged + " damaged";
        long lost = assets.stream()
                .filter(a -> "LOST".equals(assetMasterService.classifyStatusCategory(a)))
                .count();
        if (lost > 0)
            return lost + " lost";
        return attentionCount + " need attention";
    }

    public AssetCategory createCategory(AssetCategory category) {
        if (category.getParentCategory() != null && category.getParentCategory().getId() != null) {
            AssetCategory parent = categoryRepository.findById(category.getParentCategory().getId()).orElse(null);
            category.setParentCategory(parent);
            if ((category.getTenantId() == null || category.getTenantId().isBlank()) && parent != null) {
                category.setTenantId(parent.getTenantId());
            }
        }
        String tid = category.getTenantId();
        boolean exists = (tid != null && !tid.isBlank())
                ? categoryRepository.existsByTenantIdAndNameIgnoreCaseAndDeletedAtIsNull(tid, category.getName())
                : categoryRepository.existsByNameAndDeletedAtIsNull(category.getName());
        if (exists) {
            throw new RuntimeException("Category already exists");
        }
        if (category.getSource() == null || category.getSource().isBlank()) {
            category.setSource("custom");
        }
        if (category.getCode() == null || category.getCode().isBlank()) {
            java.util.Set<String> usedCodes = new java.util.HashSet<>();
            List<AssetCategory> existing = (tid != null && !tid.isBlank())
                    ? categoryRepository.findByTenantIdAndDeletedAtIsNullOrderBySortOrderAscIdAsc(tid)
                    : categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
            for (AssetCategory c : existing) {
                if (c.getCode() != null)
                    usedCodes.add(c.getCode().trim().toUpperCase());
            }
            category.setCode(generateUniqueCode(category.getName(), usedCodes));
        }

        // Set back-references for field configs and normalize fieldType to uppercase
        if (category.getFieldConfigs() != null) {
            category.getFieldConfigs().forEach(config -> {
                config.setCategory(category);
                if (config.getFieldType() != null) {
                    config.setFieldType(config.getFieldType().toUpperCase());
                }
            });
        }

        return categoryRepository.save(category);
    }

    public List<AssetCategory> createCategories(List<AssetCategory> categories) {
        for (AssetCategory category : categories) {
            if (category.getSource() == null || category.getSource().isBlank()) {
                category.setSource("custom");
            }
            if (category.getFieldConfigs() != null) {
                category.getFieldConfigs().forEach(config -> {
                    config.setCategory(category);
                });
            }
        }
        return categoryRepository.saveAll(categories);
    }

    public AssetCategory updateCategory(Long id, AssetCategory updatedCategory) {
        AssetCategory category = categoryRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Category not found"));

        String tid = category.getTenantId();
        if (!category.getName().equalsIgnoreCase(updatedCategory.getName())) {
            boolean exists = (tid != null && !tid.isBlank())
                    ? categoryRepository.existsByTenantIdAndNameIgnoreCaseAndDeletedAtIsNull(tid,
                            updatedCategory.getName())
                    : categoryRepository.existsByNameAndDeletedAtIsNull(updatedCategory.getName());
            if (exists) {
                throw new RuntimeException("Category already exists");
            }
        }

        category.setName(updatedCategory.getName());
        if (updatedCategory.getCode() != null && !updatedCategory.getCode().isBlank()) {
            category.setCode(updatedCategory.getCode());
        }
        if (updatedCategory.getSortOrder() != null) {
            category.setSortOrder(updatedCategory.getSortOrder());
        }
        category.setActive(updatedCategory.isActive());
        if (updatedCategory.getDepreciationMethod() != null) {
            category.setDepreciationMethod(updatedCategory.getDepreciationMethod());
        }
        if (updatedCategory.getUsefulLifeMonths() != null) {
            category.setUsefulLifeMonths(updatedCategory.getUsefulLifeMonths());
        }
        if (updatedCategory.getSalvageValue() != null) {
            category.setSalvageValue(updatedCategory.getSalvageValue());
        }

        // Update Parent
        if (updatedCategory.getParentCategory() != null && updatedCategory.getParentCategory().getId() != null) {
            category.setParentCategory(
                    categoryRepository.findById(updatedCategory.getParentCategory().getId()).orElse(null));
        } else {
            category.setParentCategory(null);
        }

        // Update Field Configs and normalize fieldType to uppercase
        category.getFieldConfigs().clear();
        if (updatedCategory.getFieldConfigs() != null) {
            updatedCategory.getFieldConfigs().forEach(config -> {
                config.setCategory(category);
                if (config.getFieldType() != null) {
                    config.setFieldType(config.getFieldType().toUpperCase());
                }
                category.getFieldConfigs().add(config);
            });
        }

        return categoryRepository.save(category);
    }

    @Transactional
    public void deleteCategory(Long id, String userId) {
        AssetCategory category = categoryRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Category not found"));

        // Collect all assets referencing this category or any of its child
        // sub-categories
        java.util.List<AssetMaster> referencingAssets = new java.util.ArrayList<>();
        referencingAssets.addAll(assetMasterRepository.findByCategory(category.getId()));
        referencingAssets.addAll(assetMasterRepository.findBySubCategory(category.getId()));

        List<AssetCategory> children = categoryRepository
                .findByParentCategoryAndDeletedAtIsNullOrderBySortOrderAscIdAsc(category);
        for (AssetCategory child : children) {
            referencingAssets.addAll(assetMasterRepository.findByCategory(child.getId()));
            referencingAssets.addAll(assetMasterRepository.findBySubCategory(child.getId()));
        }

        List<AssetMaster> activeAssets = referencingAssets.stream()
                .distinct()
                .filter(AssetMaster::isActive)
                .toList();
        if (!activeAssets.isEmpty()) {
            throw new IllegalStateException("Cannot delete \"" + category.getName() + "\": " + activeAssets.size()
                    + " asset(s) are still assigned to it. Please move them to another category/sub-category first.");
        }

        // Log category deletion
        auditService.log("DELETE_CATEGORY", category.getId(), category.getName(), userId,
                "ACTIVE", "Empty category deleted safely");

        // Soft-delete category (and any empty child sub-categories) so
        // historical/disposed asset FK references remain intact
        java.time.LocalDateTime now = java.time.LocalDateTime.now();
        for (AssetCategory child : children) {
            child.setDeletedAt(now);
            child.setActive(false);
            child.setName(buildDeletedCategoryName(child.getId(), child.getName()));
            categoryRepository.save(child);
        }
        category.setDeletedAt(now);
        category.setActive(false);
        category.setName(buildDeletedCategoryName(category.getId(), category.getName()));
        categoryRepository.save(category);
    }

    private String buildDeletedCategoryName(Long id, String name) {
        String suffix = "_DEL_" + id;
        int maxBase = Math.max(1, 50 - suffix.length());
        String base = name != null ? name : "CAT";
        if (base.length() > maxBase) {
            base = base.substring(0, maxBase);
        }
        return base + suffix;
    }

    /**
     * Local-dev-only reset: remaps existing assets to the enterprise template,
     * removes old categories,
     * and seeds the fresh 12-category template. Refuses to run if datasource is not
     * local.
     */
    @Transactional
    public Map<String, Object> resetCategoriesForLocalDev(String tenantId, String datasourceUrl,
            Map<String, String> customOverrides) {
        if (datasourceUrl == null || (!datasourceUrl.contains("localhost") && !datasourceUrl.contains("127.0.0.1"))) {
            throw new SecurityException("Refusing to run categories:reset-dev against non-local database");
        }
        if (tenantId == null || tenantId.isBlank()) {
            throw new IllegalArgumentException("Tenant ID is required");
        }

        List<AssetCategory> legacyCategories = categoryRepository.findAll().stream()
                .filter(c -> c.getTenantId() == null || c.getTenantId().isBlank() || tenantId.equals(c.getTenantId()))
                .toList();

        List<AssetMaster> tenantAssets = assetMasterRepository.findAll().stream()
                .filter(a -> a.getTenantId() == null || a.getTenantId().isBlank() || tenantId.equals(a.getTenantId()))
                .toList();

        java.util.Set<String> unmapped = new java.util.LinkedHashSet<>();
        Map<Long, String[]> assetTargetPlan = new java.util.HashMap<>();

        for (AssetMaster asset : tenantAssets) {
            String curCat = asset.getCategory() != null ? asset.getCategory().getName() : null;
            String curSub = asset.getSubCategory() != null ? asset.getSubCategory().getName() : null;
            if (curCat == null && curSub == null)
                continue;

            String[] mapped = resolveDevRemap(curCat, curSub, customOverrides);
            if (mapped == null) {
                unmapped.add((curCat != null ? curCat : "-") + (curSub != null ? " / " + curSub : ""));
            } else {
                assetTargetPlan.put(asset.getId(), mapped);
            }
        }

        if (!unmapped.isEmpty()) {
            Map<String, Object> resp = new java.util.HashMap<>();
            resp.put("status", "UNMAPPED");
            resp.put("unmappedCategories", unmapped);
            return resp;
        }

        // Temporarily rename legacy categories so unique (tenant_id, name) does not
        // collide
        for (AssetCategory oldCat : legacyCategories) {
            oldCat.setName("__LEGACY_" + oldCat.getId() + "_" + oldCat.getName());
            if (oldCat.getName().length() > 50) {
                oldCat.setName(oldCat.getName().substring(0, 50));
            }
        }
        categoryRepository.saveAllAndFlush(legacyCategories);

        int createdCount = insertTemplateCategories(tenantId);

        List<AssetCategory> newCategories = categoryRepository
                .findByTenantIdAndDeletedAtIsNullOrderBySortOrderAscIdAsc(tenantId);
        Map<String, AssetCategory> newRootsByName = new java.util.HashMap<>();
        Map<String, AssetCategory> newSubsByKey = new java.util.HashMap<>();
        for (AssetCategory c : newCategories) {
            if (c.getParentCategory() == null) {
                newRootsByName.put(c.getName().toLowerCase(), c);
            } else {
                String k = c.getParentCategory().getName().toLowerCase() + "::" + c.getName().toLowerCase();
                newSubsByKey.put(k, c);
            }
        }

        int remappedCount = 0;
        for (AssetMaster asset : tenantAssets) {
            String[] target = assetTargetPlan.get(asset.getId());
            if (target == null)
                continue;
            AssetCategory newRoot = newRootsByName.get(target[0].toLowerCase());
            if (newRoot == null) {
                throw new IllegalStateException("Template root category not found: " + target[0]);
            }
            AssetCategory newSub = target[1] != null
                    ? newSubsByKey.get(target[0].toLowerCase() + "::" + target[1].toLowerCase())
                    : null;

            asset.setCategory(newRoot);
            asset.setSubCategory(newSub);
            if (asset.getDynamicValues() != null) {
                asset.getDynamicValues().put("Category", newRoot.getName());
                asset.getDynamicValues().put("Asset Category", newRoot.getName());
                if (newSub != null) {
                    asset.getDynamicValues().put("Sub-category", newSub.getName());
                } else {
                    asset.getDynamicValues().remove("Sub-category");
                }
            }
            assetMasterRepository.save(asset);
            remappedCount++;
        }

        // Delete old categories only after all assets are remapped
        int removedCount = legacyCategories.size();
        categoryRepository.deleteAll(legacyCategories);

        Map<String, Object> summary = new java.util.HashMap<>();
        summary.put("status", "OK");
        summary.put("categoriesRemoved", removedCount);
        summary.put("assetsRemapped", remappedCount);
        summary.put("categoriesCreated", createdCount);
        return summary;
    }

    private String[] resolveDevRemap(String curCat, String curSub, Map<String, String> overrides) {
        if (overrides != null && curCat != null && overrides.containsKey(curCat)) {
            String[] parts = overrides.get(curCat).split("::", 2);
            return new String[] { parts[0].trim(),
                    parts.length > 1 && !parts[1].trim().isEmpty() ? parts[1].trim() : null };
        }
        String c = curCat != null ? curCat.trim().toLowerCase() : "";
        String s = curSub != null ? curSub.trim().toLowerCase() : "";

        if (c.equals("hardware") || c.equals("end-user computing")) {
            if (s.contains("laptop"))
                return new String[] { "Hardware", "Laptops" };
            if (s.contains("desktop"))
                return new String[] { "Hardware", "Desktops & Workstations" };
            if (s.contains("monitor"))
                return new String[] { "Hardware", "Monitors & Displays" };
            if (s.contains("tablet"))
                return new String[] { "Hardware", "Tablets & iPads" };
            if (s.contains("server"))
                return new String[] { "Data Center & Infrastructure", "Rack & Blade Servers" };
            if (s.contains("dock"))
                return new String[] { "Hardware", "Docking Stations" };
            return new String[] { "Hardware", null };
        }
        if (c.equals("laptop") || c.equals("laptops"))
            return new String[] { "Hardware", "Laptops" };
        if (c.equals("monitor") || c.equals("monitors"))
            return new String[] { "Hardware", "Monitors & Displays" };
        if (c.equals("mobile") || c.equals("mobile devices") || c.equals("mobile & communication")) {
            return new String[] { "Hardware", "Mobile Phones" };
        }
        if (c.equals("office furniture") || c.equals("office furniture & fixtures")) {
            if (s.contains("chair"))
                return new String[] { "Office Furniture & Fixtures", "Ergonomic Chairs" };
            if (s.contains("desk"))
                return new String[] { "Office Furniture & Fixtures", "Desks & Workstations" };
            return new String[] { "Office Furniture & Fixtures", null };
        }
        if (c.equals("software licenses") || c.equals("software & saas"))
            return new String[] { "Software & SaaS", null };
        if (c.equals("cloud infrastructure"))
            return new String[] { "Cloud Infrastructure", null };
        if (c.equals("network devices") || c.equals("network & telecom"))
            return new String[] { "Network & Telecom", null };
        if (c.equals("facilities & tools") || c.equals("facilities & physical security"))
            return new String[] { "Facilities & Physical Security", null };
        if (c.equals("vehicles") || c.equals("fleet & vehicles"))
            return new String[] { "Fleet & Vehicles", null };
        if (c.equals("peripherals") || c.equals("peripherals & consumables"))
            return new String[] { "Peripherals & Consumables", null };
        if (c.equals("workplace & av equipment"))
            return new String[] { "Workplace & AV Equipment", null };
        if (c.equals("data center & infrastructure"))
            return new String[] { "Data Center & Infrastructure", null };
        if (c.equals("plant & machinery"))
            return new String[] { "Plant & Machinery", null };
        if (c.equals("land & buildings"))
            return new String[] { "Land & Buildings", null };
        return null;
    }
}
