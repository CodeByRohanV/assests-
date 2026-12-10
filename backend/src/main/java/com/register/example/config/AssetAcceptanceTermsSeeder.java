package com.register.example.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.register.example.entity.AssetAcceptanceTermsTemplate;
import com.register.example.repository.AssetAcceptanceTermsTemplateRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class AssetAcceptanceTermsSeeder implements CommandLineRunner {

    public static final String DEFAULT_TENANT = "DEFAULT";
    public static final String TITLE = "Asset Acceptance Certificate";
    public static final String INTRO = "The undersigned acknowledges that I have received the company-issued asset(s) listed above and agree to the following terms and conditions:";
    public static final String CLOSING = "I hereby acknowledge that the assets of {{COMPANY_LEGAL_NAME}} issued to me have been thoroughly checked and that I am aware of their mode of use. I am also fully responsible for any damage or loss of the assigned assets when I submit them back to {{COMPANY_LEGAL_NAME}}.";

    public static final List<String> TERMS = List.of(
        "I will handle the asset and its accessories with care and take all necessary precautions to prevent physical or hardware damage.",
        "I understand that I am fully responsible for any damage caused by negligence, misuse, accidental drops, spills, or unauthorized repairs.",
        "In the event of such damage, I agree to bear the cost of repair or replacement, subject to company review.",
        "I will not attempt to open, modify, or repair the asset myself under any circumstances.",
        "I understand that the company will not be liable for any loss of data due to hardware failure, and I will ensure that important work-related files are backed up regularly.",
        "I will use the asset only for official purposes and refrain from installing unauthorized software or accessing inappropriate content.",
        "I will report any issues, malfunctions, or incidents of loss or theft to the IT department immediately.",
        "Upon my resignation, termination, or internal transfer, I agree to return the asset and all accessories in proper working condition.",
        "I understand that the company is not responsible for system blowout or burnout resulting from power surges, voltage fluctuations, or malfunction of electrical or power-conditioning equipment.",
        "I acknowledge that any additional peripherals (such as external drives, modems, printers, CD/DVD writers, scanners, speakers, or backup devices) connected to the asset that are not provided or approved by the company are my responsibility and are not covered under any company support or warranty.",
        "I understand that the company is not liable for any data loss or corruption that may occur during antivirus scanning or virus removal processes."
    );

    private final AssetAcceptanceTermsTemplateRepository templateRepository;
    private final ObjectMapper objectMapper;

    public AssetAcceptanceTermsSeeder(AssetAcceptanceTermsTemplateRepository templateRepository,
                                      ObjectMapper objectMapper) {
        this.templateRepository = templateRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    public void run(String... args) throws Exception {
        seedIfMissing(
            "rohan",
            1,
            "Xevyte Technologies Private Limited",
            "B No. 270, Ground & First Floor, 3rd Cross Road, Coffee Board Layout, Hebbal, Kempapura, Bengaluru, Bengaluru Urban, Karnataka - 560024",
            "ithelpdesk@xevyte.com",
            true
        );

        // Idempotently backfill logo_url on rohan v1 test template only when null/blank
        templateRepository.findFirstByTenantIdIgnoreCaseAndIsActiveTrueOrderByVersionDesc("rohan")
                .filter(t -> Boolean.TRUE.equals(t.getIsTestData()))
                .filter(t -> t.getLogoUrl() == null || t.getLogoUrl().isBlank())
                .ifPresent(t -> {
                    t.setLogoUrl("/logos/xevyte.png");
                    templateRepository.save(t);
                });

        seedIfMissing(
            DEFAULT_TENANT,
            1,
            "Company",
            null,
            null,
            false
        );
    }

    private void seedIfMissing(String tenantId,
                               int version,
                               String companyLegalName,
                               String companyAddress,
                               String companyEmail,
                               boolean isTestData) throws Exception {
        if (templateRepository.existsByTenantIdIgnoreCaseAndVersion(tenantId, version)) {
            return;
        }
        Map<String, Object> termsPayload = new LinkedHashMap<>();
        termsPayload.put("intro", INTRO);
        termsPayload.put("terms", TERMS);
        termsPayload.put("closing", CLOSING);

        AssetAcceptanceTermsTemplate tpl = new AssetAcceptanceTermsTemplate();
        tpl.setTenantId(tenantId);
        tpl.setVersion(version);
        tpl.setTitle(TITLE);
        tpl.setTermsJson(objectMapper.writeValueAsString(termsPayload));
        tpl.setCompanyLegalName(companyLegalName);
        tpl.setCompanyAddress(companyAddress);
        tpl.setCompanyEmail(companyEmail);
        tpl.setLogoUrl(null);
        tpl.setIsActive(true);
        tpl.setIsTestData(isTestData);
        tpl.setCreatedBy("SYSTEM_SEEDER");
        tpl.setCreatedAt(LocalDateTime.now());
        templateRepository.save(tpl);
    }
}
