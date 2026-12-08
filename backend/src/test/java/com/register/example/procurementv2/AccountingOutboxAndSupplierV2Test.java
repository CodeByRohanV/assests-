package com.register.example.procurementv2;

import com.register.example.entity.procurementv2.FinAccountingEvent;
import com.register.example.procurementv2.exception.V2AccessDeniedException;
import com.register.example.procurementv2.exception.V2BadRequestException;
import com.register.example.procurementv2.service.AccountingOutboxService;
import com.register.example.procurementv2.service.ProcurementSettingsService;
import com.register.example.procurementv2.service.SupplierV2Service;
import com.register.example.repository.procurementv2.FinAccountingEventRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {"features.procurement_v2=true"})
@ActiveProfiles("test")
class AccountingOutboxAndSupplierV2Test {

    @Autowired private AccountingOutboxService outboxService;
    @Autowired private ProcurementSettingsService settingsService;
    @Autowired private SupplierV2Service supplierService;
    @Autowired private FinAccountingEventRepository eventRepository;

    @TempDir
    Path tempDir;

    private void mockAuth(String userId, String role) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(userId, null, List.of(new SimpleGrantedAuthority(role))));
    }

    @Test
    void accountingOutboxIdempotencyCsvFallbackAndRetryWorkEndToEnd() throws Exception {
        String tenant = "books-tenant";
        mockAuth("EMP-ADM", "ROLE_ADMIN");
        settingsService.ensureTenantBootstrapped(tenant);
        settingsService.updateSettings(tenant, Map.of(
                "booksAdapterMode", "CSV_FALLBACK",
                "booksCsvExportDir", tempDir.toString()
        ), "EMP-ADM");

        String idemKey = "PO_POST:" + tenant + ":1";
        FinAccountingEvent first = outboxService.enqueueAndDispatch(
                tenant, "DEPRECIATION_POST", "DEPRECIATION_RUN", 1L, "FY26-OCT",
                idemKey, Map.of("amount", new BigDecimal("125000.00")), "EMP-ADM");
        assertEquals("POSTED", first.getStatus());
        assertTrue(first.getExternalReference().startsWith("CSV-"));

        // Calling again with same idempotencyKey returns existing row cleanly without double dispatch
        FinAccountingEvent dup = outboxService.enqueueAndDispatch(
                tenant, "DEPRECIATION_POST", "DEPRECIATION_RUN", 1L, "FY26-OCT",
                idemKey, Map.of("amount", new BigDecimal("125000.00")), "EMP-ADM");
        assertEquals(first.getId(), dup.getId());

        Path csvFile = tempDir.resolve("scaloz-books-" + tenant + ".csv");
        assertTrue(Files.exists(csvFile));
        assertEquals(2, Files.readAllLines(csvFile).size()); // header + 1 row

        // HTTP unreachable failure marks FAILED + retry succeeds once switched back to CSV
        settingsService.updateSettings(tenant, Map.of(
                "booksAdapterMode", "HTTP",
                "booksApiUrl", "http://127.0.0.1:19999/unreachable"
        ), "EMP-ADM");

        FinAccountingEvent failed = outboxService.enqueueAndDispatch(
                tenant, "INVOICE_POST", "INVOICE", 2L, "INV-2026-02",
                "INV_POST:" + tenant + ":2", Map.of("total", "50000.00"), "EMP-ADM");
        assertEquals("FAILED", failed.getStatus());
        assertEquals(1, failed.getAttempts());
        assertNotNull(failed.getNextRetryAt());

        settingsService.updateSettings(tenant, Map.of("booksAdapterMode", "CSV_FALLBACK"), "EMP-ADM");
        FinAccountingEvent retried = outboxService.retryEvent(tenant, failed.getId(), "EMP-ADM");
        assertEquals("POSTED", retried.getStatus());
        assertEquals(2, eventRepository.findByIdAndTenantId(failed.getId(), tenant).orElseThrow().getAttempts());
    }

    @Test
    void supplierV2ValidatesGstinPanMasksBankAndEnforcesApprovalWorkflow() {
        String tenant = "sup-v2-tenant";
        mockAuth("EMP-PROC-1", "ROLE_USER");
        settingsService.ensureTenantBootstrapped(tenant);
        settingsService.assignRole(tenant, "EMP-PROC-1", "PROCUREMENT_OFFICER", "SYSTEM");
        settingsService.assignRole(tenant, "EMP-FIN-1", "FINANCE_AP", "SYSTEM");

        // Invalid GSTIN rejected
        assertThrows(V2BadRequestException.class, () -> supplierService.createSupplier(tenant, Map.of(
                "vendorName", "Bad Tax Corp (Unit-1)",
                "gstin", "INVALID123"
        ), "EMP-PROC-1"));

        // Corporate name with punctuation + valid GSTIN + bank account
        Map<String, Object> created = supplierService.createSupplier(tenant, Map.of(
                "vendorName", "O'Brien & Co. IT Solutions (India) Pvt. Ltd.",
                "gstin", "29AAACD1234E1Z5",
                "bankAccountNumber", "99887766551234",
                "bankIfsc", "HDFC0001234",
                "bankName", "HDFC Bank"
        ), "EMP-PROC-1");

        assertEquals("PENDING_APPROVAL", created.get("approvalStatus"));
        assertEquals("AAACD1234E", created.get("pan"));
        assertEquals("29", created.get("stateCode"));
        assertEquals("Karnataka", created.get("stateName"));
        assertEquals("XXXX1234", created.get("bankAccountMasked"));
        assertFalse(created.containsKey("bankAccountNumber"));

        Long supId = ((Number) created.get("id")).longValue();

        // Duplicate detection flags exact GSTIN match
        Map<String, Object> dupCheck = supplierService.checkDuplicates(tenant, null, null, "29AAACD1234E1Z5", null);
        assertEquals(Boolean.TRUE, dupCheck.get("hasDuplicates"));

        // Creator cannot approve own supplier
        assertThrows(V2AccessDeniedException.class,
                () -> supplierService.approveSupplier(tenant, supId, "EMP-PROC-1", "Self"));

        // Finance AP approves cleanly
        mockAuth("EMP-FIN-1", "ROLE_USER");
        Map<String, Object> approved = supplierService.approveSupplier(tenant, supId, "EMP-FIN-1", "Verified KYC");
        assertEquals("APPROVED", approved.get("approvalStatus"));
        assertEquals("ACTIVE", approved.get("status"));
    }
}
