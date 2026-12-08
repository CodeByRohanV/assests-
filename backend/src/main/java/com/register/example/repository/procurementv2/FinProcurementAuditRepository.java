package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinProcurementAudit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FinProcurementAuditRepository extends JpaRepository<FinProcurementAudit, Long> {
    List<FinProcurementAudit> findByTenantIdAndDocumentTypeAndDocumentIdOrderByCreatedAtDesc(String tenantId, String documentType, Long documentId);
    Page<FinProcurementAudit> findByTenantIdOrderByCreatedAtDesc(String tenantId, Pageable pageable);
}
