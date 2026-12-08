package com.register.example.controller;

import com.register.example.entity.AssetPurchaseOrder;
import com.register.example.entity.AssetPurchaseOrderItem;
import com.register.example.repository.AssetPurchaseOrderRepository;
import com.register.example.repository.AssetPurchaseOrderItemRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/asset-purchase-orders")
@CrossOrigin(origins = "*")
public class AssetPurchaseOrderController {

    @Autowired
    private AssetPurchaseOrderRepository poRepository;

    @Autowired
    private AssetPurchaseOrderItemRepository poItemRepository;

    @GetMapping
    public List<Map<String, Object>> getAllPurchaseOrders(jakarta.servlet.http.HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId == null || tenantId.isBlank()) {
            return java.util.Collections.emptyList();
        }
        return poRepository.findByTenantId(tenantId).stream().map(po -> {
            Map<String, Object> map = new java.util.HashMap<>();
            map.put("id", po.getId());
            map.put("poNumber", po.getPoNumber());
            map.put("vendorId", po.getVendorId());
            map.put("requestedById", po.getRequestedById());
            map.put("approvedById", po.getApprovedById());
            map.put("orderDate", po.getOrderDate());
            map.put("expectedDeliveryDate", po.getExpectedDeliveryDate());
            map.put("totalAmount", po.getTotalAmount());
            map.put("status", po.getStatus());
            map.put("notes", po.getNotes());
            map.put("createdAt", po.getCreatedAt());
            map.put("updatedAt", po.getUpdatedAt());
            
            String primaryItemName = null;
            List<AssetPurchaseOrderItem> items = poItemRepository.findByPurchaseOrderId(po.getId());
            if (items != null && !items.isEmpty()) {
                primaryItemName = items.get(0).getDescription();
            }
            map.put("primaryItemName", primaryItemName);
            
            return map;
        }).collect(java.util.stream.Collectors.toList());
    }

    @PostMapping
    @org.springframework.transaction.annotation.Transactional
    public ResponseEntity<?> createPurchaseOrder(@RequestBody Map<String, Object> payload, jakarta.servlet.http.HttpServletRequest request) {
        try {
            String tenantId = (String) request.getAttribute("X-Tenant-ID");
            if (tenantId == null || tenantId.isBlank()) {
                return ResponseEntity.badRequest().body("Tenant ID is required.");
            }
            AssetPurchaseOrder po = new AssetPurchaseOrder();
            po.setTenantId(tenantId);
            
            // Auto-generate PO Number
            po.setPoNumber("PO-" + System.currentTimeMillis());
            
            if (payload.containsKey("vendorId") && payload.get("vendorId") != null && !payload.get("vendorId").toString().isEmpty()) {
                po.setVendorId(Long.valueOf(payload.get("vendorId").toString()));
            }
            if (payload.containsKey("expectedDeliveryDate") && payload.get("expectedDeliveryDate") != null && !payload.get("expectedDeliveryDate").toString().isEmpty()) {
                po.setExpectedDeliveryDate(java.time.LocalDate.parse(payload.get("expectedDeliveryDate").toString()));
            }
            if (payload.containsKey("notes")) {
                po.setNotes((String) payload.get("notes"));
            }
            po.setOrderDate(java.time.LocalDate.now());
            po.setStatus("DRAFT");
            po.setTotalAmount(0.0);
            
            AssetPurchaseOrder savedPo = poRepository.save(po);
            
            double totalAmount = 0.0;
            
            if (payload.containsKey("items")) {
                List<Map<String, Object>> items = (List<Map<String, Object>>) payload.get("items");
                for (Map<String, Object> itemData : items) {
                    AssetPurchaseOrderItem item = new AssetPurchaseOrderItem();
                    item.setPurchaseOrderId(savedPo.getId());
                    if (itemData.containsKey("categoryId") && itemData.get("categoryId") != null && !itemData.get("categoryId").toString().isEmpty()) {
                        item.setAssetCategoryId(Long.valueOf(itemData.get("categoryId").toString()));
                    }
                    if (itemData.containsKey("description")) {
                        item.setDescription((String) itemData.get("description"));
                    }
                    if (itemData.containsKey("quantityOrdered")) {
                        item.setQuantity(Integer.valueOf(itemData.get("quantityOrdered").toString()));
                    }
                    if (itemData.containsKey("unitPrice")) {
                        item.setUnitPrice(Double.valueOf(itemData.get("unitPrice").toString()));
                        double itemTotal = (item.getQuantity() != null ? item.getQuantity() : 0) * item.getUnitPrice();
                        item.setTotalPrice(itemTotal);
                        totalAmount += itemTotal;
                    }
                    item.setReceivedQuantity(0);
                    poItemRepository.save(item);
                }
            }
            
            savedPo.setTotalAmount(totalAmount);
            poRepository.save(savedPo);
            
            return ResponseEntity.ok(savedPo);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.badRequest().body("Failed to create PO: " + e.getMessage());
        }
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<AssetPurchaseOrder> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> payload, jakarta.servlet.http.HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId == null || tenantId.isBlank()) {
            return ResponseEntity.notFound().build();
        }
        return poRepository.findById(id)
                .filter(po -> tenantId.equalsIgnoreCase(po.getTenantId()))
                .map(po -> {
            po.setStatus(payload.get("status"));
            return ResponseEntity.ok(poRepository.save(po));
        }).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/items")
    public List<AssetPurchaseOrderItem> getPurchaseOrderItems(@PathVariable Long id, jakarta.servlet.http.HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId == null || tenantId.isBlank()) {
            return java.util.Collections.emptyList();
        }
        return poRepository.findById(id)
                .filter(po -> tenantId.equalsIgnoreCase(po.getTenantId()))
                .map(po -> poItemRepository.findByPurchaseOrderId(id))
                .orElse(java.util.Collections.emptyList());
    }

    @PostMapping("/{poId}/items/{itemId}/receive")
    public ResponseEntity<AssetPurchaseOrderItem> receiveItem(
            @PathVariable Long poId, 
            @PathVariable Long itemId, 
            @RequestBody Map<String, Integer> payload,
            jakarta.servlet.http.HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId == null || tenantId.isBlank()) {
            return ResponseEntity.notFound().build();
        }
        boolean ownsPo = poRepository.findById(poId)
                .map(po -> tenantId.equalsIgnoreCase(po.getTenantId()))
                .orElse(false);
        if (!ownsPo) {
            return ResponseEntity.notFound().build();
        }
        return poItemRepository.findById(itemId)
                .filter(item -> poId.equals(item.getPurchaseOrderId()))
                .map(item -> {
            Integer currentReceived = item.getReceivedQuantity() != null ? item.getReceivedQuantity() : 0;
            Integer receivedNow = payload.get("quantityToReceive");
            if (receivedNow == null) receivedNow = 0;
            item.setReceivedQuantity(currentReceived + receivedNow);
            return ResponseEntity.ok(poItemRepository.save(item));
        }).orElse(ResponseEntity.notFound().build());
    }
}
