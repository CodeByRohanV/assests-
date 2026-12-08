package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinDepreciationPolicy;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinDepreciationPolicyRepository extends JpaRepository<FinDepreciationPolicy, Long> {
    List<FinDepreciationPolicy> findByTenantIdAndActiveTrue(String tenantId);
    Optional<FinDepreciationPolicy> findByTenantIdAndAssetClassAndActiveTrue(String tenantId, String assetClass);
    Optional<FinDepreciationPolicy> findByTenantIdAndCategoryIdAndActiveTrue(String tenantId, Long categoryId);
}
