package com.register.example.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import com.register.example.entity.AssetCategory;

import java.util.List;
import java.util.Optional;

@Repository
public interface AssetCategoryRepository extends JpaRepository<AssetCategory, Long> {
    List<AssetCategory> findByDeletedAtIsNullOrderBySortOrderAscIdAsc();

    List<AssetCategory> findByParentCategoryIsNullAndDeletedAtIsNullOrderBySortOrderAscIdAsc();

    List<AssetCategory> findByParentCategoryIsNull();

    List<AssetCategory> findByParentCategory(AssetCategory parentCategory);

    List<AssetCategory> findByParentCategoryAndDeletedAtIsNullOrderBySortOrderAscIdAsc(AssetCategory parentCategory);

    boolean existsByName(String name);

    boolean existsByNameAndDeletedAtIsNull(String name);

    boolean existsByCodeAndDeletedAtIsNull(String code);

    Optional<AssetCategory> findByIdAndDeletedAtIsNull(Long id);

    Optional<AssetCategory> findByNameIgnoreCaseAndDeletedAtIsNull(String name);

    long countByTenantIdAndDeletedAtIsNull(String tenantId);

    List<AssetCategory> findByTenantIdAndDeletedAtIsNullOrderBySortOrderAscIdAsc(String tenantId);

    List<AssetCategory> findByTenantIdAndParentCategoryIsNullAndDeletedAtIsNullOrderBySortOrderAscIdAsc(String tenantId);

    boolean existsByTenantIdAndNameIgnoreCaseAndDeletedAtIsNull(String tenantId, String name);

    Optional<AssetCategory> findByTenantIdAndNameIgnoreCaseAndDeletedAtIsNull(String tenantId, String name);

    List<AssetCategory> findByTenantIdIsNullAndDeletedAtIsNull();
}
