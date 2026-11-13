package com.register.example.repository;

import com.register.example.entity.AssetAuditItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AssetAuditItemRepository extends JpaRepository<AssetAuditItem, Long> {
    List<AssetAuditItem> findByCampaignId(Long campaignId);
    List<AssetAuditItem> findByCampaignIdAndVerificationStatus(Long campaignId, String verificationStatus);
}
