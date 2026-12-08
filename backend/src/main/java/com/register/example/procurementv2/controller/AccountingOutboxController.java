package com.register.example.procurementv2.controller;

import com.register.example.entity.procurementv2.FinAccountingEvent;
import com.register.example.procurementv2.security.V2TenantContext;
import com.register.example.procurementv2.service.AccountingOutboxService;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/procurement-v2/accounting-events")
public class AccountingOutboxController {

    private final AccountingOutboxService outboxService;
    private final V2TenantContext tenantContext;

    public AccountingOutboxController(AccountingOutboxService outboxService, V2TenantContext tenantContext) {
        this.outboxService = outboxService;
        this.tenantContext = tenantContext;
    }

    @GetMapping
    @PreAuthorize("@v2Auth.hasPermission('books:retry') or @v2Auth.hasPermission('finance:settings') or @v2Auth.hasPermission('depreciation:view')")
    public ResponseEntity<Page<FinAccountingEvent>> listEvents(@RequestParam(required = false) String status,
                                                               @RequestParam(defaultValue = "0") int page,
                                                               @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(outboxService.listEvents(tenantContext.requireTenantId(), status, page, size));
    }

    @PostMapping("/{id}/retry")
    @PreAuthorize("@v2Auth.hasPermission('books:retry')")
    public ResponseEntity<FinAccountingEvent> retryEvent(@PathVariable Long id) {
        return ResponseEntity.ok(outboxService.retryEvent(
                tenantContext.requireTenantId(), id, tenantContext.currentActorId()));
    }

    @PostMapping("/retry-due")
    @PreAuthorize("@v2Auth.hasPermission('books:retry')")
    public ResponseEntity<Map<String, Object>> retryDue() {
        tenantContext.requireTenantId();
        int count = outboxService.retryDueEvents();
        return ResponseEntity.ok(Map.of("retried", count));
    }
}
