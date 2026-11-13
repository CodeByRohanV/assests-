package com.register.example.config;

import com.register.example.entity.AssetCategorySchema;
import com.register.example.repository.AssetCategorySchemaRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
public class SchemaDataSeeder implements CommandLineRunner {

    private static final Logger logger = LoggerFactory.getLogger(SchemaDataSeeder.class);
    private final AssetCategorySchemaRepository repository;

    public SchemaDataSeeder(AssetCategorySchemaRepository repository) {
        this.repository = repository;
    }

    @Override
    public void run(String... args) throws Exception {
        seedLaptopSchema();
        seedMonitorSchema();
    }

    private void seedLaptopSchema() {
        if (repository.findByCategoryNameIgnoreCase("Laptops").isEmpty()) {
            AssetCategorySchema schema = new AssetCategorySchema();
            schema.setCategoryName("Laptops");

            List<Map<String, Object>> defs = new ArrayList<>();
            defs.add(createField("RAM", "text", "e.g., 16GB DDR4"));
            defs.add(createField("Processor", "text", "e.g., Intel Core i7-12700H"));
            defs.add(createField("Storage", "text", "e.g., 512GB NVMe SSD"));
            defs.add(createField("MAC Address", "text", "e.g., 00:1A:2B:3C:4D:5E"));

            schema.setSchemaDefinition(defs);
            repository.save(schema);
            logger.info("Seeded Laptops AssetCategorySchema.");
        }
    }

    private void seedMonitorSchema() {
        if (repository.findByCategoryNameIgnoreCase("Monitors").isEmpty()) {
            AssetCategorySchema schema = new AssetCategorySchema();
            schema.setCategoryName("Monitors");

            List<Map<String, Object>> defs = new ArrayList<>();
            defs.add(createField("Screen Size", "number", "e.g., 27 (in inches)"));
            defs.add(createField("Resolution", "text", "e.g., 3840x2160 (4K)"));
            defs.add(createField("Panel Type", "text", "e.g., IPS"));

            schema.setSchemaDefinition(defs);
            repository.save(schema);
            logger.info("Seeded Monitors AssetCategorySchema.");
        }
    }

    private Map<String, Object> createField(String name, String type, String placeholder) {
        Map<String, Object> map = new HashMap<>();
        map.put("name", name);
        map.put("type", type);
        map.put("placeholder", placeholder);
        return map;
    }
}
