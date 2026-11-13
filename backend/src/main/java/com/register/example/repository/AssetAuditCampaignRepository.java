package com.register.example.repository;

import com.register.example.entity.AssetAuditCampaign;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AssetAuditCampaignRepository extends JpaRepository<AssetAuditCampaign, Long> {
    List<AssetAuditCampaign> findByTenantIdOrderByCreatedAtDesc(Long tenantId);
}
