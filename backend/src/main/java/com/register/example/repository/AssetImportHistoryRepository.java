package com.register.example.repository;

import com.register.example.entity.AssetImportHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AssetImportHistoryRepository extends JpaRepository<AssetImportHistory, Long> {

    List<AssetImportHistory> findAllByOrderByImportedAtDesc();

    List<AssetImportHistory> findByTenantIdOrderByImportedAtDesc(String tenantId);

    Optional<AssetImportHistory> findByIdAndTenantId(Long id, String tenantId);

    Optional<AssetImportHistory> findByBatchId(String batchId);

    long countByTenantId(String tenantId);
}
