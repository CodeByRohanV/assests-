package com.register.example.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.register.example.entity.AssetAcceptanceRecord;
import com.register.example.entity.AssetAcceptanceTermsTemplate;
import com.register.example.util.EmployeeIdMatcher;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class AssetAcceptancePdfService {

    private static final float MARGIN_X = 40f;
    private static final float MARGIN_TOP = 30f;
    private static final float FOOTER_RESERVE = 52f;
    private static final float SINGLE_PAGE_SAFETY_MARGIN = 12f;
    private static final float BODY_FONT_SIZE = 9.5f;
    private static final float TERMS_LINE_HEIGHT_COMPACT = 12f;
    private static final float TERMS_LINE_HEIGHT_MAX = 13.5f;
    private static final float TERMS_PARA_GAP_COMPACT = 2f;
    private static final float TERMS_PARA_GAP_MAX = 5f;
    private static final float SECTION_GAP_COMPACT = 8f;
    private static final float SECTION_GAP_MAX = 18f;
    private static final float KV_LINE_HEIGHT_COMPACT = 11.5f;
    private static final float KV_LINE_HEIGHT_MAX = 13f;
    private static final float KV_ROW_GAP = 0.5f;
    private static final float HEADER_POST_RULE_GAP_COMPACT = 13f;
    private static final float TITLE_TO_VERSION_GAP_COMPACT = 12f;
    private static final float SIG_RULE_GAP_COMPACT = 12f;
    private static final float HEADER_TITLE_EXTRA_MAX = 6f;
    private static final DateTimeFormatter DMY_FMT = DateTimeFormatter.ofPattern("dd-MM-yyyy");
    private static final DateTimeFormatter DT_FMT = DateTimeFormatter.ofPattern("dd-MM-yyyy HH:mm");

    private final ObjectMapper objectMapper;
    private final AssetAcceptanceService acceptanceService;
    private final TeamSecurityHelper teamSecurityHelper;

    @Value("${asset.acceptance.pdf.strip-employee-id-prefix:true}")
    private boolean stripEmployeeIdPrefix = true;

    public AssetAcceptancePdfService(ObjectMapper objectMapper,
                                     AssetAcceptanceService acceptanceService,
                                     TeamSecurityHelper teamSecurityHelper) {
        this.objectMapper = objectMapper;
        this.acceptanceService = acceptanceService;
        this.teamSecurityHelper = teamSecurityHelper;
    }

    private static class FontBundle {
        final PDFont latinRegular;
        final PDFont latinBold;
        final List<PDFont> fallbacks;

        FontBundle(PDFont latinRegular, PDFont latinBold, List<PDFont> fallbacks) {
            this.latinRegular = latinRegular;
            this.latinBold = latinBold;
            this.fallbacks = fallbacks;
        }
    }

    private record TextRun(String text, PDFont font) {}

    public record PdfLayoutMetrics(
            float termsLineHeight,
            float termsParaGap,
            float sectionGap,
            float kvLineHeight,
            float headerPostRuleGap,
            float titleToVersionGap,
            float sigRuleGap
    ) {
        static PdfLayoutMetrics compact() {
            return new PdfLayoutMetrics(
                    TERMS_LINE_HEIGHT_COMPACT,
                    TERMS_PARA_GAP_COMPACT,
                    SECTION_GAP_COMPACT,
                    KV_LINE_HEIGHT_COMPACT,
                    HEADER_POST_RULE_GAP_COMPACT,
                    TITLE_TO_VERSION_GAP_COMPACT,
                    SIG_RULE_GAP_COMPACT
            );
        }
    }

    public record PdfRenderResult(
            byte[] pdfBytes,
            int pageCount,
            float finalY,
            float gapAboveFooterReserve,
            boolean adaptiveSpacingApplied
    ) {}

    private record KvRow(String label, List<String> wrappedLines) {}

    private static class PreparedContent {
        PDImageXObject logoImg;
        float logoW;
        float logoH;
        float headerTextX;
        List<String> companyNameLines;
        List<String> companyAddressLines;
        List<String> companyEmailLines;
        String termsVersionLine;
        float unifiedLabelWidth;
        List<KvRow> employeeRows;
        List<KvRow> assetRows;
        List<List<String>> termsParagraphLines;
        boolean isCheckboxMethod;
        List<KvRow> signatureRows;
        int totalTermsLines;
        int totalTermsParaGaps;
        int totalKvLines;
    }

    private FontBundle loadFonts(PDDocument doc) throws IOException {
        PDFont regular = loadEmbeddedFont(doc, "fonts/NotoSans-Regular.ttf");
        PDFont bold = loadEmbeddedFont(doc, "fonts/NotoSans-Bold.ttf");
        List<PDFont> fallbacks = new ArrayList<>();
        PDFont devanagari = loadEmbeddedFont(doc, "fonts/NotoSansDevanagari-Regular.ttf");
        if (devanagari != null) fallbacks.add(devanagari);
        PDFont kannada = loadEmbeddedFont(doc, "fonts/NotoSansKannada-Regular.ttf");
        if (kannada != null) fallbacks.add(kannada);
        return new FontBundle(regular, bold, fallbacks);
    }

    private PDFont loadEmbeddedFont(PDDocument doc, String classpathLocation) throws IOException {
        ClassPathResource res = new ClassPathResource(classpathLocation);
        if (!res.exists()) {
            return null;
        }
        try (InputStream is = res.getInputStream()) {
            return PDType0Font.load(doc, is, true);
        }
    }

    public byte[] generatePdf(AssetAcceptanceRecord record, AssetAcceptanceTermsTemplate template) throws IOException {
        return generatePdfWithMetrics(record, template).pdfBytes();
    }

    public PdfRenderResult generatePdfWithMetrics(AssetAcceptanceRecord record, AssetAcceptanceTermsTemplate template) throws IOException {
        Map<String, Object> assetSnapshot = parseAssetSnapshot(record.getAssetSnapshotJson());

        try (PDDocument doc = new PDDocument();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            FontBundle fonts = loadFonts(doc);
            float pageWidth = PDRectangle.A4.getWidth();
            float pageHeight = PDRectangle.A4.getHeight();
            float contentWidth = pageWidth - 2 * MARGIN_X;

            PreparedContent prepared = prepareContent(doc, record, template, assetSnapshot, fonts, pageWidth, contentWidth);
            float availableHeight = pageHeight - MARGIN_TOP - FOOTER_RESERVE - SINGLE_PAGE_SAFETY_MARGIN;
            PdfLayoutMetrics compact = PdfLayoutMetrics.compact();
            PdfLayoutMetrics metrics = resolveAdaptiveMetrics(prepared, compact, availableHeight);
            boolean adaptiveApplied = !metrics.equals(compact);

            List<PDPage> pages = new ArrayList<>();
            PDPage currentPage = new PDPage(PDRectangle.A4);
            pages.add(currentPage);
            doc.addPage(currentPage);

            PDPageContentStream cs = new PDPageContentStream(doc, currentPage);
            float y = pageHeight - MARGIN_TOP;

            try {
                // 1. Company Header (logo left, company legal name, address, email)
                float logoBottomY = y;
                if (prepared.logoImg != null) {
                    cs.drawImage(prepared.logoImg, MARGIN_X, y - prepared.logoH, prepared.logoW, prepared.logoH);
                    logoBottomY = y - prepared.logoH;
                }

                y = drawPreWrappedLines(cs, prepared.companyNameLines, prepared.headerTextX, y - 6f, 11.5f, 13.5f, fonts, true, new Color(15, 23, 42));
                if (!prepared.companyAddressLines.isEmpty()) {
                    y = drawPreWrappedLines(cs, prepared.companyAddressLines, prepared.headerTextX, y, 8.5f, 11f, fonts, false, new Color(71, 85, 105));
                }
                if (!prepared.companyEmailLines.isEmpty()) {
                    y = drawPreWrappedLines(cs, prepared.companyEmailLines, prepared.headerTextX, y, 8.5f, 11f, fonts, false, new Color(71, 85, 105));
                }
                y = Math.min(y, logoBottomY) - 6f;
                drawHorizontalRule(cs, MARGIN_X, y, contentWidth);
                y -= metrics.headerPostRuleGap();

                // 2. Title & Terms Version
                y = drawCenteredText(cs, "Asset Acceptance Certificate", pageWidth, y, 13f, fonts, true, new Color(15, 23, 42));
                y -= metrics.titleToVersionGap();
                y = drawCenteredText(cs, prepared.termsVersionLine, pageWidth, y, 9f, fonts, false, new Color(100, 116, 139));
                y -= metrics.sectionGap();

                // 3. Employee Details (Name, display Employee ID, Issue Date - NO email or mobile)
                if (y < FOOTER_RESERVE + 40f) {
                    cs.close();
                    currentPage = new PDPage(PDRectangle.A4);
                    pages.add(currentPage);
                    doc.addPage(currentPage);
                    cs = new PDPageContentStream(doc, currentPage);
                    y = pageHeight - MARGIN_TOP;
                }
                y = drawSectionHeading(cs, "Employee Details", MARGIN_X, y, fonts);
                for (KvRow row : prepared.employeeRows) {
                    y = drawPreparedKvRow(cs, row, prepared.unifiedLabelWidth, MARGIN_X, y, metrics.kvLineHeight(), fonts);
                }
                y -= metrics.sectionGap();

                // 4. Asset Details (from asset_snapshot_json)
                if (y < FOOTER_RESERVE + 40f) {
                    cs.close();
                    currentPage = new PDPage(PDRectangle.A4);
                    pages.add(currentPage);
                    doc.addPage(currentPage);
                    cs = new PDPageContentStream(doc, currentPage);
                    y = pageHeight - MARGIN_TOP;
                }
                y = drawSectionHeading(cs, "Asset Details", MARGIN_X, y, fonts);
                for (KvRow row : prepared.assetRows) {
                    float rowHeight = row.wrappedLines().size() * metrics.kvLineHeight() + KV_ROW_GAP;
                    if (y - rowHeight < FOOTER_RESERVE) {
                        cs.close();
                        currentPage = new PDPage(PDRectangle.A4);
                        pages.add(currentPage);
                        doc.addPage(currentPage);
                        cs = new PDPageContentStream(doc, currentPage);
                        y = pageHeight - MARGIN_TOP;
                    }
                    y = drawPreparedKvRow(cs, row, prepared.unifiedLabelWidth, MARGIN_X, y, metrics.kvLineHeight(), fonts);
                }
                y -= metrics.sectionGap();

                // 5. Terms (exact saved numbering and paragraph breaks)
                if (y < FOOTER_RESERVE + 40f) {
                    cs.close();
                    currentPage = new PDPage(PDRectangle.A4);
                    pages.add(currentPage);
                    doc.addPage(currentPage);
                    cs = new PDPageContentStream(doc, currentPage);
                    y = pageHeight - MARGIN_TOP;
                }
                y = drawSectionHeading(cs, "Terms and Conditions", MARGIN_X, y, fonts);

                float sigBlockHeight = computeSignatureBlockHeight(prepared.signatureRows, metrics);
                int closingIndex = prepared.termsParagraphLines.size() - 1;
                for (int pIdx = 0; pIdx < prepared.termsParagraphLines.size(); pIdx++) {
                    List<String> lines = prepared.termsParagraphLines.get(pIdx);

                    if (pIdx == closingIndex) {
                        float closingHeight = lines.size() * metrics.termsLineHeight() + metrics.termsParaGap() + metrics.sectionGap();
                        if (y - (closingHeight + sigBlockHeight) < FOOTER_RESERVE) {
                            cs.close();
                            currentPage = new PDPage(PDRectangle.A4);
                            pages.add(currentPage);
                            doc.addPage(currentPage);
                            cs = new PDPageContentStream(doc, currentPage);
                            y = pageHeight - MARGIN_TOP;
                        }
                    }

                    for (String line : lines) {
                        if (y < FOOTER_RESERVE + 14f) {
                            cs.close();
                            currentPage = new PDPage(PDRectangle.A4);
                            pages.add(currentPage);
                            doc.addPage(currentPage);
                            cs = new PDPageContentStream(doc, currentPage);
                            y = pageHeight - MARGIN_TOP;
                        }
                        drawTextLine(cs, line, MARGIN_X, y, BODY_FONT_SIZE, fonts, false, new Color(30, 41, 59));
                        y -= metrics.termsLineHeight();
                    }
                    y -= metrics.termsParaGap();
                }
                y -= metrics.sectionGap();

                // 6. Signature Block (guaranteed on same page as closing paragraph when space permits)
                if (prepared.termsParagraphLines.isEmpty() && y - sigBlockHeight < FOOTER_RESERVE) {
                    cs.close();
                    currentPage = new PDPage(PDRectangle.A4);
                    pages.add(currentPage);
                    doc.addPage(currentPage);
                    cs = new PDPageContentStream(doc, currentPage);
                    y = pageHeight - MARGIN_TOP;
                }
                drawHorizontalRule(cs, MARGIN_X, y, contentWidth);
                y -= metrics.sigRuleGap();
                String sigHeading = prepared.isCheckboxMethod ? "Electronic Acceptance" : "Acknowledgement Signature";
                y = drawSectionHeading(cs, sigHeading, MARGIN_X, y, fonts);
                for (KvRow row : prepared.signatureRows) {
                    y = drawPreparedKvRow(cs, row, prepared.unifiedLabelWidth, MARGIN_X, y, metrics.kvLineHeight(), fonts);
                }
            } finally {
                cs.close();
            }

            // 7. Two-pass Footer on every page
            int totalPages = pages.size();
            String addrFooter = template != null && template.getCompanyAddress() != null
                    ? template.getCompanyAddress().trim()
                    : "";
            for (int i = 0; i < totalPages; i++) {
                PDPage page = pages.get(i);
                try (PDPageContentStream fcs = new PDPageContentStream(
                        doc, page, PDPageContentStream.AppendMode.APPEND, true, true)) {
                    float footerTopY = FOOTER_RESERVE - 10f;
                    drawHorizontalRule(fcs, MARGIN_X, footerTopY, contentWidth);

                    String leftMeta = "Confidential - Internal Company Record  |  Record ID: #" + record.getId();
                    String rightPage = "Page " + (i + 1) + " of " + totalPages;

                    drawTextLine(fcs, leftMeta, MARGIN_X, footerTopY - 11f, 8f, fonts, false, new Color(100, 116, 139));
                    float rightW = measureTextWidth(rightPage, 8f, fonts, false);
                    drawTextLine(fcs, rightPage, pageWidth - MARGIN_X - rightW, footerTopY - 11f, 8f, fonts, false, new Color(100, 116, 139));

                    if (!addrFooter.isEmpty()) {
                        List<String> addrLines = wrapParagraph(addrFooter, contentWidth, 7.5f, fonts, false);
                        float ay = footerTopY - 21f;
                        for (int li = 0; li < Math.min(addrLines.size(), 2); li++) {
                            drawTextLine(fcs, addrLines.get(li), MARGIN_X, ay, 7.5f, fonts, false, new Color(148, 163, 184));
                            ay -= 9.5f;
                        }
                    }
                }
            }

            doc.save(out);
            return new PdfRenderResult(out.toByteArray(), totalPages, y, y - FOOTER_RESERVE, adaptiveApplied);
        }
    }

    private PreparedContent prepareContent(PDDocument doc,
                                           AssetAcceptanceRecord record,
                                           AssetAcceptanceTermsTemplate template,
                                           Map<String, Object> assetSnapshot,
                                           FontBundle fonts,
                                           float pageWidth,
                                           float contentWidth) {
        PreparedContent pc = new PreparedContent();

        String companyName = nonEmptyOrFallback(record.getCompanyLegalNameSnapshot(),
                template != null ? template.getCompanyLegalName() : null, "Company");
        String companyAddress = template != null ? nonEmptyOrNull(template.getCompanyAddress()) : null;
        String companyEmail = template != null ? nonEmptyOrNull(template.getCompanyEmail()) : null;

        pc.headerTextX = MARGIN_X;
        byte[] logoBytes = template != null ? acceptanceService.loadLogoBytes(template.getLogoUrl()) : null;
        if (logoBytes != null && logoBytes.length > 0) {
            try {
                PDImageXObject logoImg = PDImageXObject.createFromByteArray(doc, logoBytes, "company-logo");
                float targetH = 20f;
                float aspect = (float) logoImg.getWidth() / Math.max(logoImg.getHeight(), 1);
                float targetW = Math.min(100f, targetH * aspect);
                targetH = targetW / Math.max(aspect, 0.1f);
                pc.logoImg = logoImg;
                pc.logoW = targetW;
                pc.logoH = targetH;
                pc.headerTextX = MARGIN_X + targetW + 14f;
            } catch (Exception ignored) {
                pc.headerTextX = MARGIN_X;
            }
        }

        float headerAvailW = pageWidth - MARGIN_X - pc.headerTextX;
        pc.companyNameLines = wrapParagraph(companyName, headerAvailW, 11.5f, fonts, true);
        pc.companyAddressLines = companyAddress != null
                ? wrapParagraph(companyAddress, headerAvailW, 8.5f, fonts, false)
                : Collections.emptyList();
        pc.companyEmailLines = companyEmail != null
                ? wrapParagraph(companyEmail, headerAvailW, 8.5f, fonts, false)
                : Collections.emptyList();
        pc.termsVersionLine = "Terms version " + record.getTermsVersion();

        String empName = nonEmptyOrFallback(record.getEmployeeName(), null, "Not available");
        String empId = formatDisplayEmployeeId(record.getEmployeeId(), record.getTenantId());
        String issueDate = formatDateDmy(stringVal(assetSnapshot.get("assignedDate")));
        String[][] empSpecs = new String[][]{
                {"Employee name:", empName},
                {"Employee ID:", empId},
                {"Issue date:", issueDate}
        };

        String configVal = resolveConfiguration(assetSnapshot);
        String accessoriesVal = resolveAccessories(assetSnapshot.get("accessoriesIssued"));
        String[][] assetSpecs = new String[][]{
                {"Asset name:", nonEmptyOrFallback(stringVal(assetSnapshot.get("assetName")), null, "Not provided")},
                {"Category:", nonEmptyOrFallback(stringVal(assetSnapshot.get("categoryName")), null, "Not provided")},
                {"Asset tag:", nonEmptyOrFallback(stringVal(assetSnapshot.get("assetTag")), null, "Not provided")},
                {"Serial number:", nonEmptyOrFallback(stringVal(assetSnapshot.get("serialNumber")), null, "Not provided")},
                {"Configuration:", configVal},
                {"Assigned by:", nonEmptyOrFallback(stringVal(assetSnapshot.get("assignedBy")), null, "Not provided")},
                {"Accessories issued:", accessoriesVal}
        };

        pc.isCheckboxMethod = "CHECKBOX".equalsIgnoreCase(record.getAcceptanceMethod());
        String sigText = record.getTypedSignature() != null ? record.getTypedSignature() : "";
        boolean hasRegisteredName = record.getEmployeeName() != null && !record.getEmployeeName().isBlank();
        String registeredName = hasRegisteredName ? record.getEmployeeName().trim() : "Not available";
        String acceptedOn = record.getAcceptedAt() != null ? record.getAcceptedAt().format(DT_FMT) : "Not provided";
        String matchedText;
        if (!hasRegisteredName) {
            matchedText = "No (name could not be verified at signing)";
        } else if (Boolean.TRUE.equals(record.getSignatureNameVerified())) {
            matchedText = "Yes";
        } else {
            matchedText = "No";
        }
        String acceptedBy = registeredName + " (" + empId + ")";
        String declarationText = "I have read and accepted the terms and conditions.";

        String[][] sigSpecs = pc.isCheckboxMethod
                ? new String[][]{
                        {"Accepted by:", acceptedBy},
                        {"Declaration:", declarationText},
                        {"Accepted on:", acceptedOn}
                }
                : new String[][]{
                        {"Receiver signature (typed):", sigText},
                        {"Registered name:", registeredName},
                        {"Accepted on:", acceptedOn},
                        {"Signature matched registered name:", matchedText}
                };

        float maxLabelW = 185f;
        for (String[] row : empSpecs) {
            maxLabelW = Math.max(maxLabelW, measureTextWidth(row[0], BODY_FONT_SIZE, fonts, true) + 8f);
        }
        for (String[] row : assetSpecs) {
            maxLabelW = Math.max(maxLabelW, measureTextWidth(row[0], BODY_FONT_SIZE, fonts, true) + 8f);
        }
        for (String[] row : sigSpecs) {
            maxLabelW = Math.max(maxLabelW, measureTextWidth(row[0], BODY_FONT_SIZE, fonts, true) + 8f);
        }
        pc.unifiedLabelWidth = maxLabelW;

        float valWidth = Math.max(80f, contentWidth - pc.unifiedLabelWidth);
        pc.employeeRows = wrapKvRows(empSpecs, valWidth, fonts);
        pc.assetRows = wrapKvRows(assetSpecs, valWidth, fonts);
        pc.signatureRows = wrapKvRows(sigSpecs, valWidth, fonts);

        int kvLines = 0;
        for (KvRow r : pc.employeeRows) kvLines += r.wrappedLines().size();
        for (KvRow r : pc.assetRows) kvLines += r.wrappedLines().size();
        for (KvRow r : pc.signatureRows) kvLines += r.wrappedLines().size();
        pc.totalKvLines = kvLines;

        List<String> paragraphs = splitTermsParagraphs(record.getTermsTextSnapshot());
        pc.termsParagraphLines = new ArrayList<>(paragraphs.size());
        int termsLines = 0;
        for (String para : paragraphs) {
            List<String> wrapped = wrapParagraph(para, contentWidth, BODY_FONT_SIZE, fonts, false);
            pc.termsParagraphLines.add(wrapped);
            termsLines += wrapped.size();
        }
        pc.totalTermsLines = termsLines;
        pc.totalTermsParaGaps = paragraphs.size();

        return pc;
    }

    private List<KvRow> wrapKvRows(String[][] specs, float valWidth, FontBundle fonts) {
        List<KvRow> rows = new ArrayList<>(specs.length);
        for (String[] spec : specs) {
            rows.add(new KvRow(spec[0], wrapParagraph(spec[1], valWidth, BODY_FONT_SIZE, fonts, false)));
        }
        return rows;
    }

    private float measureTotalHeight(PreparedContent pc, PdfLayoutMetrics metrics) {
        float textDrop = 6f + pc.companyNameLines.size() * 13.5f
                + pc.companyAddressLines.size() * 11f
                + pc.companyEmailLines.size() * 11f;
        float headerBlockHeight = Math.max(textDrop, pc.logoH) + 6f;

        float titleBlockHeight = metrics.headerPostRuleGap() + metrics.titleToVersionGap() + metrics.sectionGap();
        float empHeight = 13f + measureKvListHeight(pc.employeeRows, metrics.kvLineHeight()) + metrics.sectionGap();
        float assetHeight = 13f + measureKvListHeight(pc.assetRows, metrics.kvLineHeight()) + metrics.sectionGap();
        float termsHeight = 13f + pc.totalTermsLines * metrics.termsLineHeight()
                + pc.totalTermsParaGaps * metrics.termsParaGap()
                + metrics.sectionGap();
        float sigHeight = computeSignatureBlockHeight(pc.signatureRows, metrics);

        return headerBlockHeight + titleBlockHeight + empHeight + assetHeight + termsHeight + sigHeight;
    }

    private float measureKvListHeight(List<KvRow> rows, float kvLineHeight) {
        float h = 0f;
        for (KvRow row : rows) {
            h += row.wrappedLines().size() * kvLineHeight + KV_ROW_GAP;
        }
        return h;
    }

    private float computeSignatureBlockHeight(List<KvRow> signatureRows, PdfLayoutMetrics metrics) {
        return metrics.sigRuleGap() + 13f + measureKvListHeight(signatureRows, metrics.kvLineHeight());
    }

    private PdfLayoutMetrics resolveAdaptiveMetrics(PreparedContent pc,
                                                    PdfLayoutMetrics compact,
                                                    float availableHeight) {
        float compactHeight = measureTotalHeight(pc, compact);
        float spare = availableHeight - compactHeight;
        if (spare <= 0.5f) {
            return compact;
        }

        // 1. Terms line height: 12pt -> 13.5pt max
        float termsLineHeight = compact.termsLineHeight();
        if (pc.totalTermsLines > 0 && spare > 0f) {
            float maxDelta = TERMS_LINE_HEIGHT_MAX - termsLineHeight;
            float addPerLine = Math.min(maxDelta, spare / pc.totalTermsLines);
            if (addPerLine > 0f) {
                termsLineHeight += addPerLine;
                spare -= addPerLine * pc.totalTermsLines;
            }
        }

        // 2. Paragraph gap between terms: 2pt -> 5pt max
        float termsParaGap = compact.termsParaGap();
        if (pc.totalTermsParaGaps > 0 && spare > 0f) {
            float maxDelta = TERMS_PARA_GAP_MAX - termsParaGap;
            float addPerGap = Math.min(maxDelta, spare / pc.totalTermsParaGaps);
            if (addPerGap > 0f) {
                termsParaGap += addPerGap;
                spare -= addPerGap * pc.totalTermsParaGaps;
            }
        }

        // 3. Section gaps (4 uniform gaps): 8pt -> 18pt max
        float sectionGap = compact.sectionGap();
        if (spare > 0f) {
            int sectionGapCount = 4;
            float maxDelta = SECTION_GAP_MAX - sectionGap;
            float addPerSection = Math.min(maxDelta, spare / sectionGapCount);
            if (addPerSection > 0f) {
                sectionGap += addPerSection;
                spare -= addPerSection * sectionGapCount;
            }
        }

        // 4. Key-value row line height: 11.5pt -> 13pt max
        float kvLineHeight = compact.kvLineHeight();
        if (pc.totalKvLines > 0 && spare > 0f) {
            float maxDelta = KV_LINE_HEIGHT_MAX - kvLineHeight;
            float addPerLine = Math.min(maxDelta, spare / pc.totalKvLines);
            if (addPerLine > 0f) {
                kvLineHeight += addPerLine;
                spare -= addPerLine * pc.totalKvLines;
            }
        }

        // 5. Header & title gaps: up to +6pt total
        float headerPostRuleGap = compact.headerPostRuleGap();
        float titleToVersionGap = compact.titleToVersionGap();
        float sigRuleGap = compact.sigRuleGap();
        if (spare > 0f) {
            float extraTotal = Math.min(HEADER_TITLE_EXTRA_MAX, spare);
            float each = extraTotal / 3f;
            headerPostRuleGap += each;
            titleToVersionGap += each;
            sigRuleGap += each;
        }

        PdfLayoutMetrics adapted = new PdfLayoutMetrics(
                termsLineHeight,
                termsParaGap,
                sectionGap,
                kvLineHeight,
                headerPostRuleGap,
                titleToVersionGap,
                sigRuleGap
        );

        // Hard safety guard: never let adaptive spacing exceed availableHeight on a single page
        if (measureTotalHeight(pc, adapted) > availableHeight) {
            return compact;
        }
        return adapted;
    }

    private float drawPreWrappedLines(PDPageContentStream cs, List<String> lines, float x, float y,
                                      float fontSize, float lineHeight, FontBundle fonts, boolean bold, Color color) throws IOException {
        float curY = y;
        for (String line : lines) {
            drawTextLine(cs, line, x, curY, fontSize, fonts, bold, color);
            curY -= lineHeight;
        }
        return curY;
    }

    private float drawPreparedKvRow(PDPageContentStream cs, KvRow row, float labelWidth,
                                    float x, float y, float kvLineHeight, FontBundle fonts) throws IOException {
        drawTextLine(cs, row.label(), x, y, BODY_FONT_SIZE, fonts, true, new Color(71, 85, 105));
        float valX = x + labelWidth;
        float curY = y;
        for (String line : row.wrappedLines()) {
            drawTextLine(cs, line, valX, curY, BODY_FONT_SIZE, fonts, false, new Color(15, 23, 42));
            curY -= kvLineHeight;
        }
        return curY - KV_ROW_GAP;
    }

    private String formatDisplayEmployeeId(String rawEmployeeId, String tenantId) {
        if (rawEmployeeId == null || rawEmployeeId.isBlank()) {
            return "Not provided";
        }
        String trimmed = rawEmployeeId.trim();
        if (!stripEmployeeIdPrefix) {
            return trimmed;
        }
        return EmployeeIdMatcher.stripVerifiedTenantPrefix(trimmed, tenantId);
    }

    public String buildSanitizedFilename(AssetAcceptanceRecord record) {
        Map<String, Object> snap = parseAssetSnapshot(record.getAssetSnapshotJson());
        String rawTag = stringVal(snap.get("assetTag"));
        String sanitizedTag = (rawTag != null && !rawTag.isBlank())
                ? rawTag.trim().replaceAll("[^A-Za-z0-9_-]", "_")
                : "Asset";
        if (sanitizedTag.isEmpty()) {
            sanitizedTag = "Asset";
        }
        String datePart = record.getAcceptedAt() != null
                ? record.getAcceptedAt().toLocalDate().format(DateTimeFormatter.ISO_LOCAL_DATE)
                : LocalDate.now().format(DateTimeFormatter.ISO_LOCAL_DATE);
        return "Asset-Acceptance-" + sanitizedTag + "-" + datePart + ".pdf";
    }

    private Map<String, Object> parseAssetSnapshot(String json) {
        if (json == null || json.isBlank()) {
            return Collections.emptyMap();
        }
        try {
            Map<String, Object> parsed = objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
            teamSecurityHelper.stripFinancialKeysInPlace(parsed);
            return parsed;
        } catch (Exception e) {
            return Collections.emptyMap();
        }
    }

    private List<String> splitTermsParagraphs(String termsTextSnapshot) {
        if (termsTextSnapshot == null || termsTextSnapshot.isBlank()) {
            return Collections.emptyList();
        }
        String normalized = termsTextSnapshot.replace("\r\n", "\n").trim();
        String[] rawLines = normalized.split("\n");
        List<String> paragraphs = new ArrayList<>();
        for (int i = 0; i < rawLines.length; i++) {
            String line = rawLines[i].trim();
            if (line.isEmpty()) continue;
            if (i == 0 && "Asset Acceptance Certificate".equalsIgnoreCase(line)) {
                continue; // Title is already rendered in the document header
            }
            paragraphs.add(line);
        }
        return paragraphs;
    }

    private String resolveConfiguration(Map<String, Object> snap) {
        String direct = stringVal(snap.get("configuration"));
        if (direct != null && !direct.isBlank()) {
            return direct.trim();
        }
        Object specsObj = snap.get("technicalSpecs");
        if (specsObj instanceof Map<?, ?> specs && !specs.isEmpty()) {
            List<String> parts = new ArrayList<>();
            for (Map.Entry<?, ?> entry : specs.entrySet()) {
                if (entry.getKey() != null && entry.getValue() != null) {
                    String v = entry.getValue().toString().trim();
                    if (!v.isEmpty()) {
                        parts.add(entry.getKey() + ": " + v);
                    }
                }
            }
            if (!parts.isEmpty()) {
                return String.join(", ", parts);
            }
        }
        return "Not provided";
    }

    private String resolveAccessories(Object accObj) {
        if (accObj instanceof List<?> list) {
            List<String> items = list.stream()
                    .filter(Objects::nonNull)
                    .map(Object::toString)
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
            return items.isEmpty() ? "Not provided" : String.join(", ", items);
        }
        String s = stringVal(accObj);
        return (s != null && !s.isBlank()) ? s.trim() : "Not provided";
    }

    private String formatDateDmy(String rawDate) {
        if (rawDate == null || rawDate.isBlank()) {
            return "Not provided";
        }
        try {
            return LocalDate.parse(rawDate.trim().substring(0, 10)).format(DMY_FMT);
        } catch (Exception e) {
            return rawDate.trim();
        }
    }

    private String stringVal(Object obj) {
        return obj != null ? obj.toString() : null;
    }

    private String nonEmptyOrNull(String v) {
        return (v != null && !v.isBlank()) ? v.trim() : null;
    }

    private String nonEmptyOrFallback(String primary, String secondary, String fallback) {
        if (primary != null && !primary.isBlank()) return primary.trim();
        if (secondary != null && !secondary.isBlank()) return secondary.trim();
        return fallback;
    }

    private float drawSectionHeading(PDPageContentStream cs, String title, float x, float y, FontBundle fonts) throws IOException {
        drawTextLine(cs, title, x, y, 10f, fonts, true, new Color(51, 65, 85));
        return y - 13f;
    }

    private float drawCenteredText(PDPageContentStream cs, String text, float pageWidth, float y,
                                   float fontSize, FontBundle fonts, boolean bold, Color color) throws IOException {
        float w = measureTextWidth(text, fontSize, fonts, bold);
        float x = Math.max(MARGIN_X, (pageWidth - w) / 2f);
        drawTextLine(cs, text, x, y, fontSize, fonts, bold, color);
        return y;
    }

    private void drawHorizontalRule(PDPageContentStream cs, float x, float y, float width) throws IOException {
        cs.setStrokingColor(new Color(226, 232, 240));
        cs.setLineWidth(0.75f);
        cs.moveTo(x, y);
        cs.lineTo(x + width, y);
        cs.stroke();
    }

    private List<String> wrapParagraph(String text, float maxWidth, float fontSize, FontBundle fonts, boolean bold) {
        if (text == null || text.isEmpty()) {
            return List.of("");
        }
        List<String> lines = new ArrayList<>();
        String[] words = text.split("\\s+");
        StringBuilder current = new StringBuilder();

        for (String word : words) {
            if (word.isEmpty()) continue;
            if (measureTextWidth(word, fontSize, fonts, bold) > maxWidth) {
                if (!current.isEmpty()) {
                    lines.add(current.toString());
                    current.setLength(0);
                }
                int idx = 0;
                while (idx < word.length()) {
                    StringBuilder chunk = new StringBuilder();
                    while (idx < word.length()) {
                        int cp = word.codePointAt(idx);
                        String ch = new String(Character.toChars(cp));
                        if (measureTextWidth(chunk + ch, fontSize, fonts, bold) > maxWidth && !chunk.isEmpty()) {
                            break;
                        }
                        chunk.append(ch);
                        idx += Character.charCount(cp);
                    }
                    lines.add(chunk.toString());
                }
                continue;
            }
            String candidate = current.isEmpty() ? word : current + " " + word;
            if (measureTextWidth(candidate, fontSize, fonts, bold) <= maxWidth) {
                current.setLength(0);
                current.append(candidate);
            } else {
                lines.add(current.toString());
                current.setLength(0);
                current.append(word);
            }
        }
        if (!current.isEmpty()) {
            lines.add(current.toString());
        }
        return lines.isEmpty() ? List.of("") : lines;
    }

    private List<TextRun> splitIntoFontRuns(String text, FontBundle fonts, boolean bold) {
        List<TextRun> runs = new ArrayList<>();
        if (text == null || text.isEmpty()) {
            return runs;
        }
        PDFont primary = bold && fonts.latinBold != null ? fonts.latinBold : fonts.latinRegular;
        PDFont currentFont = null;
        StringBuilder buf = new StringBuilder();

        int i = 0;
        while (i < text.length()) {
            int cp = text.codePointAt(i);
            String ch = new String(Character.toChars(cp));
            i += Character.charCount(cp);

            PDFont chosen = pickFontForChar(ch, primary, fonts.fallbacks);
            String printable = ch;
            if (chosen == null) {
                chosen = primary;
                printable = "?";
            }

            if (currentFont != null && chosen != currentFont && !buf.isEmpty()) {
                runs.add(new TextRun(buf.toString(), currentFont));
                buf.setLength(0);
            }
            currentFont = chosen;
            buf.append(printable);
        }
        if (!buf.isEmpty() && currentFont != null) {
            runs.add(new TextRun(buf.toString(), currentFont));
        }
        return runs;
    }

    private PDFont pickFontForChar(String ch, PDFont primary, List<PDFont> fallbacks) {
        if (canEncode(primary, ch)) {
            return primary;
        }
        for (PDFont fb : fallbacks) {
            if (canEncode(fb, ch)) {
                return fb;
            }
        }
        return null;
    }

    private boolean canEncode(PDFont font, String ch) {
        if (font == null) return false;
        try {
            font.encode(ch);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private float measureTextWidth(String text, float fontSize, FontBundle fonts, boolean bold) {
        float total = 0f;
        for (TextRun run : splitIntoFontRuns(text, fonts, bold)) {
            try {
                total += (run.font().getStringWidth(run.text()) / 1000f) * fontSize;
            } catch (Exception ignored) {
            }
        }
        return total;
    }

    private void drawTextLine(PDPageContentStream cs, String text, float x, float y,
                              float fontSize, FontBundle fonts, boolean bold, Color color) throws IOException {
        List<TextRun> runs = splitIntoFontRuns(text, fonts, bold);
        if (runs.isEmpty()) return;

        cs.beginText();
        cs.setNonStrokingColor(color);
        cs.newLineAtOffset(x, y);
        for (TextRun run : runs) {
            cs.setFont(run.font(), fontSize);
            cs.showText(run.text());
        }
        cs.endText();
    }
}
