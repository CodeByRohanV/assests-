package com.register.example.procurementv2;

import com.register.example.entity.Employee;
import com.register.example.entity.procurementv2.*;
import com.register.example.procurementv2.exception.V2AccessDeniedException;
import com.register.example.procurementv2.exception.V2BadRequestException;
import com.register.example.procurementv2.service.ApprovalEngineService;
import com.register.example.procurementv2.service.ApprovalEscalationScheduler;
import com.register.example.procurementv2.service.ProcurementAuditService;
import com.register.example.procurementv2.service.ProcurementSettingsService;
import com.register.example.repository.AuditLogRepository;
import com.register.example.repository.EmployeeRepository;
import com.register.example.repository.procurementv2.FinApprovalStepRepository;
import com.register.example.repository.procurementv2.FinProcurementAuditRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {"features.procurement_v2=true"})
@ActiveProfiles("test")
class ApprovalEngineTest {

    private static final String TENANT = "appr-tenant";

    @Autowired private ApprovalEngineService approvalEngineService;
    @Autowired private ApprovalEscalationScheduler escalationScheduler;
    @Autowired private ProcurementSettingsService settingsService;
    @Autowired private ProcurementAuditService auditService;
    @Autowired private EmployeeRepository employeeRepository;
    @Autowired private FinApprovalStepRepository stepRepository;
    @Autowired private FinProcurementAuditRepository procAuditRepository;
    @Autowired private AuditLogRepository globalAuditRepository;

    private Long costCentreId;

    @BeforeEach
    void setupData() {
        settingsService.ensureTenantBootstrapped(TENANT);
        Employee emp = employeeRepository.findById("EMP-REQ-1").orElseGet(Employee::new);
        emp.setEmployeeId("EMP-REQ-1");
        emp.setFirstName("Rohan");
        emp.setLastName("Requester");
        emp.setEmail("emp-req-1@test.local");
        emp.setPassword("test-pass-hash");
        emp.setRole("EMPLOYEE");
        emp.setActive("ACTIVE");
        emp.setTenantId(TENANT);
        emp.setAssignedManagerId("EMP-MGR-1");
        employeeRepository.save(emp);

        List<FinCostCentre> ccs = settingsService.listCostCentres(TENANT);
        FinCostCentre cc = ccs.get(0);
        cc.setBudgetOwnerId("EMP-OWNER-1");
        cc.setBudgetOwnerName("Budget Owner");
        costCentreId = settingsService.saveCostCentre(TENANT, cc.getId(), cc, "SYSTEM").getId();
    }

    private void mockAuth(String userId, String springRole) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(userId, null, List.of(new SimpleGrantedAuthority(springRole))));
    }

    @Test
    void multiStepRoutingBlocksSelfApprovalAndUnauthorizedActors() {
        mockAuth("EMP-REQ-1", "ROLE_EMPLOYEE");
        FinApprovalRequest req = approvalEngineService.submit(
                TENANT, "PURCHASE", 101L, "PO-2026-0101",
                "EMP-REQ-1", costCentreId, null, new BigDecimal("650000.00"));

        assertEquals("PENDING", req.getStatus());
        List<FinApprovalStep> steps = stepRepository.findByTenantIdAndApprovalRequestIdOrderByStepOrderAsc(TENANT, req.getId());
        assertEquals(3, steps.size());
        assertEquals("EMP-MGR-1", steps.get(0).getAssignedApproverId());
        assertEquals("PENDING", steps.get(0).getStatus());
        assertEquals("EMP-OWNER-1", steps.get(1).getAssignedApproverId());
        assertEquals("FINANCE_CONTROLLER", steps.get(2).getAssignedRole());

        // Self-approval is always forbidden
        assertThrows(V2AccessDeniedException.class,
                () -> approvalEngineService.approve(TENANT, req.getId(), "EMP-REQ-1", "Self OK"));

        // Random unauthorized user blocked
        mockAuth("EMP-OTHER", "ROLE_EMPLOYEE");
        assertThrows(V2AccessDeniedException.class,
                () -> approvalEngineService.approve(TENANT, req.getId(), "EMP-OTHER", "Hack"));

        // Step 1: Manager approves -> advances to Step 2
        mockAuth("EMP-MGR-1", "ROLE_MANAGER");
        FinApprovalRequest afterStep1 = approvalEngineService.approve(TENANT, req.getId(), "EMP-MGR-1", "Manager approved");
        assertEquals("PENDING", afterStep1.getStatus());
        assertEquals(2, afterStep1.getCurrentStepOrder());

        // Step 2: Budget owner rejects without reason -> 400
        mockAuth("EMP-OWNER-1", "ROLE_USER");
        assertThrows(V2BadRequestException.class,
                () -> approvalEngineService.reject(TENANT, req.getId(), "EMP-OWNER-1", "  "));

        // Budget owner approves -> advances to Step 3
        FinApprovalRequest afterStep2 = approvalEngineService.approve(TENANT, req.getId(), "EMP-OWNER-1", "Within budget");
        assertEquals(3, afterStep2.getCurrentStepOrder());

        // Assign FINANCE_CONTROLLER role and complete Step 3
        settingsService.assignRole(TENANT, "EMP-FC-1", "FINANCE_CONTROLLER", "SYSTEM");
        mockAuth("EMP-FC-1", "ROLE_USER");
        FinApprovalRequest completed = approvalEngineService.approve(TENANT, req.getId(), "EMP-FC-1", "Posted");
        assertEquals("APPROVED", completed.getStatus());
        assertNotNull(completed.getCompletedAt());
    }

    @Test
    void delegationAndSlaEscalationAndNoAuditDedupeDrop() {
        // Manager delegates approvals to EMP-DELEGATE-1
        FinApprovalDelegation del = new FinApprovalDelegation();
        del.setDelegatorId("EMP-MGR-1");
        del.setDelegateId("EMP-DELEGATE-1");
        del.setDocumentType("PURCHASE");
        del.setValidFrom(LocalDate.now().minusDays(1));
        del.setValidTo(LocalDate.now().plusDays(5));
        del.setReason("On leave");
        Long savedDelId = approvalEngineService.createDelegation(TENANT, del, "EMP-MGR-1").getId();

        try {
            mockAuth("EMP-REQ-1", "ROLE_EMPLOYEE");
            FinApprovalRequest req = approvalEngineService.submit(
                    TENANT, "PURCHASE", 202L, "PO-2026-0202",
                    "EMP-REQ-1", costCentreId, null, new BigDecimal("10000.00"));

            List<FinApprovalStep> steps = stepRepository.findByTenantIdAndApprovalRequestIdOrderByStepOrderAsc(TENANT, req.getId());
            assertEquals("EMP-DELEGATE-1", steps.get(0).getAssignedApproverId());
            assertEquals("EMP-MGR-1", steps.get(0).getDelegatedFromId());

            // Simulate overdue SLA -> scheduler escalates to FINANCE_CONTROLLER
            FinApprovalStep overdueStep = steps.get(0);
            overdueStep.setDueAt(LocalDateTime.now().minusHours(2));
            stepRepository.save(overdueStep);
            escalationScheduler.processSlaRemindersAndEscalations();

            FinApprovalStep escalated = stepRepository.findById(overdueStep.getId()).orElseThrow();
            assertNotNull(escalated.getEscalatedAt());
            assertEquals("FINANCE_CONTROLLER", escalated.getAssignedRole());

            // Rapid-fire identical action events in < 1 second must ALL persist in both audit tables
            long beforeGlobal = globalAuditRepository.count();
            for (int i = 0; i < 4; i++) {
                auditService.recordEvent(TENANT, "PURCHASE", 999L, "PO-RAPID",
                        "AMOUNT_EDITED", "totalAmount", "100.00", "200.00", "Edit " + i, "EMP-FC-1");
            }
            assertEquals(4, procAuditRepository.findByTenantIdAndDocumentTypeAndDocumentIdOrderByCreatedAtDesc(
                    TENANT, "PURCHASE", 999L).size());
            assertEquals(beforeGlobal + 4, globalAuditRepository.count());
        } finally {
            approvalEngineService.deactivateDelegation(TENANT, savedDelId, "EMP-MGR-1");
        }
    }
}
