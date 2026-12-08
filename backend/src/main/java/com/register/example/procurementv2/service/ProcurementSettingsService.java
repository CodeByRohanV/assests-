package com.register.example.procurementv2.service;

import com.register.example.entity.Employee;
import com.register.example.entity.procurementv2.*;
import com.register.example.payload.EmployeeSummaryDTO;
import com.register.example.procurementv2.exception.V2BadRequestException;
import com.register.example.procurementv2.exception.V2ConflictException;
import com.register.example.procurementv2.exception.V2ResourceNotFoundException;
import com.register.example.procurementv2.security.ProcurementRole;
import com.register.example.repository.EmployeeRepository;
import com.register.example.repository.procurementv2.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

@Service
public class ProcurementSettingsService {

    private final FinProcurementSettingsRepository settingsRepository;
    private final FinLegalEntityRepository legalEntityRepository;
    private final FinCostCentreRepository costCentreRepository;
    private final FinBudgetRepository budgetRepository;
    private final FinUserRoleRepository userRoleRepository;
    private final FinApprovalRuleRepository approvalRuleRepository;
    private final FinNumberSeriesRepository numberSeriesRepository;
    private final EmployeeRepository employeeRepository;
    private final ProcurementAuditService auditService;

    public ProcurementSettingsService(FinProcurementSettingsRepository settingsRepository,
                                      FinLegalEntityRepository legalEntityRepository,
                                      FinCostCentreRepository costCentreRepository,
                                      FinBudgetRepository budgetRepository,
                                      FinUserRoleRepository userRoleRepository,
                                      FinApprovalRuleRepository approvalRuleRepository,
                                      FinNumberSeriesRepository numberSeriesRepository,
                                      EmployeeRepository employeeRepository,
                                      ProcurementAuditService auditService) {
        this.settingsRepository = settingsRepository;
        this.legalEntityRepository = legalEntityRepository;
        this.costCentreRepository = costCentreRepository;
        this.budgetRepository = budgetRepository;
        this.userRoleRepository = userRoleRepository;
        this.approvalRuleRepository = approvalRuleRepository;
        this.numberSeriesRepository = numberSeriesRepository;
        this.employeeRepository = employeeRepository;
        this.auditService = auditService;
    }

    @Transactional
    public FinProcurementSettings ensureTenantBootstrapped(String tenantId) {
        FinProcurementSettings settings = settingsRepository.findByTenantId(tenantId).orElseGet(() -> {
            FinProcurementSettings s = new FinProcurementSettings();
            s.setTenantId(tenantId);
            s.setUpdatedBy("SYSTEM");
            return settingsRepository.save(s);
        });

        if (legalEntityRepository.findByTenantIdOrderByIsDefaultDescNameAsc(tenantId).isEmpty()) {
            FinLegalEntity le = new FinLegalEntity();
            le.setTenantId(tenantId);
            le.setCode("MAIN-IN");
            le.setName(tenantId + " India Pvt Ltd");
            le.setStateCode("29");
            le.setStateName("Karnataka");
            le.setFyStartMonth(4);
            le.setIsDefault(true);
            le.setActive(true);
            legalEntityRepository.save(le);
        }

        if (costCentreRepository.findByTenantIdOrderByCodeAsc(tenantId).isEmpty()) {
            FinCostCentre cc = new FinCostCentre();
            cc.setTenantId(tenantId);
            cc.setCode("CC-GEN");
            cc.setName("General Operations");
            cc.setDepartment("Operations");
            cc.setActive(true);
            costCentreRepository.save(cc);
        }

        if (approvalRuleRepository.findByTenantIdOrderByDocumentTypeAscStepOrderAsc(tenantId).isEmpty()) {
            seedDefaultRules(tenantId);
        }

        if (numberSeriesRepository.findByTenantIdOrderBySeriesTypeAscFinancialYearDesc(tenantId).isEmpty()) {
            String currentFy = NumberSeriesService.resolveFinancialYear(LocalDate.now());
            String fyYearCode = NumberSeriesService.resolveFyYearCode(LocalDate.now());
            saveSeries(tenantId, NumberSeriesService.SERIES_PO, currentFy, settings.getPoPrefix(), fyYearCode);
            saveSeries(tenantId, NumberSeriesService.SERIES_DISPOSAL, currentFy, settings.getDisposalPrefix(), fyYearCode);
            saveSeries(tenantId, NumberSeriesService.SERIES_LEASE, "ALL", settings.getLeasePrefix(), "");
            saveSeries(tenantId, NumberSeriesService.SERIES_SUPPLIER, "ALL", settings.getSupplierPrefix(), "");
        }
        return settings;
    }

    private void saveSeries(String tenantId, String type, String fy, String prefix, String yearCode) {
        if (numberSeriesRepository.findByTenantIdAndSeriesTypeAndFinancialYear(tenantId, type, fy).isEmpty()) {
            FinNumberSeries s = new FinNumberSeries();
            s.setTenantId(tenantId);
            s.setSeriesType(type);
            s.setFinancialYear(fy);
            s.setPrefix(prefix);
            s.setYearCode(yearCode);
            s.setNextSeq(1L);
            s.setPadLength(4);
            numberSeriesRepository.save(s);
        }
    }

    private void seedDefaultRules(String tenantId) {
        createDefaultRule(tenantId, "PURCHASE", "Reporting Manager Approval", 1, BigDecimal.ZERO, "REPORTING_MANAGER", null, 48);
        createDefaultRule(tenantId, "PURCHASE", "Budget Owner Approval", 2, new BigDecimal("50000.00"), "COST_CENTRE_OWNER", null, 48);
        createDefaultRule(tenantId, "PURCHASE", "Finance Controller Approval", 3, new BigDecimal("500000.00"), "ROLE", "FINANCE_CONTROLLER", 72);
        createDefaultRule(tenantId, "SUPPLIER", "Finance Onboarding Approval", 1, BigDecimal.ZERO, "ROLE", "FINANCE_AP", 48);
        createDefaultRule(tenantId, "LEASE", "Manager Review", 1, BigDecimal.ZERO, "REPORTING_MANAGER", null, 48);
        createDefaultRule(tenantId, "LEASE", "Finance Controller Approval", 2, BigDecimal.ZERO, "ROLE", "FINANCE_CONTROLLER", 48);
        createDefaultRule(tenantId, "DEPRECIATION_ADJ", "Finance Controller Approval", 1, BigDecimal.ZERO, "ROLE", "FINANCE_CONTROLLER", 48);
        createDefaultRule(tenantId, "DISPOSAL", "Manager Approval", 1, BigDecimal.ZERO, "REPORTING_MANAGER", null, 48);
        createDefaultRule(tenantId, "DISPOSAL", "Finance Approval", 2, BigDecimal.ZERO, "ROLE", "FINANCE_CONTROLLER", 48);
    }

    private void createDefaultRule(String tenantId, String docType, String name, int order,
                                   BigDecimal minAmt, String approverType, String approverVal, int slaHours) {
        FinApprovalRule rule = new FinApprovalRule();
        rule.setTenantId(tenantId);
        rule.setDocumentType(docType);
        rule.setRuleName(name);
        rule.setStepOrder(order);
        rule.setMinAmount(minAmt);
        rule.setApproverType(approverType);
        rule.setApproverValue(approverVal);
        rule.setSlaHours(slaHours);
        rule.setActive(true);
        approvalRuleRepository.save(rule);
    }

    @Transactional
    public Map<String, Object> getSettingsPayload(String tenantId) {
        FinProcurementSettings s = ensureTenantBootstrapped(tenantId);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", s.getId());
        out.put("tenantId", s.getTenantId());
        out.put("quoteMandatoryThreshold", s.getQuoteMandatoryThreshold());
        out.put("minQuotesRequired", s.getMinQuotesRequired());
        out.put("capitalisationThreshold", s.getCapitalisationThreshold());
        out.put("invoiceMatchTolerancePct", s.getInvoiceMatchTolerancePct());
        out.put("overReceiptTolerancePct", s.getOverReceiptTolerancePct());
        out.put("budgetBlockOnExceed", s.getBudgetBlockOnExceed());
        out.put("separationOfDutiesEnabled", s.getSeparationOfDutiesEnabled());
        out.put("disposalWipeBeforeSale", s.getDisposalWipeBeforeSale());
        out.put("prorataFirstMonthDepreciation", s.getProrataFirstMonthDepreciation());
        out.put("defaultResidualPct", s.getDefaultResidualPct());
        out.put("poApprovalManagerLimit", s.getPoApprovalManagerLimit());
        out.put("poApprovalBudgetOwnerLimit", s.getPoApprovalBudgetOwnerLimit());
        out.put("poApprovalFinanceControllerLimit", s.getPoApprovalFinanceControllerLimit());
        out.put("poPrefix", s.getPoPrefix());
        out.put("disposalPrefix", s.getDisposalPrefix());
        out.put("leasePrefix", s.getLeasePrefix());
        out.put("supplierPrefix", s.getSupplierPrefix());
        out.put("booksAdapterMode", s.getBooksAdapterMode());
        out.put("booksApiUrl", s.getBooksApiUrl());
        out.put("hasBooksApiKey", s.getBooksApiKey() != null && !s.getBooksApiKey().isBlank());
        out.put("booksCsvExportDir", s.getBooksCsvExportDir());
        out.put("updatedBy", s.getUpdatedBy());
        out.put("updatedAt", s.getUpdatedAt());
        return out;
    }

    @Transactional
    public Map<String, Object> updateSettings(String tenantId, Map<String, Object> body, String actorId) {
        FinProcurementSettings s = ensureTenantBootstrapped(tenantId);
        Map<String, Object> beforeSnapshot = getSettingsPayload(tenantId);

        if (body.containsKey("quoteMandatoryThreshold")) s.setQuoteMandatoryThreshold(toDecimal(body.get("quoteMandatoryThreshold"), "quoteMandatoryThreshold"));
        if (body.containsKey("minQuotesRequired")) s.setMinQuotesRequired(toInt(body.get("minQuotesRequired"), 1, 10));
        if (body.containsKey("capitalisationThreshold")) s.setCapitalisationThreshold(toDecimal(body.get("capitalisationThreshold"), "capitalisationThreshold"));
        if (body.containsKey("invoiceMatchTolerancePct")) s.setInvoiceMatchTolerancePct(toDecimal(body.get("invoiceMatchTolerancePct"), "invoiceMatchTolerancePct"));
        if (body.containsKey("overReceiptTolerancePct")) s.setOverReceiptTolerancePct(toDecimal(body.get("overReceiptTolerancePct"), "overReceiptTolerancePct"));
        if (body.containsKey("budgetBlockOnExceed")) s.setBudgetBlockOnExceed(Boolean.valueOf(String.valueOf(body.get("budgetBlockOnExceed"))));
        if (body.containsKey("separationOfDutiesEnabled")) s.setSeparationOfDutiesEnabled(Boolean.valueOf(String.valueOf(body.get("separationOfDutiesEnabled"))));
        if (body.containsKey("disposalWipeBeforeSale")) s.setDisposalWipeBeforeSale(Boolean.valueOf(String.valueOf(body.get("disposalWipeBeforeSale"))));
        if (body.containsKey("prorataFirstMonthDepreciation")) s.setProrataFirstMonthDepreciation(Boolean.valueOf(String.valueOf(body.get("prorataFirstMonthDepreciation"))));
        if (body.containsKey("defaultResidualPct")) s.setDefaultResidualPct(toDecimal(body.get("defaultResidualPct"), "defaultResidualPct"));
        if (body.containsKey("poApprovalManagerLimit")) s.setPoApprovalManagerLimit(toDecimal(body.get("poApprovalManagerLimit"), "poApprovalManagerLimit"));
        if (body.containsKey("poApprovalBudgetOwnerLimit")) s.setPoApprovalBudgetOwnerLimit(toDecimal(body.get("poApprovalBudgetOwnerLimit"), "poApprovalBudgetOwnerLimit"));
        if (body.containsKey("poApprovalFinanceControllerLimit")) s.setPoApprovalFinanceControllerLimit(toDecimal(body.get("poApprovalFinanceControllerLimit"), "poApprovalFinanceControllerLimit"));
        if (body.containsKey("poPrefix")) s.setPoPrefix(cleanPrefix(body.get("poPrefix"), "PO"));
        if (body.containsKey("disposalPrefix")) s.setDisposalPrefix(cleanPrefix(body.get("disposalPrefix"), "DSP"));
        if (body.containsKey("leasePrefix")) s.setLeasePrefix(cleanPrefix(body.get("leasePrefix"), "LSE"));
        if (body.containsKey("supplierPrefix")) s.setSupplierPrefix(cleanPrefix(body.get("supplierPrefix"), "SUP"));
        if (body.containsKey("booksAdapterMode")) {
            String mode = String.valueOf(body.get("booksAdapterMode")).trim().toUpperCase();
            if (!"CSV_FALLBACK".equals(mode) && !"HTTP".equals(mode)) {
                throw new V2BadRequestException("booksAdapterMode must be CSV_FALLBACK or HTTP");
            }
            s.setBooksAdapterMode(mode);
        }
        if (body.containsKey("booksApiUrl")) s.setBooksApiUrl(body.get("booksApiUrl") != null ? String.valueOf(body.get("booksApiUrl")).trim() : null);
        if (body.containsKey("booksApiKey") && body.get("booksApiKey") != null && !String.valueOf(body.get("booksApiKey")).isBlank()) {
            s.setBooksApiKey(String.valueOf(body.get("booksApiKey")).trim());
        }
        if (body.containsKey("booksCsvExportDir") && body.get("booksCsvExportDir") != null) {
            s.setBooksCsvExportDir(String.valueOf(body.get("booksCsvExportDir")).trim());
        }
        s.setUpdatedBy(actorId);

        FinProcurementSettings saved = settingsRepository.save(s);
        Map<String, Object> afterSnapshot = getSettingsPayload(tenantId);
        auditService.recordEvent(tenantId, "SETTINGS", saved.getId(), "PROCUREMENT_SETTINGS",
                "SETTINGS_UPDATED", "settings", beforeSnapshot, afterSnapshot, "Settings updated", actorId);
        return afterSnapshot;
    }

    @Transactional(readOnly = true)
    public List<FinLegalEntity> listLegalEntities(String tenantId) {
        return legalEntityRepository.findByTenantIdOrderByIsDefaultDescNameAsc(tenantId);
    }

    @Transactional
    public FinLegalEntity saveLegalEntity(String tenantId, Long id, FinLegalEntity payload, String actorId) {
        FinLegalEntity entity;
        boolean isNew = (id == null);
        if (isNew) {
            if (payload.getCode() == null || payload.getCode().isBlank()) {
                throw new V2BadRequestException("Legal entity code is required");
            }
            if (legalEntityRepository.findByTenantIdAndCode(tenantId, payload.getCode().trim().toUpperCase()).isPresent()) {
                throw new V2ConflictException("Legal entity code already exists: " + payload.getCode());
            }
            entity = new FinLegalEntity();
            entity.setTenantId(tenantId);
            entity.setCode(payload.getCode().trim().toUpperCase());
        } else {
            entity = legalEntityRepository.findByIdAndTenantId(id, tenantId)
                    .orElseThrow(() -> new V2ResourceNotFoundException("Legal entity not found"));
        }

        if (payload.getName() == null || payload.getName().isBlank()) {
            throw new V2BadRequestException("Legal entity name is required");
        }
        entity.setName(payload.getName().trim());
        entity.setGstin(normalizeUpperOrNull(payload.getGstin()));
        entity.setPan(normalizeUpperOrNull(payload.getPan()));
        if (entity.getGstin() != null && !entity.getGstin().isBlank()) {
            SupplierV2Service.validateGstinOrThrow(entity.getGstin());
            entity.setStateCode(entity.getGstin().substring(0, 2));
            if (entity.getPan() == null) entity.setPan(entity.getGstin().substring(2, 12));
            if (entity.getStateName() == null || entity.getStateName().isBlank()) {
                entity.setStateName(SupplierV2Service.resolveStateName(entity.getStateCode()));
            }
        } else {
            entity.setStateCode(payload.getStateCode());
            entity.setStateName(payload.getStateName());
        }
        if (entity.getPan() != null && !entity.getPan().isBlank()) {
            SupplierV2Service.validatePanOrThrow(entity.getPan());
        }
        entity.setAddress(payload.getAddress());
        entity.setFyStartMonth(payload.getFyStartMonth() != null ? payload.getFyStartMonth() : 4);
        entity.setActive(payload.getActive() != null ? payload.getActive() : true);
        if (Boolean.TRUE.equals(payload.getIsDefault())) {
            for (FinLegalEntity other : legalEntityRepository.findByTenantIdOrderByIsDefaultDescNameAsc(tenantId)) {
                if (!other.getId().equals(entity.getId()) && Boolean.TRUE.equals(other.getIsDefault())) {
                    other.setIsDefault(false);
                    legalEntityRepository.save(other);
                }
            }
            entity.setIsDefault(true);
        } else if (entity.getIsDefault() == null) {
            entity.setIsDefault(false);
        }

        FinLegalEntity saved = legalEntityRepository.save(entity);
        auditService.recordEvent(tenantId, "LEGAL_ENTITY", saved.getId(), saved.getCode(),
                isNew ? "CREATED" : "UPDATED", "legalEntity", null, saved.getName(), null, actorId);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<FinCostCentre> listCostCentres(String tenantId) {
        return costCentreRepository.findByTenantIdOrderByCodeAsc(tenantId);
    }

    @Transactional
    public FinCostCentre saveCostCentre(String tenantId, Long id, FinCostCentre payload, String actorId) {
        FinCostCentre cc;
        boolean isNew = (id == null);
        if (isNew) {
            if (payload.getCode() == null || payload.getCode().isBlank()) {
                throw new V2BadRequestException("Cost centre code is required");
            }
            if (costCentreRepository.findByTenantIdAndCode(tenantId, payload.getCode().trim().toUpperCase()).isPresent()) {
                throw new V2ConflictException("Cost centre code already exists: " + payload.getCode());
            }
            cc = new FinCostCentre();
            cc.setTenantId(tenantId);
            cc.setCode(payload.getCode().trim().toUpperCase());
        } else {
            cc = costCentreRepository.findByIdAndTenantId(id, tenantId)
                    .orElseThrow(() -> new V2ResourceNotFoundException("Cost centre not found"));
        }

        if (payload.getName() == null || payload.getName().isBlank()) {
            throw new V2BadRequestException("Cost centre name is required");
        }
        cc.setName(payload.getName().trim());
        cc.setDepartment(payload.getDepartment());
        if (payload.getLegalEntityId() != null) {
            legalEntityRepository.findByIdAndTenantId(payload.getLegalEntityId(), tenantId)
                    .orElseThrow(() -> new V2ResourceNotFoundException("Legal entity not found in tenant"));
        }
        cc.setLegalEntityId(payload.getLegalEntityId());
        cc.setBudgetOwnerId(payload.getBudgetOwnerId());
        if (payload.getBudgetOwnerId() != null && !payload.getBudgetOwnerId().isBlank()
                && (payload.getBudgetOwnerName() == null || payload.getBudgetOwnerName().isBlank())) {
            Optional<Employee> emp = employeeRepository.findByTenantIdAndEmployeeId(tenantId, payload.getBudgetOwnerId());
            cc.setBudgetOwnerName(emp.map(e -> ((e.getFirstName() != null ? e.getFirstName() : "") + " "
                    + (e.getLastName() != null ? e.getLastName() : "")).trim()).orElse(payload.getBudgetOwnerId()));
        } else {
            cc.setBudgetOwnerName(payload.getBudgetOwnerName());
        }
        cc.setActive(payload.getActive() != null ? payload.getActive() : true);
        FinCostCentre saved = costCentreRepository.save(cc);
        auditService.recordEvent(tenantId, "COST_CENTRE", saved.getId(), saved.getCode(),
                isNew ? "CREATED" : "UPDATED", "costCentre", null, saved.getName(), null, actorId);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<FinBudget> listBudgets(String tenantId, String fy) {
        if (fy != null && !fy.isBlank()) {
            return budgetRepository.findByTenantIdAndFinancialYearOrderByCostCentreIdAscQuarterAsc(tenantId, fy.trim());
        }
        return budgetRepository.findByTenantIdOrderByFinancialYearDescCostCentreIdAsc(tenantId);
    }

    @Transactional
    public FinBudget upsertBudget(String tenantId, Long costCentreId, Long legalEntityId, String financialYear,
                                  Integer quarter, BigDecimal allocatedAmount, String notes, String actorId) {
        costCentreRepository.findByIdAndTenantId(costCentreId, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Cost centre not found in tenant"));
        String fy = (financialYear == null || financialYear.isBlank())
                ? NumberSeriesService.resolveFinancialYear(LocalDate.now())
                : financialYear.trim();
        int q = quarter != null ? quarter : 0;
        if (q < 0 || q > 4) {
            throw new V2BadRequestException("Quarter must be 0 (Annual) or 1..4");
        }
        if (allocatedAmount == null || allocatedAmount.compareTo(BigDecimal.ZERO) < 0) {
            throw new V2BadRequestException("Allocated amount cannot be negative");
        }
        FinBudget budget = budgetRepository.findByTenantIdAndCostCentreIdAndFinancialYearAndQuarter(tenantId, costCentreId, fy, q)
                .orElseGet(() -> {
                    FinBudget b = new FinBudget();
                    b.setTenantId(tenantId);
                    b.setCostCentreId(costCentreId);
                    b.setFinancialYear(fy);
                    b.setQuarter(q);
                    return b;
                });
        BigDecimal before = budget.getAllocatedAmount();
        budget.setLegalEntityId(legalEntityId);
        budget.setAllocatedAmount(allocatedAmount);
        budget.setNotes(notes);
        FinBudget saved = budgetRepository.save(budget);
        auditService.recordEvent(tenantId, "BUDGET", saved.getId(), fy + "/Q" + q,
                "BUDGET_UPDATED", "allocatedAmount", before, allocatedAmount, notes, actorId);
        return saved;
    }

    @Transactional(readOnly = true)
    public List<FinUserRole> listRoleAssignments(String tenantId) {
        return userRoleRepository.findByTenantIdOrderByEmployeeIdAscRoleCodeAsc(tenantId);
    }

    @Transactional
    public FinUserRole assignRole(String tenantId, String employeeId, String roleCode, String actorId) {
        if (employeeId == null || employeeId.isBlank()) {
            throw new V2BadRequestException("employeeId is required");
        }
        ProcurementRole role = ProcurementRole.fromCodeOrNull(roleCode);
        if (role == null) {
            throw new V2BadRequestException("Unknown procurement role: " + roleCode);
        }
        String emp = employeeId.trim();
        FinUserRole ur = userRoleRepository.findByTenantIdAndEmployeeIdAndRoleCode(tenantId, emp, role.name())
                .orElseGet(() -> {
                    FinUserRole item = new FinUserRole();
                    item.setTenantId(tenantId);
                    item.setEmployeeId(emp);
                    item.setRoleCode(role.name());
                    return item;
                });
        ur.setActive(true);
        ur.setAssignedBy(actorId);
        FinUserRole saved = userRoleRepository.save(ur);
        auditService.recordEvent(tenantId, "USER_ROLE", saved.getId(), emp + ":" + role.name(),
                "ROLE_ASSIGNED", "roleCode", null, role.name(), "Role assigned", actorId);
        return saved;
    }

    @Transactional
    public void revokeRole(String tenantId, Long roleAssignmentId, String actorId) {
        FinUserRole ur = userRoleRepository.findByIdAndTenantId(roleAssignmentId, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Role assignment not found"));
        String snapshot = ur.getEmployeeId() + ":" + ur.getRoleCode();
        ur.setActive(false);
        userRoleRepository.save(ur);
        auditService.recordEvent(tenantId, "USER_ROLE", ur.getId(), snapshot,
                "ROLE_REVOKED", "active", "true", "false", "Role revoked", actorId);
    }

    @Transactional(readOnly = true)
    public List<EmployeeSummaryDTO> listTenantEmployees(String tenantId) {
        return employeeRepository.findEmployeeSummariesByTenantId(tenantId);
    }

    private BigDecimal toDecimal(Object val, String field) {
        if (val == null) throw new V2BadRequestException(field + " is required");
        try {
            BigDecimal d = new BigDecimal(String.valueOf(val).trim());
            if (d.compareTo(BigDecimal.ZERO) < 0) throw new V2BadRequestException(field + " cannot be negative");
            return d;
        } catch (NumberFormatException e) {
            throw new V2BadRequestException("Invalid decimal value for " + field);
        }
    }

    private int toInt(Object val, int min, int max) {
        int i = Integer.parseInt(String.valueOf(val).trim());
        if (i < min || i > max) throw new V2BadRequestException("Integer out of range [" + min + "," + max + "]");
        return i;
    }

    private String cleanPrefix(Object val, String fallback) {
        if (val == null) return fallback;
        String s = String.valueOf(val).trim().toUpperCase().replaceAll("[^A-Z0-9]", "");
        if (s.isEmpty() || s.length() > 15) {
            throw new V2BadRequestException("Invalid document prefix");
        }
        return s;
    }

    private String normalizeUpperOrNull(String v) {
        return (v == null || v.isBlank()) ? null : v.trim().toUpperCase();
    }
}
