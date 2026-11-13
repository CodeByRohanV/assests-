package com.register.example.service;

import com.register.example.entity.AssetAuditCampaign;
import com.register.example.entity.AssetAuditItem;
import com.register.example.entity.AssetMaster;
import com.register.example.repository.AssetAuditCampaignRepository;
import com.register.example.repository.AssetAuditItemRepository;
import com.register.example.repository.AssetMasterRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class AssetAuditCampaignService {

    @Autowired
    private AssetAuditCampaignRepository campaignRepository;

    @Autowired
    private AssetAuditItemRepository itemRepository;

    @Autowired
    private AssetMasterRepository assetMasterRepository;

    public List<AssetAuditCampaign> getAllCampaigns(Long tenantId) {
        return campaignRepository.findByTenantIdOrderByCreatedAtDesc(tenantId);
    }

    public AssetAuditCampaign createCampaign(AssetAuditCampaign campaign, Long tenantId) {
        campaign.setTenantId(tenantId);
        campaign.setStatus("DRAFT");
        campaign.setCompletionPercentage(0.0);
        return campaignRepository.save(campaign);
    }

    @Transactional
    public AssetAuditCampaign startCampaign(Long campaignId) {
        AssetAuditCampaign campaign = campaignRepository.findById(campaignId)
                .orElseThrow(() -> new RuntimeException("Campaign not found"));

        if (!"DRAFT".equals(campaign.getStatus()) && !"SCHEDULED".equals(campaign.getStatus())) {
            throw new RuntimeException("Only Draft or Scheduled campaigns can be started");
        }

        campaign.setStatus("IN_PROGRESS");
        campaign = campaignRepository.save(campaign);

        // Generate items based on scope
        List<AssetMaster> assets = assetMasterRepository.findByActiveTrue();
        
        for (AssetMaster asset : assets) {
            boolean include = true;
            if (campaign.getScopeCategoryId() != null && asset.getCategory() != null) {
                if (!campaign.getScopeCategoryId().equals(asset.getCategory().getId())) {
                    include = false;
                }
            }
            // Further filtering by location/department could go here
            
            if (include) {
                AssetAuditItem item = new AssetAuditItem();
                item.setCampaign(campaign);
                item.setAsset(asset);
                item.setVerificationStatus("PENDING");
                item.setExpectedLocation(asset.getLocation());
                if (asset.getAssignedToEmployee() != null) {
                    item.setExpectedCustodian(asset.getAssignedToEmployee().getFirstName() + " " + asset.getAssignedToEmployee().getLastName());
                }
                itemRepository.save(item);
            }
        }

        return campaign;
    }

    public AssetAuditItem verifyItem(Long itemId, AssetAuditItem verificationData) {
        AssetAuditItem item = itemRepository.findById(itemId)
                .orElseThrow(() -> new RuntimeException("Item not found"));
                
        if ("CLOSED".equals(item.getCampaign().getStatus())) {
            throw new RuntimeException("Cannot verify item for closed campaign");
        }

        item.setVerificationStatus(verificationData.getVerificationStatus());
        item.setActualLocation(verificationData.getActualLocation());
        item.setActualCustodian(verificationData.getActualCustodian());
        item.setRemarks(verificationData.getRemarks());
        item.setVerifiedBy(verificationData.getVerifiedBy());
        item.setVerificationDate(LocalDateTime.now());
        
        item = itemRepository.save(item);
        updateCampaignProgress(item.getCampaign().getId());
        return item;
    }

    public AssetAuditCampaign closeCampaign(Long campaignId) {
        AssetAuditCampaign campaign = campaignRepository.findById(campaignId)
                .orElseThrow(() -> new RuntimeException("Campaign not found"));
        campaign.setStatus("CLOSED");
        return campaignRepository.save(campaign);
    }

    public List<AssetAuditItem> getCampaignItems(Long campaignId) {
        return itemRepository.findByCampaignId(campaignId);
    }

    public List<AssetAuditItem> getCampaignExceptions(Long campaignId) {
        return itemRepository.findByCampaignId(campaignId).stream()
            .filter(item -> !"VERIFIED".equals(item.getVerificationStatus()) && !"PENDING".equals(item.getVerificationStatus()))
            .toList();
    }
    
    private void updateCampaignProgress(Long campaignId) {
        List<AssetAuditItem> items = itemRepository.findByCampaignId(campaignId);
        if (items.isEmpty()) return;
        
        long completed = items.stream()
                .filter(i -> !"PENDING".equals(i.getVerificationStatus()))
                .count();
                
        double percentage = (double) completed / items.size() * 100.0;
        
        AssetAuditCampaign campaign = campaignRepository.findById(campaignId).get();
        campaign.setCompletionPercentage(percentage);
        campaignRepository.save(campaign);
    }
}
