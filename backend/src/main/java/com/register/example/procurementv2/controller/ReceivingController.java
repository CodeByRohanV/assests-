package com.register.example.procurementv2.controller;

import com.register.example.procurementv2.dto.receiving.*;
import com.register.example.procurementv2.security.V2TenantContext;
import com.register.example.procurementv2.service.ReceivingAndCapitalisationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/procurement-v2/receiving")
public class ReceivingController {

    private final ReceivingAndCapitalisationService receivingService;
    private final V2TenantContext tenantContext;

    @Autowired
    public ReceivingController(ReceivingAndCapitalisationService receivingService, V2TenantContext tenantContext) {
        this.receivingService = receivingService;
        this.tenantContext = tenantContext;
    }

    @PostMapping("/receipts")
    @PreAuthorize("@v2Auth.hasPermission('purchase:receive')")
    public ResponseEntity<GoodsReceiptDTO> createGoodsReceipt(@RequestBody GoodsReceiptDTO dto) {
        String tenantId = tenantContext.requireTenantId();
        String actorId = tenantContext.currentActorId();
        return ResponseEntity.ok(receivingService.createGoodsReceipt(tenantId, actorId, dto));
    }

    @PostMapping("/invoices")
    @PreAuthorize("@v2Auth.hasPermission('invoice:manage')")
    public ResponseEntity<SupplierInvoiceDTO> createInvoice(@RequestBody SupplierInvoiceDTO dto) {
        String tenantId = tenantContext.requireTenantId();
        String actorId = tenantContext.currentActorId();
        return ResponseEntity.ok(receivingService.createInvoice(tenantId, actorId, dto));
    }

    @PostMapping("/capitalise")
    @PreAuthorize("@v2Auth.hasPermission('purchase:receive') or @v2Auth.hasPermission('purchase:create')")
    public ResponseEntity<CapitalisationResultDTO> capitaliseAssets(@RequestBody CapitalisationRequestDTO req) {
        String tenantId = tenantContext.requireTenantId();
        String actorId = tenantContext.currentActorId();
        return ResponseEntity.ok(receivingService.capitaliseAssets(tenantId, actorId, req));
    }
}
