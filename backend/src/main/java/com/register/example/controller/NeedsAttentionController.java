package com.register.example.controller;

import com.register.example.dto.NeedsAttentionDTO;
import com.register.example.service.AssetMasterService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Dashboard "Needs Attention" endpoint (additive).
 */
@RestController
@CrossOrigin(origins = "*")
public class NeedsAttentionController {

    private final AssetMasterService assetMasterService;

    public NeedsAttentionController(AssetMasterService assetMasterService) {
        this.assetMasterService = assetMasterService;
    }

    @GetMapping({"/api/dashboard/needs-attention", "/dashboard/needs-attention"})
    public ResponseEntity<NeedsAttentionDTO> getNeedsAttention(HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        return ResponseEntity.ok(assetMasterService.getNeedsAttentionCounts(tenantId));
    }
}
