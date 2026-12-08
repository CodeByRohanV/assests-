package com.register.example.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.register.example.entity.AssetMaster;

import java.util.List;
import java.util.Optional;

@Repository
public interface AssetMasterRepository extends JpaRepository<AssetMaster, Long>, JpaSpecificationExecutor<AssetMaster> {
       @Query("SELECT DISTINCT a FROM AssetMaster a " +
                     "LEFT JOIN FETCH a.dynamicValues " +
                     "LEFT JOIN FETCH a.category " +
                     "LEFT JOIN FETCH a.subCategory " +
                     "LEFT JOIN FETCH a.assignedToEmployee " +
                     "WHERE a.active = true ORDER BY a.createdAt DESC")
       List<AssetMaster> findByActiveTrue();

       @Query("SELECT DISTINCT a FROM AssetMaster a " +
                     "LEFT JOIN FETCH a.dynamicValues " +
                     "LEFT JOIN FETCH a.category " +
                     "LEFT JOIN FETCH a.subCategory " +
                     "WHERE a.assignedToEmployee.employeeId = :employeeId AND a.active = true ORDER BY a.createdAt DESC")
       List<AssetMaster> findByAssignedToEmployee_EmployeeIdAndActiveTrue(@Param("employeeId") String employeeId);

       @Query("SELECT DISTINCT a FROM AssetMaster a " +
                     "LEFT JOIN FETCH a.dynamicValues " +
                     "LEFT JOIN FETCH a.category " +
                     "LEFT JOIN FETCH a.subCategory " +
                     "WHERE a.assignedToEmployee.employeeId IN :employeeIds AND a.active = true ORDER BY a.createdAt DESC")
       List<AssetMaster> findByAssignedToEmployee_EmployeeIdInAndActiveTrue(
                     @Param("employeeIds") List<String> employeeIds);

       Optional<AssetMaster> findTopByOrderByIdDesc();

       @Query("SELECT a.assetId FROM AssetMaster a WHERE a.assetId LIKE 'AST-%'")
       List<String> findAllAssetIdsStartingWithAST();

       Optional<AssetMaster> findByAssetId(String assetId);

       Optional<AssetMaster> findByAssetTag(String assetTag);

       Optional<AssetMaster> findBySerialNumber(String serialNumber);

       @Query("SELECT DISTINCT a FROM AssetMaster a " +
                     "LEFT JOIN FETCH a.dynamicValues " +
                     "LEFT JOIN FETCH a.category " +
                     "LEFT JOIN FETCH a.subCategory " +
                     "LEFT JOIN FETCH a.assignedToEmployee " +
                     "WHERE a.serialNumber = :serialNumber AND a.active = true")
       List<AssetMaster> findBySerialNumberAndActiveTrue(@Param("serialNumber") String serialNumber);

       @Query("SELECT DISTINCT a FROM AssetMaster a " +
                     "LEFT JOIN FETCH a.dynamicValues " +
                     "LEFT JOIN FETCH a.category " +
                     "LEFT JOIN FETCH a.subCategory " +
                     "LEFT JOIN FETCH a.assignedToEmployee " +
                     "WHERE a.assetTag = :assetTag AND a.active = true")
       List<AssetMaster> findByAssetTagAndActiveTrue(@Param("assetTag") String assetTag);

       boolean existsByAssetTagAndActiveTrue(String assetTag);

       boolean existsBySerialNumberAndActiveTrue(String serialNumber);

       // Uniqueness checks (only active assets)
       @Query("SELECT CASE WHEN COUNT(a) > 0 THEN true ELSE false END FROM AssetMaster a WHERE a.assetTag = :assetTag AND a.active = true")
       boolean existsByAssetTag(@Param("assetTag") String assetTag);

       @Query("SELECT CASE WHEN COUNT(a) > 0 THEN true ELSE false END FROM AssetMaster a WHERE a.serialNumber = :serialNumber AND a.active = true")
       boolean existsBySerialNumber(@Param("serialNumber") String serialNumber);

       long countByActiveTrue();

       long countByStatusAndActiveTrue(String status);

       List<AssetMaster> findByStatusInAndActiveTrue(List<String> statuses);

       @Query("SELECT a.status, COUNT(a) FROM AssetMaster a WHERE a.active = true GROUP BY a.status")
       List<Object[]> countByStatusAndActiveTrueGrouped();

       boolean existsByCategory(com.register.example.entity.AssetCategory category);

       boolean existsBySubCategory(com.register.example.entity.AssetCategory subCategory);

       @Query("SELECT a FROM AssetMaster a WHERE a.category.id = :categoryId")
       List<AssetMaster> findByCategory(@Param("categoryId") Long categoryId);

       @Query("SELECT a FROM AssetMaster a WHERE a.subCategory.id = :subCategoryId")
       List<AssetMaster> findBySubCategory(@Param("subCategoryId") Long subCategoryId);

       @Query("SELECT DISTINCT a.status FROM AssetMaster a")
       List<String> findDistinctStatus();

       @Query("SELECT DISTINCT a.conditionAtStock FROM AssetMaster a")
       List<String> findDistinctConditionAtStock();

       @Query("SELECT a FROM AssetMaster a WHERE a.category.id = :categoryId AND a.active = true AND KEY(a.dynamicValues) = :fieldName AND VALUE(a.dynamicValues) = :fieldValue")
       List<AssetMaster> findByCategoryAndDynamicFieldValue(@Param("categoryId") Long categoryId,
                     @Param("fieldName") String fieldName, @Param("fieldValue") String fieldValue);

       // Tenant-scoped queries — preferred for multi-tenant use
       @Query("SELECT DISTINCT a FROM AssetMaster a " +
                     "LEFT JOIN FETCH a.dynamicValues " +
                     "LEFT JOIN FETCH a.category " +
                     "LEFT JOIN FETCH a.subCategory " +
                     "LEFT JOIN FETCH a.assignedToEmployee " +
                     "WHERE a.active = true AND a.tenantId = :tenantId ORDER BY a.createdAt DESC")
       List<AssetMaster> findByActiveTrueAndTenantId(@Param("tenantId") String tenantId);

    List<AssetMaster> findByActiveFalseAndTenantId(@Param("tenantId") String tenantId);

       @Query("SELECT DISTINCT a FROM AssetMaster a " +
                     "LEFT JOIN FETCH a.dynamicValues " +
                     "LEFT JOIN FETCH a.category " +
                     "LEFT JOIN FETCH a.subCategory " +
                     "LEFT JOIN FETCH a.assignedToEmployee " +
                     "WHERE a.tenantId = :tenantId " +
                     "AND (a.lifecycleState = com.register.example.entity.AssetLifecycleState.DISPOSED OR UPPER(a.status) = 'DISPOSED') "
                     +
                     "ORDER BY a.createdAt DESC")
       List<AssetMaster> findDisposedAssetsByTenantId(@Param("tenantId") String tenantId);

       @Query("SELECT DISTINCT a FROM AssetMaster a " +
                     "LEFT JOIN FETCH a.dynamicValues " +
                     "LEFT JOIN FETCH a.category " +
                     "LEFT JOIN FETCH a.subCategory " +
                     "WHERE a.assignedToEmployee.employeeId = :employeeId AND a.active = true AND a.tenantId = :tenantId ORDER BY a.createdAt DESC")
       List<AssetMaster> findByAssignedToEmployee_EmployeeIdAndActiveTrueAndTenantId(
                     @Param("employeeId") String employeeId, @Param("tenantId") String tenantId);

       @Query("SELECT DISTINCT a FROM AssetMaster a " +
                     "LEFT JOIN FETCH a.dynamicValues " +
                     "LEFT JOIN FETCH a.category " +
                     "LEFT JOIN FETCH a.subCategory " +
                     "WHERE a.assignedToEmployee.employeeId IN :employeeIds AND a.active = true AND a.tenantId = :tenantId ORDER BY a.createdAt DESC")
       List<AssetMaster> findByAssignedToEmployee_EmployeeIdInAndActiveTrueAndTenantId(
                     @Param("employeeIds") List<String> employeeIds, @Param("tenantId") String tenantId);

       Optional<AssetMaster> findByIdAndTenantId(Long id, String tenantId);

       @Query("SELECT DISTINCT a FROM AssetMaster a " +
                     "LEFT JOIN FETCH a.dynamicValues " +
                     "LEFT JOIN FETCH a.category " +
                     "LEFT JOIN FETCH a.subCategory " +
                     "LEFT JOIN FETCH a.assignedToEmployee " +
                     "WHERE a.serialNumber = :serialNumber AND a.active = true AND a.tenantId = :tenantId")
       List<AssetMaster> findBySerialNumberAndActiveTrueAndTenantId(@Param("serialNumber") String serialNumber,
                     @Param("tenantId") String tenantId);

       @Query("SELECT DISTINCT a FROM AssetMaster a " +
                     "LEFT JOIN FETCH a.dynamicValues " +
                     "LEFT JOIN FETCH a.category " +
                     "LEFT JOIN FETCH a.subCategory " +
                     "LEFT JOIN FETCH a.assignedToEmployee " +
                     "WHERE a.assetTag = :assetTag AND a.active = true AND a.tenantId = :tenantId")
       List<AssetMaster> findByAssetTagAndActiveTrueAndTenantId(@Param("assetTag") String assetTag,
                     @Param("tenantId") String tenantId);

       @Query("SELECT CASE WHEN COUNT(a) > 0 THEN true ELSE false END FROM AssetMaster a WHERE a.assetTag = :assetTag AND a.active = true AND a.tenantId = :tenantId")
       boolean existsByAssetTagAndActiveTrueAndTenantId(@Param("assetTag") String assetTag,
                     @Param("tenantId") String tenantId);

       @Query("SELECT CASE WHEN COUNT(a) > 0 THEN true ELSE false END FROM AssetMaster a WHERE a.serialNumber = :serialNumber AND a.active = true AND a.tenantId = :tenantId")
       boolean existsBySerialNumberAndActiveTrueAndTenantId(@Param("serialNumber") String serialNumber,
                     @Param("tenantId") String tenantId);

       @Query("SELECT a.assetId FROM AssetMaster a WHERE a.assetId LIKE 'AST-%' AND a.tenantId = :tenantId")
       List<String> findAllAssetIdsStartingWithASTAndTenantId(@Param("tenantId") String tenantId);

       Optional<AssetMaster> findTopByTenantIdOrderByIdDesc(String tenantId);

       @Query("SELECT " +
                     "COALESCE(SUM(CASE WHEN a.warrantyEndDate < :today THEN 1L ELSE 0L END), 0L), " +
                     "COALESCE(SUM(CASE WHEN a.warrantyEndDate >= :today AND a.warrantyEndDate <= :plus30 THEN 1L ELSE 0L END), 0L), "
                     +
                     "COALESCE(SUM(CASE WHEN a.warrantyEndDate >= :plus31 AND a.warrantyEndDate <= :plus60 THEN 1L ELSE 0L END), 0L), "
                     +
                     "COALESCE(SUM(CASE WHEN a.warrantyEndDate >= :plus61 AND a.warrantyEndDate <= :plus90 THEN 1L ELSE 0L END), 0L), "
                     +
                     "COALESCE(SUM(CASE WHEN a.warrantyEndDate IS NULL THEN 1L ELSE 0L END), 0L) " +
                     "FROM AssetMaster a " +
                     "WHERE a.active = true AND a.tenantId = :tenantId " +
                     "AND (a.lifecycleState IS NULL OR a.lifecycleState NOT IN (com.register.example.entity.AssetLifecycleState.DISPOSED, com.register.example.entity.AssetLifecycleState.ARCHIVED)) "
                     +
                     "AND (a.status IS NULL OR UPPER(a.status) NOT IN ('DISPOSED', 'RETIRED', 'ARCHIVED'))")
       List<Object[]> aggregateWarrantyCountsByTenantId(
                     @Param("tenantId") String tenantId,
                     @Param("today") java.time.LocalDate today,
                     @Param("plus30") java.time.LocalDate plus30,
                     @Param("plus31") java.time.LocalDate plus31,
                     @Param("plus60") java.time.LocalDate plus60,
                     @Param("plus61") java.time.LocalDate plus61,
                     @Param("plus90") java.time.LocalDate plus90);
}
