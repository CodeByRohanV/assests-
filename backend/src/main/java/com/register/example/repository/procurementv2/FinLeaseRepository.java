package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinLease;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface FinLeaseRepository extends JpaRepository<FinLease, Long> {

    List<FinLease> findByTenantIdOrderByStartDateDesc(String tenantId);

    Page<FinLease> findByTenantIdOrderByIdAsc(String tenantId, Pageable pageable);

    Optional<FinLease> findByTenantIdAndLeaseNumber(String tenantId, String leaseNumber);

    Optional<FinLease> findByTenantIdAndId(String tenantId, Long id);

    long countByTenantIdAndStatus(String tenantId, String status);

    @Query("SELECT COUNT(l) FROM FinLease l WHERE l.tenantId = :tenantId AND l.endDate <= :cutoffDate AND l.status IN ('Active', 'Expiring')")
    long countEndingWithinDays(@Param("tenantId") String tenantId, @Param("cutoffDate") LocalDate cutoffDate);

    @Query("SELECT l FROM FinLease l WHERE l.tenantId = :tenantId AND (:search IS NULL OR LOWER(l.leaseNumber) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(l.assetSummary) LIKE LOWER(CONCAT('%', :search, '%')) OR LOWER(l.lessorName) LIKE LOWER(CONCAT('%', :search, '%'))) ORDER BY l.id ASC")
    Page<FinLease> searchLeases(@Param("tenantId") String tenantId, @Param("search") String search, Pageable pageable);
}
