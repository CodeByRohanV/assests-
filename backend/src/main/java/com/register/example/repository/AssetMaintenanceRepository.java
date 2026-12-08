package com.register.example.repository;

import com.register.example.entity.AssetMaintenance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface AssetMaintenanceRepository extends JpaRepository<AssetMaintenance, Long> {
    List<AssetMaintenance> findByAssetIdOrderByIdDesc(Long assetId);

    List<AssetMaintenance> findByTenantIdOrderByIdDesc(String tenantId);

    boolean existsByAssetIdAndScheduledDate(Long assetId, LocalDate scheduledDate);

    List<AssetMaintenance> findByAssetIdAndStatusIn(Long assetId, List<String> statuses);

    Optional<AssetMaintenance> findByMaintenanceId(String maintenanceId);

    boolean existsByMaintenanceId(String maintenanceId);

    boolean existsByMaintenancePlanIdAndScheduledDate(Long maintenancePlanId, LocalDate scheduledDate);

    long countByTenantIdAndStatus(String tenantId, String status);
}
