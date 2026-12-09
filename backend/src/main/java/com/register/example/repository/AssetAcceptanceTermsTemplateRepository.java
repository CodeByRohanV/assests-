package com.register.example.repository;

import com.register.example.entity.AssetAcceptanceTermsTemplate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface AssetAcceptanceTermsTemplateRepository extends JpaRepository<AssetAcceptanceTermsTemplate, Long> {

    Optional<AssetAcceptanceTermsTemplate> findFirstByTenantIdIgnoreCaseAndIsActiveTrueOrderByVersionDesc(String tenantId);

    boolean existsByTenantIdIgnoreCaseAndVersion(String tenantId, Integer version);
}
