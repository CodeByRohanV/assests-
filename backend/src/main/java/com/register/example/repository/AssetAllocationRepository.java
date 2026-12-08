package com.register.example.repository;

import com.register.example.entity.AssetAllocation;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.Employee;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface AssetAllocationRepository extends JpaRepository<AssetAllocation, Long> {
    List<AssetAllocation> findByEmployeeAndActiveTrue(Employee employee);

    List<AssetAllocation> findByAssetAndActiveTrue(AssetMaster asset);
    List<AssetAllocation> findByAssetOrderByCreatedAtDesc(AssetMaster asset);
    Optional<AssetAllocation> findByAllocationId(String allocationId);
    Optional<AssetAllocation> findTopByAllocationIdStartingWithOrderByIdDesc(String prefix);
    AssetAllocation findTopByOrderByIdDesc();

    @Query("SELECT DISTINCT a FROM AssetAllocation a JOIN FETCH a.asset s JOIN FETCH a.employee e LEFT JOIN FETCH s.category c LEFT JOIN FETCH s.subCategory sc ORDER BY a.id DESC")
    List<AssetAllocation> findAllWithDetails();
    
    @Query(value = "SELECT DISTINCT a FROM AssetAllocation a JOIN FETCH a.asset s JOIN FETCH a.employee e LEFT JOIN FETCH s.category c LEFT JOIN FETCH s.subCategory sc",
           countQuery = "SELECT COUNT(DISTINCT a) FROM AssetAllocation a")
    Page<AssetAllocation> findAllWithDetailsPaginated(Pageable pageable);
    

    @Query(value = "SELECT DISTINCT a FROM AssetAllocation a JOIN FETCH a.asset s JOIN FETCH a.employee e LEFT JOIN FETCH s.category c LEFT JOIN FETCH s.subCategory sc WHERE " +
           "a.allocationId LIKE %:search% OR " +
           "s.assetTag LIKE %:search% OR " +
           "e.employeeId LIKE %:search% OR " +
           "e.firstName LIKE %:search% OR " +
           "e.lastName LIKE %:search% OR " +
           "a.conditionAtIssue LIKE %:search% OR " +
           "a.conditionAtReturn LIKE %:search% OR " +
           "a.accessoriesIssued LIKE %:search% OR " +
           "a.damageNotes LIKE %:search%",
           countQuery = "SELECT COUNT(DISTINCT a) FROM AssetAllocation a JOIN a.asset s JOIN a.employee e WHERE " +
           "a.allocationId LIKE %:search% OR " +
           "s.assetTag LIKE %:search% OR " +
           "e.employeeId LIKE %:search% OR " +
           "e.firstName LIKE %:search% OR " +
           "e.lastName LIKE %:search% OR " +
           "a.conditionAtIssue LIKE %:search% OR " +
           "a.conditionAtReturn LIKE %:search% OR " +
           "a.accessoriesIssued LIKE %:search% OR " +
           "a.damageNotes LIKE %:search%")
    Page<AssetAllocation> searchAllocations(@Param("search") String search, Pageable pageable);

    @Query(value = "SELECT DISTINCT a FROM AssetAllocation a JOIN FETCH a.asset s JOIN FETCH a.employee e LEFT JOIN FETCH s.category c LEFT JOIN FETCH s.subCategory sc WHERE s.tenantId = :tenantId",
           countQuery = "SELECT COUNT(DISTINCT a) FROM AssetAllocation a JOIN a.asset s WHERE s.tenantId = :tenantId")
    Page<AssetAllocation> findAllWithDetailsPaginatedAndTenantId(@Param("tenantId") String tenantId, Pageable pageable);
    

    @Query(value = "SELECT DISTINCT a FROM AssetAllocation a JOIN FETCH a.asset s JOIN FETCH a.employee e LEFT JOIN FETCH s.category c LEFT JOIN FETCH s.subCategory sc WHERE " +
           "s.tenantId = :tenantId AND (" +
           "a.allocationId LIKE %:search% OR " +
           "s.assetTag LIKE %:search% OR " +
           "e.employeeId LIKE %:search% OR " +
           "e.firstName LIKE %:search% OR " +
           "e.lastName LIKE %:search% OR " +
           "a.conditionAtIssue LIKE %:search% OR " +
           "a.conditionAtReturn LIKE %:search% OR " +
           "a.accessoriesIssued LIKE %:search% OR " +
           "a.damageNotes LIKE %:search%)",
           countQuery = "SELECT COUNT(DISTINCT a) FROM AssetAllocation a JOIN a.asset s JOIN a.employee e WHERE " +
           "s.tenantId = :tenantId AND (" +
           "a.allocationId LIKE %:search% OR " +
           "s.assetTag LIKE %:search% OR " +
           "e.employeeId LIKE %:search% OR " +
           "e.firstName LIKE %:search% OR " +
           "e.lastName LIKE %:search% OR " +
           "a.conditionAtIssue LIKE %:search% OR " +
           "a.conditionAtReturn LIKE %:search% OR " +
           "a.accessoriesIssued LIKE %:search% OR " +
           "a.damageNotes LIKE %:search%)")
    Page<AssetAllocation> searchAllocationsAndTenantId(@Param("search") String search, @Param("tenantId") String tenantId, Pageable pageable);

    
    @Query("SELECT a FROM AssetAllocation a WHERE a.returnDate IS NULL AND a.expectedReturnDate BETWEEN :start AND :end")
    List<AssetAllocation> findByReturnDateIsNullAndExpectedReturnDateBetween(@Param("start") java.time.LocalDate start, @Param("end") java.time.LocalDate end);

    @Query("SELECT a.asset.id, MAX(a.returnDate) FROM AssetAllocation a WHERE a.asset.id IN :assetIds AND a.returnDate IS NOT NULL GROUP BY a.asset.id")
    List<Object[]> findMaxReturnDateByAssetIds(@Param("assetIds") List<Long> assetIds);
}
