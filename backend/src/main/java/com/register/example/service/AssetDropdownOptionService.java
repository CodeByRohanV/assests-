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
        public final String value;
        public final boolean mandatory;
        public final int sortOrder;

        public DefaultTemplateCol(String value, boolean mandatory, int sortOrder) {
            this.value = value;
            this.mandatory = mandatory;
            this.sortOrder = sortOrder;
        }
    }

    public static final List<DefaultTemplateCol> DEFAULT_TEMPLATE_COLUMNS = List.of(
        new DefaultTemplateCol("SI No", false, 1),
        new DefaultTemplateCol("Asset Category", true, 2),
        new DefaultTemplateCol("Asset Model", true, 3),
        new DefaultTemplateCol("Configuration", false, 4),
        new DefaultTemplateCol("Serial No", true, 5),
        new DefaultTemplateCol("Ownership", false, 6),
        new DefaultTemplateCol("Location", false, 7),
        new DefaultTemplateCol("Status", true, 8),
        new DefaultTemplateCol("EMP ID", false, 9),
        new DefaultTemplateCol("EMP Name", false, 10),
        new DefaultTemplateCol("Allocated Date", false, 11)
    );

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

        // Seed any missing core columns
        for (DefaultTemplateCol def : DEFAULT_TEMPLATE_COLUMNS) {
            boolean exists = repository.findByType(TEMPLATE_COLUMN).stream()
                .anyMatch(opt -> opt.getValue() != null && opt.getValue().trim().equalsIgnoreCase(def.value.trim()));
            if (!exists) {
                AssetDropdownOption opt = new AssetDropdownOption(TEMPLATE_COLUMN, def.value, def.mandatory);
                opt.setSortOrder(def.sortOrder);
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
        return repository.save(option);
    }


    public void deleteOption(Long id) {
        repository.findById(id).ifPresent(repository::delete);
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
        existing.setMandatory(option.getMandatory() != null ? option.getMandatory() : existing.getMandatory()); // Save mandatory
        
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
