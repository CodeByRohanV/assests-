package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinDepreciationEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Repository
public interface FinDepreciationEntryRepository extends JpaRepository<FinDepreciationEntry, Long> {
    List<FinDepreciationEntry> findByTenantIdAndRunId(String tenantId, Long runId);

    @Query("SELECT e FROM FinDepreciationEntry e WHERE e.tenantId = :tenantId AND e.assetId = :assetId AND e.isReversed = false ORDER BY e.periodYear DESC, e.periodMonth DESC")
    List<FinDepreciationEntry> findLatestEntriesForAsset(@Param("tenantId") String tenantId, @Param("assetId") Long assetId);

    @Query("SELECT COALESCE(SUM(e.depreciationAmount), 0) FROM FinDepreciationEntry e WHERE e.tenantId = :tenantId AND e.isReversed = false AND e.periodYear = :year")
    BigDecimal sumDepreciationForYear(@Param("tenantId") String tenantId, @Param("year") Integer year);
}
