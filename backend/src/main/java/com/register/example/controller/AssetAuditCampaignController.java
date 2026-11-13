package com.register.example.controller;

import com.register.example.entity.AssetAuditCampaign;
import com.register.example.entity.AssetAuditItem;
import com.register.example.service.AssetAuditCampaignService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/asset-audit-campaigns")
public class AssetAuditCampaignController {

    @Autowired
    private AssetAuditCampaignService campaignService;

    @GetMapping
    public ResponseEntity<List<AssetAuditCampaign>> getAllCampaigns(@RequestHeader(value="Tenant-Id", required=false, defaultValue="1") Long tenantId) {
        return ResponseEntity.ok(campaignService.getAllCampaigns(tenantId));
    }

    @PostMapping
    public ResponseEntity<AssetAuditCampaign> createCampaign(@RequestBody AssetAuditCampaign campaign, 
            @RequestHeader(value="Tenant-Id", required=false, defaultValue="1") Long tenantId) {
        return ResponseEntity.ok(campaignService.createCampaign(campaign, tenantId));
    }

    @PostMapping("/{id}/start")
    public ResponseEntity<AssetAuditCampaign> startCampaign(@PathVariable Long id) {
        return ResponseEntity.ok(campaignService.startCampaign(id));
    }

    @PostMapping("/{id}/close")
    public ResponseEntity<AssetAuditCampaign> closeCampaign(@PathVariable Long id) {
        return ResponseEntity.ok(campaignService.closeCampaign(id));
    }

    @GetMapping("/{id}/items")
    public ResponseEntity<List<AssetAuditItem>> getCampaignItems(@PathVariable Long id) {
        return ResponseEntity.ok(campaignService.getCampaignItems(id));
    }

    @GetMapping("/{id}/exceptions")
    public ResponseEntity<List<AssetAuditItem>> getCampaignExceptions(@PathVariable Long id) {
        return ResponseEntity.ok(campaignService.getCampaignExceptions(id));
    }

    @PutMapping("/items/{itemId}/verify")
    public ResponseEntity<AssetAuditItem> verifyItem(@PathVariable Long itemId, @RequestBody AssetAuditItem verificationData) {
        return ResponseEntity.ok(campaignService.verifyItem(itemId, verificationData));
    }
}
