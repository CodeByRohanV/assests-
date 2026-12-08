package com.register.example.procurementv2.controller;

import com.register.example.procurementv2.dto.purchase.*;
import com.register.example.procurementv2.security.V2TenantContext;
import com.register.example.procurementv2.service.PurchaseService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.Map;

@RestController
@RequestMapping("/api/procurement-v2/purchases")
public class PurchaseController {

    private final PurchaseService purchaseService;
    private final V2TenantContext tenantContext;

    @Autowired
    public PurchaseController(PurchaseService purchaseService, V2TenantContext tenantContext) {
        this.purchaseService = purchaseService;
        this.tenantContext = tenantContext;
    }

    @GetMapping("/kpis")
    @PreAuthorize("@v2Auth.hasPermission('purchase:view')")
    public ResponseEntity<PurchaseKpisDTO> getKpis() {
        String tenantId = tenantContext.requireTenantId();
        return ResponseEntity.ok(purchaseService.getKpis(tenantId));
    }

    @GetMapping
    @PreAuthorize("@v2Auth.hasPermission('purchase:view')")
    public ResponseEntity<Page<PurchaseListDTO>> listPurchases(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long supplierId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false, defaultValue = "ALL") String tab,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "8") int size) {
        String tenantId = tenantContext.requireTenantId();
        return ResponseEntity.ok(purchaseService.searchPurchases(tenantId, search, supplierId, categoryId, tab, page, size));
    }

    @GetMapping("/{id}")
    @PreAuthorize("@v2Auth.hasPermission('purchase:view')")
    public ResponseEntity<PurchaseDetailDTO> getPurchase(@PathVariable Long id) {
        String tenantId = tenantContext.requireTenantId();
        return ResponseEntity.ok(purchaseService.getPurchaseById(tenantId, id));
    }

    @PostMapping
    @PreAuthorize("@v2Auth.hasPermission('purchase:create')")
    public ResponseEntity<PurchaseDetailDTO> createOrUpdatePurchase(@RequestBody PurchaseRequestDTO dto) {
        String tenantId = tenantContext.requireTenantId();
        String actorId = tenantContext.currentActorId();
        return ResponseEntity.ok(purchaseService.createOrUpdatePurchase(tenantId, actorId, actorId, dto));
    }

    @PostMapping("/{id}/submit")
    @PreAuthorize("@v2Auth.hasPermission('purchase:create')")
    public ResponseEntity<PurchaseDetailDTO> submitPurchase(@PathVariable Long id) {
        String tenantId = tenantContext.requireTenantId();
        String actorId = tenantContext.currentActorId();
        return ResponseEntity.ok(purchaseService.submitPurchase(tenantId, id, actorId, actorId));
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize("@v2Auth.hasPermission('purchase:approve')")
    public ResponseEntity<PurchaseDetailDTO> approvePurchase(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body) {
        String tenantId = tenantContext.requireTenantId();
        String actorId = tenantContext.currentActorId();
        String comments = body != null ? body.get("comments") : "Approved";
        return ResponseEntity.ok(purchaseService.approvePurchase(tenantId, id, actorId, comments));
    }

    @PostMapping("/{id}/reject")
    @PreAuthorize("@v2Auth.hasPermission('purchase:approve')")
    public ResponseEntity<PurchaseDetailDTO> rejectPurchase(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body) {
        String tenantId = tenantContext.requireTenantId();
        String actorId = tenantContext.currentActorId();
        String reason = body != null ? body.get("reason") : "Rejected";
        return ResponseEntity.ok(purchaseService.rejectPurchase(tenantId, id, actorId, reason));
    }

    @PostMapping("/{id}/issue")
    @PreAuthorize("@v2Auth.hasPermission('purchase:issue')")
    public ResponseEntity<PurchaseDetailDTO> issuePurchase(@PathVariable Long id) {
        String tenantId = tenantContext.requireTenantId();
        String actorId = tenantContext.currentActorId();
        return ResponseEntity.ok(purchaseService.issuePurchase(tenantId, id, actorId));
    }

    @GetMapping("/{id}/pdf")
    @PreAuthorize("@v2Auth.hasPermission('purchase:view')")
    public ResponseEntity<byte[]> downloadPoPdf(@PathVariable Long id) {
        String tenantId = tenantContext.requireTenantId();
        PurchaseDetailDTO po = purchaseService.getPurchaseById(tenantId, id);

        StringBuilder sb = new StringBuilder();
        sb.append("============================================================\n");
        sb.append("                 PURCHASE ORDER                             \n");
        sb.append("============================================================\n");
        sb.append("PO Number:      ").append(po.getPoNumber()).append("\n");
        sb.append("Date:           ").append(po.getRequestDate()).append("\n");
        sb.append("Status:         ").append(po.getStatus()).append("\n");
        sb.append("Legal Entity:   ").append(po.getLegalEntityName()).append("\n");
        sb.append("Cost Centre:    ").append(po.getCostCentreName()).append(" (").append(po.getCostCentreCode()).append(")\n");
        sb.append("Supplier:       ").append(po.getSupplierName()).append(" (GSTIN: ").append(po.getSupplierGstin()).append(")\n");
        sb.append("Requested By:   ").append(po.getRequesterName()).append("\n");
        sb.append("Delivery Loc:   ").append(po.getDeliveryLocation()).append("\n");
        sb.append("------------------------------------------------------------\n");
        sb.append(String.format("%-4s %-32s %-6s %-12s %-12s\n", "Line", "Item", "Qty", "Unit Price", "Total"));
        sb.append("------------------------------------------------------------\n");
        if (po.getLines() != null) {
            for (PurchaseLineDTO line : po.getLines()) {
                sb.append(String.format("%-4d %-32s %-6d ₹%-11s ₹%-11s\n",
                        line.getLineNo(),
                        line.getItemName().length() > 30 ? line.getItemName().substring(0, 30) : line.getItemName(),
                        line.getQuantity(),
                        line.getUnitPrice(),
                        line.getLineTotal()));
            }
        }
        sb.append("------------------------------------------------------------\n");
        sb.append(String.format("Subtotal:  ₹%s\n", po.getSubtotalAmount()));
        sb.append(String.format("Tax (GST): ₹%s\n", po.getTaxAmount()));
        sb.append(String.format("Total:     ₹%s\n", po.getTotalAmount()));
        sb.append("============================================================\n");

        byte[] bytes = sb.toString().getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + po.getPoNumber() + ".txt\"")
                .contentType(MediaType.TEXT_PLAIN)
                .body(bytes);
    }
}
