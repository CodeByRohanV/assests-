package com.register.example.procurementv2.controller;

import com.register.example.entity.procurementv2.FinApprovalDelegation;
import com.register.example.entity.procurementv2.FinApprovalRequest;
import com.register.example.entity.procurementv2.FinApprovalRule;
import com.register.example.entity.procurementv2.FinApprovalStep;
import com.register.example.procurementv2.exception.V2AccessDeniedException;
import com.register.example.procurementv2.security.ProcurementPermission;
import com.register.example.procurementv2.security.ProcurementSecurityService;
import com.register.example.procurementv2.security.V2TenantContext;
import com.register.example.procurementv2.service.ApprovalEngineService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/procurement-v2/approvals")
public class ApprovalController {

    private final ApprovalEngineService approvalEngineService;
    private final V2TenantContext tenantContext;
    private final ProcurementSecurityService securityService;

    public ApprovalController(ApprovalEngineService approvalEngineService,
                              V2TenantContext tenantContext,
                              ProcurementSecurityService securityService) {
        this.approvalEngineService = approvalEngineService;
        this.tenantContext = tenantContext;
        this.securityService = securityService;
    }

    @GetMapping("/inbox")
    public ResponseEntity<List<Map<String, Object>>> getInbox() {
        return ResponseEntity.ok(approvalEngineService.getPendingInbox(
                tenantContext.requireTenantId(), tenantContext.currentActorId()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<Map<String, Object>> getDetail(@PathVariable Long id) {
        return ResponseEntity.ok(approvalEngineService.getApprovalDetail(tenantContext.requireTenantId(), id));
    }

    @PostMapping("/{id}/approve")
    public ResponseEntity<FinApprovalRequest> approve(@PathVariable Long id,
                                                      @RequestBody(required = false) Map<String, Object> body) {
        String comments = body != null && body.get("comments") != null ? String.valueOf(body.get("comments")) : null;
        return ResponseEntity.ok(approvalEngineService.approve(
                tenantContext.requireTenantId(), id, tenantContext.currentActorId(), comments));
    }

    @PostMapping("/{id}/reject")
    public ResponseEntity<FinApprovalRequest> reject(@PathVariable Long id,
                                                     @RequestBody Map<String, Object> body) {
        String reason = body.get("reason") != null ? String.valueOf(body.get("reason"))
                : (body.get("comments") != null ? String.valueOf(body.get("comments")) : null);
        return ResponseEntity.ok(approvalEngineService.reject(
                tenantContext.requireTenantId(), id, tenantContext.currentActorId(), reason));
    }

    @PostMapping("/{id}/return")
    public ResponseEntity<FinApprovalRequest> returnForRevision(@PathVariable Long id,
                                                                @RequestBody Map<String, Object> body) {
        String comments = body.get("comments") != null ? String.valueOf(body.get("comments")) : null;
        return ResponseEntity.ok(approvalEngineService.returnForRevision(
                tenantContext.requireTenantId(), id, tenantContext.currentActorId(), comments));
    }

    @PostMapping("/{id}/recall")
    public ResponseEntity<FinApprovalRequest> recall(@PathVariable Long id,
                                                     @RequestBody(required = false) Map<String, Object> body) {
        String reason = body != null && body.get("reason") != null ? String.valueOf(body.get("reason")) : null;
        return ResponseEntity.ok(approvalEngineService.recall(
                tenantContext.requireTenantId(), id, tenantContext.currentActorId(), reason));
    }

    @PostMapping("/{id}/reassign")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings') or @v2Auth.hasPermission('purchase:approve')")
    public ResponseEntity<FinApprovalStep> reassign(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        String newApproverId = String.valueOf(body.get("newApproverId"));
        String reason = body.get("reason") != null ? String.valueOf(body.get("reason")) : null;
        return ResponseEntity.ok(approvalEngineService.reassignStep(
                tenantContext.requireTenantId(), id, newApproverId, tenantContext.currentActorId(), reason));
    }

    @GetMapping("/rules")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<List<FinApprovalRule>> listRules() {
        return ResponseEntity.ok(approvalEngineService.listRules(tenantContext.requireTenantId()));
    }

    @PostMapping("/rules")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<FinApprovalRule> createRule(@RequestBody FinApprovalRule payload) {
        return ResponseEntity.ok(approvalEngineService.saveRule(
                tenantContext.requireTenantId(), null, payload, tenantContext.currentActorId()));
    }

    @PutMapping("/rules/{id}")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<FinApprovalRule> updateRule(@PathVariable Long id, @RequestBody FinApprovalRule payload) {
        return ResponseEntity.ok(approvalEngineService.saveRule(
                tenantContext.requireTenantId(), id, payload, tenantContext.currentActorId()));
    }

    @DeleteMapping("/rules/{id}")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<Map<String, Object>> deleteRule(@PathVariable Long id) {
        approvalEngineService.deleteRule(tenantContext.requireTenantId(), id, tenantContext.currentActorId());
        return ResponseEntity.ok(Map.of("status", "deactivated", "id", id));
    }

    @GetMapping("/delegations")
    public ResponseEntity<List<FinApprovalDelegation>> listDelegations() {
        return ResponseEntity.ok(approvalEngineService.listDelegations(tenantContext.requireTenantId()));
    }

    @PostMapping("/delegations")
    public ResponseEntity<FinApprovalDelegation> createDelegation(@RequestBody FinApprovalDelegation payload) {
        String actorId = tenantContext.currentActorId();
        if (payload.getDelegatorId() == null || payload.getDelegatorId().isBlank()) {
            payload.setDelegatorId(actorId);
        } else if (!payload.getDelegatorId().equalsIgnoreCase(actorId)
                && !securityService.hasPermission(ProcurementPermission.FINANCE_SETTINGS.getCode())) {
            throw new V2AccessDeniedException("Only finance admins can create delegations on behalf of another user");
        }
        return ResponseEntity.ok(approvalEngineService.createDelegation(
                tenantContext.requireTenantId(), payload, actorId));
    }

    @DeleteMapping("/delegations/{id}")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings') or @v2Auth.hasPermission('purchase:approve')")
    public ResponseEntity<Map<String, Object>> deactivateDelegation(@PathVariable Long id) {
        approvalEngineService.deactivateDelegation(tenantContext.requireTenantId(), id, tenantContext.currentActorId());
        return ResponseEntity.ok(Map.of("status", "deactivated", "id", id));
    }
}
