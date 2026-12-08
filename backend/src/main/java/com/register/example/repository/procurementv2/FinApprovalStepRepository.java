package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinApprovalStep;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface FinApprovalStepRepository extends JpaRepository<FinApprovalStep, Long> {
    List<FinApprovalStep> findByTenantIdAndApprovalRequestIdOrderByStepOrderAsc(String tenantId, Long approvalRequestId);
    Optional<FinApprovalStep> findByIdAndTenantId(Long id, String tenantId);
    List<FinApprovalStep> findByTenantIdAndStatusOrderByDueAtAsc(String tenantId, String status);
    List<FinApprovalStep> findByStatusAndDueAtBeforeAndEscalatedAtIsNull(String status, LocalDateTime now);
    List<FinApprovalStep> findByStatusAndDueAtBetweenAndRemindedAtIsNull(String status, LocalDateTime start, LocalDateTime end);
}
