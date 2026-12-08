package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinProcurementSettings;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface FinProcurementSettingsRepository extends JpaRepository<FinProcurementSettings, Long> {
    Optional<FinProcurementSettings> findByTenantId(String tenantId);
}
