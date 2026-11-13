package com.register.example.repository;

import com.register.example.entity.AssetCategorySchema;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AssetCategorySchemaRepository extends JpaRepository<AssetCategorySchema, Long> {
    Optional<AssetCategorySchema> findByCategoryNameIgnoreCase(String categoryName);
}
