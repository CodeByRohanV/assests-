package com.register.example.repository;

import com.register.example.entity.AssetAcceptanceRecord;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface AssetAcceptanceRecordRepository extends JpaRepository<AssetAcceptanceRecord, Long> {

    Optional<AssetAcceptanceRecord> findByAllocationId(Long allocationId);

    List<AssetAcceptanceRecord> findByAllocationIdIn(Collection<Long> allocationIds);

    Page<AssetAcceptanceRecord> findByTenantIdIgnoreCaseOrderByAcceptedAtDesc(String tenantId, Pageable pageable);
}
