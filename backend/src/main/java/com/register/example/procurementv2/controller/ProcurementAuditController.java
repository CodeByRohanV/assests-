package com.register.example.procurementv2.controller;

import com.register.example.entity.procurementv2.FinProcurementAudit;
import com.register.example.procurementv2.security.V2TenantContext;
import com.register.example.procurementv2.service.ProcurementAuditService;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/procurement-v2/audit")
public class ProcurementAuditController {

    private final ProcurementAuditService auditService;
    private final V2TenantContext tenantContext;

    public ProcurementAuditController(ProcurementAuditService auditService, V2TenantContext tenantContext) {
        this.auditService = auditService;
        this.tenantContext = tenantContext;
    }

    @GetMapping
    @PreAuthorize("@v2Auth.hasPermission('finance:settings') or @v2Auth.hasPermission('purchase:view_all')")
    public ResponseEntity<Page<FinProcurementAudit>> listAudit(@RequestParam(defaultValue = "0") int page,
                                                               @RequestParam(defaultValue = "25") int size) {
        return ResponseEntity.ok(auditService.listTenantAuditTrail(tenantContext.requireTenantId(), page, size));
    }

    @GetMapping("/{documentType}/{documentId}")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings') or @v2Auth.hasPermission('purchase:view_all') or @v2Auth.hasPermission('supplier:manage')")
    public ResponseEntity<List<FinProcurementAudit>> getDocumentAudit(@PathVariable String documentType,
                                                                      @PathVariable Long documentId) {
        return ResponseEntity.ok(auditService.getDocumentAuditTrail(
                tenantContext.requireTenantId(), documentType.toUpperCase(), documentId));
    }
}
