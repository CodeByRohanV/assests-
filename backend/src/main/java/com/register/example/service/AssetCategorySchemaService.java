package com.register.example.service;

import com.register.example.entity.AssetCategorySchema;
import com.register.example.repository.AssetCategorySchemaRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
public class AssetCategorySchemaService {

    @Autowired
    private AssetCategorySchemaRepository repository;

    @Transactional(readOnly = true)
    public java.util.List<AssetCategorySchema> getAllSchemas() {
        return repository.findAll();
    }

    @Transactional(readOnly = true)
    public Optional<AssetCategorySchema> getSchemaByCategoryName(String categoryName) {
        return repository.findByCategoryNameIgnoreCase(categoryName);
    }

    @Transactional
    public AssetCategorySchema saveSchema(AssetCategorySchema schema) {
        Optional<AssetCategorySchema> existing = repository.findByCategoryNameIgnoreCase(schema.getCategoryName());
        if (existing.isPresent()) {
            AssetCategorySchema updated = existing.get();
            updated.setSchemaDefinition(schema.getSchemaDefinition());
            return repository.save(updated);
        }
        return repository.save(schema);
    }
}
