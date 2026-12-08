package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinApprovalRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinApprovalRequestRepository extends JpaRepository<FinApprovalRequest, Long> {
    Optional<FinApprovalRequest> findByIdAndTenantId(Long id, String tenantId);
    Optional<FinApprovalRequest> findTopByTenantIdAndDocumentTypeAndDocumentIdOrderByIdDesc(String tenantId, String documentType, Long documentId);
    List<FinApprovalRequest> findByTenantIdAndStatusOrderBySubmittedAtDesc(String tenantId, String status);
    List<FinApprovalRequest> findByTenantIdOrderBySubmittedAtDesc(String tenantId);
}
