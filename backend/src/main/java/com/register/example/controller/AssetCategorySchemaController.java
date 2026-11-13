package com.register.example.controller;

import com.register.example.entity.AssetCategorySchema;
import com.register.example.service.AssetCategorySchemaService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/schemas")
public class AssetCategorySchemaController {

    @Autowired
    private AssetCategorySchemaService service;

    @GetMapping
    public ResponseEntity<java.util.List<AssetCategorySchema>> getAllSchemas() {
        return ResponseEntity.ok(service.getAllSchemas());
    }

    @GetMapping("/category/{categoryName}")
    public ResponseEntity<Object> getSchemaByCategory(@PathVariable String categoryName) {
        try {
            return service.getSchemaByCategoryName(categoryName)
                    .<ResponseEntity<Object>>map(ResponseEntity::ok)
                    .orElseGet(() -> ResponseEntity.ok(java.util.Collections.emptyMap()));
        } catch (Exception e) {
            // Failsafe: return empty if any DB error occurs
            return ResponseEntity.ok(java.util.Collections.emptyMap());
        }
    }

    @PostMapping
    public ResponseEntity<AssetCategorySchema> saveSchema(@RequestBody AssetCategorySchema schema) {
        AssetCategorySchema saved = service.saveSchema(schema);
        return ResponseEntity.ok(saved);
    }
}
