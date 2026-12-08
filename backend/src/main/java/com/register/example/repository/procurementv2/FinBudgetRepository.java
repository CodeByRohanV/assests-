package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinBudget;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinBudgetRepository extends JpaRepository<FinBudget, Long> {
    List<FinBudget> findByTenantIdAndFinancialYearOrderByCostCentreIdAscQuarterAsc(String tenantId, String financialYear);
    List<FinBudget> findByTenantIdOrderByFinancialYearDescCostCentreIdAsc(String tenantId);
    Optional<FinBudget> findByIdAndTenantId(Long id, String tenantId);
    Optional<FinBudget> findByTenantIdAndCostCentreIdAndFinancialYearAndQuarter(String tenantId, Long costCentreId, String financialYear, Integer quarter);
}
