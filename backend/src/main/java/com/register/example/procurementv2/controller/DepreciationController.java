package com.register.example.procurementv2.controller;

import com.register.example.entity.procurementv2.FinDepreciationRun;
import com.register.example.procurementv2.dto.depreciation.DepreciationOverviewDTO;
import com.register.example.procurementv2.dto.depreciation.RunDepreciationRequestDTO;
import com.register.example.procurementv2.security.V2TenantContext;
import com.register.example.procurementv2.service.DepreciationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/procurement-v2/depreciation")
public class DepreciationController {

    private final DepreciationService depreciationService;
    private final V2TenantContext tenantContext;

    @Autowired
    public DepreciationController(DepreciationService depreciationService,
                                  V2TenantContext tenantContext) {
        this.depreciationService = depreciationService;
        this.tenantContext = tenantContext;
    }

    @GetMapping("/overview")
    @PreAuthorize("@v2Auth.hasPermission('depreciation:view')")
    public ResponseEntity<DepreciationOverviewDTO> getOverview() {
        String tenantId = tenantContext.requireTenantId();
        return ResponseEntity.ok(depreciationService.getOverview(tenantId));
    }

    @PostMapping("/run")
    @PreAuthorize("@v2Auth.hasPermission('depreciation:run')")
    public ResponseEntity<FinDepreciationRun> runDepreciation(@RequestBody(required = false) RunDepreciationRequestDTO req) {
        String tenantId = tenantContext.requireTenantId();
        String actorId = tenantContext.currentActorId();
        if (req == null) {
            req = new RunDepreciationRequestDTO();
        }
        return ResponseEntity.ok(depreciationService.runDepreciation(tenantId, actorId, req));
    }

    @GetMapping("/export")
    @PreAuthorize("@v2Auth.hasPermission('depreciation:view')")
    public ResponseEntity<byte[]> exportSchedule() {
        String tenantId = tenantContext.requireTenantId();
        byte[] csv = depreciationService.exportScheduleCsv(tenantId);

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"depreciation_schedule.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }
}
