package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinDisposalLine;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FinDisposalLineRepository extends JpaRepository<FinDisposalLine, Long> {
    List<FinDisposalLine> findByDisposalIdAndTenantId(Long disposalId, String tenantId);
    List<FinDisposalLine> findByTenantIdAndAssetId(String tenantId, Long assetId);
}
