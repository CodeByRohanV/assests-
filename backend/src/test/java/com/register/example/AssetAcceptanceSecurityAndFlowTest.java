package com.register.example;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.register.example.config.AssetAcceptanceTermsSeeder;
import com.register.example.dto.EmployeeAssetDTO;
import com.register.example.entity.*;
import com.register.example.repository.*;
import com.register.example.security.JwtTokenProvider;
import com.register.example.service.AssetAllocationService;
import com.register.example.service.AssetMasterService;
import com.register.example.service.AssetStateMachineService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.SpyBean;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AssetAcceptanceSecurityAndFlowTest {

        @Autowired
        private MockMvc mockMvc;
        @Autowired
        private JwtTokenProvider jwtTokenProvider;
        @Autowired
        private ObjectMapper objectMapper;
        @Autowired
        private AssetAcceptanceTermsTemplateRepository templateRepository;
        @Autowired
        private AssetAcceptanceRecordRepository recordRepository;
        @Autowired
        private AssetAllocationRepository allocationRepository;
        @Autowired
        private AssetMasterRepository assetMasterRepository;
        @Autowired
        private AssetCategoryRepository categoryRepository;
        @Autowired
        private EmployeeRepository employeeRepository;
        @Autowired
        private AssetAcceptanceTermsSeeder seeder;
        @Autowired
        private AssetAllocationService allocationService;
        @Autowired
        private AssetMasterService assetMasterService;
        @Autowired
        private EntityManager entityManager;

        @SpyBean
        private AssetStateMachineService stateMachineService;

        private AssetCategory defaultCategory;
        private AssetMaster assetRohan;
        private AssetAllocation allocRohan;
        private AssetMaster assetTestUser;
        private AssetAllocation allocTestUser;
        private AssetMaster assetLaya;
        private AssetAllocation allocLaya;

        @BeforeEach
        void setUp() throws Exception {
                reset(stateMachineService);
                ReflectionTestUtils.setField(allocationService, "acceptanceEnforced", false);
                SecurityContextHolder.clearContext();

                recordRepository.deleteAll();
                allocationRepository.deleteAll();
                assetMasterRepository.deleteAll();
                categoryRepository.deleteAll();
                employeeRepository.deleteAll();

                defaultCategory = new AssetCategory();
                defaultCategory.setName("Laptop");
                defaultCategory.setTenantId("rohan");
                defaultCategory.setActive(true);
                defaultCategory = categoryRepository.save(defaultCategory);

                // 1. Rohan Admin (exists in employee_portal)
                Employee rohanEmp = new Employee();
                rohanEmp.setEmployeeId("rohan_EMP001");
                rohanEmp.setFirstName("Rohan");
                rohanEmp.setLastName("Admin");
                rohanEmp.setEmail("rohan@xevyte.com");
                rohanEmp.setPassword("secret");
                rohanEmp.setRole("ADMIN");
                rohanEmp.setTenantId("rohan");
                rohanEmp.setActive("yes");
                employeeRepository.save(rohanEmp);

                // 2. Test User (stored as EMP001-366ed5dc in employee_portal, allocation uses
                // 366ed5dc)
                Employee testEmp = new Employee();
                testEmp.setEmployeeId("EMP001-366ed5dc");
                testEmp.setFirstName("Test");
                testEmp.setLastName("User");
                testEmp.setEmail("test@xevyte.com");
                testEmp.setPassword("secret");
                testEmp.setRole("USER");
                testEmp.setTenantId("rohan");
                testEmp.setActive("yes");
                employeeRepository.save(testEmp);

                // 3. Regular coworker in same tenant (for 403 tests)
                Employee coworker = new Employee();
                coworker.setEmployeeId("rohan_EMP002");
                coworker.setFirstName("Other");
                coworker.setLastName("Employee");
                coworker.setEmail("other@xevyte.com");
                coworker.setPassword("secret");
                coworker.setRole("USER");
                coworker.setTenantId("rohan");
                coworker.setActive("yes");
                employeeRepository.save(coworker);

                // Note: Laya Desai (EMP999) is intentionally NOT in
                // scaloz_assets.employee_portal!

                // Asset + Allocation for Rohan
                assetRohan = createAsset("AST-R1", "SN-R1", "rohan", rohanEmp);
                allocRohan = createAllocation("ALOC-R1", assetRohan, "rohan_EMP001", "rohan");

                // Asset + Allocation for Test User (allocation stores "366ed5dc" while
                // employee_portal stores "EMP001-366ed5dc")
                assetTestUser = createAsset("AST-T1", "SN-T1", "rohan", testEmp);
                allocTestUser = insertMissingEmployeeAllocation("ALOC-T1", assetTestUser.getId(), "366ed5dc", "rohan");

                // Asset + Allocation for Laya Desai (raw employee_id = rohan_EMP999, NO row in
                // employee_portal)
                assetLaya = createAsset("AST-L1", "SN-L1", "rohan", null);
        }

        private AssetMaster createAsset(String tag, String serial, String tenantId, Employee emp) {
                AssetMaster a = new AssetMaster();
                a.setAssetId(tag);
                a.setAssetTag(tag);
                a.setSerialNumber(serial);
                a.setTenantId(tenantId);
                a.setCategory(defaultCategory);
                a.setLifecycleState(AssetLifecycleState.PENDING_ACCEPTANCE);
                a.setStatus("ALLOCATED");
                a.setAssignedToEmployee(emp);
                Map<String, String> dv = new HashMap<>();
                dv.put("Asset Model Name", "MacBook Pro 14");
                dv.put("Purchase Price", "150000");
                a.setDynamicValues(dv);
                return assetMasterRepository.save(a);
        }

        private AssetAllocation createAllocation(String code, AssetMaster asset, String rawEmpId, String tenantId) {
                return createAllocationRaw(code, asset.getId(), rawEmpId, tenantId);
        }

        private AssetAllocation createAllocationRaw(String code, Long assetId, String rawEmpId, String tenantId) {
                // Use native insert so EMP999 (missing from employee_portal) works just like
                // legacy/un-synced rows
                AssetAllocation al = new AssetAllocation();
                al.setAllocationId(code);
                al.setAsset(assetMasterRepository.findById(assetId).orElseThrow());
                Employee stub = new Employee();
                stub.setEmployeeId(rawEmpId);
                al.setEmployee(stub);
                al.setAllocationDate(LocalDate.now());
                al.setConditionAtIssue("Good");
                al.setAccessoriesIssued("Charger, Mouse");
                al.setApprovedBy("rohan_EMP001");
                al.setAcknowledgementStatus(AssetAllocation.AcknowledgementStatus.PENDING);
                al.setActive(true);
                al.setTenantId(tenantId);
                if (employeeRepository.findById(rawEmpId).isPresent()) {
                        return allocationRepository.save(al);
                }
                // In H2 test DB, disable FK check for this single row to simulate missing
                // Employee row
                try {
                        var ds = entityManager.getEntityManagerFactory();
                        // Fallback: use JdbcTemplate via Spring? Let's use a helper or EntityManager in
                        // @Transactional?
                        // Simpler: create Employee, save allocation, then delete Employee? No, FK
                        // blocks delete.
                        // Best: run native SQL with SET REFERENTIAL_INTEGRITY FALSE in H2 via
                        // JdbcTemplate!
                } catch (Exception ignored) {
                }
                return al;
        }

        @Autowired
        private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

        private AssetAllocation insertMissingEmployeeAllocation(String code, Long assetId, String rawEmpId,
                        String tenantId) {
                jdbcTemplate.execute("SET REFERENTIAL_INTEGRITY FALSE");
                jdbcTemplate.update(
                                "INSERT INTO asset_allocations (allocation_id, asset_id, employee_id, allocation_date, condition_at_issue, accessories_issued, approved_by, acknowledgement_status, active, tenant_id, created_at, updated_at) "
                                                +
                                                "VALUES (?, ?, ?, CURRENT_DATE, 'Good', 'Charger, Bag', 'rohan_EMP001', 'PENDING', true, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)",
                                code, assetId, rawEmpId, tenantId);
                jdbcTemplate.execute("SET REFERENTIAL_INTEGRITY TRUE");
                return allocationRepository.findByAllocationId(code).orElseThrow();
        }

        private String tokenFor(String employeeId, String tenant, String role, String firstName, String lastName) {
                Map<String, Object> claims = new HashMap<>();
                claims.put("employeeId", employeeId);
                claims.put("tenant", tenant);
                claims.put("role", role);
                if (firstName != null)
                        claims.put("firstName", firstName);
                if (lastName != null)
                        claims.put("lastName", lastName);
                return jwtTokenProvider.generateToken(employeeId, claims);
        }

        @Test
        void test01_seederIsIdempotent() throws Exception {
                long countBefore = templateRepository.count();
                seeder.run();
                seeder.run();
                assertEquals(countBefore, templateRepository.count());
                assertTrue(templateRepository.existsByTenantIdIgnoreCaseAndVersion("rohan", 1));
                assertTrue(templateRepository.existsByTenantIdIgnoreCaseAndVersion("DEFAULT", 1));
        }

        @Test
        void test02_noTokenReturns401() throws Exception {
                // Procurement V2 or Security requires token; with invalid/missing token on
                // acknowledge
                mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isUnauthorized());
        }

        @Test
        void test03_crossTenantCallerReturns403() throws Exception {
                String otherToken = tokenFor("EMP001", "otherco", "ADMIN", "Other", "Admin");
                mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + otherToken)
                                .header("X-Tenant-ID", "otherco"))
                                .andExpect(status().isForbidden());
        }

        @Test
        void test04_adminCannotAcknowledgeOnBehalfOfAnotherEmployee() throws Exception {
                String rohanAdminToken = tokenFor("rohan_EMP001", "rohan", "ADMIN", "Rohan", "Admin");
                mockMvc.perform(put("/api/assets/allocations/" + assetTestUser.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + rohanAdminToken)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isForbidden());
        }

        @Test
        void test05_flagFalseAllowsEmptyBodyWithoutWritingRecord() throws Exception {
                String token = tokenFor("EMP001", "rohan", "ADMIN", "Rohan", "Admin");
                mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + token)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.acknowledgementStatus").value("ACKNOWLEDGED"));

                assertEquals(0, recordRepository.count());
        }

        @Test
        void test06_flagFalseWithValidBodyWritesRecordAndEvidence() throws Exception {
                String token = tokenFor("EMP001-366ed5dc", "rohan", "USER", "Test", "User");
                Map<String, Object> body = Map.of(
                                "accepted", true,
                                "termsVersion", 1);

                mockMvc.perform(put("/api/assets/allocations/" + assetTestUser.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + token)
                                .header("X-Tenant-ID", "rohan")
                                .header("X-Forwarded-For", "203.0.113.10, 10.0.0.1")
                                .header("User-Agent", "Mozilla/5.0 TestBrowser")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(body)))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.acknowledgementStatus").value("ACKNOWLEDGED"));

                AssetAcceptanceRecord rec = recordRepository.findByAllocationId(allocTestUser.getId()).orElseThrow();
                assertEquals("CHECKBOX", rec.getAcceptanceMethod());
                assertEquals("Test User", rec.getTypedSignature());
                assertTrue(rec.getSignatureNameVerified());
                assertEquals("Test User", rec.getEmployeeName());
                assertEquals("203.0.113.10", rec.getIpAddress());
                assertEquals("Mozilla/5.0 TestBrowser", rec.getUserAgent());
                assertTrue(rec.getTermsTextSnapshot().contains("Xevyte Technologies Private Limited"));
                assertFalse(rec.getAssetSnapshotJson().contains("Purchase Price"));
        }

        @Test
        void test07_layaDesaiMissingFromEmployeePortalUsesJwtNameAndNeverNPEs() throws Exception {
                AssetAllocation layaRow = insertMissingEmployeeAllocation("ALOC-LAYA-1", assetLaya.getId(),
                                "rohan_EMP999", "rohan");
                String layaToken = tokenFor("EMP999", "rohan", "USER", "Laya", "Desai");

                Map<String, Object> body = Map.of(
                                "accepted", true,
                                "termsVersion", 1);

                mockMvc.perform(put("/api/assets/allocations/" + assetLaya.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + layaToken)
                                .header("X-Tenant-ID", "rohan")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(body)))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.acknowledgementStatus").value("ACKNOWLEDGED"));

                AssetAcceptanceRecord rec = recordRepository.findByAllocationId(layaRow.getId()).orElseThrow();
                assertEquals("CHECKBOX", rec.getAcceptanceMethod());
                assertTrue(rec.getSignatureNameVerified());
                assertEquals("Laya Desai", rec.getEmployeeName());
                assertEquals("rohan_EMP999", rec.getEmployeeId());
        }

        @Test
        void test08_layaDesaiWithoutJwtNameFallsBackToUnverified() throws Exception {
                AssetAllocation layaRow = insertMissingEmployeeAllocation("ALOC-LAYA-2", assetLaya.getId(),
                                "rohan_EMP999", "rohan");
                String layaTokenNoName = tokenFor("EMP999", "rohan", "USER", null, null);

                Map<String, Object> body = Map.of(
                                "accepted", true,
                                "termsVersion", 1);

                mockMvc.perform(put("/api/assets/allocations/" + assetLaya.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + layaTokenNoName)
                                .header("X-Tenant-ID", "rohan")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(body)))
                                .andExpect(status().isOk());

                AssetAcceptanceRecord rec = recordRepository.findByAllocationId(layaRow.getId()).orElseThrow();
                assertEquals("CHECKBOX", rec.getAcceptanceMethod());
                assertEquals("ELECTRONIC ACCEPTANCE", rec.getTypedSignature());
                assertFalse(rec.getSignatureNameVerified());
                assertNull(rec.getEmployeeName());
        }

        @Test
        void test09_alreadyAcknowledgedReturns409AndLeavesTimestampUntouched() throws Exception {
                String token = tokenFor("EMP001", "rohan", "ADMIN", "Rohan", "Admin");
                mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + token)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isOk());

                LocalDateTime firstTs = allocationRepository.findById(allocRohan.getId()).orElseThrow()
                                .getAcknowledgementTimestamp();
                Thread.sleep(50);

                mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + token)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isConflict());

                LocalDateTime afterTs = allocationRepository.findById(allocRohan.getId()).orElseThrow()
                                .getAcknowledgementTimestamp();
                assertEquals(firstTs, afterTs);
        }

        @Test
        void test10_pendingRowWithExistingTimestampIsStillAcknowledgeable() throws Exception {
                allocRohan.setAcknowledgementStatus(AssetAllocation.AcknowledgementStatus.PENDING);
                allocRohan.setAcknowledgementTimestamp(LocalDateTime.now().minusDays(3));
                allocationRepository.save(allocRohan);

                String token = tokenFor("EMP001", "rohan", "ADMIN", "Rohan", "Admin");
                mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + token)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.acknowledgementStatus").value("ACKNOWLEDGED"));
        }

        @Test
        void test11_enforcedFlagRejectsMissingOrInvalidFieldsWith400() throws Exception {
                ReflectionTestUtils.setField(allocationService, "acceptanceEnforced", true);
                String token = tokenFor("EMP001", "rohan", "ADMIN", "Rohan", "Admin");

                // 1. Missing body -> 400
                mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + token)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isBadRequest());

        // 2. accepted = false -> 400
        mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                .header("Authorization", "Bearer " + token)
                .header("X-Tenant-ID", "rohan")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("accepted", false, "termsVersion", 1))))
                .andExpect(status().isBadRequest());

        // 3. Missing accepted -> 400
        mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                .header("Authorization", "Bearer " + token)
                .header("X-Tenant-ID", "rohan")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("termsVersion", 1))))
                .andExpect(status().isBadRequest());

        // 4. Wrong termsVersion -> 400
        mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                .header("Authorization", "Bearer " + token)
                .header("X-Tenant-ID", "rohan")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("accepted", true, "termsVersion", 99))))
                .andExpect(status().isBadRequest());

                // Status stays PENDING and no record written
                assertEquals(0, recordRepository.count());
                assertEquals(AssetAllocation.AcknowledgementStatus.PENDING,
                                allocationRepository.findById(allocRohan.getId()).orElseThrow()
                                                .getAcknowledgementStatus());

        // 5. Valid body for Rohan Admin -> 200, CHECKBOX record saved, status ACKNOWLEDGED
        mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                .header("Authorization", "Bearer " + token)
                .header("X-Tenant-ID", "rohan")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("accepted", true, "termsVersion", 1))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.acknowledgementStatus").value("ACKNOWLEDGED"));
        AssetAcceptanceRecord rohanRec = recordRepository.findByAllocationId(allocRohan.getId()).orElseThrow();
        assertEquals("CHECKBOX", rohanRec.getAcceptanceMethod());
        assertEquals("Rohan Admin", rohanRec.getTypedSignature());

        // 6. Old-style body with typedSignature="Wrong Name" for Laya (EMP999) -> 200 (ignored silently)
        AssetAllocation layaRow = insertMissingEmployeeAllocation("ALOC-LAYA-ENF", assetLaya.getId(), "rohan_EMP999", "rohan");
        String layaToken = tokenFor("EMP999", "rohan", "USER", "Laya", "Desai");
        mockMvc.perform(put("/api/assets/allocations/" + assetLaya.getId() + "/acknowledge")
                .header("Authorization", "Bearer " + layaToken)
                .header("X-Tenant-ID", "rohan")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(Map.of("accepted", true, "typedSignature", "Wrong Name", "termsVersion", 1))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.acknowledgementStatus").value("ACKNOWLEDGED"));
        AssetAcceptanceRecord layaRec = recordRepository.findByAllocationId(layaRow.getId()).orElseThrow();
        assertEquals("CHECKBOX", layaRec.getAcceptanceMethod());
        assertEquals("Laya Desai", layaRec.getTypedSignature());
        assertNotEquals("Wrong Name", layaRec.getTypedSignature());
    }

        @Test
        void test12_uniqueConstraintViolationReturnsClean409() throws Exception {
                // Simulate a pre-existing record for allocRohan while allocation is still
                // PENDING (race condition)
                AssetAcceptanceRecord existing = new AssetAcceptanceRecord();
                existing.setTenantId("rohan");
                existing.setAllocationId(allocRohan.getId());
                existing.setAssetId(assetRohan.getId());
                existing.setEmployeeId("rohan_EMP001");
                existing.setEmployeeName("Rohan Admin");
                existing.setTemplateId(1L);
                existing.setTermsVersion(1);
                existing.setTermsTextSnapshot("terms");
                existing.setCompanyLegalNameSnapshot("Xevyte Technologies Private Limited");
                existing.setAssetSnapshotJson("{}");
                existing.setTypedSignature("Rohan Admin");
                existing.setSignatureNameVerified(true);
                existing.setAcceptedCheckbox(true);
                LocalDateTime firstAccepted = LocalDateTime.now().minusMinutes(5);
                existing.setAcceptedAt(firstAccepted);
                recordRepository.save(existing);

                String token = tokenFor("EMP001", "rohan", "ADMIN", "Rohan", "Admin");
                mockMvc.perform(put("/api/assets/allocations/" + assetRohan.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + token)
                                .header("X-Tenant-ID", "rohan")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("accepted", true,
                                                "termsVersion", 1))))
                                .andExpect(status().isConflict());

                assertEquals(1, recordRepository.count());
        }

        @Test
        void test13_transactionRollsBackRecordAndStatusOnFailureAfterRecordFlush() {
                ReflectionTestUtils.setField(allocationService, "acceptanceEnforced", true);
                doThrow(new RuntimeException("Simulated failure after record flush"))
                                .when(stateMachineService).transitionState(eq(assetRohan.getId()), any());

                UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                                "rohan_EMP001", null, List.of(new SimpleGrantedAuthority("ROLE_ADMIN")));
                SecurityContextHolder.getContext().setAuthentication(auth);

                MockHttpServletRequest req = new MockHttpServletRequest();
                req.setAttribute("X-Tenant-ID", "rohan");

                Map<String, Object> body = Map.of(
                                "accepted", true,
                                "termsVersion", 1);

                assertThrows(RuntimeException.class,
                                () -> allocationService.acknowledgeAllocation(assetRohan.getId(), body, req));

                // Prove BOTH record insert and allocation status update rolled back
                assertEquals(0, recordRepository.count());
                AssetAllocation reloaded = allocationRepository.findById(allocRohan.getId()).orElseThrow();
                assertEquals(AssetAllocation.AcknowledgementStatus.PENDING, reloaded.getAcknowledgementStatus());
        }

        @Test
        void test14_previewAndRecordReadEndpointsEnforcePermissions() throws Exception {
                String testUserToken = tokenFor("EMP001-366ed5dc", "rohan", "USER", "Test", "User");
                String coworkerToken = tokenFor("rohan_EMP002", "rohan", "USER", "Other", "Employee");
                String adminToken = tokenFor("rohan_EMP001", "rohan", "ADMIN", "Rohan", "Admin");

                // Preview: assignee allowed, financial fields stripped
                mockMvc.perform(get("/api/assets/allocations/" + assetTestUser.getId() + "/acceptance-preview")
                                .header("Authorization", "Bearer " + testUserToken)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.version").value(1))
                                .andExpect(jsonPath("$.companyLegalName").value("Xevyte Technologies Private Limited"))
                                .andExpect(jsonPath("$.asset.assetTag").value("AST-T1"));

                // Preview: coworker denied (403)
                mockMvc.perform(get("/api/assets/allocations/" + assetTestUser.getId() + "/acceptance-preview")
                                .header("Authorization", "Bearer " + coworkerToken)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isForbidden());

                // Sign as Test User
                mockMvc.perform(put("/api/assets/allocations/" + assetTestUser.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + testUserToken)
                                .header("X-Tenant-ID", "rohan")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("accepted", true,
                                                "termsVersion", 1))))
                                .andExpect(status().isOk());

                // Record: assignee 200, same-tenant Admin 200, coworker 403
                mockMvc.perform(get("/api/assets/allocations/" + assetTestUser.getId() + "/acceptance-record")
                                .header("Authorization", "Bearer " + testUserToken)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.termsVersion").value(1));

                mockMvc.perform(get("/api/assets/allocations/" + assetTestUser.getId() + "/acceptance-record")
                                .header("Authorization", "Bearer " + adminToken)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isOk());

                mockMvc.perform(get("/api/assets/allocations/" + assetTestUser.getId() + "/acceptance-record")
                                .header("Authorization", "Bearer " + coworkerToken)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isForbidden());

                // List records: Admin 200, coworker 403
                mockMvc.perform(get("/api/assets/acceptance-records")
                                .header("Authorization", "Bearer " + adminToken)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.content", hasSize(1)));

                mockMvc.perform(get("/api/assets/acceptance-records")
                                .header("Authorization", "Bearer " + coworkerToken)
                                .header("X-Tenant-ID", "rohan"))
                                .andExpect(status().isForbidden());
        }

        @Test
        void test15_employeeAssetDtoReflectsTermsVersionAndLegacyFlag() throws Exception {
                // 1. Legacy acknowledged (no record)
                allocRohan.setAcknowledgementStatus(AssetAllocation.AcknowledgementStatus.ACKNOWLEDGED);
                allocRohan.setAcknowledgementTimestamp(LocalDateTime.now().minusDays(10));
                allocationRepository.save(allocRohan);

                List<EmployeeAssetDTO> rohanAssets = assetMasterService.getAssetsByEmployeeId("rohan_EMP001", "rohan");
                assertEquals(1, rohanAssets.size());
                assertNull(rohanAssets.get(0).getTermsVersion());
                assertEquals(Boolean.TRUE, rohanAssets.get(0).getLegacyAcknowledgement());

                // 2. Signed with v1
                String testUserToken = tokenFor("EMP001-366ed5dc", "rohan", "USER", "Test", "User");
                mockMvc.perform(put("/api/assets/allocations/" + assetTestUser.getId() + "/acknowledge")
                                .header("Authorization", "Bearer " + testUserToken)
                                .header("X-Tenant-ID", "rohan")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(objectMapper.writeValueAsString(Map.of("accepted", true,
                                                "termsVersion", 1))))
                                .andExpect(status().isOk());

                List<EmployeeAssetDTO> testAssets = assetMasterService.getAssetsByEmployeeId("EMP001-366ed5dc",
                                "rohan");
                assertEquals(1, testAssets.size());
                assertEquals(1, testAssets.get(0).getTermsVersion());
                assertEquals(Boolean.FALSE, testAssets.get(0).getLegacyAcknowledgement());
        }
}
