package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinCostCentre;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinCostCentreRepository extends JpaRepository<FinCostCentre, Long> {
    List<FinCostCentre> findByTenantIdOrderByCodeAsc(String tenantId);
    Optional<FinCostCentre> findByIdAndTenantId(Long id, String tenantId);
    Optional<FinCostCentre> findByTenantIdAndCode(String tenantId, String code);
}
