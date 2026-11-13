package com.register.example.controller;

import com.register.example.entity.*;
import com.register.example.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/procurement")
@CrossOrigin(origins = "*")
public class ProcurementWorkflowController {

    @Autowired
    private AssetGoodsReceiptRepository goodsReceiptRepo;

    @Autowired
    private AssetGoodsReceiptItemRepository goodsReceiptItemRepo;

    @Autowired
    private AssetPendingRegistrationRepository pendingRegistrationRepo;

    @Autowired
    private AssetPurchaseOrderRepository poRepo;

    @Autowired
    private AssetPurchaseOrderItemRepository poItemRepo;
    
    @Autowired
    private AssetMasterRepository assetMasterRepo;
    
    @Autowired
    private AssetCategoryRepository categoryRepo;

    @Autowired
    private AssetContractRepository contractRepo;

    @Autowired
    private AssetContractAssignmentRepository assignmentRepo;

    @PostMapping("/goods-receipts")
    @Transactional
    public ResponseEntity<?> createGoodsReceipt(@RequestBody Map<String, Object> payload) {
        try {
            Long poId = Long.valueOf(payload.get("purchaseOrderId").toString());
            String invoiceReference = (String) payload.get("invoiceReference");
            String remarks = (String) payload.get("remarks");
            String receiptDateStr = (String) payload.get("receiptDate");
            LocalDate receiptDate = receiptDateStr != null ? LocalDate.parse(receiptDateStr) : LocalDate.now();

            Optional<AssetPurchaseOrder> poOpt = poRepo.findById(poId);
            if (!poOpt.isPresent()) return ResponseEntity.badRequest().body("PO not found");
            AssetPurchaseOrder po = poOpt.get();

            // 1. Create Goods Receipt
            AssetGoodsReceipt receipt = new AssetGoodsReceipt();
            receipt.setPurchaseOrderId(poId);
            receipt.setInvoiceReference(invoiceReference);
            receipt.setRemarks(remarks);
            receipt.setReceiptDate(receiptDate);
            receipt = goodsReceiptRepo.save(receipt);

            // 2. Process Items
            List<Map<String, Object>> items = (List<Map<String, Object>>) payload.get("items");
            for (Map<String, Object> itemData : items) {
                Long itemId = Long.valueOf(itemData.get("purchaseOrderItemId").toString());
                Integer receivedQty = Integer.valueOf(itemData.get("receivedQuantity").toString());

                if (receivedQty > 0) {
                    Optional<AssetPurchaseOrderItem> poItemOpt = poItemRepo.findById(itemId);
                    if (poItemOpt.isPresent()) {
                        AssetPurchaseOrderItem poItem = poItemOpt.get();
                        
                        // Update PO Item received quantity
                        int currentRecv = poItem.getReceivedQuantity() != null ? poItem.getReceivedQuantity() : 0;
                        poItem.setReceivedQuantity(currentRecv + receivedQty);
                        poItemRepo.save(poItem);

                        // Create Goods Receipt Item
                        AssetGoodsReceiptItem grItem = new AssetGoodsReceiptItem();
                        grItem.setGoodsReceiptId(receipt.getId());
                        grItem.setPurchaseOrderItemId(itemId);
                        grItem.setReceivedQuantity(receivedQty);
                        goodsReceiptItemRepo.save(grItem);

                        // Create Pending Registrations (1 per physical asset)
                        for (int i = 0; i < receivedQty; i++) {
                            AssetPendingRegistration reg = new AssetPendingRegistration();
                            reg.setGoodsReceiptId(receipt.getId());
                            reg.setPurchaseOrderId(poId);
                            reg.setPurchaseOrderItemId(itemId);
                            reg.setCategoryId(poItem.getAssetCategoryId());
                            reg.setVendorId(po.getVendorId());
                            reg.setPoNumber(po.getPoNumber());
                            reg.setUnitPrice(poItem.getUnitPrice());
                            reg.setPurchaseDate(po.getOrderDate());
                            
                            // Placeholder for warranty, etc.
                            pendingRegistrationRepo.save(reg);
                        }
                    }
                }
            }

            // Determine if fully received
            boolean allFullyReceived = true;
            List<AssetPurchaseOrderItem> allItems = poItemRepo.findByPurchaseOrderId(poId);
            for (AssetPurchaseOrderItem item : allItems) {
                int ord = item.getQuantity() != null ? item.getQuantity() : 0;
                int rec = item.getReceivedQuantity() != null ? item.getReceivedQuantity() : 0;
                if (rec < ord) {
                    allFullyReceived = false;
                    break;
                }
            }
            
            if (allFullyReceived) {
                po.setStatus("RECEIVED");
            } else {
                po.setStatus("PARTIALLY_RECEIVED");
            }
            poRepo.save(po);

            return ResponseEntity.ok(receipt);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body("Error processing goods receipt: " + e.getMessage());
        }
    }

    @GetMapping("/pending-registrations")
    public ResponseEntity<List<AssetPendingRegistration>> getPendingRegistrations() {
        return ResponseEntity.ok(pendingRegistrationRepo.findByStatus("PENDING"));
    }

    @PostMapping("/pending-registrations/{id}/complete")
    @Transactional
    public ResponseEntity<?> completeRegistration(@PathVariable Long id, @RequestBody Map<String, Object> payload) {
        try {
            Optional<AssetPendingRegistration> pendingOpt = pendingRegistrationRepo.findById(id);
            if (!pendingOpt.isPresent()) return ResponseEntity.badRequest().body("Pending registration not found");
            
            AssetPendingRegistration pending = pendingOpt.get();
            if ("REGISTERED".equals(pending.getStatus())) {
                return ResponseEntity.badRequest().body("Already registered");
            }

            // Extract unique asset data
            String assetTag = (String) payload.get("assetTag");
            String serialNumber = (String) payload.get("serialNumber");
            String location = (String) payload.get("location");
            String notes = (String) payload.get("notes");

            // Create AssetMaster
            AssetMaster asset = new AssetMaster();
            
            // Set required category
            Optional<AssetCategory> catOpt = categoryRepo.findById(pending.getCategoryId());
            if (catOpt.isPresent()) {
                asset.setCategory(catOpt.get());
            } else {
                return ResponseEntity.badRequest().body("Invalid Category ID");
            }
            
            // Generate Asset ID
            String generatedId = "AST-" + System.currentTimeMillis() + "-" + (int)(Math.random() * 1000);
            asset.setAssetId(generatedId);
            
            asset.setLocation(location);
            asset.setNotes(notes);
            asset.setPrice(pending.getUnitPrice());
            asset.setCreationMode(AssetMaster.CreationMode.EXTERNAL);
            asset.setSourceSystem("PROCUREMENT");
            
            // Store dynamic values
            Map<String, String> dynamicValues = new java.util.HashMap<>();
            dynamicValues.put("Asset Tag", assetTag);
            dynamicValues.put("Serial Number", serialNumber);
            dynamicValues.put("PO Number", pending.getPoNumber());
            dynamicValues.put("Status", AssetMaster.Constants.IN_STOCK);
            dynamicValues.put("Condition", "New");
            
            if (pending.getPurchaseOrderItemId() != null) {
                Optional<AssetPurchaseOrderItem> poItemOpt = poItemRepo.findById(pending.getPurchaseOrderItemId());
                if (poItemOpt.isPresent() && poItemOpt.get().getDescription() != null) {
                    dynamicValues.put("Asset Model Name", poItemOpt.get().getDescription());
                }
            }
            
            if (pending.getPurchaseDate() != null) {
                dynamicValues.put("Purchase Date", pending.getPurchaseDate().toString());
            }
            asset.setDynamicValues(dynamicValues);
            
            AssetMaster savedAsset = assetMasterRepo.save(asset);

            // Auto-attach Contracts using Assignments
            if (pending.getPurchaseOrderId() != null) {
                List<AssetContract> contracts = contractRepo.findByPurchaseOrderId(pending.getPurchaseOrderId());
                for (AssetContract contract : contracts) {
                    AssetContractAssignment assignment = new AssetContractAssignment();
                    assignment.setAsset(savedAsset);
                    assignment.setContract(contract);
                    assignment.setRelationshipType(contract.getContractType());
                    assignment.setEffectiveFrom(contract.getStartDate());
                    assignment.setEffectiveTo(contract.getEndDate());
                    assignment.setAssignedBy("System Procurement");
                    assignmentRepo.save(assignment);
                }
            }

            pending.setStatus("REGISTERED");
            pendingRegistrationRepo.save(pending);

            return ResponseEntity.ok(savedAsset);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body("Error completing registration: " + e.getMessage());
        }
    }

    @PostMapping("/pending-registrations/bulk-complete")
    @Transactional
    public ResponseEntity<?> completeBulkRegistration(@RequestBody List<Map<String, Object>> payloads) {
        try {
            List<AssetMaster> savedAssets = new java.util.ArrayList<>();
            
            for (Map<String, Object> payload : payloads) {
                Object idObj = payload.get("id");
                if (idObj == null) continue;
                Long id = Long.valueOf(idObj.toString());
                
                Optional<AssetPendingRegistration> pendingOpt = pendingRegistrationRepo.findById(id);
                if (!pendingOpt.isPresent()) continue;
                
                AssetPendingRegistration pending = pendingOpt.get();
                if ("REGISTERED".equals(pending.getStatus())) {
                    continue;
                }

                String assetTag = (String) payload.get("assetTag");
                String serialNumber = (String) payload.get("serialNumber");
                String location = (String) payload.get("location");
                String notes = (String) payload.get("notes");
                String condition = (String) payload.get("condition");
                if (condition == null || condition.trim().isEmpty()) {
                    condition = "New";
                }

                AssetMaster asset = new AssetMaster();
                
                Optional<AssetCategory> catOpt = categoryRepo.findById(pending.getCategoryId());
                if (catOpt.isPresent()) {
                    asset.setCategory(catOpt.get());
                } else {
                    return ResponseEntity.badRequest().body("Invalid Category ID for asset " + assetTag);
                }
                
                String generatedId = "AST-" + System.currentTimeMillis() + "-" + (int)(Math.random() * 1000);
                asset.setAssetId(generatedId);
                
                asset.setLocation(location);
                asset.setNotes(notes);
                asset.setPrice(pending.getUnitPrice());
                asset.setCreationMode(AssetMaster.CreationMode.EXTERNAL);
                asset.setSourceSystem("PROCUREMENT");
                
                Map<String, String> dynamicValues = new java.util.HashMap<>();
                dynamicValues.put("Asset Tag", assetTag);
                dynamicValues.put("Serial Number", serialNumber);
                dynamicValues.put("PO Number", pending.getPoNumber());
                dynamicValues.put("Status", AssetMaster.Constants.IN_STOCK);
                dynamicValues.put("Condition", condition);
                
                if (pending.getPurchaseOrderItemId() != null) {
                    Optional<AssetPurchaseOrderItem> poItemOpt = poItemRepo.findById(pending.getPurchaseOrderItemId());
                    if (poItemOpt.isPresent() && poItemOpt.get().getDescription() != null) {
                        dynamicValues.put("Asset Model Name", poItemOpt.get().getDescription());
                    }
                }
                
                if (pending.getPurchaseDate() != null) {
                    dynamicValues.put("Purchase Date", pending.getPurchaseDate().toString());
                }
                asset.setDynamicValues(dynamicValues);
                
                AssetMaster savedAsset = assetMasterRepo.save(asset);
                savedAssets.add(savedAsset);

                if (pending.getPurchaseOrderId() != null) {
                    List<AssetContract> contracts = contractRepo.findByPurchaseOrderId(pending.getPurchaseOrderId());
                    for (AssetContract contract : contracts) {
                        AssetContractAssignment assignment = new AssetContractAssignment();
                        assignment.setAsset(savedAsset);
                        assignment.setContract(contract);
                        assignment.setRelationshipType(contract.getContractType());
                        assignment.setEffectiveFrom(contract.getStartDate());
                        assignment.setEffectiveTo(contract.getEndDate());
                        assignment.setAssignedBy("System Procurement");
                        assignmentRepo.save(assignment);
                    }
                }

                pending.setStatus("REGISTERED");
                pendingRegistrationRepo.save(pending);
            }
            return ResponseEntity.ok(savedAssets);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body("Error completing bulk registration: " + e.getMessage());
        }
    }
}
