package com.register.example.procurementv2.controller;

import com.register.example.procurementv2.dto.lease.*;
import com.register.example.procurementv2.security.V2TenantContext;
import com.register.example.procurementv2.service.LeaseService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/procurement-v2/leases")
public class LeaseController {

    private final LeaseService leaseService;
    private final V2TenantContext tenantContext;

    @Autowired
    public LeaseController(LeaseService leaseService, V2TenantContext tenantContext) {
        this.leaseService = leaseService;
        this.tenantContext = tenantContext;
    }

    @GetMapping("/kpis")
    @PreAuthorize("@v2Auth.hasPermission('lease:manage') or @v2Auth.hasPermission('purchase:view')")
    public ResponseEntity<LeaseKpisDTO> getKpis() {
        String tenantId = tenantContext.requireTenantId();
        return ResponseEntity.ok(leaseService.getKpis(tenantId));
    }

    @GetMapping
    @PreAuthorize("@v2Auth.hasPermission('lease:manage') or @v2Auth.hasPermission('purchase:view')")
    public ResponseEntity<Page<LeaseListDTO>> searchLeases(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "6") int size) {
        String tenantId = tenantContext.requireTenantId();
        return ResponseEntity.ok(leaseService.searchLeases(tenantId, search, page, size));
    }

    @GetMapping("/events")
    @PreAuthorize("@v2Auth.hasPermission('lease:manage') or @v2Auth.hasPermission('purchase:view')")
    public ResponseEntity<List<LeaseEventDTO>> getUpcomingEvents() {
        String tenantId = tenantContext.requireTenantId();
        return ResponseEntity.ok(leaseService.getUpcomingEvents(tenantId));
    }

    @PostMapping
    @PreAuthorize("@v2Auth.hasPermission('lease:manage')")
    public ResponseEntity<LeaseListDTO> createLease(@RequestBody CreateLeaseDTO dto) {
        String tenantId = tenantContext.requireTenantId();
        String actorId = tenantContext.currentActorId();
        return ResponseEntity.ok(leaseService.createLease(tenantId, actorId, dto));
    }

    @GetMapping("/export")
    @PreAuthorize("@v2Auth.hasPermission('lease:manage') or @v2Auth.hasPermission('purchase:view')")
    public ResponseEntity<byte[]> exportLeases() {
        String tenantId = tenantContext.requireTenantId();
        byte[] csv = leaseService.exportLeasesCsv(tenantId);

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"leases_register.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }
}
