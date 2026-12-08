package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinApprovalRule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinApprovalRuleRepository extends JpaRepository<FinApprovalRule, Long> {
    List<FinApprovalRule> findByTenantIdAndDocumentTypeAndActiveTrueOrderByStepOrderAsc(String tenantId, String documentType);
    List<FinApprovalRule> findByTenantIdOrderByDocumentTypeAscStepOrderAsc(String tenantId);
    Optional<FinApprovalRule> findByIdAndTenantId(Long id, String tenantId);
}
