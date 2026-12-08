package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinLegalEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinLegalEntityRepository extends JpaRepository<FinLegalEntity, Long> {
    List<FinLegalEntity> findByTenantIdOrderByIsDefaultDescNameAsc(String tenantId);
    Optional<FinLegalEntity> findByIdAndTenantId(Long id, String tenantId);
    Optional<FinLegalEntity> findByTenantIdAndCode(String tenantId, String code);
    Optional<FinLegalEntity> findFirstByTenantIdAndIsDefaultTrue(String tenantId);
}
