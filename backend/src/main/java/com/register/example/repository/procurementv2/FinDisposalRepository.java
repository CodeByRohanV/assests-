package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinDisposal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface FinDisposalRepository extends JpaRepository<FinDisposal, Long> {
    Optional<FinDisposal> findByIdAndTenantId(Long id, String tenantId);
    Optional<FinDisposal> findByDisposalNumberAndTenantId(String disposalNumber, String tenantId);
    Page<FinDisposal> findByTenantId(String tenantId, Pageable pageable);
    Page<FinDisposal> findByTenantIdAndStatus(String tenantId, String status, Pageable pageable);
    long countByTenantId(String tenantId);
}
