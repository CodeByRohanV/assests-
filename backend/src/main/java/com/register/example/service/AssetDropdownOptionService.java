package com.register.example.service;

import com.register.example.entity.AssetDropdownOption;
import com.register.example.repository.AssetDropdownOptionRepository;

import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class AssetDropdownOptionService {

    private static final String TEMPLATE_COLUMN = "TEMPLATE_COLUMN";

    public static class DefaultTemplateCol {
        public final String fieldKey;
        public final String value;
        public final boolean mandatory;
        public final int sortOrder;
        public final boolean isCore;

        public DefaultTemplateCol(String fieldKey, String value, boolean mandatory, int sortOrder, boolean isCore) {
            this.fieldKey = fieldKey;
            this.value = value;
            this.mandatory = mandatory;
            this.sortOrder = sortOrder;
            this.isCore = isCore;
        }
    }

    public static final List<DefaultTemplateCol> DEFAULT_TEMPLATE_COLUMNS = List.of(
        new DefaultTemplateCol("SI_NO", "SI No", false, 1, true),
        new DefaultTemplateCol("CATEGORY", "Asset Category", true, 2, true),
        new DefaultTemplateCol("SUB_CATEGORY", "Sub-Category", false, 3, false),
        new DefaultTemplateCol("MODEL", "Asset Model", true, 4, true),
        new DefaultTemplateCol("CONFIGURATION", "Configuration", false, 5, false),
        new DefaultTemplateCol("SERIAL_NO", "Serial No", true, 6, true),
        new DefaultTemplateCol("OWNERSHIP", "Ownership", false, 7, false),
        new DefaultTemplateCol("LOCATION", "Location", false, 8, false),
        new DefaultTemplateCol("STATUS", "Status", true, 9, true),
        new DefaultTemplateCol("EMP_ID", "EMP ID", false, 10, false),
        new DefaultTemplateCol("EMP_NAME", "EMP Name", false, 11, false),
        new DefaultTemplateCol("ALLOCATED_DATE", "Allocated Date", false, 12, false)
    );

    public static String resolveCanonicalFieldKey(String label) {
        if (label == null) return null;
        String norm = label.trim().toLowerCase().replaceAll("[\\s_\\-.]", "");
        return switch (norm) {
            case "sino", "slno", "serialindex" -> "SI_NO";
            case "assetcategory", "category" -> "CATEGORY";
            case "subcategory", "assetsubcategory" -> "SUB_CATEGORY";
            case "assetmodel", "assetmodelname", "model" -> "MODEL";
            case "configuration", "configurations", "specs", "specification" -> "CONFIGURATION";
            case "serialno", "serialnumber" -> "SERIAL_NO";
            case "ownership", "ownershipmodel", "owner" -> "OWNERSHIP";
            case "location", "assetlocation" -> "LOCATION";
            case "status", "assetstatus" -> "STATUS";
            case "empid", "employeeid" -> "EMP_ID";
            case "empname", "employeename" -> "EMP_NAME";
            case "allocateddate", "allocationdate", "assigneddate" -> "ALLOCATED_DATE";
            default -> null;
        };
    }

    public static boolean isCoreFieldKey(String fieldKey) {
        return "SI_NO".equals(fieldKey)
                || "CATEGORY".equals(fieldKey)
                || "MODEL".equals(fieldKey)
                || "SERIAL_NO".equals(fieldKey)
                || "STATUS".equals(fieldKey);
    }

    @Autowired
    private AssetDropdownOptionRepository repository;

    @PostConstruct
    public void initDefaults() {
        seedDefaultTemplateColumnsIfMissing();
        System.out.println("DEBUG: AssetDropdownOptionService initialization - verified default columns.");
    }

    public synchronized List<AssetDropdownOption> resetToDefaults() {
        List<AssetDropdownOption> existing = repository.findByType(TEMPLATE_COLUMN);
        if (!existing.isEmpty()) {
            repository.deleteAll(existing);
            repository.flush();
        }
        for (DefaultTemplateCol col : DEFAULT_TEMPLATE_COLUMNS) {
            AssetDropdownOption opt = new AssetDropdownOption(TEMPLATE_COLUMN, col.value, col.mandatory);
            opt.setSortOrder(col.sortOrder);
            opt.setFieldKey(col.fieldKey);
            opt.setIsCore(col.isCore);
            repository.save(opt);
        }
        return repository.findByTypeOrderBySortOrderAsc(TEMPLATE_COLUMN);
    }

    public synchronized void seedDefaultTemplateColumnsIfMissing() {
        List<AssetDropdownOption> existing = repository.findByType(TEMPLATE_COLUMN);

        // If empty or only contains legacy 'Assign to Employee', initialize canonical defaults
        boolean onlyLegacy = existing.size() == 1 && "Assign to Employee".equalsIgnoreCase(existing.get(0).getValue());
        if (existing.isEmpty() || onlyLegacy) {
            resetToDefaults();
            return;
        }

        // Clean up legacy 'Assign to Employee' if it was auto-seeded
        existing.stream()
            .filter(opt -> "Assign to Employee".equalsIgnoreCase(opt.getValue()))
            .findFirst()
            .ifPresent(repository::delete);

        // Backfill fieldKey and isCore for any legacy rows that don't have them yet
        for (AssetDropdownOption opt : existing) {
            boolean changed = false;
            if (opt.getFieldKey() == null || opt.getFieldKey().isBlank()) {
                String resolvedKey = resolveCanonicalFieldKey(opt.getValue());
                if (resolvedKey != null) {
                    opt.setFieldKey(resolvedKey);
                    opt.setIsCore(isCoreFieldKey(resolvedKey));
                    changed = true;
                }
            } else if (opt.getIsCore() == null) {
                opt.setIsCore(isCoreFieldKey(opt.getFieldKey()));
                changed = true;
            }
            if (changed) {
                repository.save(opt);
            }
        }

        // Deduplicate existing
        java.util.Set<String> seenExisting = new java.util.HashSet<>();
        java.util.List<AssetDropdownOption> dups = new java.util.ArrayList<>();
        for (AssetDropdownOption opt : existing) {
            String norm = opt.getValue() != null ? opt.getValue().trim().toLowerCase() : "";
            if (!norm.isEmpty() && !seenExisting.contains(norm)) {
                seenExisting.add(norm);
            } else if (!norm.isEmpty()) {
                dups.add(opt);
            }
        }
        if (!dups.isEmpty()) {
            repository.deleteAll(dups);
        }

        // Seed any missing core columns (check by fieldKey OR value so renamed columns are not duplicated)
        List<AssetDropdownOption> currentCols = repository.findByType(TEMPLATE_COLUMN);
        for (DefaultTemplateCol def : DEFAULT_TEMPLATE_COLUMNS) {
            boolean exists = currentCols.stream().anyMatch(opt ->
                (opt.getFieldKey() != null && opt.getFieldKey().equals(def.fieldKey))
                || (opt.getValue() != null && opt.getValue().trim().equalsIgnoreCase(def.value.trim()))
            );
            if (!exists) {
                AssetDropdownOption opt = new AssetDropdownOption(TEMPLATE_COLUMN, def.value, def.mandatory);
                opt.setSortOrder(def.sortOrder);
                opt.setFieldKey(def.fieldKey);
                opt.setIsCore(def.isCore);
                repository.save(opt);
            }
        }
    }

    public List<AssetDropdownOption> getOptionsByType(String type) {
        if (TEMPLATE_COLUMN.equalsIgnoreCase(type)) {
            List<AssetDropdownOption> list = repository.findByTypeOrderBySortOrderAsc(TEMPLATE_COLUMN);
            boolean onlyLegacy = list.size() == 1 && "Assign to Employee".equalsIgnoreCase(list.get(0).getValue());
            if (list.isEmpty() || onlyLegacy) {
                return resetToDefaults();
            }

            // Deduplicate items
            java.util.Set<String> seen = new java.util.HashSet<>();
            java.util.List<AssetDropdownOption> unique = new java.util.ArrayList<>();
            java.util.List<AssetDropdownOption> duplicates = new java.util.ArrayList<>();

            for (AssetDropdownOption opt : list) {
                String norm = opt.getValue() != null ? opt.getValue().trim().toLowerCase() : "";
                if (!norm.isEmpty() && !seen.contains(norm)) {
                    seen.add(norm);
                    unique.add(opt);
                } else if (!norm.isEmpty()) {
                    duplicates.add(opt);
                }
            }

            if (!duplicates.isEmpty()) {
                repository.deleteAll(duplicates);
                repository.flush();
            }

            return unique;
        }
        return repository.findByType(type);
    }

    public AssetDropdownOption addOption(String type, String value) {
        return addOption(type, value, false);
    }

    public AssetDropdownOption addOption(String type, String value, Boolean mandatory) {
        String cleanValue = value != null ? value.trim() : "";
        List<AssetDropdownOption> existing = repository.findByType(type);
        for (AssetDropdownOption opt : existing) {
            if (opt.getValue() != null && opt.getValue().trim().equalsIgnoreCase(cleanValue)) {
                return opt;
            }
        }
        AssetDropdownOption option = new AssetDropdownOption(type, cleanValue, mandatory);
        if (TEMPLATE_COLUMN.equalsIgnoreCase(type)) {
            String resolvedKey = resolveCanonicalFieldKey(cleanValue);
            if (resolvedKey != null) {
                option.setFieldKey(resolvedKey);
                option.setIsCore(isCoreFieldKey(resolvedKey));
            }
        }
        return repository.save(option);
    }


    public void deleteOption(Long id) {
        repository.findById(id).ifPresent(opt -> {
            if (Boolean.TRUE.equals(opt.getIsCore())) {
                throw new IllegalStateException("Core system columns cannot be deleted");
            }
            repository.delete(opt);
        });
    }

    public AssetDropdownOption updateOption(Long id, AssetDropdownOption option) {
        System.out.println("DEBUG: Updating option ID " + id + " with sortOrder: " + option.getSortOrder());
        AssetDropdownOption existing = repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Option not found with id: " + id));
        
        System.out.println("DEBUG: Before update - Existing sortOrder: " + existing.getSortOrder());
        
        // Check for duplicates if value is changing
        if (!existing.getValue().equals(option.getValue()) && 
            repository.existsByTypeAndValue(existing.getType(), option.getValue())) {
            throw new RuntimeException("Option already exists");
        }

        existing.setValue(option.getValue());
        existing.setSortOrder(option.getSortOrder());
        if ("SI_NO".equals(existing.getFieldKey())) {
            existing.setMandatory(false);
        } else {
            existing.setMandatory(option.getMandatory() != null ? option.getMandatory() : existing.getMandatory());
        }
        
        // Save show_in_inventory if provided, otherwise keep existing
        if (option.getShowInInventory() != null) {
            existing.setShowInInventory(option.getShowInInventory());
        }
        
        System.out.println("DEBUG: After update - New sortOrder: " + existing.getSortOrder());
        
        AssetDropdownOption saved = repository.save(existing);
        System.out.println("DEBUG: After save - Saved sortOrder: " + saved.getSortOrder());
        return saved;
    }
}
