package com.register.example.controller;

import com.register.example.dto.IdleStockDTO;
import com.register.example.service.AssetMasterService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Dashboard "Idle stock" endpoint (additive).
 */
@RestController
@CrossOrigin(origins = "*")
public class IdleStockController {

    private final AssetMasterService assetMasterService;

    public IdleStockController(AssetMasterService assetMasterService) {
        this.assetMasterService = assetMasterService;
    }

    @GetMapping({"/api/dashboard/idle-stock", "/dashboard/idle-stock"})
    public ResponseEntity<IdleStockDTO> getIdleStock(HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        return ResponseEntity.ok(assetMasterService.getIdleStockSummary(tenantId));
    }
}
