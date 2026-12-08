package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinDepreciationRun;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinDepreciationRunRepository extends JpaRepository<FinDepreciationRun, Long> {
    List<FinDepreciationRun> findByTenantIdOrderByPeriodYearDescPeriodMonthDesc(String tenantId);
    Optional<FinDepreciationRun> findByTenantIdAndRunNumber(String tenantId, String runNumber);
    Optional<FinDepreciationRun> findByTenantIdAndLegalEntityIdAndPeriodYearAndPeriodMonthAndStatusNot(
            String tenantId, Long legalEntityId, Integer periodYear, Integer periodMonth, String excludedStatus);
}
