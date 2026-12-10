package com.register.example;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.register.example.entity.*;
import com.register.example.repository.*;
import com.register.example.security.JwtTokenProvider;
import com.register.example.service.AssetAcceptancePdfService;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AssetAcceptancePdfTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtTokenProvider jwtTokenProvider;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private AssetAcceptanceTermsTemplateRepository templateRepository;
    @Autowired private AssetAcceptanceRecordRepository recordRepository;
    @Autowired private AssetAllocationRepository allocationRepository;
    @Autowired private AssetMasterRepository assetMasterRepository;
    @Autowired private AssetCategoryRepository categoryRepository;
    @Autowired private EmployeeRepository employeeRepository;
    @Autowired private AssetAcceptancePdfService pdfService;

    private AssetMaster assetTestUser;
    private AssetAllocation allocTestUser;
    private AssetMaster assetLegacy;
    private AssetAllocation allocLegacy;
    private AssetAcceptanceTermsTemplate rohanTemplate;
    private AssetAcceptanceRecord savedRecord;

    @BeforeEach
    void setUp() throws Exception {
        recordRepository.deleteAll();
        allocationRepository.deleteAll();
        assetMasterRepository.deleteAll();
        categoryRepository.deleteAll();
        employeeRepository.deleteAll();

        AssetCategory cat = new AssetCategory();
        cat.setName("Laptop");
        cat.setTenantId("rohan");
        cat.setActive(true);
        cat = categoryRepository.save(cat);

        Employee rohanAdmin = makeEmp("rohan_EMP001", "Rohan", "Admin", "ADMIN", "rohan");
        Employee testUser = makeEmp("EMP001-366ed5dc", "Test", "User", "USER", "rohan");
        makeEmp("rohan_EMP002", "Other", "User", "USER", "rohan");

        assetTestUser = makeAsset("AST/PDF:01", "SN-PDF-01", "rohan", cat, testUser);
        allocTestUser = makeAlloc("ALOC-PDF-1", assetTestUser, testUser, "rohan", AssetAllocation.AcknowledgementStatus.ACKNOWLEDGED);

        assetLegacy = makeAsset("AST-LEG-01", "SN-LEG-01", "rohan", cat, rohanAdmin);
        allocLegacy = makeAlloc("ALOC-LEG-1", assetLegacy, rohanAdmin, "rohan", AssetAllocation.AcknowledgementStatus.ACKNOWLEDGED);

        rohanTemplate = templateRepository.findFirstByTenantIdIgnoreCaseAndIsActiveTrueOrderByVersionDesc("rohan")
                .orElseThrow();

        Map<String, Object> snap = new LinkedHashMap<>();
        snap.put("assetName", "MacBook Pro 14");
        snap.put("categoryName", "Laptop");
        snap.put("assetTag", "AST/PDF:01");
        snap.put("serialNumber", "SN-PDF-01");
        snap.put("configuration", "16GB RAM, 512GB SSD");
        snap.put("assignedDate", "2026-12-01");
        snap.put("assignedBy", "Rohan Admin");
        snap.put("accessoriesIssued", List.of("65W USB-C Charger", "Laptop Sleeve", "Wireless Mouse"));

        AssetAcceptanceRecord rec = new AssetAcceptanceRecord();
        rec.setTenantId("rohan");
        rec.setAllocationId(allocTestUser.getId());
        rec.setAssetId(assetTestUser.getId());
        rec.setEmployeeId("EMP001-366ed5dc");
        rec.setEmployeeName("Test User");
        rec.setTemplateId(rohanTemplate.getId());
        rec.setTermsVersion(1);
        rec.setTermsTextSnapshot("Asset Acceptance Certificate\n\nIntro line.\n\n1. First term.\n2. Second term.\n\nClosing line for Xevyte Technologies Private Limited.");
        rec.setCompanyLegalNameSnapshot("Xevyte Technologies Private Limited");
        rec.setAssetSnapshotJson(objectMapper.writeValueAsString(snap));
        rec.setTypedSignature("Test User");
        rec.setSignatureNameVerified(true);
        rec.setAcceptedCheckbox(true);
        rec.setAcceptedAt(LocalDateTime.of(2026, 12, 9, 14, 30));
        rec.setIpAddress("203.0.113.99");
        rec.setUserAgent("SecretTestBrowser/1.0");
        savedRecord = recordRepository.save(rec);
    }

    private Employee makeEmp(String id, String fn, String ln, String role, String tenant) {
        Employee e = new Employee();
        e.setEmployeeId(id);
        e.setFirstName(fn);
        e.setLastName(ln);
        e.setEmail(id.toLowerCase() + "@xevyte.com");
        e.setPassword("secret");
        e.setRole(role);
        e.setTenantId(tenant);
        e.setActive("yes");
        return employeeRepository.save(e);
    }

    private AssetMaster makeAsset(String tag, String serial, String tenant, AssetCategory cat, Employee emp) {
        AssetMaster a = new AssetMaster();
        a.setAssetId(tag);
        a.setAssetTag(tag);
        a.setSerialNumber(serial);
        a.setTenantId(tenant);
        a.setCategory(cat);
        a.setLifecycleState(AssetLifecycleState.ACCEPTED);
        a.setStatus("ALLOCATED");
        a.setAssignedToEmployee(emp);
        return assetMasterRepository.save(a);
    }

    private AssetAllocation makeAlloc(String code, AssetMaster asset, Employee emp, String tenant, AssetAllocation.AcknowledgementStatus status) {
        AssetAllocation al = new AssetAllocation();
        al.setAllocationId(code);
        al.setAsset(asset);
        al.setEmployee(emp);
        al.setAllocationDate(LocalDate.of(2026, 12, 1));
        al.setConditionAtIssue("Good");
        al.setAccessoriesIssued("Charger");
        al.setApprovedBy("rohan_EMP001");
        al.setAcknowledgementStatus(status);
        al.setAcknowledgementTimestamp(LocalDateTime.now());
        al.setActive(true);
        al.setTenantId(tenant);
        return allocationRepository.save(al);
    }

    private String tokenFor(String employeeId, String tenant, String role) {
        return jwtTokenProvider.generateToken(employeeId, Map.of(
                "employeeId", employeeId,
                "tenant", tenant,
                "role", role
        ));
    }

    @Test
    void test01_assigneeDownloadsPdfWithCorrectHeadersAndContent() throws Exception {
        String token = tokenFor("366ed5dc", "rohan", "USER");
        MvcResult result = mockMvc.perform(get("/api/assets/allocations/" + assetTestUser.getId() + "/acceptance-record/pdf")
                .header("Authorization", "Bearer " + token)
                .header("X-Tenant-ID", "rohan"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"Asset-Acceptance-AST_PDF_01-2026-12-09.pdf\""))
                .andReturn();

        byte[] pdfBytes = result.getResponse().getContentAsByteArray();
        try (PDDocument doc = PDDocument.load(pdfBytes)) {
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("Xevyte Technologies Private Limited"));
            assertTrue(text.contains("Asset Acceptance Certificate"));
            assertTrue(text.contains("Terms version 1"));
            assertTrue(text.contains("Test User"));
            assertTrue(text.contains("01-12-2026"));
            assertTrue(text.contains("MacBook Pro 14"));
            assertTrue(text.contains("1. First term."));
            assertTrue(text.contains("Receiver signature (typed): Test User"));
            assertTrue(text.contains("09-12-2026 14:30"));
            assertTrue(text.contains("Yes"));
            assertTrue(text.contains("Page 1 of 1"));
            // Must NOT contain IP, User-Agent, or financial keys
            assertFalse(text.contains("203.0.113.99"));
            assertFalse(text.contains("SecretTestBrowser"));
            assertFalse(text.toLowerCase().contains("purchaseprice"));
        }
    }

    @Test
    void test08_standardRecordWith11TermsFitsOnOnePageAndFormatsFields() throws Exception {
        Map<String, Object> snap = new LinkedHashMap<>();
        snap.put("assetName", "Lenovo ThinkPad E14");
        snap.put("categoryName", "Laptop");
        snap.put("assetTag", "AST-LNV-14");
        snap.put("serialNumber", "SN-LNV-001");
        snap.put("configuration", "Intel Core i5, 16GB RAM, 512GB SSD");
        snap.put("assignedDate", "2026-12-09");
        snap.put("assignedBy", "Rohan Admin");
        snap.put("accessoriesIssued", List.of("Bag"));

        String full11Terms = "Asset Acceptance Certificate\n\n"
                + com.register.example.config.AssetAcceptanceTermsSeeder.INTRO + "\n\n"
                + String.join("\n",
                        java.util.stream.IntStream.range(0, com.register.example.config.AssetAcceptanceTermsSeeder.TERMS.size())
                                .mapToObj(i -> (i + 1) + ". " + com.register.example.config.AssetAcceptanceTermsSeeder.TERMS.get(i))
                                .toList())
                + "\n\n"
                + com.register.example.config.AssetAcceptanceTermsSeeder.CLOSING.replace(
                        "{{COMPANY_LEGAL_NAME}}", "Xevyte Technologies Private Limited");

        AssetAcceptanceRecord rec = new AssetAcceptanceRecord();
        rec.setId(99L);
        rec.setTenantId("rohan");
        rec.setEmployeeId("rohan_EMP001");
        rec.setEmployeeName("Rohan Admin");
        rec.setTermsVersion(1);
        rec.setTermsTextSnapshot(full11Terms);
        rec.setCompanyLegalNameSnapshot("Xevyte Technologies Private Limited");
        rec.setAssetSnapshotJson(objectMapper.writeValueAsString(snap));
        rec.setTypedSignature("Rohan admin");
        rec.setSignatureNameVerified(true);
        rec.setAcceptedAt(LocalDateTime.of(2026, 12, 9, 15, 30));

        byte[] pdfBytes = pdfService.generatePdf(rec, rohanTemplate);
        try (PDDocument doc = PDDocument.load(pdfBytes)) {
            assertEquals(1, doc.getNumberOfPages(), "Standard 11-term single-asset form should fit on 1 page");
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("Page 1 of 1"));
            assertTrue(text.contains("Lenovo ThinkPad E14"));
            assertTrue(text.contains("Bag"));
            assertTrue(text.contains("Receiver signature (typed): Rohan admin"));
            assertTrue(text.contains("Registered name: Rohan Admin"));
            assertTrue(text.contains("Signature matched registered name: Yes"));
            assertTrue(text.contains("EMP001"));
            assertFalse(text.contains("rohan_EMP001"));
        }
    }

    @Test
    void test09_closingParagraphMovesWithSignatureBlockWhenOverflowing() throws Exception {
        StringBuilder terms = new StringBuilder("Asset Acceptance Certificate\n\nIntro.\n\n");
        for (int i = 1; i <= 34; i++) {
            terms.append(i).append(". Standard clause ").append(i)
                    .append(" describing hardware care, data backups, and return expectations across teams.\n");
        }
        terms.append("\nClosing declaration paragraph that must stay together with the signature block.");
        savedRecord.setTermsTextSnapshot(terms.toString());

        byte[] pdfBytes = pdfService.generatePdf(savedRecord, rohanTemplate);
        try (PDDocument doc = PDDocument.load(pdfBytes)) {
            assertEquals(2, doc.getNumberOfPages());
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setStartPage(1);
            stripper.setEndPage(1);
            String page1Text = stripper.getText(doc);
            stripper.setStartPage(2);
            stripper.setEndPage(2);
            String page2Text = stripper.getText(doc);

            assertFalse(page1Text.contains("Closing declaration paragraph"), "Closing paragraph should move to page 2");
            assertFalse(page1Text.contains("Acknowledgement Signature"), "Signature block should move to page 2");
            assertTrue(page2Text.contains("Closing declaration paragraph"), "Closing paragraph should be on page 2");
            assertTrue(page2Text.contains("Acknowledgement Signature"), "Signature block should be on page 2");
            assertTrue(page1Text.contains("Page 1 of 2"));
            assertTrue(page2Text.contains("Page 2 of 2"));
        }
    }

    @Test
    void test10_signatureMatchOutcomesAndEmployeeIdPrefixToggle() throws Exception {
        // 1. Verified + registered name -> Yes
        savedRecord.setEmployeeName("Test User");
        savedRecord.setSignatureNameVerified(true);
        try (PDDocument doc = PDDocument.load(pdfService.generatePdf(savedRecord, rohanTemplate))) {
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("Signature matched registered name: Yes"));
            assertTrue(text.contains("Registered name: Test User"));
        }

        // 2. Registered name exists + signatureNameVerified=false -> No (never Yes)
        savedRecord.setEmployeeName("Test User");
        savedRecord.setSignatureNameVerified(false);
        try (PDDocument doc = PDDocument.load(pdfService.generatePdf(savedRecord, rohanTemplate))) {
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("Signature matched registered name: No"));
            assertFalse(text.contains("Signature matched registered name: Yes"));
        }

        // 3. Unverified (no registered name) -> No (name could not be verified at signing)
        savedRecord.setEmployeeName(null);
        savedRecord.setSignatureNameVerified(false);
        try (PDDocument doc = PDDocument.load(pdfService.generatePdf(savedRecord, rohanTemplate))) {
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("Registered name: Not available"));
            assertTrue(text.contains("Signature matched registered name: No (name could not be verified at signing)"));
        }

        // 4. Hyphen ID preserved (EMP001-366ed5dc) even with strip=true
        try (PDDocument doc = PDDocument.load(pdfService.generatePdf(savedRecord, rohanTemplate))) {
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("EMP001-366ed5dc"));
        }

        // 5. Strip toggle = false preserves rohan_EMP001
        savedRecord.setEmployeeId("rohan_EMP001");
        org.springframework.test.util.ReflectionTestUtils.setField(pdfService, "stripEmployeeIdPrefix", false);
        try (PDDocument doc = PDDocument.load(pdfService.generatePdf(savedRecord, rohanTemplate))) {
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("rohan_EMP001"));
        } finally {
            org.springframework.test.util.ReflectionTestUtils.setField(pdfService, "stripEmployeeIdPrefix", true);
        }
    }

    @Test
    void test02_sameTenantAdminCanDownloadEmployeesPdf() throws Exception {
        String adminToken = tokenFor("rohan_EMP001", "rohan", "ADMIN");
        mockMvc.perform(get("/api/assets/allocations/" + assetTestUser.getId() + "/acceptance-record/pdf")
                .header("Authorization", "Bearer " + adminToken)
                .header("X-Tenant-ID", "rohan"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF));
    }

    @Test
    void test03_securityAndNotFoundChecks() throws Exception {
        String coworkerToken = tokenFor("rohan_EMP002", "rohan", "USER");
        String crossTenantToken = tokenFor("other_EMP001", "otherco", "ADMIN");
        String adminToken = tokenFor("rohan_EMP001", "rohan", "ADMIN");

        // Same-tenant non-assignee -> 403
        mockMvc.perform(get("/api/assets/allocations/" + assetTestUser.getId() + "/acceptance-record/pdf")
                .header("Authorization", "Bearer " + coworkerToken)
                .header("X-Tenant-ID", "rohan"))
                .andExpect(status().isForbidden());

        // Cross-tenant -> 403
        mockMvc.perform(get("/api/assets/allocations/" + assetTestUser.getId() + "/acceptance-record/pdf")
                .header("Authorization", "Bearer " + crossTenantToken)
                .header("X-Tenant-ID", "otherco"))
                .andExpect(status().isForbidden());

        // No token -> 401
        mockMvc.perform(get("/api/assets/allocations/" + assetTestUser.getId() + "/acceptance-record/pdf")
                .header("X-Tenant-ID", "rohan"))
                .andExpect(status().isUnauthorized());

        // Legacy acknowledged asset (no acceptance record) -> 404
        mockMvc.perform(get("/api/assets/allocations/" + assetLegacy.getId() + "/acceptance-record/pdf")
                .header("Authorization", "Bearer " + adminToken)
                .header("X-Tenant-ID", "rohan"))
                .andExpect(status().isNotFound());
    }

    @Test
    void test04_templateMutationDoesNotAlterSavedRecordPdfText() throws Exception {
        String originalTerms = savedRecord.getTermsTextSnapshot();
        rohanTemplate.setTermsJson("{\"intro\":\"Changed intro\",\"terms\":[\"Changed term\"],\"closing\":\"Changed\"}");
        templateRepository.save(rohanTemplate);

        byte[] pdfBytes = pdfService.generatePdf(savedRecord, rohanTemplate);
        try (PDDocument doc = PDDocument.load(pdfBytes)) {
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("1. First term."));
            assertFalse(text.contains("Changed term"));
            assertEquals(originalTerms, savedRecord.getTermsTextSnapshot());
        }
    }

    @Test
    void test05_multiPagePaginationLongValuesAndMissingLogo() throws Exception {
        StringBuilder longTerms = new StringBuilder("Intro paragraph.\n\n");
        for (int i = 1; i <= 75; i++) {
            longTerms.append(i).append(". Clause number ").append(i)
                    .append(" covering corporate hardware care, backup responsibility, and return obligations across all offices.\n");
        }
        savedRecord.setTermsTextSnapshot(longTerms.toString());
        savedRecord.setTypedSignature("VeryLongEmployeeName".repeat(4));

        AssetAcceptanceTermsTemplate missingLogoTpl = new AssetAcceptanceTermsTemplate();
        missingLogoTpl.setCompanyLegalName("Xevyte Technologies Private Limited");
        missingLogoTpl.setCompanyAddress("Very Long Address ".repeat(12));
        missingLogoTpl.setCompanyEmail("ithelpdesk@xevyte.com");
        missingLogoTpl.setLogoUrl("/logos/does-not-exist.png");

        byte[] pdfBytes = pdfService.generatePdf(savedRecord, missingLogoTpl);
        try (PDDocument doc = PDDocument.load(pdfBytes)) {
            int pages = doc.getNumberOfPages();
            assertTrue(pages >= 3, "Expected >= 3 pages, got " + pages);
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("Page 1 of " + pages));
            assertTrue(text.contains("Page " + pages + " of " + pages));
        }
    }

    @Test
    void test06_devanagariKannadaAndAccentedLatinNamesRenderCleanly() throws Exception {
        savedRecord.setEmployeeName("लता मंगेशकर / ಲತಾ ದೇಸಾಯಿ / José García");
        savedRecord.setTypedSignature("José García लता ಲತಾ 😀");

        byte[] pdfBytes = pdfService.generatePdf(savedRecord, rohanTemplate);
        try (PDDocument doc = PDDocument.load(pdfBytes)) {
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("José García"), "Accented Latin should render verbatim");
            assertTrue(text.contains("लता"), "Devanagari should render");
            assertTrue(text.contains("ಲತಾ"), "Kannada should render");
            assertTrue(text.contains("?"), "Unencodable emoji should render as ? placeholder");
        }
    }

    @Test
    void test07_previewReturnsDataUriLogoForRohan() throws Exception {
        String token = tokenFor("366ed5dc", "rohan", "USER");
        mockMvc.perform(get("/api/assets/allocations/" + assetTestUser.getId() + "/acceptance-preview")
                .header("Authorization", "Bearer " + token)
                .header("X-Tenant-ID", "rohan"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.logoUrl", startsWith("data:image/png;base64,")));
    }

    @Test
    void test11_checkboxRecordPdfLayoutOnePageAndNoTypedSignatureLines() throws Exception {
        Map<String, Object> snap = new LinkedHashMap<>();
        snap.put("assetName", "Lenovo ThinkPad E14");
        snap.put("categoryName", "Laptop");
        snap.put("assetTag", "AST-LNV-14");
        snap.put("serialNumber", "SN-LNV-001");
        snap.put("configuration", "Intel Core i5, 16GB RAM, 512GB SSD");
        snap.put("assignedDate", "2026-12-09");
        snap.put("assignedBy", "Rohan Admin");
        snap.put("accessoriesIssued", List.of("Bag"));

        String full11Terms = "Asset Acceptance Certificate\n\n"
                + com.register.example.config.AssetAcceptanceTermsSeeder.INTRO + "\n\n"
                + String.join("\n",
                        java.util.stream.IntStream.range(0, com.register.example.config.AssetAcceptanceTermsSeeder.TERMS.size())
                                .mapToObj(i -> (i + 1) + ". " + com.register.example.config.AssetAcceptanceTermsSeeder.TERMS.get(i))
                                .toList())
                + "\n\n"
                + com.register.example.config.AssetAcceptanceTermsSeeder.CLOSING.replace(
                        "{{COMPANY_LEGAL_NAME}}", "Xevyte Technologies Private Limited");

        AssetAcceptanceRecord rec = new AssetAcceptanceRecord();
        rec.setId(105L);
        rec.setTenantId("rohan");
        rec.setEmployeeId("rohan_EMP001");
        rec.setEmployeeName("Rohan Admin");
        rec.setTermsVersion(1);
        rec.setTermsTextSnapshot(full11Terms);
        rec.setCompanyLegalNameSnapshot("Xevyte Technologies Private Limited");
        rec.setAssetSnapshotJson(objectMapper.writeValueAsString(snap));
        rec.setAcceptanceMethod("CHECKBOX");
        rec.setTypedSignature("Rohan Admin");
        rec.setSignatureNameVerified(true);
        rec.setAcceptedAt(LocalDateTime.of(2026, 12, 9, 16, 45));

        byte[] pdfBytes = pdfService.generatePdf(rec, rohanTemplate);
        try (PDDocument doc = PDDocument.load(pdfBytes)) {
            assertEquals(1, doc.getNumberOfPages());
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("Page 1 of 1"));
            assertTrue(text.contains("Electronic Acceptance"));
            assertTrue(text.contains("Accepted by: Rohan Admin (EMP001)"));
            assertFalse(text.contains("Accepted electronically by"));
            assertTrue(text.contains("Declaration: I have read and accepted the terms and conditions."));
            assertTrue(text.contains("09-12-2026 16:45"));
            assertFalse(text.contains("Receiver signature (typed)"));
            assertFalse(text.contains("Signature matched registered name"));
        }
    }

    @Test
    void test12_checkboxRecordKeepTogetherAndDevanagariKannada() throws Exception {
        StringBuilder terms = new StringBuilder("Asset Acceptance Certificate\n\nIntro.\n\n");
        for (int i = 1; i <= 34; i++) {
            terms.append(i).append(". Standard clause ").append(i)
                    .append(" describing hardware care, data backups, and return expectations across teams.\n");
        }
        terms.append("\nClosing declaration paragraph that must stay together with the electronic acceptance block.");

        savedRecord.setAcceptanceMethod("CHECKBOX");
        savedRecord.setEmployeeName("लता ಲತಾ");
        savedRecord.setEmployeeId("rohan_EMP999");
        savedRecord.setTermsTextSnapshot(terms.toString());

        byte[] pdfBytes = pdfService.generatePdf(savedRecord, rohanTemplate);
        try (PDDocument doc = PDDocument.load(pdfBytes)) {
            assertEquals(2, doc.getNumberOfPages());
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setStartPage(1);
            stripper.setEndPage(1);
            String page1 = stripper.getText(doc);
            stripper.setStartPage(2);
            stripper.setEndPage(2);
            String page2 = stripper.getText(doc);

            assertFalse(page1.contains("Closing declaration paragraph"));
            assertFalse(page1.contains("Electronic Acceptance"));
            assertTrue(page2.contains("Closing declaration paragraph"));
            assertTrue(page2.contains("Electronic Acceptance"));
            assertTrue(page2.contains("लता"));
            assertTrue(page2.contains("ಲತಾ"));
            assertTrue(page2.contains("EMP999"));
        }
    }

    @Test
    void test13_legacyTypedSignaturePdfTextIdenticalWithNullOrTypedMethod() throws Exception {
        savedRecord.setAcceptanceMethod(null);
        String textNull;
        try (PDDocument doc = PDDocument.load(pdfService.generatePdf(savedRecord, rohanTemplate))) {
            textNull = new PDFTextStripper().getText(doc);
        }

        savedRecord.setAcceptanceMethod("TYPED_SIGNATURE");
        String textTyped;
        try (PDDocument doc = PDDocument.load(pdfService.generatePdf(savedRecord, rohanTemplate))) {
            textTyped = new PDFTextStripper().getText(doc);
        }

        assertEquals(textNull, textTyped);
        assertTrue(textNull.contains("Receiver signature (typed): Test User"));
    }

    @Test
    void test14_adaptiveSpacingDeskpotCheckboxAndLenovoTypedAndPngRender() throws Exception {
        String standardElevenTerms = buildStandardElevenTerms();

        // 1. Deskpot 01 (CHECKBOX, accessories "Not provided")
        AssetAcceptanceRecord deskpot = new AssetAcceptanceRecord();
        deskpot.setId(201L);
        deskpot.setTenantId("rohan");
        deskpot.setAllocationId(201L);
        deskpot.setAssetId(201L);
        deskpot.setEmployeeId("rohan_EMP001");
        deskpot.setEmployeeName("Rohan Admin");
        deskpot.setTemplateId(rohanTemplate.getId());
        deskpot.setTermsVersion(1);
        deskpot.setTermsTextSnapshot(standardElevenTerms);
        deskpot.setCompanyLegalNameSnapshot(rohanTemplate.getCompanyLegalName());
        deskpot.setAcceptanceMethod("CHECKBOX");
        deskpot.setTypedSignature("Rohan Admin");
        deskpot.setSignatureNameVerified(true);
        deskpot.setAcceptedAt(LocalDateTime.of(2026, 12, 10, 12, 0));
        Map<String, Object> deskpotSnap = new LinkedHashMap<>();
        deskpotSnap.put("assetName", "Deskpot 01");
        deskpotSnap.put("categoryName", "Desktop");
        deskpotSnap.put("assetTag", "DESK-01");
        deskpotSnap.put("serialNumber", "SN-DESK-001");
        deskpotSnap.put("configuration", "Intel Core i5, 16GB RAM, 512GB SSD");
        deskpotSnap.put("assignedBy", "IT Admin");
        deskpotSnap.put("assignedDate", "2026-12-09");
        deskpotSnap.put("accessoriesIssued", Collections.emptyList());
        deskpot.setAssetSnapshotJson(objectMapper.writeValueAsString(deskpotSnap));

        AssetAcceptancePdfService.PdfRenderResult deskpotResult = pdfService.generatePdfWithMetrics(deskpot, rohanTemplate);
        assertEquals(1, deskpotResult.pageCount());
        assertTrue(deskpotResult.adaptiveSpacingApplied());
        assertTrue(deskpotResult.gapAboveFooterReserve() >= 12f,
                "Expected >= 12pt safety margin, got " + deskpotResult.gapAboveFooterReserve());
        assertTrue(deskpotResult.gapAboveFooterReserve() < 70f,
                "Expected gap above footer < 70pt, got " + deskpotResult.gapAboveFooterReserve());

        String deskpotText;
        Path outDir = Path.of(System.getProperty("java.io.tmpdir"), "pdf-preview");
        Files.createDirectories(outDir);
        try (PDDocument doc = PDDocument.load(deskpotResult.pdfBytes())) {
            assertEquals(1, doc.getNumberOfPages());
            deskpotText = new PDFTextStripper().getText(doc);
            BufferedImage img = new PDFRenderer(doc).renderImageWithDPI(0, 150f);
            ImageIO.write(img, "PNG", outDir.resolve("deskpot-01.png").toFile());
        }
        assertInOrder(deskpotText, List.of(
                "Xevyte Technologies Private Limited",
                "Asset Acceptance Certificate",
                "Terms version 1",
                "Employee Details",
                "Employee name: Rohan Admin",
                "Employee ID: EMP001",
                "Asset Details",
                "Asset name: Deskpot 01",
                "Accessories issued: Not provided",
                "Terms and Conditions",
                "1. I will handle the asset",
                "11. I understand that the company is not liable",
                "I hereby acknowledge that the assets of Xevyte Technologies Private Limited",
                "Electronic Acceptance",
                "Accepted by: Rohan Admin (EMP001)",
                "Declaration: I have read and accepted the terms and conditions.",
                "Accepted on: 10-12-2026 12:00",
                "Page 1 of 1"
        ));

        // 2. Lenovo ThinkPad E14 (TYPED_SIGNATURE, accessories "Bag")
        AssetAcceptanceRecord lenovo = new AssetAcceptanceRecord();
        lenovo.setId(202L);
        lenovo.setTenantId("rohan");
        lenovo.setAllocationId(202L);
        lenovo.setAssetId(202L);
        lenovo.setEmployeeId("rohan_EMP001");
        lenovo.setEmployeeName("Rohan Admin");
        lenovo.setTemplateId(rohanTemplate.getId());
        lenovo.setTermsVersion(1);
        lenovo.setTermsTextSnapshot(standardElevenTerms);
        lenovo.setCompanyLegalNameSnapshot(rohanTemplate.getCompanyLegalName());
        lenovo.setAcceptanceMethod("TYPED_SIGNATURE");
        lenovo.setTypedSignature("Rohan admin");
        lenovo.setSignatureNameVerified(true);
        lenovo.setAcceptedAt(LocalDateTime.of(2026, 12, 9, 15, 30));
        Map<String, Object> lenovoSnap = new LinkedHashMap<>();
        lenovoSnap.put("assetName", "Lenovo ThinkPad E14");
        lenovoSnap.put("categoryName", "Laptop");
        lenovoSnap.put("assetTag", "XEV-LAP-014");
        lenovoSnap.put("serialNumber", "SN-LEN-E14");
        lenovoSnap.put("configuration", "16GB RAM, 512GB SSD");
        lenovoSnap.put("assignedBy", "IT Admin");
        lenovoSnap.put("assignedDate", "2026-12-09");
        lenovoSnap.put("accessoriesIssued", List.of("Bag"));
        lenovo.setAssetSnapshotJson(objectMapper.writeValueAsString(lenovoSnap));

        AssetAcceptancePdfService.PdfRenderResult lenovoResult = pdfService.generatePdfWithMetrics(lenovo, rohanTemplate);
        assertEquals(1, lenovoResult.pageCount());
        assertTrue(lenovoResult.adaptiveSpacingApplied());
        assertTrue(lenovoResult.gapAboveFooterReserve() >= 12f,
                "Expected >= 12pt safety margin, got " + lenovoResult.gapAboveFooterReserve());
        assertTrue(lenovoResult.gapAboveFooterReserve() < 70f,
                "Expected gap above footer < 70pt, got " + lenovoResult.gapAboveFooterReserve());

        String lenovoText;
        try (PDDocument doc = PDDocument.load(lenovoResult.pdfBytes())) {
            assertEquals(1, doc.getNumberOfPages());
            lenovoText = new PDFTextStripper().getText(doc);
            BufferedImage img = new PDFRenderer(doc).renderImageWithDPI(0, 150f);
            ImageIO.write(img, "PNG", outDir.resolve("lenovo-e14.png").toFile());
        }
        assertInOrder(lenovoText, List.of(
                "Xevyte Technologies Private Limited",
                "Asset Acceptance Certificate",
                "Terms version 1",
                "Employee Details",
                "Employee name: Rohan Admin",
                "Employee ID: EMP001",
                "Asset Details",
                "Asset name: Lenovo ThinkPad E14",
                "Accessories issued: Bag",
                "Terms and Conditions",
                "1. I will handle the asset",
                "11. I understand that the company is not liable",
                "I hereby acknowledge that the assets of Xevyte Technologies Private Limited",
                "Acknowledgement Signature",
                "Receiver signature (typed): Rohan admin",
                "Registered name: Rohan Admin",
                "Accepted on: 09-12-2026 15:30",
                "Signature matched registered name: Yes",
                "Page 1 of 1"
        ));

        System.out.println("PDF_METRIC_DESKPOT_01 pages=" + deskpotResult.pageCount()
                + " gapAboveFooterReserve=" + deskpotResult.gapAboveFooterReserve()
                + " png=" + outDir.resolve("deskpot-01.png"));
        System.out.println("PDF_METRIC_LENOVO_E14 pages=" + lenovoResult.pageCount()
                + " gapAboveFooterReserve=" + lenovoResult.gapAboveFooterReserve()
                + " png=" + outDir.resolve("lenovo-e14.png"));
    }

    @Test
    void test15_adaptiveSpacingEdgeCasesSmallSpareAndThreeAccessoriesLongerAddress() throws Exception {
        // Edge case 1: record that fits on 1 page with only a few points of spare room
        StringBuilder nearFullTerms = new StringBuilder(buildStandardElevenTerms());
        for (int i = 12; i <= 15; i++) {
            nearFullTerms.append("\n").append(i).append(". Additional compliance clause ").append(i)
                    .append(" covering standard device handling.");
        }
        savedRecord.setAcceptanceMethod("CHECKBOX");
        savedRecord.setTermsTextSnapshot(nearFullTerms.toString());
        AssetAcceptancePdfService.PdfRenderResult tightResult = pdfService.generatePdfWithMetrics(savedRecord, rohanTemplate);
        assertEquals(1, tightResult.pageCount());
        assertTrue(tightResult.gapAboveFooterReserve() >= 12f,
                "Tight single-page record must keep >= 12pt safety margin, got " + tightResult.gapAboveFooterReserve());

        // Edge case 2: 3 accessories + longer address must stay on 1 page (or fall back to compact cleanly)
        AssetAcceptanceTermsTemplate longerAddrTemplate = new AssetAcceptanceTermsTemplate();
        longerAddrTemplate.setId(99L);
        longerAddrTemplate.setTenantId("rohan");
        longerAddrTemplate.setVersion(1);
        longerAddrTemplate.setCompanyLegalName(rohanTemplate.getCompanyLegalName());
        longerAddrTemplate.setCompanyAddress(
                "B No. 270, Ground & First Floor, 3rd Cross Road, Coffee Board Layout, Hebbal, Kempapura, "
                        + "Bengaluru, Bengaluru Urban, Karnataka - 560024, India, Tech Corridor Block B");
        longerAddrTemplate.setCompanyEmail("ithelpdesk@xevyte.com");
        longerAddrTemplate.setLogoUrl(rohanTemplate.getLogoUrl());

        AssetAcceptanceRecord threeAcc = new AssetAcceptanceRecord();
        threeAcc.setId(203L);
        threeAcc.setTenantId("rohan");
        threeAcc.setAllocationId(203L);
        threeAcc.setAssetId(203L);
        threeAcc.setEmployeeId("rohan_EMP001");
        threeAcc.setEmployeeName("Rohan Admin");
        threeAcc.setTemplateId(99L);
        threeAcc.setTermsVersion(1);
        threeAcc.setTermsTextSnapshot(buildStandardElevenTerms());
        threeAcc.setCompanyLegalNameSnapshot(longerAddrTemplate.getCompanyLegalName());
        threeAcc.setAcceptanceMethod("CHECKBOX");
        threeAcc.setTypedSignature("Rohan Admin");
        threeAcc.setSignatureNameVerified(true);
        threeAcc.setAcceptedAt(LocalDateTime.of(2026, 12, 10, 12, 10));
        Map<String, Object> threeAccSnap = new LinkedHashMap<>();
        threeAccSnap.put("assetName", "Dell Latitude 5440");
        threeAccSnap.put("categoryName", "Laptop");
        threeAccSnap.put("assetTag", "XEV-LAP-099");
        threeAccSnap.put("serialNumber", "SN-DELL-5440");
        threeAccSnap.put("configuration", "Intel Core i7, 32GB RAM, 1TB NVMe SSD");
        threeAccSnap.put("assignedBy", "IT Admin");
        threeAccSnap.put("assignedDate", "2026-12-09");
        threeAccSnap.put("accessoriesIssued", List.of("Laptop Backpack", "Wireless Mouse", "USB-C Docking Station"));
        threeAcc.setAssetSnapshotJson(objectMapper.writeValueAsString(threeAccSnap));

        AssetAcceptancePdfService.PdfRenderResult threeAccResult = pdfService.generatePdfWithMetrics(threeAcc, longerAddrTemplate);
        assertEquals(1, threeAccResult.pageCount());
        assertTrue(threeAccResult.gapAboveFooterReserve() >= 12f);
        System.out.println("PDF_METRIC_THREE_ACC_LONGER_ADDR pages=" + threeAccResult.pageCount()
                + " gapAboveFooterReserve=" + threeAccResult.gapAboveFooterReserve());
    }

    @Test
    void test16_longAccessoriesAndLongAddressUseCompactMultiPageLayout() throws Exception {
        AssetAcceptanceTermsTemplate veryLongAddr = new AssetAcceptanceTermsTemplate();
        veryLongAddr.setId(100L);
        veryLongAddr.setTenantId("rohan");
        veryLongAddr.setVersion(1);
        veryLongAddr.setCompanyLegalName(rohanTemplate.getCompanyLegalName());
        veryLongAddr.setCompanyAddress("Building 10, Floor 12, " + "Long Corporate Park Wing A, ".repeat(14) + "Bengaluru - 560024");
        veryLongAddr.setCompanyEmail("ithelpdesk@xevyte.com");
        veryLongAddr.setLogoUrl(rohanTemplate.getLogoUrl());

        List<String> longAccessories = new ArrayList<>();
        for (int i = 1; i <= 45; i++) {
            longAccessories.add("Corporate Peripheral Kit Item #" + i);
        }
        Map<String, Object> snap = new LinkedHashMap<>();
        snap.put("assetName", "Workstation Pro");
        snap.put("categoryName", "Workstation");
        snap.put("assetTag", "XEV-WS-900");
        snap.put("serialNumber", "SN-WS-900");
        snap.put("configuration", "64GB RAM, 2TB SSD");
        snap.put("assignedBy", "IT Admin");
        snap.put("assignedDate", "2026-12-09");
        snap.put("accessoriesIssued", longAccessories);
        savedRecord.setAcceptanceMethod("CHECKBOX");
        savedRecord.setAssetSnapshotJson(objectMapper.writeValueAsString(snap));
        savedRecord.setTermsTextSnapshot(buildStandardElevenTerms());

        AssetAcceptancePdfService.PdfRenderResult longResult = pdfService.generatePdfWithMetrics(savedRecord, veryLongAddr);
        assertFalse(longResult.adaptiveSpacingApplied());
        assertTrue(longResult.pageCount() >= 2);
        try (PDDocument doc = PDDocument.load(longResult.pdfBytes())) {
            String text = new PDFTextStripper().getText(doc);
            assertTrue(text.contains("Page 1 of " + longResult.pageCount()));
            assertTrue(text.contains("Page " + longResult.pageCount() + " of " + longResult.pageCount()));
        }
        System.out.println("PDF_METRIC_LONG_MULTI_PAGE pages=" + longResult.pageCount()
                + " gapAboveFooterReserve=" + longResult.gapAboveFooterReserve());
    }

    private void assertInOrder(String haystack, List<String> needles) {
        int lastIdx = -1;
        for (String needle : needles) {
            int idx = haystack.indexOf(needle, lastIdx + 1);
            assertTrue(idx > lastIdx, "Missing or out-of-order text: " + needle);
            lastIdx = idx;
        }
    }

    private String buildStandardElevenTerms() {
        return """
                Asset Acceptance Certificate

                The undersigned acknowledges that I have received the company-issued asset(s) listed above and agree to the following terms and conditions:

                1. I will handle the asset and its accessories with care and take all necessary precautions to prevent physical or hardware damage.
                2. I understand that I am fully responsible for any damage caused by negligence, misuse, accidental drops, spills, or unauthorized repairs.
                3. In the event of such damage, I agree to bear the cost of repair or replacement, subject to company review.
                4. I will not attempt to open, modify, or repair the asset myself under any circumstances.
                5. I understand that the company will not be liable for any loss of data due to hardware failure, and I will ensure that important work-related files are backed up regularly.
                6. I will use the asset only for official purposes and refrain from installing unauthorized software or accessing inappropriate content.
                7. I will report any issues, malfunctions, or incidents of loss or theft to the IT department immediately.
                8. Upon my resignation, termination, or internal transfer, I agree to return the asset and all accessories in proper working condition.
                9. I understand that the company is not responsible for system blowout or burnout resulting from power surges, voltage fluctuations, or malfunction of electrical or power-conditioning equipment.
                10. I acknowledge that any additional peripherals (such as external drives, modems, printers, CD/DVD writers, scanners, speakers, or backup devices) connected to the asset that are not provided or approved by the company are my responsibility and are not covered under any company support or warranty.
                11. I understand that the company is not liable for any data loss or corruption that may occur during antivirus scanning or virus removal processes.

                I hereby acknowledge that the assets of Xevyte Technologies Private Limited issued to me have been thoroughly checked and that I am aware of their mode of use. I am also fully responsible for any damage or loss of the assigned assets when I submit them back to Xevyte Technologies Private Limited.""";
    }
}
