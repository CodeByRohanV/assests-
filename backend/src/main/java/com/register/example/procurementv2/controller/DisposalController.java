package com.register.example.procurementv2.controller;

import com.register.example.procurementv2.dto.CreateDisposalRequest;
import com.register.example.procurementv2.dto.DisposalRequests;
import com.register.example.entity.procurementv2.FinDisposal;
import com.register.example.entity.procurementv2.FinWipeCertificate;
import com.register.example.procurementv2.security.V2TenantContext;
import com.register.example.procurementv2.service.DisposalService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/procurement-v2/disposal")
public class DisposalController {

    private final DisposalService disposalService;
    private final V2TenantContext tenantContext;

    public DisposalController(DisposalService disposalService, V2TenantContext tenantContext) {
        this.disposalService = disposalService;
        this.tenantContext = tenantContext;
    }

    @GetMapping("/{disposalNumber}")
    @PreAuthorize("@v2Auth.hasPermission('disposal:request') or @v2Auth.hasPermission('disposal:approve') or @v2Auth.hasPermission('purchase:view')")
    public ResponseEntity<FinDisposal> getDisposal(@PathVariable String disposalNumber) {
        String tenantId = tenantContext.requireTenantId();
        return ResponseEntity.ok(disposalService.getDisposal(disposalNumber, tenantId));
    }

    @GetMapping
    @PreAuthorize("@v2Auth.hasPermission('disposal:request') or @v2Auth.hasPermission('disposal:approve') or @v2Auth.hasPermission('purchase:view')")
    public ResponseEntity<Page<FinDisposal>> listDisposals(@RequestParam(defaultValue = "0") int page,
                                                           @RequestParam(defaultValue = "10") int size) {
        String tenantId = tenantContext.requireTenantId();
        return ResponseEntity.ok(disposalService.listDisposals(tenantId, PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "id"))));
    }

    @PostMapping
    @PreAuthorize("@v2Auth.hasPermission('disposal:request')")
    public ResponseEntity<FinDisposal> createDisposal(@RequestBody CreateDisposalRequest req) {
        String tenantId = tenantContext.requireTenantId();
        String userId = tenantContext.currentActorId();
        return ResponseEntity.ok(disposalService.createDisposal(req, tenantId, userId, "Asset Manager"));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("@v2Auth.hasPermission('disposal:approve')")
    public ResponseEntity<FinDisposal> approveDisposal(@PathVariable Long id) {
        String tenantId = tenantContext.requireTenantId();
        String userId = tenantContext.currentActorId();
        return ResponseEntity.ok(disposalService.approveDisposal(id, tenantId, userId, "Finance Controller"));
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("@v2Auth.hasPermission('disposal:approve')")
    public ResponseEntity<FinDisposal> rejectDisposal(@PathVariable Long id, @RequestBody Map<String, String> body) {
        String tenantId = tenantContext.requireTenantId();
        String userId = tenantContext.currentActorId();
        String reason = body.getOrDefault("reason", "Rejected during review");
        return ResponseEntity.ok(disposalService.rejectDisposal(id, reason, tenantId, userId, "Finance Controller"));
    }

    @PostMapping("/{id}/comment")
    @PreAuthorize("@v2Auth.hasPermission('disposal:request') or @v2Auth.hasPermission('disposal:approve') or @v2Auth.hasPermission('purchase:view')")
    public ResponseEntity<Map<String, String>> addComment(@PathVariable Long id, @RequestBody DisposalRequests.CommentRequest req) {
        String tenantId = tenantContext.requireTenantId();
        String userId = tenantContext.currentActorId();
        disposalService.addComment(id, req.getComment(), tenantId, userId, "Reviewer");
        return ResponseEntity.ok(Map.of("status", "COMMENT_ADDED"));
    }

    @PostMapping("/{id}/record-sale")
    @PreAuthorize("@v2Auth.hasPermission('disposal:request') or @v2Auth.hasPermission('disposal:approve')")
    public ResponseEntity<FinDisposal> recordSale(@PathVariable Long id, @RequestBody DisposalRequests.RecordSaleRequest req) {
        String tenantId = tenantContext.requireTenantId();
        String userId = tenantContext.currentActorId();
        return ResponseEntity.ok(disposalService.recordSale(id, req, tenantId, userId));
    }

    @PostMapping("/{id}/wipe-cert")
    @PreAuthorize("@v2Auth.hasPermission('disposal:request') or @v2Auth.hasPermission('disposal:approve')")
    public ResponseEntity<FinWipeCertificate> attachWipeCert(@PathVariable Long id, @RequestBody DisposalRequests.WipeCertRequest req) {
        String tenantId = tenantContext.requireTenantId();
        String userId = tenantContext.currentActorId();
        return ResponseEntity.ok(disposalService.attachWipeCertificate(id, req, tenantId, userId));
    }

    @PostMapping("/{id}/close")
    @PreAuthorize("@v2Auth.hasPermission('disposal:approve')")
    public ResponseEntity<FinDisposal> closeDisposal(@PathVariable Long id) {
        String tenantId = tenantContext.requireTenantId();
        String userId = tenantContext.currentActorId();
        return ResponseEntity.ok(disposalService.closeDisposal(id, tenantId, userId));
    }
}
