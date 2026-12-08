package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinApprovalHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FinApprovalHistoryRepository extends JpaRepository<FinApprovalHistory, Long> {
    List<FinApprovalHistory> findByTenantIdAndApprovalRequestIdOrderByCreatedAtAsc(String tenantId, Long approvalRequestId);
}
