package com.register.example.controller;

import com.register.example.entity.AssetMaintenance;
import com.register.example.entity.AssetWarrantyClaim;
import com.register.example.entity.AssetContractAssignment;
import com.register.example.repository.AssetMaintenanceRepository;
import com.register.example.repository.AssetWarrantyClaimRepository;
import com.register.example.repository.AssetContractAssignmentRepository;
import com.register.example.service.AssetStateMachineService;
import com.register.example.service.AssetAuditService;
import com.register.example.entity.AssetLifecycleState;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;
import java.util.Arrays;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/assets/maintenance")
@CrossOrigin(origins = "*")
public class AssetMaintenanceController {

    @Autowired
    private AssetMaintenanceRepository maintenanceRepository;

    @Autowired
    private AssetWarrantyClaimRepository warrantyClaimRepository;

    @Autowired
    private AssetContractAssignmentRepository assignmentRepository;

    @Autowired
    private AssetStateMachineService stateMachineService;

    @Autowired
    private AssetAuditService auditService;

    @Autowired
    private jakarta.servlet.http.HttpServletRequest servletRequest;

    @GetMapping
    public List<AssetMaintenance> getAllMaintenance() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        if (tenantId != null && !tenantId.isBlank()) {
            List<AssetMaintenance> list = maintenanceRepository.findByTenantIdOrderByIdDesc(tenantId);
            if (!list.isEmpty() || "scaloz".equalsIgnoreCase(tenantId)) {
                return list;
            }
            return maintenanceRepository.findByTenantIdOrderByIdDesc("scaloz");
        }
        return maintenanceRepository.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "id"));
    }

    @PostMapping
    public ResponseEntity<?> createMaintenance(@RequestBody AssetMaintenance maintenance, @RequestParam(required = false) String userId) {
        if (maintenance.getAssetId() != null) {
            java.util.List<AssetMaintenance> activeRecords = maintenanceRepository.findByAssetIdAndStatusIn(maintenance.getAssetId(), java.util.Arrays.asList("SCHEDULED", "IN_PROGRESS"));
            if (!activeRecords.isEmpty()) {
                return ResponseEntity.badRequest().body(java.util.Map.of("message", "This asset is already scheduled for maintenance. Please complete or cancel the existing maintenance first."));
            }
            if (maintenance.getScheduledDate() != null) {
                if (maintenanceRepository.existsByAssetIdAndScheduledDate(maintenance.getAssetId(), maintenance.getScheduledDate())) {
                    return ResponseEntity.badRequest().body(java.util.Map.of("message", "A maintenance record is already scheduled for this asset on the selected date."));
                }
            }
        }
        if (maintenance.getAssetId() != null) {
            // Auto-route to Warranty if applicable
            List<AssetContractAssignment> activeWarranties = assignmentRepository.findByAssetIdAndStatusAndRelationshipTypeIn(
                maintenance.getAssetId(), 
                "ACTIVE", 
                Arrays.asList("MANUFACTURER_WARRANTY", "EXTENDED_WARRANTY", "AMC", "WARRANTY")
            );

            if (!activeWarranties.isEmpty()) {
                AssetContractAssignment warranty = activeWarranties.get(0); // Pick first active
                
                // Create Warranty Claim
                AssetWarrantyClaim claim = new AssetWarrantyClaim();
                claim.setClaimNumber("CLM-" + System.currentTimeMillis());
                claim.setAsset(warranty.getAsset());
                claim.setContract(warranty.getContract());
                claim.setIssueDescription(maintenance.getDescription() != null ? maintenance.getDescription() : "Auto-routed from maintenance");
                claim.setClaimDate(LocalDate.now());
                claim.setStatus("OPEN");
                claim.setCostCovered(0.0);
                claim.setNotes("Auto-created from Maintenance Request");
                warrantyClaimRepository.save(claim);

                // Update maintenance record to reflect warranty routing
                maintenance.setMaintenanceType("WARRANTY_CLAIM");
                maintenance.setCost(0.0);
                maintenance.setNotes("Auto-routed to Warranty Claim: " + claim.getClaimNumber());
                maintenance.setStatus("IN_PROGRESS");
            }
        }
        
        if (maintenance.getMaintenanceId() == null || maintenance.getMaintenanceId().isEmpty()) {
            maintenance.setMaintenanceId("MNT-" + System.currentTimeMillis());
        }
        
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        if (tenantId != null && !tenantId.isBlank()) {
            maintenance.setTenantId(tenantId);
        }
        
        AssetMaintenance saved = maintenanceRepository.save(maintenance);

        // Update core asset lifecycle state and audit log
        if (saved.getAssetId() != null) {
            try {
                stateMachineService.transitionState(saved.getAssetId(), AssetLifecycleState.IN_MAINTENANCE);
                String tag = "ASSET-" + saved.getAssetId(); // Fallback if tag unknown, AuditService handles resolution
                auditService.log("MAINTENANCE_SCHEDULED", saved.getAssetId(), tag, userId, null, "Asset sent for maintenance");
            } catch (Exception e) {
                System.err.println("Failed to transition state during maintenance schedule: " + e.getMessage());
            }
        }

        return ResponseEntity.ok(saved);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateMaintenance(@PathVariable Long id, @RequestBody AssetMaintenance details, @RequestParam(required = false) String userId) {
        return maintenanceRepository.findById(id).map(maintenance -> {
            // Check for duplicates if the date or asset is being changed
            Long targetAssetId = details.getAssetId() != null ? details.getAssetId() : maintenance.getAssetId();
            LocalDate targetDate = details.getScheduledDate() != null ? details.getScheduledDate() : maintenance.getScheduledDate();
            
            if (targetAssetId != null) {
                java.util.List<AssetMaintenance> activeRecords = maintenanceRepository.findByAssetIdAndStatusIn(targetAssetId, java.util.Arrays.asList("SCHEDULED", "IN_PROGRESS"));
                if (!activeRecords.isEmpty() && activeRecords.stream().noneMatch(r -> r.getId().equals(maintenance.getId()))) {
                    return ResponseEntity.badRequest().body(java.util.Map.of("message", "This asset is already scheduled for maintenance. Please complete or cancel the existing maintenance first."));
                }
                
                if (targetDate != null) {
                    if (!targetAssetId.equals(maintenance.getAssetId()) || !targetDate.equals(maintenance.getScheduledDate())) {
                        if (maintenanceRepository.existsByAssetIdAndScheduledDate(targetAssetId, targetDate)) {
                            return ResponseEntity.badRequest().body(java.util.Map.of("message", "A maintenance record is already scheduled for this asset on the selected date."));
                        }
                    }
                }
            }

            if (details.getAssetId() != null) maintenance.setAssetId(details.getAssetId());
            if (details.getMaintenanceType() != null) maintenance.setMaintenanceType(details.getMaintenanceType());
            if (details.getType() != null) maintenance.setType(details.getType());
            if (details.getVendorId() != null) maintenance.setVendorId(details.getVendorId());
            if (details.getVendor() != null) maintenance.setVendor(details.getVendor());
            if (details.getScheduledDate() != null) maintenance.setScheduledDate(details.getScheduledDate());
            if (details.getCompletedDate() != null) maintenance.setCompletedDate(details.getCompletedDate());
            if (details.getCost() != null) maintenance.setCost(details.getCost());
            
            boolean statusChangedToCompleted = false;
            if (details.getStatus() != null) {
                if (!"COMPLETED".equalsIgnoreCase(maintenance.getStatus()) && "COMPLETED".equalsIgnoreCase(details.getStatus())) {
                    statusChangedToCompleted = true;
                }
                maintenance.setStatus(details.getStatus());
            }
            
            if (details.getNotes() != null) maintenance.setNotes(details.getNotes());
            if (details.getDescription() != null) maintenance.setDescription(details.getDescription());
            if (details.getPerformedBy() != null) maintenance.setPerformedBy(details.getPerformedBy());
            
            AssetMaintenance saved = maintenanceRepository.save(maintenance);
            
            if (statusChangedToCompleted && saved.getAssetId() != null) {
                try {
                    stateMachineService.returnFromMaintenance(saved.getAssetId());
                    String tag = "ASSET-" + saved.getAssetId();
                    auditService.log("MAINTENANCE_COMPLETED", saved.getAssetId(), tag, userId, null, "Asset returned from maintenance");
                } catch (Exception e) {
                    System.err.println("Failed to transition state during maintenance completion: " + e.getMessage());
                }
            }
            
            return ResponseEntity.ok((Object) saved);
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteMaintenance(@PathVariable Long id, @RequestParam(required = false) String userId) {
        return maintenanceRepository.findById(id).map(maintenance -> {
            maintenanceRepository.delete(maintenance);
            return ResponseEntity.ok().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/counts")
    public ResponseEntity<java.util.Map<String, Object>> getMaintenanceCounts() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        List<AssetMaintenance> all;
        if (tenantId != null && !tenantId.isBlank()) {
            all = maintenanceRepository.findByTenantIdOrderByIdDesc(tenantId);
        } else {
            all = maintenanceRepository.findAll();
        }
        
        long scheduled = all.stream().filter(m -> "SCHEDULED".equalsIgnoreCase(m.getStatus())).count();
        long inProgress = all.stream().filter(m -> "IN_PROGRESS".equalsIgnoreCase(m.getStatus())).count();
        
        java.util.Map<String, Object> counts = new java.util.HashMap<>();
        counts.put("scheduled", scheduled);
        counts.put("inProgress", inProgress);
        counts.put("total", all.size());
        
        return ResponseEntity.ok(counts);
    }

    @GetMapping("/claims/asset/{assetId}")
    public List<AssetWarrantyClaim> getClaimsByAsset(@PathVariable Long assetId) {
        return warrantyClaimRepository.findByAssetId(assetId);
    }
}
