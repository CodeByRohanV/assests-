package com.register.example.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.register.example.entity.AssetAuditLog;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface AssetAuditLogRepository extends JpaRepository<AssetAuditLog, Long> {
    List<AssetAuditLog> findByAssetIdOrderByTimestampDesc(Long assetId);

    List<AssetAuditLog> findTop5ByOrderByTimestampDesc();

    @Query("SELECT a FROM AssetAuditLog a WHERE a.timestamp < :cutoffDate")
    List<AssetAuditLog> findByTimestampBefore(@Param("cutoffDate") java.time.LocalDateTime cutoffDate);

    @Query("SELECT l.assetId, MAX(l.timestamp) FROM AssetAuditLog l WHERE l.assetId IN :assetIds AND UPPER(l.actionType) IN ('RETURN', 'STATUS_CHANGE') GROUP BY l.assetId")
    List<Object[]> findMaxStatusChangeTimestampByAssetIds(@Param("assetIds") List<Long> assetIds);
}
