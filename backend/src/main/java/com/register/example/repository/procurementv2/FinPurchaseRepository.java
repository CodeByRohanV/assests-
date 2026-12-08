package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinPurchase;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface FinPurchaseRepository extends JpaRepository<FinPurchase, Long> {

    Optional<FinPurchase> findByTenantIdAndId(String tenantId, Long id);

    Optional<FinPurchase> findByTenantIdAndPoNumber(String tenantId, String poNumber);

    boolean existsByTenantIdAndPoNumber(String tenantId, String poNumber);

    @Query("SELECT p FROM FinPurchase p LEFT JOIN p.supplier s " +
            "WHERE p.tenantId = :tenantId " +
            "AND (:statusList IS NULL OR p.status IN :statusList) " +
            "AND (:supplierId IS NULL OR (s IS NOT NULL AND s.id = :supplierId)) " +
            "AND (:search IS NULL OR :search = '' OR " +
            "     LOWER(p.poNumber) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
            "     LOWER(p.requesterName) LIKE LOWER(CONCAT('%', :search, '%')) OR " +
            "     (s IS NOT NULL AND (LOWER(s.vendorName) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(s.legalName) LIKE LOWER(CONCAT('%', :search, '%')))) OR " +
            "     EXISTS (SELECT l FROM FinPurchaseLine l WHERE l.purchase = p AND LOWER(l.itemName) LIKE LOWER(CONCAT('%', :search, '%')))) " +
            "AND (:categoryId IS NULL OR " +
            "     EXISTS (SELECT l2 FROM FinPurchaseLine l2 WHERE l2.purchase = p AND l2.categoryId = :categoryId))")
    Page<FinPurchase> searchPurchases(
            @Param("tenantId") String tenantId,
            @Param("search") String search,
            @Param("supplierId") Long supplierId,
            @Param("categoryId") Long categoryId,
            @Param("statusList") Collection<String> statusList,
            Pageable pageable);

    @Query("SELECT COUNT(p) FROM FinPurchase p WHERE p.tenantId = :tenantId AND p.status IN :statuses")
    long countByTenantIdAndStatusIn(@Param("tenantId") String tenantId, @Param("statuses") Collection<String> statuses);

    @Query("SELECT COALESCE(SUM(p.totalAmount), 0) FROM FinPurchase p WHERE p.tenantId = :tenantId AND p.status IN :statuses")
    BigDecimal sumTotalAmountByTenantIdAndStatusIn(@Param("tenantId") String tenantId, @Param("statuses") Collection<String> statuses);

    @Query("SELECT COUNT(p) FROM FinPurchase p WHERE p.tenantId = :tenantId AND p.status = :status")
    long countByTenantIdAndStatus(@Param("tenantId") String tenantId, @Param("status") String status);

    @Query("SELECT COALESCE(SUM(p.totalAmount), 0) FROM FinPurchase p WHERE p.tenantId = :tenantId " +
            "AND p.requestDate >= :startDate AND p.requestDate <= :endDate " +
            "AND p.status NOT IN ('DRAFT', 'REJECTED', 'CANCELLED')")
    BigDecimal sumSpendInDateRange(
            @Param("tenantId") String tenantId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate);

    @Query("SELECT COUNT(DISTINCT p) FROM FinPurchase p JOIN p.lines l WHERE p.tenantId = :tenantId " +
            "AND p.status IN ('RECEIVED', 'PARTIALLY_RECEIVED', 'APPROVED', 'ORDERED', 'IN_PROGRESS') " +
            "AND (l.quantityReceived > l.quantityCapitalised AND l.isConsumable = false)")
    long countPurchasesWithLinesToCapitalise(@Param("tenantId") String tenantId);

    List<FinPurchase> findTop10ByTenantIdOrderByCreatedAtDesc(String tenantId);
}
