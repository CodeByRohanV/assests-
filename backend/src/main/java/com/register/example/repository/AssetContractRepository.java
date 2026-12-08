package com.register.example.repository;

import com.register.example.entity.AssetContract;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.time.LocalDate;
import java.util.List;

@Repository
public interface AssetContractRepository extends JpaRepository<AssetContract, Long> {
    List<AssetContract> findByPurchaseOrderId(Long purchaseOrderId);

    List<AssetContract> findByTenantId(String tenantId);

    @Query("SELECT COUNT(c) FROM AssetContract c WHERE c.status = 'ACTIVE' AND ((c.endDate BETWEEN :startDate AND :endDate) OR (c.renewalDate BETWEEN :startDate AND :endDate))")
    long countUpcomingRenewals(@Param("startDate") LocalDate startDate, @Param("endDate") LocalDate endDate);

    @Query("SELECT COUNT(c) FROM AssetContract c WHERE c.tenantId = :tenantId AND c.status = 'ACTIVE' AND ((c.endDate BETWEEN :startDate AND :endDate) OR (c.renewalDate BETWEEN :startDate AND :endDate))")
    long countUpcomingRenewalsByTenantId(@Param("tenantId") String tenantId, @Param("startDate") LocalDate startDate, @Param("endDate") LocalDate endDate);
}
