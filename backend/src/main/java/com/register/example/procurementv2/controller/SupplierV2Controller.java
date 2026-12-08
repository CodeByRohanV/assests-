package com.register.example.procurementv2.controller;

import com.register.example.procurementv2.security.V2TenantContext;
import com.register.example.procurementv2.service.SupplierV2Service;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/procurement-v2/suppliers")
public class SupplierV2Controller {

    private final SupplierV2Service supplierService;
    private final V2TenantContext tenantContext;

    public SupplierV2Controller(SupplierV2Service supplierService, V2TenantContext tenantContext) {
        this.supplierService = supplierService;
        this.tenantContext = tenantContext;
    }

    @GetMapping
    @PreAuthorize("@v2Auth.hasPermission('supplier:manage') or @v2Auth.hasPermission('supplier:approve') or @v2Auth.hasPermission('purchase:view_all')")
    public ResponseEntity<Page<Map<String, Object>>> listSuppliers(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String approvalStatus,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ResponseEntity.ok(supplierService.listSuppliers(
                tenantContext.requireTenantId(), q, status, approvalStatus, page, size));
    }

    @GetMapping("/dropdown")
    @PreAuthorize("@v2Auth.hasPermission('purchase:create') or @v2Auth.hasPermission('lease:manage') or @v2Auth.hasPermission('disposal:request') or @v2Auth.hasPermission('supplier:manage')")
    public ResponseEntity<List<Map<String, Object>>> dropdown() {
        return ResponseEntity.ok(supplierService.listActiveApprovedForDropdown(tenantContext.requireTenantId()));
    }

    @GetMapping("/duplicates")
    @PreAuthorize("@v2Auth.hasPermission('supplier:manage') or @v2Auth.hasPermission('supplier:approve')")
    public ResponseEntity<Map<String, Object>> checkDuplicates(
            @RequestParam(required = false) Long excludeId,
            @RequestParam(required = false) String vendorName,
            @RequestParam(required = false) String gstin,
            @RequestParam(required = false) String pan) {
        return ResponseEntity.ok(supplierService.checkDuplicates(
                tenantContext.requireTenantId(), excludeId, vendorName, gstin, pan));
    }

    @GetMapping("/{id}")
    @PreAuthorize("@v2Auth.hasPermission('supplier:manage') or @v2Auth.hasPermission('supplier:approve') or @v2Auth.hasPermission('purchase:view_all')")
    public ResponseEntity<Map<String, Object>> getSupplier(@PathVariable Long id) {
        return ResponseEntity.ok(supplierService.getSupplier(tenantContext.requireTenantId(), id));
    }

    @PostMapping
    @PreAuthorize("@v2Auth.hasPermission('supplier:manage')")
    public ResponseEntity<Map<String, Object>> createSupplier(@RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(supplierService.createSupplier(
                tenantContext.requireTenantId(), body, tenantContext.currentActorId()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("@v2Auth.hasPermission('supplier:manage')")
    public ResponseEntity<Map<String, Object>> updateSupplier(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(supplierService.updateSupplier(
                tenantContext.requireTenantId(), id, body, tenantContext.currentActorId()));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("@v2Auth.hasPermission('supplier:approve')")
    public ResponseEntity<Map<String, Object>> approveSupplier(@PathVariable Long id,
                                                               @RequestBody(required = false) Map<String, Object> body) {
        String comments = body != null && body.get("comments") != null ? String.valueOf(body.get("comments")) : null;
        return ResponseEntity.ok(supplierService.approveSupplier(
                tenantContext.requireTenantId(), id, tenantContext.currentActorId(), comments));
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("@v2Auth.hasPermission('supplier:approve')")
    public ResponseEntity<Map<String, Object>> rejectSupplier(@PathVariable Long id,
                                                              @RequestBody Map<String, Object> body) {
        String reason = body.get("reason") != null ? String.valueOf(body.get("reason")) : null;
        return ResponseEntity.ok(supplierService.rejectSupplier(
                tenantContext.requireTenantId(), id, tenantContext.currentActorId(), reason));
    }
}
