package com.register.example.procurementv2.controller;

import com.register.example.entity.procurementv2.*;
import com.register.example.payload.EmployeeSummaryDTO;
import com.register.example.procurementv2.security.ProcurementPermission;
import com.register.example.procurementv2.security.ProcurementRole;
import com.register.example.procurementv2.security.ProcurementSecurityService;
import com.register.example.procurementv2.security.V2TenantContext;
import com.register.example.procurementv2.service.NumberSeriesService;
import com.register.example.procurementv2.service.ProcurementSettingsService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.*;

@RestController
@RequestMapping("/api/procurement-v2")
public class ProcurementSettingsController {

    private final V2TenantContext tenantContext;
    private final ProcurementSecurityService securityService;
    private final ProcurementSettingsService settingsService;
    private final NumberSeriesService numberSeriesService;

    public ProcurementSettingsController(V2TenantContext tenantContext,
                                         ProcurementSecurityService securityService,
                                         ProcurementSettingsService settingsService,
                                         NumberSeriesService numberSeriesService) {
        this.tenantContext = tenantContext;
        this.securityService = securityService;
        this.settingsService = settingsService;
        this.numberSeriesService = numberSeriesService;
    }

    @GetMapping("/me/permissions")
    public ResponseEntity<Map<String, Object>> getMyPermissions() {
        String tenantId = tenantContext.requireTenantId();
        String actorId = tenantContext.currentActorId();
        settingsService.ensureTenantBootstrapped(tenantId);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("tenantId", tenantId);
        out.put("actorId", actorId);
        out.put("actorName", securityService.resolveEmployeeDisplayName(tenantId, actorId));
        out.put("roles", securityService.getEffectiveRoles(tenantId, actorId));
        out.put("permissions", securityService.getEffectivePermissions(tenantId, actorId));
        out.put("legalEntities", settingsService.listLegalEntities(tenantId));

        List<Map<String, Object>> roleCatalog = new ArrayList<>();
        for (ProcurementRole r : ProcurementRole.values()) {
            roleCatalog.add(Map.of(
                    "code", r.name(),
                    "permissions", r.getPermissionCodes()
            ));
        }
        out.put("roleCatalog", roleCatalog);
        out.put("allPermissions", Arrays.stream(ProcurementPermission.values()).map(ProcurementPermission::getCode).toList());
        return ResponseEntity.ok(out);
    }

    @GetMapping("/settings")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<Map<String, Object>> getSettings() {
        return ResponseEntity.ok(settingsService.getSettingsPayload(tenantContext.requireTenantId()));
    }

    @PutMapping("/settings")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<Map<String, Object>> updateSettings(@RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(settingsService.updateSettings(
                tenantContext.requireTenantId(), body, tenantContext.currentActorId()));
    }

    @GetMapping("/settings/legal-entities")
    public ResponseEntity<List<FinLegalEntity>> listLegalEntities() {
        String tenantId = tenantContext.requireTenantId();
        settingsService.ensureTenantBootstrapped(tenantId);
        return ResponseEntity.ok(settingsService.listLegalEntities(tenantId));
    }

    @PostMapping("/settings/legal-entities")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<FinLegalEntity> createLegalEntity(@RequestBody FinLegalEntity payload) {
        return ResponseEntity.ok(settingsService.saveLegalEntity(
                tenantContext.requireTenantId(), null, payload, tenantContext.currentActorId()));
    }

    @PutMapping("/settings/legal-entities/{id}")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<FinLegalEntity> updateLegalEntity(@PathVariable Long id, @RequestBody FinLegalEntity payload) {
        return ResponseEntity.ok(settingsService.saveLegalEntity(
                tenantContext.requireTenantId(), id, payload, tenantContext.currentActorId()));
    }

    @GetMapping("/settings/cost-centres")
    public ResponseEntity<List<FinCostCentre>> listCostCentres() {
        String tenantId = tenantContext.requireTenantId();
        settingsService.ensureTenantBootstrapped(tenantId);
        return ResponseEntity.ok(settingsService.listCostCentres(tenantId));
    }

    @PostMapping("/settings/cost-centres")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<FinCostCentre> createCostCentre(@RequestBody FinCostCentre payload) {
        return ResponseEntity.ok(settingsService.saveCostCentre(
                tenantContext.requireTenantId(), null, payload, tenantContext.currentActorId()));
    }

    @PutMapping("/settings/cost-centres/{id}")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<FinCostCentre> updateCostCentre(@PathVariable Long id, @RequestBody FinCostCentre payload) {
        return ResponseEntity.ok(settingsService.saveCostCentre(
                tenantContext.requireTenantId(), id, payload, tenantContext.currentActorId()));
    }

    @GetMapping("/settings/budgets")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings') or @v2Auth.hasPermission('purchase:view_all')")
    public ResponseEntity<List<FinBudget>> listBudgets(@RequestParam(required = false) String financialYear) {
        return ResponseEntity.ok(settingsService.listBudgets(tenantContext.requireTenantId(), financialYear));
    }

    @PutMapping("/settings/budgets")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<FinBudget> upsertBudget(@RequestBody Map<String, Object> body) {
        Long costCentreId = Long.valueOf(String.valueOf(body.get("costCentreId")));
        Long legalEntityId = body.get("legalEntityId") != null ? Long.valueOf(String.valueOf(body.get("legalEntityId"))) : null;
        String financialYear = body.get("financialYear") != null ? String.valueOf(body.get("financialYear")) : null;
        Integer quarter = body.get("quarter") != null ? Integer.valueOf(String.valueOf(body.get("quarter"))) : 0;
        BigDecimal allocatedAmount = new BigDecimal(String.valueOf(body.get("allocatedAmount")));
        String notes = body.get("notes") != null ? String.valueOf(body.get("notes")) : null;
        return ResponseEntity.ok(settingsService.upsertBudget(
                tenantContext.requireTenantId(), costCentreId, legalEntityId, financialYear,
                quarter, allocatedAmount, notes, tenantContext.currentActorId()));
    }

    @GetMapping("/settings/roles")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<List<FinUserRole>> listRoles() {
        return ResponseEntity.ok(settingsService.listRoleAssignments(tenantContext.requireTenantId()));
    }

    @GetMapping("/settings/employees")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings') or @v2Auth.hasPermission('purchase:view_all')")
    public ResponseEntity<List<EmployeeSummaryDTO>> listEmployees() {
        return ResponseEntity.ok(settingsService.listTenantEmployees(tenantContext.requireTenantId()));
    }

    @PostMapping("/settings/roles")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<FinUserRole> assignRole(@RequestBody Map<String, Object> body) {
        String employeeId = String.valueOf(body.get("employeeId"));
        String roleCode = String.valueOf(body.get("roleCode"));
        return ResponseEntity.ok(settingsService.assignRole(
                tenantContext.requireTenantId(), employeeId, roleCode, tenantContext.currentActorId()));
    }

    @DeleteMapping("/settings/roles/{id}")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<Map<String, Object>> revokeRole(@PathVariable Long id) {
        settingsService.revokeRole(tenantContext.requireTenantId(), id, tenantContext.currentActorId());
        return ResponseEntity.ok(Map.of("status", "revoked", "id", id));
    }

    @GetMapping("/settings/number-series")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<List<FinNumberSeries>> listNumberSeries() {
        String tenantId = tenantContext.requireTenantId();
        settingsService.ensureTenantBootstrapped(tenantId);
        return ResponseEntity.ok(numberSeriesService.listSeries(tenantId));
    }

    @PutMapping("/settings/number-series/{id}")
    @PreAuthorize("@v2Auth.hasPermission('finance:settings')")
    public ResponseEntity<FinNumberSeries> updateNumberSeries(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        String prefix = body.get("prefix") != null ? String.valueOf(body.get("prefix")) : null;
        Long nextSeq = body.get("nextSeq") != null ? Long.valueOf(String.valueOf(body.get("nextSeq"))) : null;
        Integer padLength = body.get("padLength") != null ? Integer.valueOf(String.valueOf(body.get("padLength"))) : null;
        return ResponseEntity.ok(numberSeriesService.updateSeries(
                tenantContext.requireTenantId(), id, prefix, nextSeq, padLength));
    }
}
