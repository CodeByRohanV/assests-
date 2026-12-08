package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinWipeCertificate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FinWipeCertificateRepository extends JpaRepository<FinWipeCertificate, Long> {
    List<FinWipeCertificate> findByDisposalIdAndTenantId(Long disposalId, String tenantId);
    List<FinWipeCertificate> findByDisposalLineIdAndTenantId(Long disposalLineId, String tenantId);
}
