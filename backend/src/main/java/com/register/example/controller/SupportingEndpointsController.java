package com.register.example.controller;

import com.register.example.service.AssetMasterService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@CrossOrigin(origins = "*")
public class SupportingEndpointsController {

    @Autowired
    private AssetMasterService assetMasterService;

    @GetMapping("/api/profile")
    public ResponseEntity<Map<String, Object>> getUserProfile(HttpServletRequest request) {
        String employeeId = request.getUserPrincipal() != null ? request.getUserPrincipal().getName() : "ADMIN";
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        Map<String, Object> profile = new HashMap<>();
        profile.put("employeeId", employeeId);
        profile.put("name", "Asset Administrator");
        profile.put("email", "admin@scaloz.com");
        profile.put("role", "ADMIN");
        profile.put("tenantId", tenantId != null ? tenantId : "scaloz");
        return ResponseEntity.ok(profile);
    }

    @GetMapping("/api/task-counts")
    public ResponseEntity<Map<String, Object>> getTaskCounts() {
        Map<String, Object> counts = new HashMap<>();
        counts.put("pendingTasks", 0);
        counts.put("assetRequests", 0);
        counts.put("dueReturns", 0);
        return ResponseEntity.ok(counts);
    }

    @GetMapping({"/api/v1/dashboard", "/v1/dashboard"})
    public ResponseEntity<Map<String, Object>> getDashboard() {
        Map<String, Object> data = new HashMap<>();
        data.put("status", "UP");
        data.put("module", "Asset Inventory Portal");
        return ResponseEntity.ok(data);
    }

    @GetMapping({"/api/v1/dashboard/kpis", "/v1/dashboard/kpis"})
    public ResponseEntity<Map<String, Object>> getDashboardKpis(HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId == null || tenantId.isBlank()) {
            return ResponseEntity.ok(java.util.Collections.emptyMap());
        }
        Map<String, Object> summary = assetMasterService.getEnhancedSummary(tenantId);
        Map<String, Object> kpis = new HashMap<>(summary);
        kpis.put("status", "UP");
        kpis.put("totalAssets", summary.get("total"));
        kpis.put("assignedAssets", summary.get("allocated"));
        kpis.put("availableAssets", summary.get("inStock"));
        kpis.put("repairAssets", summary.get("underRepair"));
        kpis.put("totalAssetValue", summary.get("totalValue"));
        return ResponseEntity.ok(kpis);
    }

    @GetMapping("/api/v1/holidays")
    public ResponseEntity<List<Map<String, Object>>> getHolidays() {
        return ResponseEntity.ok(Collections.emptyList());
    }

    @GetMapping("/api/policies")
    public ResponseEntity<List<Map<String, Object>>> getPolicies() {
        return ResponseEntity.ok(Collections.emptyList());
    }

    @GetMapping({"/api/auth/tenant-branding/{subdomain}", "/auth/tenant-branding/{subdomain}"})
    public ResponseEntity<Map<String, Object>> getTenantBranding(@PathVariable String subdomain) {
        Map<String, Object> branding = new HashMap<>();
        branding.put("subdomain", subdomain);
        branding.put("companyName", "Scaloz Enterprise");
        branding.put("appName", "Asset Inventory Portal");
        branding.put("primaryColor", "#2563eb");
        branding.put("logoUrl", null);
        return ResponseEntity.ok(branding);
    }

    @GetMapping({"/api/auth/global-settings/{key}", "/auth/global-settings/{key}"})
    public ResponseEntity<Map<String, Object>> getGlobalSetting(@PathVariable String key) {
        Map<String, Object> setting = new HashMap<>();
        setting.put("key", key);
        setting.put("value", "{}");
        return ResponseEntity.ok(setting);
    }
}
