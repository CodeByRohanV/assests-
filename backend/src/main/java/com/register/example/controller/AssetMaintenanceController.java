package com.register.example.controller;

import com.register.example.dto.*;
import com.register.example.entity.*;
import com.register.example.service.AssetMaintenanceService;
import com.register.example.service.MaintenancePlanService;
import com.register.example.repository.AssetWarrantyClaimRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/assets/maintenance")
@CrossOrigin(origins = "*")
public class AssetMaintenanceController {

    @Autowired
    private AssetMaintenanceService maintenanceService;

    @Autowired
    private MaintenancePlanService planService;

    @Autowired
    private AssetWarrantyClaimRepository warrantyClaimRepository;

    @Autowired
    private HttpServletRequest servletRequest;

    private String getTenantId() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        if (tenantId == null || tenantId.isBlank()) {
            tenantId = servletRequest.getHeader("X-Tenant-ID");
        }
        return (tenantId != null && !tenantId.isBlank()) ? tenantId : "scaloz";
    }

    @GetMapping
    public List<AssetMaintenance> getAllMaintenance(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String priority,
            @RequestParam(required = false) String search) {
        return maintenanceService.getAllWorkOrders(getTenantId(), status, type, priority, search);
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getMaintenanceById(@PathVariable Long id) {
        try {
            AssetMaintenance wo = maintenanceService.getWorkOrderById(id);
            return ResponseEntity.ok(wo);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @PostMapping
    public ResponseEntity<?> createMaintenance(@RequestBody WorkOrderRequestDTO request,
            @RequestParam(required = false) String userId) {
        try {
            // Handle legacy type mapping if type was passed as string
            if (request.getType() == null && request.getMaintenanceType() != null) {
                try {
                    request.setType(MaintenanceType.valueOf(request.getMaintenanceType().toUpperCase()));
                } catch (Exception ignored) {
                    request.setType(MaintenanceType.CORRECTIVE);
                }
            }

            AssetMaintenance saved = maintenanceService.createWorkOrder(request, getTenantId(), userId);
            return ResponseEntity.ok(saved);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("message", "Error creating work order: " + e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateMaintenance(@PathVariable Long id, @RequestBody WorkOrderRequestDTO request,
            @RequestParam(required = false) String userId) {
        try {
            AssetMaintenance updated = maintenanceService.updateWorkOrder(id, request, userId);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("message", "Error updating work order: " + e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteMaintenance(@PathVariable Long id,
            @RequestParam(required = false) String userId) {
        try {
            maintenanceService.deleteWorkOrder(id, userId);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @PostMapping("/{id}/transition")
    public ResponseEntity<?> transitionStatus(@PathVariable Long id, @RequestBody StatusTransitionDTO transition,
            @RequestParam(required = false) String userId) {
        try {
            AssetMaintenance transitioned = maintenanceService.transitionStatus(id, transition, userId);
            return ResponseEntity.ok(transitioned);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("message", "Error transitioning status: " + e.getMessage()));
        }
    }

    @PostMapping("/{id}/complete")
    public ResponseEntity<?> completeWorkOrder(@PathVariable Long id, @RequestBody WorkOrderCompletionDTO completion,
            @RequestParam(required = false) String userId) {
        try {
            AssetMaintenance completed = maintenanceService.completeWorkOrder(id, completion, userId);
            return ResponseEntity.ok(completed);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("message", "Error completing work order: " + e.getMessage()));
        }
    }

    @PostMapping("/{id}/verify")
    public ResponseEntity<?> verifyWorkOrder(@PathVariable Long id, @RequestBody WorkOrderVerificationDTO verification,
            @RequestParam(required = false) String userId) {
        try {
            AssetMaintenance verified = maintenanceService.verifyWorkOrder(id, verification, userId);
            return ResponseEntity.ok(verified);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("message", "Error verifying work order: " + e.getMessage()));
        }
    }

    @PutMapping("/{id}/checklist/{itemId}")
    public ResponseEntity<?> toggleChecklistItem(
            @PathVariable Long id,
            @PathVariable Long itemId,
            @RequestParam boolean completed,
            @RequestParam(required = false) String userId) {
        try {
            WorkOrderChecklistItem item = maintenanceService.toggleChecklistItem(id, itemId, completed, userId);
            return ResponseEntity.ok(item);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @GetMapping("/kpis")
    public ResponseEntity<MaintenanceKPIDTO> getKPIs() {
        MaintenanceKPIDTO kpis = maintenanceService.getKPIs(getTenantId());
        return ResponseEntity.ok(kpis);
    }

    @GetMapping("/counts")
    public ResponseEntity<Map<String, Object>> getMaintenanceCounts() {
        MaintenanceKPIDTO kpis = maintenanceService.getKPIs(getTenantId());
        Map<String, Object> counts = new HashMap<>();
        counts.put("scheduled", kpis.getOpenCount());
        counts.put("inProgress", kpis.getInProgressCount());
        counts.put("total", kpis.getTotalCount());
        return ResponseEntity.ok(counts);
    }

    @GetMapping("/claims/asset/{assetId}")
    public List<AssetWarrantyClaim> getClaimsByAsset(@PathVariable Long assetId) {
        return warrantyClaimRepository.findByAssetId(assetId);
    }

    // --- Maintenance Plan Endpoints ---

    @GetMapping("/plans")
    public List<MaintenancePlan> getAllPlans() {
        return planService.getAllPlans(getTenantId());
    }

    @GetMapping("/plans/{id}")
    public ResponseEntity<?> getPlanById(@PathVariable Long id) {
        try {
            MaintenancePlan plan = planService.getPlanById(id);
            return ResponseEntity.ok(plan);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @PostMapping("/plans")
    public ResponseEntity<?> createPlan(@RequestBody MaintenancePlanDTO planDto,
            @RequestParam(required = false) String userId) {
        try {
            MaintenancePlan created = planService.createPlan(planDto, getTenantId(), userId);
            return ResponseEntity.ok(created);
        } catch (IllegalArgumentException | IllegalStateException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("message", "Error creating plan: " + e.getMessage()));
        }
    }

    @PutMapping("/plans/{id}")
    public ResponseEntity<?> updatePlan(@PathVariable Long id, @RequestBody MaintenancePlanDTO planDto,
            @RequestParam(required = false) String userId) {
        try {
            MaintenancePlan updated = planService.updatePlan(id, planDto, userId);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("message", "Error updating plan: " + e.getMessage()));
        }
    }

    @PutMapping("/plans/{id}/toggle-active")
    public ResponseEntity<?> togglePlanActive(@PathVariable Long id, @RequestParam boolean active,
            @RequestParam(required = false) String userId) {
        try {
            MaintenancePlan updated = planService.togglePlanActive(id, active, userId);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @DeleteMapping("/plans/{id}")
    public ResponseEntity<Void> deletePlan(@PathVariable Long id, @RequestParam(required = false) String userId) {
        try {
            planService.deletePlan(id, userId);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @PostMapping("/plans/trigger-scheduler")
    public ResponseEntity<Map<String, Object>> triggerScheduler() {
        int generated = planService.generateDuePreventiveWorkOrders();
        return ResponseEntity.ok(Map.of(
                "message", "Preventive Maintenance scheduler triggered successfully.",
                "workOrdersGenerated", generated));
    }
}
