package com.register.example.repository;

import com.register.example.entity.AssetMaintenance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AssetMaintenanceRepository extends JpaRepository<AssetMaintenance, Long> {
    List<AssetMaintenance> findByAssetIdOrderByIdDesc(Long assetId);
    List<AssetMaintenance> findByTenantIdOrderByIdDesc(String tenantId);
    boolean existsByAssetIdAndScheduledDate(Long assetId, java.time.LocalDate scheduledDate);
    List<AssetMaintenance> findByAssetIdAndStatusIn(Long assetId, List<String> statuses);
}
