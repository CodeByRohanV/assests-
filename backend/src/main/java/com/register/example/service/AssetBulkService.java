package com.register.example.service;

import com.register.example.dto.RowError;
import com.register.example.entity.AssetCategory;
import com.register.example.entity.AssetFieldConfig;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.AssetDropdownOption;
import com.register.example.repository.AssetCategoryRepository;
import com.register.example.repository.AssetDropdownOptionRepository;
import com.register.example.repository.AssetMasterRepository;

import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddressList;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.*;

@Service
public class AssetBulkService {

    private static final String TEMPLATE_COLUMN = "TEMPLATE_COLUMN";
    private static final String NON_ALPHANUMERIC_REGEX = "[^a-zA-Z0-9]";
    private static final String PRICE = "price";
    private static final String VALUE = "value";
    private static final String PURCHASEPRICE = "purchaseprice";
    private static final String ASSETPRICE = "assetprice";
    private static final String PURCHASECOST = "purchasecost";
    private static final String INVALID_FILE_FORMAT = "Invalid file format. Please upload only .xlsx, .xls, or .csv files.";
    private static final String DEBUG_ROW = "DEBUG: Row ";
    private static final String UNCATEGORIZED = "Uncategorized";
    private static final String DATE_FORMAT_TEMPLATE = "%04d-%02d-%02d";

    @Autowired
    private AssetCategoryRepository categoryRepository;

    @Autowired
    private AssetMasterService assetMasterService;

    @Autowired
    private AssetDropdownOptionRepository dropdownOptionRepository;

    @Autowired
    private AssetMasterRepository assetMasterRepository;

    public static String getCanonicalColumnKey(String value) {
        if (value == null) return "";
        String norm = value.replaceAll(NON_ALPHANUMERIC_REGEX, "").toLowerCase();
        if (norm.equals("serialnumber") || norm.equals("serialno") || norm.equals("serial") || norm.equals("sn") || norm.equals("slno") || norm.equals("sln")) {
            return "serial_number";
        }
        if (norm.equals("category") || norm.equals("assetcategory") || norm.equals("assestcategory")) {
            return "category";
        }
        if (norm.equals("assetmodel") || norm.equals("assetmodelname") || norm.equals("model") || norm.equals("modelname") || norm.equals("assetname") || norm.equals("name")) {
            return "model";
        }
        if (norm.equals("assettag") || norm.equals("tag") || norm.equals("assetid")) {
            return "asset_tag";
        }
        if (norm.equals("status") || norm.equals("assetstatus")) {
            return "status";
        }
        if (norm.equals("location") || norm.equals("assetlocation")) {
            return "location";
        }
        if (norm.equals("price") || norm.equals("cost") || norm.equals("value") || norm.equals("purchaseprice") || norm.equals("assetprice") || norm.equals("purchasecost")) {
            return "price";
        }
        if (norm.equals("condition") || norm.equals("conditionatstock") || norm.equals("assetcondition")) {
            return "condition";
        }
        if (norm.equals("empid") || norm.equals("employeeid") || norm.equals("emp_id")) {
            return "emp_id";
        }
        if (norm.equals("empname") || norm.equals("employeename") || norm.equals("emp_name")) {
            return "emp_name";
        }
        if (norm.equals("allocateddate") || norm.equals("allocationdate") || norm.equals("assigneddate")) {
            return "allocated_date";
        }
        if (norm.equals("configuration") || norm.equals("configurations") || norm.equals("config")) {
            return "configuration";
        }
        if (norm.equals("sino") || norm.equals("slno") || norm.equals("serialnum")) {
            return "si_no";
        }
        return norm;
    }

    private List<AssetDropdownOption> getTemplateColumns() {
        List<AssetDropdownOption> cols = dropdownOptionRepository.findByTypeOrderBySortOrderAsc(TEMPLATE_COLUMN);

        // Deduplicate by canonical column key and prefer human-readable labels with spaces
        Map<String, AssetDropdownOption> uniqueMap = new LinkedHashMap<>();
        for (AssetDropdownOption opt : cols) {
            if (opt.getValue() != null && !opt.getValue().trim().isEmpty()) {
                String canonicalKey = getCanonicalColumnKey(opt.getValue());
                if (!uniqueMap.containsKey(canonicalKey)) {
                    uniqueMap.put(canonicalKey, opt);
                } else {
                    AssetDropdownOption existing = uniqueMap.get(canonicalKey);
                    boolean newHasSpace = opt.getValue().contains(" ");
                    boolean existingHasSpace = existing.getValue().contains(" ");
                    if (newHasSpace && !existingHasSpace) {
                        uniqueMap.put(canonicalKey, opt);
                    }
                }
            }
        }
        return new ArrayList<>(uniqueMap.values());
    }

    public byte[] generateTemplate(List<String> specificFields) throws IOException {
        return generateTemplate(specificFields, null);
    }

    public byte[] generateTemplate(List<String> specificFields, String tenantId) throws IOException {
        try (Workbook workbook = new XSSFWorkbook()) {
            Sheet sheet = workbook.createSheet("Assets");

            Row headerRow = sheet.createRow(0);
            CellStyle headerStyle = workbook.createCellStyle();
            Font font = workbook.createFont();
            font.setBold(true);
            headerStyle.setFont(font);

            TemplateReferenceData refData = buildTemplateReferenceData(tenantId);
            Sheet guideSheet = createValidValuesGuideSheet(workbook, headerStyle, refData);

            Set<String> fieldsToInclude = resolveFieldsToInclude(specificFields);

            int currentColumn = 0;
            DataValidationHelper validationHelper = sheet.getDataValidationHelper();

            for (String fieldName : fieldsToInclude) {
                Cell cell = headerRow.createCell(currentColumn);
                cell.setCellValue(fieldName);
                cell.setCellStyle(headerStyle);

                applyFieldValidation(sheet, guideSheet, validationHelper, fieldName, currentColumn, refData);

                currentColumn++;
            }

            for (int i = 0; i < currentColumn; i++) {
                sheet.autoSizeColumn(i);
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            workbook.write(out);
            return out.toByteArray();
        }
    }

    private static class TemplateReferenceData {
        final List<String> categories = new ArrayList<>();
        final List<String> subCategories = new ArrayList<>();
        final Map<String, List<String>> categoryToSubs = new LinkedHashMap<>();
        final List<String> locations = new ArrayList<>();
        final List<String> ownershipModels = List.of("Company Owned", "Rental", "Customer Owned");
        final List<String> statuses = new ArrayList<>();
        final List<String> conditions = new ArrayList<>();
    }

    private TemplateReferenceData buildTemplateReferenceData(String tenantId) {
        TemplateReferenceData data = new TemplateReferenceData();

        List<AssetCategory> allCats = (tenantId != null && !tenantId.isBlank())
                ? categoryRepository.findByTenantIdAndDeletedAtIsNullOrderBySortOrderAscIdAsc(tenantId)
                : categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
        if (allCats.isEmpty()) {
            allCats = categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
        }

        Map<Long, String> parentIdToName = new LinkedHashMap<>();
        for (AssetCategory c : allCats) {
            if (c.getParentCategory() == null && c.getName() != null && !c.getName().isBlank() && !UNCATEGORIZED.equalsIgnoreCase(c.getName())) {
                String catName = c.getName().trim();
                if (!data.categories.contains(catName)) {
                    data.categories.add(catName);
                }
                data.categoryToSubs.computeIfAbsent(catName, k -> new ArrayList<>());
                if (c.getId() != null) {
                    parentIdToName.put(c.getId(), catName);
                }
            }
        }
        for (AssetCategory c : allCats) {
            if (c.getParentCategory() != null && c.getName() != null && !c.getName().isBlank()) {
                String subName = c.getName().trim();
                if (!data.subCategories.contains(subName)) {
                    data.subCategories.add(subName);
                }
                String parentName = c.getParentCategory().getName() != null
                        ? c.getParentCategory().getName().trim()
                        : parentIdToName.get(c.getParentCategory().getId());
                if (parentName != null && !parentName.isBlank()) {
                    data.categoryToSubs.computeIfAbsent(parentName, k -> new ArrayList<>());
                    if (!data.categoryToSubs.get(parentName).contains(subName)) {
                        data.categoryToSubs.get(parentName).add(subName);
                    }
                }
            }
        }

        for (AssetDropdownOption opt : dropdownOptionRepository.findByTypeOrderBySortOrderAsc("LOCATION")) {
            if (opt.getValue() != null && !opt.getValue().isBlank() && !data.locations.contains(opt.getValue().trim())) {
                data.locations.add(opt.getValue().trim());
            }
        }
        for (AssetDropdownOption opt : dropdownOptionRepository.findByTypeOrderBySortOrderAsc("STATUS")) {
            if (opt.getValue() != null && !opt.getValue().isBlank()) {
                String v = opt.getValue().trim();
                if (!"IN_INVENTORY".equalsIgnoreCase(v) && !data.statuses.contains(v)) {
                    data.statuses.add(v);
                }
            }
        }
        for (AssetDropdownOption opt : dropdownOptionRepository.findByTypeOrderBySortOrderAsc("CONDITION")) {
            if (opt.getValue() != null && !opt.getValue().isBlank() && !data.conditions.contains(opt.getValue().trim())) {
                data.conditions.add(opt.getValue().trim());
            }
        }
        return data;
    }

    private Sheet createValidValuesGuideSheet(Workbook workbook, CellStyle headerStyle, TemplateReferenceData data) {
        Sheet guide = workbook.createSheet("Valid Values Guide");

        Row noteRow = guide.createRow(0);
        Cell noteCell = noteRow.createCell(0);
        noteCell.setCellValue("IMPORTANT FOR USERS & AI TOOLS (ChatGPT/Claude): Use ONLY the exact Category, Sub-Category, Location, Ownership Model, Status, and Condition values listed below when filling the 'Assets' sheet. Never put a Sub-Category in the Category column.");
        noteCell.setCellStyle(headerStyle);

        String sampleCat = data.categories.isEmpty() ? "IT Hardware" : data.categories.get(0);
        List<String> firstSubs = data.categoryToSubs.getOrDefault(sampleCat, Collections.emptyList());
        String sampleSub = firstSubs.isEmpty() ? (data.subCategories.isEmpty() ? "Laptop" : data.subCategories.get(0)) : firstSubs.get(0);
        Row exampleRow = guide.createRow(1);
        exampleRow.createCell(0).setCellValue("Example -> Category: \"" + sampleCat + "\" | Sub-Category: \"" + sampleSub + "\"");

        // Header row (index 3 => Excel row 4)
        Row guideHeader = guide.createRow(3);
        String[] headers = {"Category", "Valid Sub-Categories", "", "All Categories", "All Sub-Categories", "Locations", "Ownership Models", "Statuses", "Conditions"};
        for (int i = 0; i < headers.length; i++) {
            if (!headers[i].isEmpty()) {
                Cell c = guideHeader.createCell(i);
                c.setCellValue(headers[i]);
                c.setCellStyle(headerStyle);
            }
        }

        // Populate Category -> Valid Sub-Categories table in Cols A-B starting at row index 4
        int treeRowIdx = 4;
        for (Map.Entry<String, List<String>> entry : data.categoryToSubs.entrySet()) {
            Row r = guide.getRow(treeRowIdx);
            if (r == null) r = guide.createRow(treeRowIdx);
            r.createCell(0).setCellValue(entry.getKey());
            r.createCell(1).setCellValue(entry.getValue().isEmpty() ? "(No sub-categories)" : String.join(", ", entry.getValue()));
            treeRowIdx++;
        }

        // Populate flat dropdown columns D(3), E(4), F(5), G(6), H(7), I(8) starting at row index 4 (Excel row 5)
        writeGuideListColumn(guide, 3, data.categories);
        writeGuideListColumn(guide, 4, data.subCategories);
        writeGuideListColumn(guide, 5, data.locations);
        writeGuideListColumn(guide, 6, data.ownershipModels);
        writeGuideListColumn(guide, 7, data.statuses);
        writeGuideListColumn(guide, 8, data.conditions);

        for (int i = 0; i < headers.length; i++) {
            if (i != 2) {
                guide.autoSizeColumn(i);
            }
        }
        return guide;
    }

    private void writeGuideListColumn(Sheet guide, int colIdx, List<String> values) {
        int rowIdx = 4;
        for (String v : values) {
            Row r = guide.getRow(rowIdx);
            if (r == null) r = guide.createRow(rowIdx);
            r.createCell(colIdx).setCellValue(v);
            rowIdx++;
        }
    }

    private Set<String> resolveFieldsToInclude(List<String> specificFields) {
        Set<String> fieldsToInclude = new LinkedHashSet<>();

        if (specificFields != null && !specificFields.isEmpty()) {
            // Load template columns to identify mandatory status
            List<AssetDropdownOption> templateColumnsForSpecific = getTemplateColumns();
            Map<String, Boolean> mandatoryMap = new HashMap<>();
            for (AssetDropdownOption opt : templateColumnsForSpecific) {
                mandatoryMap.put(opt.getValue().toLowerCase().trim(), opt.getMandatory());
            }

            for (String field : specificFields) {
                if (!"Actions".equals(field)) {
                    String val = field;
                    // Check if this specific field is mandatory in our config
                    if (Boolean.TRUE.equals(mandatoryMap.get(field.toLowerCase().trim()))) {
                        val += " *";
                    }
                    fieldsToInclude.add(val);
                }
            }
        } else {
            // First, load template columns from Admin settings to understand the user's desired order
            List<AssetDropdownOption> templateColumns = getTemplateColumns();

            // Strictly include ONLY template columns from Admin settings
            for (AssetDropdownOption option : templateColumns) {
                String val = option.getValue();
                // Add asterisk if mandatory to visually indicate to user
                if (Boolean.TRUE.equals(option.getMandatory())) {
                    val += " *";
                }
                fieldsToInclude.add(val);
            }

            // Ensure optional purchase_date and warranty_end_date are included in sample template
            boolean hasPurchaseDate = fieldsToInclude.stream()
                    .anyMatch(f -> f.replaceAll(NON_ALPHANUMERIC_REGEX, "").toLowerCase().contains("purchasedate"));
            boolean hasWarrantyEndDate = fieldsToInclude.stream()
                    .anyMatch(f -> {
                        String n = f.replaceAll(NON_ALPHANUMERIC_REGEX, "").toLowerCase();
                        return n.contains("warrantyenddate") || n.contains("warrantyexpirydate");
                    });
            if (!hasPurchaseDate) fieldsToInclude.add("purchase_date");
            if (!hasWarrantyEndDate) fieldsToInclude.add("warranty_end_date");
        }
        return fieldsToInclude;
    }

    private void applyFieldValidation(Sheet sheet, Sheet guideSheet, DataValidationHelper validationHelper,
                                      String fieldName, int currentColumn, TemplateReferenceData refData) {
        String cleanName = fieldName.replace("*", "").trim();
        String normName = cleanName.replaceAll(NON_ALPHANUMERIC_REGEX, "").toLowerCase();

        boolean isCategory = normName.equals("category") || normName.equals("assetcategory") || normName.equals("assestcategory");
        boolean isSubCategory = normName.equals("subcategory") || normName.equals("assetsubcategory");
        boolean isLocation = normName.equals("location") || normName.equals("assetlocation");
        boolean isOwnership = normName.equals("ownershipmodel") || normName.equals("ownership");
        boolean isStatus = normName.equals("status") || normName.equals("assetstatus");
        boolean isCondition = normName.equals("condition") || normName.equals("conditionatstock") || normName.equals("assetcondition");
        boolean isPrice = normName.contains(PRICE) || normName.equals("cost") || normName.equals(VALUE)
                || normName.equals(PURCHASEPRICE) || normName.equals(ASSETPRICE)
                || normName.equals(PURCHASECOST);
        boolean isWarrantyDate = (normName.contains("warranty") && (normName.contains("end")
                || normName.contains("expiry") || normName.contains("date") || normName.contains("until")))
                || normName.equals("warrantyenddate") || normName.equals("warrantyexpirydate");

        if (isCategory && !refData.categories.isEmpty()) {
            addDropdownValidation(sheet, validationHelper, currentColumn, "'Valid Values Guide'!$D$5:$D$" + (4 + refData.categories.size()),
                    "Select Valid Category", "Pick a Category from the dropdown (see 'Valid Values Guide' tab).");
        } else if (isSubCategory && !refData.subCategories.isEmpty()) {
            addDropdownValidation(sheet, validationHelper, currentColumn, "'Valid Values Guide'!$E$5:$E$" + (4 + refData.subCategories.size()),
                    "Select Valid Sub-Category", "Pick a Sub-Category matching your chosen Category (see 'Valid Values Guide' tab).");
        } else if (isLocation && !refData.locations.isEmpty()) {
            addDropdownValidation(sheet, validationHelper, currentColumn, "'Valid Values Guide'!$F$5:$F$" + (4 + refData.locations.size()),
                    "Select Valid Location", "Pick a registered Location from the dropdown.");
        } else if (isOwnership && !refData.ownershipModels.isEmpty()) {
            addDropdownValidation(sheet, validationHelper, currentColumn, "'Valid Values Guide'!$G$5:$G$" + (4 + refData.ownershipModels.size()),
                    "Select Ownership Model", "Pick Company Owned, Rental, or Customer Owned.");
        } else if (isStatus && !refData.statuses.isEmpty()) {
            addDropdownValidation(sheet, validationHelper, currentColumn, "'Valid Values Guide'!$H$5:$H$" + (4 + refData.statuses.size()),
                    "Select Asset Status", "Pick a valid Status from the dropdown.");
        } else if (isCondition && !refData.conditions.isEmpty()) {
            addDropdownValidation(sheet, validationHelper, currentColumn, "'Valid Values Guide'!$I$5:$I$" + (4 + refData.conditions.size()),
                    "Select Condition", "Pick a valid Condition from the dropdown.");
        } else if (isPrice) {
            // Price validation: Decimal >= 0
            DataValidationConstraint constraint = validationHelper.createDecimalConstraint(
                    DataValidationConstraint.OperatorType.GREATER_OR_EQUAL, "0", null);
            CellRangeAddressList addressList = new CellRangeAddressList(1, 1000, currentColumn, currentColumn);
            DataValidation validation = validationHelper.createValidation(constraint, addressList);
            validation.setErrorStyle(DataValidation.ErrorStyle.STOP);
            validation.createErrorBox("Invalid Price", "Price must be a positive numeric value.");
            validation.setShowErrorBox(true);
            sheet.addValidationData(validation);
        } else if (isWarrantyDate) {
            // Allow any input (no strict Excel validation)
            DataValidationConstraint constraint = validationHelper.createCustomConstraint("TRUE");
            CellRangeAddressList addressList = new CellRangeAddressList(1, 1000, currentColumn, currentColumn);
            DataValidation validation = validationHelper.createValidation(constraint, addressList);

            // Optional: show helpful message instead of blocking
            validation.createPromptBox("Date Format",
                    "Enter date in DD-MM-YYYY (e.g., 15-04-2026)");
            validation.setShowPromptBox(true);

            sheet.addValidationData(validation);
        }
    }

    private void addDropdownValidation(Sheet sheet, DataValidationHelper validationHelper, int colIndex,
                                       String formulaRange, String promptTitle, String promptMessage) {
        DataValidationConstraint constraint = validationHelper.createFormulaListConstraint(formulaRange);
        CellRangeAddressList addressList = new CellRangeAddressList(1, 1000, colIndex, colIndex);
        DataValidation validation = validationHelper.createValidation(constraint, addressList);
        validation.setSuppressDropDownArrow(true);
        validation.setErrorStyle(DataValidation.ErrorStyle.WARNING);
        validation.createPromptBox(promptTitle, promptMessage);
        validation.setShowPromptBox(true);
        validation.createErrorBox("Unrecognized Value", "Please select a value from the dropdown or check 'Valid Values Guide'.");
        validation.setShowErrorBox(true);
        sheet.addValidationData(validation);
    }

    public ResponseEntity<Object> importAssets(MultipartFile file, String userId) throws Exception {
        return importAssets(file, userId, null);
    }

    public ResponseEntity<Object> importAssets(MultipartFile file, String userId, String tenantId) throws Exception {
        List<String> results = new ArrayList<>();
        List<RowError> rowErrors = new ArrayList<>();
        Workbook workbook = null;
        try {
            String originalFilename = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase() : "";
            if (originalFilename.endsWith(".csv")) {
                workbook = createWorkbookFromCsv(file.getInputStream());
            } else {
                workbook = WorkbookFactory.create(file.getInputStream());
            }

            Sheet sheet = workbook.getSheetAt(0);
            if (sheet == null || sheet.getLastRowNum() < 0) {
                return ResponseEntity.badRequest().body(INVALID_FILE_FORMAT);
            }

            Row headerRow = sheet.getRow(0);
            if (headerRow == null) {
                return ResponseEntity.badRequest().body(INVALID_FILE_FORMAT);
            }

            Map<Integer, String> headerMap = new HashMap<>();
            for (Cell cell : headerRow) {
                headerMap.put(cell.getColumnIndex(), getCellValueAsString(cell));
            }

            // Check if any mandatory columns are missing from the headers
            List<AssetDropdownOption> mandatoryColumns = getTemplateColumns().stream()
                    .filter(col -> col.getMandatory() != null && col.getMandatory())
                    .toList();

            List<String> missingFields = new ArrayList<>();
            for (AssetDropdownOption col : mandatoryColumns) {
                String colVal = col.getValue() != null ? col.getValue().trim() : "";
                String colCanonical = getCanonicalColumnKey(colVal);
                if ("asset_tag".equals(colCanonical) || "si_no".equals(colCanonical)) {
                    continue;
                }
                boolean found = false;
                for (Map.Entry<Integer, String> headerEntry : headerMap.entrySet()) {
                    String cleanHeader = headerEntry.getValue() != null
                            ? headerEntry.getValue().replace("*", "").trim()
                            : "";
                    if (getCanonicalColumnKey(cleanHeader).equals(colCanonical) || cleanHeader.equalsIgnoreCase(colVal)) {
                        found = true;
                        break;
                    }
                }
                if (!found) {
                    missingFields.add(col.getValue());
                }
            }

            if (!missingFields.isEmpty()) {
                Map<String, Object> errorResponse = new HashMap<>();
                errorResponse.put("success", false);
                errorResponse.put("missingFields", missingFields);
                return ResponseEntity.badRequest().body(errorResponse);
            }

            // Count valid data rows first to prevent empty imports
            int validDataRowsCount = countValidDataRows(sheet);
            if (validDataRowsCount == 0) {
                return ResponseEntity.badRequest()
                        .body("The uploaded file does not contain any data rows. Please fill the template before uploading.");
            }

            // Validate all rows for mandatory/format errors
            validateRows(sheet, headerMap, rowErrors);

            System.out.println("DEBUG: Final rowErrors count: " + rowErrors.size());

            // If there are validation errors, return them
            if (!rowErrors.isEmpty()) {
                Map<String, Object> errorResponse = new HashMap<>();
                errorResponse.put("success", false);
                errorResponse.put("rowErrors", rowErrors);
                return ResponseEntity.badRequest().body(errorResponse);
            }

            // Import actual rows
            importValidRows(sheet, headerMap, results, userId, tenantId);

            return ResponseEntity.ok(results);
        } catch (Exception e) {
            System.err.println("Import technical error: " + e.getMessage());
            e.printStackTrace();
            String errMsg = e.getMessage();
            if (errMsg != null && (errMsg.contains("POI") || errMsg.contains("Workbook") || errMsg.contains("headerRow")
                    || errMsg.contains("org.apache.poi") || errMsg.contains("iterator") || errMsg.contains("null"))) {
                return ResponseEntity.badRequest().body(INVALID_FILE_FORMAT);
            }
            return ResponseEntity.badRequest().body("Import failed: " + e.getMessage());
        } finally {
            if (workbook != null) {
                try {
                    workbook.close();
                } catch (Exception ignored) {
                }
            }
        }
    }

    private int countValidDataRows(Sheet sheet) {
        int count = 0;
        for (int i = 1; i <= sheet.getLastRowNum(); i++) {
            Row r = sheet.getRow(i);
            if (r != null && !isRowEmpty(r)) {
                count++;
            }
        }
        return count;
    }

    private void validateRows(Sheet sheet, Map<Integer, String> headerMap, List<RowError> rowErrors) {
        List<AssetDropdownOption> allTemplateColumns = getTemplateColumns();
        List<AssetDropdownOption> mandatoryTemplateColumns = allTemplateColumns.stream()
                .filter(col -> col.getMandatory() != null && col.getMandatory())
                .toList();

        System.out.println("DEBUG: Mandatory template columns found:");
        mandatoryTemplateColumns.forEach(col -> {
            System.out.println("  - " + col.getValue() + " (mandatory: " + col.getMandatory() + ")");
        });

        for (int i = 1; i <= sheet.getLastRowNum(); i++) {
            Row row = sheet.getRow(i);
            if (row == null || isRowEmpty(row)) {
                continue;
            }

            int rowNum = i + 1; // Excel row numbers start at 2 (header is row 1)

            // Validate mandatory fields
            validateMandatoryFieldsForRow(row, rowNum, headerMap, mandatoryTemplateColumns, rowErrors);

            // Validate price specific formats
            validatePriceFieldsForRow(row, rowNum, headerMap, rowErrors);

            // Validate purchase_date and warranty_end_date (DD-MM-YYYY)
            validateDateFieldsForRow(row, rowNum, headerMap, rowErrors);
        }
    }

    private java.time.LocalDate parseStrictDdMmYyyy(String val) {
        if (val == null || val.trim().isEmpty()) return null;
        java.time.format.DateTimeFormatter fmt = java.time.format.DateTimeFormatter.ofPattern("dd-MM-uuuu")
                .withResolverStyle(java.time.format.ResolverStyle.STRICT);
        return java.time.LocalDate.parse(val.trim(), fmt);
    }

    private void validateDateFieldsForRow(Row row, int rowNum, Map<Integer, String> headerMap, List<RowError> rowErrors) {
        java.time.LocalDate parsedPurchase = null;
        java.time.LocalDate parsedWarranty = null;
        String warrantyHeader = "warranty_end_date";

        for (Map.Entry<Integer, String> headerEntry : headerMap.entrySet()) {
            String header = headerEntry.getValue();
            if (header == null) continue;
            String normHeader = header.replaceAll(NON_ALPHANUMERIC_REGEX, "").toLowerCase();
            String val = getCellValueAsString(row.getCell(headerEntry.getKey())).trim();
            if (isEmpty(val)) continue;

            if (normHeader.equals("purchasedate")) {
                try {
                    parsedPurchase = parseStrictDdMmYyyy(val);
                } catch (Exception e) {
                    rowErrors.add(new RowError(rowNum, header, "Invalid date format '" + val + "'. Expected DD-MM-YYYY"));
                }
            } else if (normHeader.equals("warrantyenddate") || normHeader.equals("warrantyexpirydate")) {
                warrantyHeader = header;
                try {
                    parsedWarranty = parseStrictDdMmYyyy(val);
                } catch (Exception e) {
                    rowErrors.add(new RowError(rowNum, header, "Invalid date format '" + val + "'. Expected DD-MM-YYYY"));
                }
            }
        }

        if (parsedPurchase != null && parsedWarranty != null && parsedWarranty.isBefore(parsedPurchase)) {
            rowErrors.add(new RowError(rowNum, warrantyHeader, "Warranty / Expiry Date must be on or after Purchase Date"));
        }
    }

    private void validateMandatoryFieldsForRow(Row row, int rowNum, Map<Integer, String> headerMap,
                                               List<AssetDropdownOption> mandatoryTemplateColumns, List<RowError> rowErrors) {
        for (AssetDropdownOption col : mandatoryTemplateColumns) {
            String colValClean = col.getValue() != null ? col.getValue().trim() : "";
            String colCanonical = getCanonicalColumnKey(colValClean);
            if ("asset_tag".equals(colCanonical) || "si_no".equals(colCanonical)) {
                continue;
            }

            int colIndex = -1;

            for (Map.Entry<Integer, String> headerEntry : headerMap.entrySet()) {
                String cleanHeader = headerEntry.getValue() != null
                        ? headerEntry.getValue().replace("*", "").trim()
                        : "";
                String headerCanonical = getCanonicalColumnKey(cleanHeader);

                if (headerCanonical.equals(colCanonical) || cleanHeader.equalsIgnoreCase(colValClean)) {
                    colIndex = headerEntry.getKey();
                    break;
                }
            }

            String cellValue = colIndex >= 0 ? getCellValueAsString(row.getCell(colIndex)) : "";

            if (isEmpty(cellValue)) {
                rowErrors.add(new RowError(rowNum, col.getValue(), "Cannot be empty"));
            }
        }
    }

    private void validatePriceFieldsForRow(Row row, int rowNum, Map<Integer, String> headerMap, List<RowError> rowErrors) {
        for (Map.Entry<Integer, String> headerEntry : headerMap.entrySet()) {
            String header = headerEntry.getValue();
            if (header == null)
                continue;

            String normHeader = header.replaceAll(NON_ALPHANUMERIC_REGEX, "").toLowerCase();
            String val = getCellValueAsString(row.getCell(headerEntry.getKey())).trim();

            if (isEmpty(val))
                continue;

            boolean isPriceField = normHeader.contains(PRICE) || normHeader.equals("cost")
                    || normHeader.equals(VALUE)
                    || normHeader.equals(PURCHASEPRICE) || normHeader.equals(ASSETPRICE)
                    || normHeader.equals(PURCHASECOST);

            if (isPriceField) {
                System.out.println(DEBUG_ROW + rowNum + " - Validating Price field '" + header
                        + "' with value '" + val + "'");
                if (!val.matches("^[0-9]+(\\.[0-9]+)?$")) {
                    System.out.println(DEBUG_ROW + rowNum + " - Price validation FAILED for '" + val + "'");
                    rowErrors.add(new RowError(rowNum, header,
                            "Must be a numeric value (only numbers and optional decimal point)"));
                }
            }
        }
    }

    private void importValidRows(Sheet sheet, Map<Integer, String> headerMap, List<String> results, String userId, String tenantId) {
        List<AssetCategory> allCategories = categoryRepository.findAll();
        List<AssetDropdownOption> allTemplateColumns = getTemplateColumns();

        for (int i = 1; i <= sheet.getLastRowNum(); i++) {
            Row row = sheet.getRow(i);
            if (row == null || isRowEmpty(row))
                continue;

            try {
                AssetMaster asset = new AssetMaster();
                Map<String, String> dynamicValues = new HashMap<>();

                // Identify sub-category columns
                TreeMap<Integer, String> subCategoryHeaders = identifySubCategoryHeaders(headerMap, allTemplateColumns);

                // Process standard & dynamic fields
                processFieldsForRow(row, i, headerMap, asset, dynamicValues, allTemplateColumns, allCategories);

                // Process sub-categories
                processSubCategoriesForRow(row, headerMap, asset, dynamicValues, subCategoryHeaders, allCategories);

                // Record if asset tag was explicitly provided in the uploaded row
                boolean explicitAssetTag = asset.getAssetTag() != null && !asset.getAssetTag().trim().isEmpty();

                // Generate default values if missing
                ensureDefaultValues(asset, i, allCategories);

                asset.setDynamicValues(dynamicValues);

                // Upsert check: check if an asset with this serial number or explicit asset tag already exists
                String serialNum = asset.getSerialNumber();
                if (serialNum == null || serialNum.trim().isEmpty()) {
                    serialNum = dynamicValues.get("Serial Number");
                    if (serialNum == null) serialNum = dynamicValues.get("Serial No");
                }
                String tag = asset.getAssetTag();

                AssetMaster existingAsset = null;
                if (serialNum != null && !serialNum.trim().isEmpty()) {
                    List<AssetMaster> bySerial;
                    if (tenantId != null && !tenantId.isBlank()) {
                        bySerial = assetMasterRepository.findBySerialNumberAndActiveTrueAndTenantId(serialNum.trim(), tenantId);
                        if (bySerial.isEmpty()) {
                            List<AssetMaster> globalSerial = assetMasterRepository.findBySerialNumberAndActiveTrue(serialNum.trim());
                            if (!globalSerial.isEmpty() && (globalSerial.get(0).getTenantId() == null || globalSerial.get(0).getTenantId().isBlank())) {
                                bySerial = globalSerial;
                            }
                        }
                    } else {
                        bySerial = assetMasterRepository.findBySerialNumberAndActiveTrue(serialNum.trim());
                    }
                    if (!bySerial.isEmpty()) {
                        existingAsset = bySerial.get(0);
                    }
                }
                if (existingAsset == null && explicitAssetTag && tag != null && !tag.trim().isEmpty()) {
                    List<AssetMaster> byTag;
                    if (tenantId != null && !tenantId.isBlank()) {
                        byTag = assetMasterRepository.findByAssetTagAndActiveTrueAndTenantId(tag.trim(), tenantId);
                        if (byTag.isEmpty()) {
                            List<AssetMaster> globalTag = assetMasterRepository.findByAssetTagAndActiveTrue(tag.trim());
                            if (!globalTag.isEmpty() && (globalTag.get(0).getTenantId() == null || globalTag.get(0).getTenantId().isBlank())) {
                                byTag = globalTag;
                            }
                        }
                    } else {
                        byTag = assetMasterRepository.findByAssetTagAndActiveTrue(tag.trim());
                    }
                    if (!byTag.isEmpty()) {
                        existingAsset = byTag.get(0);
                    }
                }

                if (tenantId != null && !tenantId.isBlank()) {
                    asset.setTenantId(tenantId);
                }

                if (existingAsset != null) {
                    if (tenantId != null && !tenantId.isBlank()) {
                        existingAsset.setTenantId(tenantId);
                    }
                    AssetMaster updated = assetMasterService.upsertAssetFromImport(existingAsset, asset, dynamicValues, userId);
                    String resultMsg = "Row " + (i + 1) + ": Success (Updated) - " + updated.getAssetTag();
                    results.add(resultMsg);
                } else {
                    AssetMaster created = assetMasterService.createAsset(asset, userId);
                    String resultMsg = "Row " + (i + 1) + ": Success (Created) - " + created.getAssetTag();
                    if (dynamicValues.containsKey("_IMPORT_WARNING_ASSIGNMENT")) {
                        resultMsg += " (Warning: " + dynamicValues.get("_IMPORT_WARNING_ASSIGNMENT") + ")";
                    }
                    results.add(resultMsg);
                }

            } catch (Exception e) {
                String errMsg = e.getMessage();
                if (errMsg != null && errMsg.contains("Duplicate entry")) {
                    if (errMsg.contains("serial_number")) {
                        errMsg = "Duplicate Serial Number found in another asset.";
                    } else if (errMsg.contains("asset_tag")) {
                        errMsg = "Duplicate Asset Tag found in another asset.";
                    } else {
                        errMsg = "This asset already exists in the system (Duplicate Entry).";
                    }
                }
                results.add("Row " + (i + 1) + ": Error - " + errMsg);
                System.out.println("DEBUG: Error processing row " + (i + 1) + ": " + e.getMessage());
            }
        }
    }

    private TreeMap<Integer, String> identifySubCategoryHeaders(Map<Integer, String> headerMap, List<AssetDropdownOption> allTemplateColumns) {
        TreeMap<Integer, String> subCategoryHeaders = new TreeMap<>();
        for (Map.Entry<Integer, String> entry : headerMap.entrySet()) {
            if (entry.getValue() == null)
                continue;

            String header = entry.getValue();
            String resolved = resolveFieldName(header, null, allTemplateColumns);
            String normalized = header.replaceAll(NON_ALPHANUMERIC_REGEX, "").toLowerCase();
            if ((resolved != null && (resolved.equalsIgnoreCase("Sub-category")
                    || resolved.equalsIgnoreCase("Subcategory"))) ||
                    normalized.contains("subcategory") || normalized.equals("sub")
                    || normalized.equals("subcat")) {
                subCategoryHeaders.put(entry.getKey(), resolved != null ? resolved : "Sub-category");
            }
        }
        return subCategoryHeaders;
    }

    private void processFieldsForRow(Row row, int i, Map<Integer, String> headerMap, AssetMaster asset,
                                     Map<String, String> dynamicValues, List<AssetDropdownOption> allTemplateColumns,
                                     List<AssetCategory> allCategories) {
        for (Map.Entry<Integer, String> entry : headerMap.entrySet()) {
            int colIdx = entry.getKey();
            String header = entry.getValue();
            if (header == null)
                continue;

            Cell cell = row.getCell(colIdx);
            String val = getCellValueAsString(cell);

            String normHeader = header.replaceAll(NON_ALPHANUMERIC_REGEX, "").toLowerCase();

            System.out.println("DEBUG: Row " + (i + 1) + ", Original Header: '" + header + "', Normalized: '"
                     + normHeader + "', Value: '" + val + "'");

            if (val == null || val.trim().isEmpty()) {
                continue;
            }

            // Skip identified sub-categories in this pass
            String resolvedForSubCheck = resolveFieldName(header, null, allTemplateColumns);
            if ((resolvedForSubCheck != null && (resolvedForSubCheck.equalsIgnoreCase("Sub-category")
                    || resolvedForSubCheck.equalsIgnoreCase("Subcategory"))) ||
                    normHeader.contains("subcategory") || normHeader.equals("sub")
                    || normHeader.equals("subcat")) {
                continue;
            }

            // Handle price specially
            if (normHeader.equals(PRICE) || normHeader.equals(PURCHASEPRICE)
                    || normHeader.equals("cost")
                    || normHeader.equals(VALUE) || normHeader.equals(ASSETPRICE)
                    || normHeader.equals(PURCHASECOST)) {
                parsePriceField(cell, val, asset);
                continue;
            }

            processSingleField(normHeader, header, val, asset, dynamicValues, allTemplateColumns, allCategories);
        }
    }

    private String resolveEffectiveNormHeader(String normHeader, String header, List<AssetDropdownOption> allTemplateColumns) {
        if (allTemplateColumns != null && header != null) {
            String cleanHeader = header.trim().replace("*", "").trim();
            String simplifiedHeader = cleanHeader.replaceAll("[^a-zA-Z0-9]", "").toLowerCase();
            for (AssetDropdownOption opt : allTemplateColumns) {
                if (opt.getValue() == null) continue;
                String simplifiedOpt = opt.getValue().replaceAll("[^a-zA-Z0-9]", "").toLowerCase();
                if (simplifiedOpt.equals(simplifiedHeader) || opt.getValue().equalsIgnoreCase(cleanHeader)) {
                    String fk = opt.getFieldKey();
                    if (fk != null && !fk.isBlank()) {
                        return switch (fk) {
                            case "SI_NO" -> "si_no_ignore";
                            case "CATEGORY" -> "assetcategory";
                            case "SUB_CATEGORY" -> "subcategory";
                            case "MODEL" -> "assetmodelname";
                            case "CONFIGURATION" -> "configuration";
                            case "SERIAL_NO" -> "serialno";
                            case "OWNERSHIP" -> "ownershipmodel";
                            case "LOCATION" -> "location";
                            case "STATUS" -> "status";
                            case "EMP_ID" -> "empid";
                            case "EMP_NAME" -> "empname";
                            case "ALLOCATED_DATE" -> "allocateddate";
                            default -> normHeader;
                        };
                    }
                }
            }
        }
        return normHeader;
    }

    private void processSingleField(String normHeader, String header, String val, AssetMaster asset,
                                    Map<String, String> dynamicValues, List<AssetDropdownOption> allTemplateColumns,
                                    List<AssetCategory> allCategories) {
        String effectiveHeader = resolveEffectiveNormHeader(normHeader, header, allTemplateColumns);
        if ("si_no_ignore".equals(effectiveHeader)) {
            return;
        }
        switch (effectiveHeader) {
            case "assettag":
            case "tag":
            case "assetid":
                asset.setAssetTag(val);
                dynamicValues.put("Asset Tag", val);
                break;
            case "serialnumber":
            case "serial":
            case "sn":
            case "slno":
            case "sln":
            case "serialno":
                asset.setSerialNumber(val);
                dynamicValues.put("Serial Number", val);
                break;
            case "assetmodelname":
            case "assetname":
            case "modelname":
            case "model":
            case "name":
            case "assetmodel":
                dynamicValues.put("Asset Model Name", val);
                break;
            case "configuration":
            case "configurations":
            case "config":
                dynamicValues.put("Configuration", val);
                break;
            case "empid":
            case "employeeid":
            case "emp_id":
                dynamicValues.put("EMP ID", val);
                dynamicValues.put("Assign to Employee", val);
                break;
            case "empname":
            case "employeename":
            case "emp_name":
                dynamicValues.put("EMP Name", val);
                break;
            case "assigntoemployee":
            case "assignedto":
            case "assignedtoemployee":
            case "custodian":
                dynamicValues.put("Assign to Employee", val);
                break;
            case "allocateddate":
            case "allocationdate":
            case "assigneddate":
                dynamicValues.put("Allocated Date", normalizeDateValue(val));
                break;
            case "ownershipmodel":
            case "ownership":
                dynamicValues.put("Ownership Model", val);
                break;
            case "category":
            case "assetcategory":
                AssetCategory cat = resolveCategory(val.trim(), allCategories);
                asset.setCategory(cat);
                dynamicValues.put("Category", cat.getName());
                break;
            case "status":
            case "assetstatus":
                String rawStatus = val.toUpperCase().trim().replace(" ", "_");
                if (rawStatus.equals("INSTOCK"))
                    rawStatus = "IN_STOCK";
                asset.setStatus(rawStatus);
                dynamicValues.put("Status", rawStatus);
                break;
            case "condition":
            case "conditionatstock":
            case "assetcondition":
                asset.setConditionAtStock(val);
                dynamicValues.put("Condition", val);
                break;
            case "location":
            case "assetlocation":
                asset.setLocation(val);
                dynamicValues.put("Location", val);
                break;
            case "notes":
            case "note":
                asset.setNotes(val);
                dynamicValues.put("Notes", val);
                break;
            case "purchasedate":
                try {
                    java.time.LocalDate pd = parseStrictDdMmYyyy(val);
                    asset.setPurchaseDate(pd);
                    dynamicValues.put("Purchase Date", normalizeDateValue(val));
                } catch (Exception ignored) {
                    dynamicValues.put("Purchase Date", normalizeDateValue(val));
                }
                break;
            case "warrantystartdate":
            case "warrantyexpirydate":
            case "warrantyenddate":
            case "warrantydate":
                String normalizedDate = normalizeDateValue(val);
                boolean isEnd = normHeader.contains("end") || normHeader.contains("expiry");
                String dateKey = isEnd ? "Warranty End Date" : "Warranty Start Date";
                if (isEnd) {
                    try {
                        asset.setWarrantyEndDate(parseStrictDdMmYyyy(val));
                    } catch (Exception ignored) {}
                }
                dynamicValues.put(dateKey, normalizedDate);
                break;

            default:
                String resolvedName = resolveFieldName(header, asset.getCategory(), allTemplateColumns);
                dynamicValues.put(resolvedName != null ? resolvedName : header, val);
                break;
        }
    }

    private AssetCategory resolveCategory(String catName, List<AssetCategory> allCategories) {
        System.out.println("DEBUG: Looking for category: '" + catName + "'");
        AssetCategory cat = null;
        try {
            cat = allCategories.stream()
                    .filter(c -> c.getName() != null
                            && c.getName().trim().equalsIgnoreCase(catName)
                            && c.getParentCategory() == null)
                    .findFirst()
                    .orElse(null);

            if (cat != null) {
                System.out.println("DEBUG: Found existing category: '" + cat.getName()
                        + "' (ID: " + cat.getId() + ")");
            } else {
                System.out.println("DEBUG: Creating new category: '" + catName + "'");
                AssetCategory newCat = new AssetCategory();
                newCat.setName(catName);
                newCat.setActive(true);
                cat = categoryRepository.save(newCat);
                allCategories.add(cat);
                System.out.println("DEBUG: Created category with ID: " + cat.getId());
            }
        } catch (Exception e) {
            System.out.println("DEBUG: Error in category processing: " + e.getMessage());
            List<AssetCategory> freshCategories = categoryRepository.findAll();
            cat = freshCategories.stream()
                    .filter(c -> c.getName() != null
                            && c.getName().trim().equalsIgnoreCase(catName)
                            && c.getParentCategory() == null)
                    .findFirst()
                    .orElseThrow(() -> new RuntimeException(
                            "Category '" + catName + "' could not be processed"));
        }
        return cat;
    }

    private void parsePriceField(Cell cell, String val, AssetMaster asset) {
        try {
            if (cell != null && cell.getCellType() == CellType.NUMERIC) {
                asset.setPrice(cell.getNumericCellValue());
                appendLog("Set price to numeric: " + cell.getNumericCellValue());
            } else {
                String cleanPrice = val.replaceAll("[^\\d.]", "");
                if (!cleanPrice.isEmpty()) {
                    if (cleanPrice.indexOf('.') != cleanPrice.lastIndexOf('.')) {
                        int firstDot = cleanPrice.indexOf('.');
                        cleanPrice = cleanPrice.substring(0, firstDot + 1) +
                                cleanPrice.substring(firstDot + 1).replace(".", "");
                    }
                    asset.setPrice(Double.parseDouble(cleanPrice));
                    appendLog("Set price to string-derived: " + Double.parseDouble(cleanPrice));
                } else {
                    appendLog("Price string empty after clean: '" + val + "'");
                }
            }
        } catch (Exception e) {
            appendLog("Price parse error: " + e.getMessage());
            asset.setPrice(null);
        }
    }

    private void processSubCategoriesForRow(Row row, Map<Integer, String> headerMap, AssetMaster asset,
                                            Map<String, String> dynamicValues, TreeMap<Integer, String> subCategoryHeaders,
                                            List<AssetCategory> allCategories) {
        AssetCategory parent = asset.getCategory();

        // Fallback: If no category was provided or found, we use 'Uncategorized' to allow sub-category linking
        if (parent == null) {
            parent = allCategories.stream()
                    .filter(c -> UNCATEGORIZED.equalsIgnoreCase(c.getName())
                            && c.getParentCategory() == null)
                    .findFirst()
                    .orElse(null);

            if (parent == null) {
                AssetCategory uncategorized = new AssetCategory();
                uncategorized.setName(UNCATEGORIZED);
                uncategorized.setActive(true);
                parent = categoryRepository.save(uncategorized);
                allCategories.add(parent);
            }
            asset.setCategory(parent);
        }

        for (Map.Entry<Integer, String> entry : subCategoryHeaders.entrySet()) {
            String subVal = getCellValueAsString(row.getCell(entry.getKey()));
            if (subVal == null || subVal.trim().isEmpty())
                continue;

            final String targetName = subVal.trim();
            final AssetCategory currentParent = parent;
            final String resolvedKey = entry.getValue();

            // Search for existing sub-category under current parent
            AssetCategory sub = allCategories.stream()
                    .filter(c -> c.getName() != null && c.getName().trim().equalsIgnoreCase(targetName)
                            && c.getParentCategory() != null
                            && c.getParentCategory().getId().equals(currentParent.getId()))
                    .findFirst()
                    .orElse(null);

            if (sub == null) {
                try {
                    AssetCategory newSub = new AssetCategory();
                    newSub.setName(targetName);
                    newSub.setParentCategory(currentParent);
                    newSub.setActive(true);
                    sub = categoryRepository.save(newSub);
                    allCategories.add(sub);
                } catch (Exception e) {
                    sub = allCategories.stream()
                            .filter(c -> c.getName() != null
                                    && c.getName().trim().equalsIgnoreCase(targetName))
                            .findFirst()
                            .orElseThrow(() -> new RuntimeException(
                                    "Sub-category '" + targetName + "' could not be created/linked"));
                }
            }

            asset.setSubCategory(sub);
            dynamicValues.put(resolvedKey, sub.getName());
            parent = sub; // Move down the chain for nested subcategories
        }
    }

    private void ensureDefaultValues(AssetMaster asset, int i, List<AssetCategory> allCategories) {
        if (asset.getAssetTag() == null || asset.getAssetTag().trim().isEmpty()) {
            asset.setAssetTag("AST-" + System.currentTimeMillis() + "-" + (i + 1));
        }

        if (asset.getCategory() == null) {
            AssetCategory defaultCategory = allCategories.stream()
                    .filter(c -> UNCATEGORIZED.equalsIgnoreCase(c.getName())
                            && c.getParentCategory() == null)
                    .findFirst()
                    .orElseGet(() -> {
                        AssetCategory newCat = new AssetCategory();
                        newCat.setName(UNCATEGORIZED);
                        newCat.setActive(true);
                        return categoryRepository.save(newCat);
                    });
            asset.setCategory(defaultCategory);
        }

        if (asset.getConditionAtStock() == null || asset.getConditionAtStock().trim().isEmpty()) {
            asset.setConditionAtStock("New");
        }
    }

    private boolean isEmpty(String value) {
        return value == null || value.trim().isEmpty();
    }

    private void appendLog(String message) {
        System.out.println("ASSET_IMPORT: " + message);
    }

    private Workbook createWorkbookFromCsv(InputStream is) throws IOException {
        Workbook wb = new XSSFWorkbook();
        Sheet sheet = wb.createSheet("Assets");
        try (java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(is, java.nio.charset.StandardCharsets.UTF_8))) {
            String line;
            int rowIdx = 0;
            while ((line = reader.readLine()) != null) {
                if (line.trim().isEmpty()) continue;
                Row row = sheet.createRow(rowIdx++);
                List<String> tokens = parseCsvLine(line);
                for (int colIdx = 0; colIdx < tokens.size(); colIdx++) {
                    Cell cell = row.createCell(colIdx);
                    cell.setCellValue(tokens.get(colIdx));
                }
            }
        }
        return wb;
    }

    private List<String> parseCsvLine(String line) {
        List<String> result = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        boolean inQuotes = false;
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '"') {
                if (inQuotes && i + 1 < line.length() && line.charAt(i + 1) == '"') {
                    cur.append('"');
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (c == ',' && !inQuotes) {
                result.add(cur.toString().trim());
                cur.setLength(0);
            } else {
                cur.append(c);
            }
        }
        result.add(cur.toString().trim());
        return result;
    }

    private boolean isRowEmpty(Row row) {
        if (row == null || row.getFirstCellNum() < 0) {
            return true;
        }
        for (int c = row.getFirstCellNum(); c < row.getLastCellNum(); c++) {
            Cell cell = row.getCell(c);
            if (cell != null && cell.getCellType() != CellType.BLANK)
                return false;
        }
        return true;
    }

    private String getCellValueAsString(Cell cell) {
        if (cell == null)
            return "";
        switch (cell.getCellType()) {
            case STRING:
                String sVal = cell.getStringCellValue();
                // Check if it's a date string that needs normalization
                if (sVal != null
                        && (sVal.matches("\\d{1,2}-\\d{1,2}-\\d{4}") || sVal.matches("\\d{4}-\\d{1,2}-\\d{1,2}"))) {
                    return normalizeDateValue(sVal);
                }
                return sVal;
            case NUMERIC:
                if (DateUtil.isCellDateFormatted(cell)) {
                    java.text.SimpleDateFormat sdf = new java.text.SimpleDateFormat("dd-MM-yyyy");
                    return sdf.format(cell.getDateCellValue());
                }
                // For numeric values, preserve decimal places for price parsing
                double numericValue = cell.getNumericCellValue();
                // Check if it's a whole number
                if (numericValue == (long) numericValue) {
                    return String.valueOf((long) numericValue);
                } else {
                    return String.valueOf(numericValue);
                }
            case BOOLEAN:
                return String.valueOf(cell.getBooleanCellValue());
            default:
                return "";
        }
    }

    private String normalizeDateValue(String val) {
        if (val == null || val.trim().isEmpty())
            return "";
        val = val.trim();
        try {
            // DD-MM-YYYY
            if (val.matches("\\d{1,2}-\\d{1,2}-\\d{4}")) {
                String[] parts = val.split("-");
                return String.format("%04d-%02d-%02d",
                        Integer.parseInt(parts[2]),
                        Integer.parseInt(parts[1]),
                        Integer.parseInt(parts[0]));
            }
            // YYYY-MM-DD
            if (val.matches("\\d{4}-\\d{1,2}-\\d{1,2}")) {
                String[] parts = val.split("-");
                return String.format("%04d-%02d-%02d",
                        Integer.parseInt(parts[0]),
                        Integer.parseInt(parts[1]),
                        Integer.parseInt(parts[2]));
            }
            // DD/MM/YYYY
            if (val.matches("\\d{1,2}/\\d{1,2}/\\d{4}")) {
                String[] parts = val.split("/");
                return String.format("%04d-%02d-%02d",
                        Integer.parseInt(parts[2]),
                        Integer.parseInt(parts[1]),
                        Integer.parseInt(parts[0]));
            }
        } catch (Exception e) {
            // Fallthrough to original
        }
        return val;
    }

    private String resolveFieldName(String header, AssetCategory category,
            List<AssetDropdownOption> allTemplateColumns) {
        String cleanHeader = header.trim().replace("*", "").trim();
        String simplifiedHeader = cleanHeader.replaceAll("[^a-zA-Z0-9]", "").toLowerCase();

        // Match 1: Global Template Columns (Admin configured)
        if (allTemplateColumns != null) {
            for (AssetDropdownOption option : allTemplateColumns) {
                String optValue = option.getValue();
                String simplifiedOpt = optValue.replaceAll("[^a-zA-Z0-9]", "").toLowerCase();
                if (simplifiedOpt.equals(simplifiedHeader) || optValue.equalsIgnoreCase(cleanHeader)) {
                    return optValue;
                }
            }
        }

        if (category == null || category.getFieldConfigs() == null)
            return null;

        // Match 2: Category Field Configs
        String lookupHeader = simplifiedHeader;
        if (simplifiedHeader.startsWith("asset")) {
            lookupHeader = simplifiedHeader.substring(5).trim();
        }

        for (AssetFieldConfig config : category.getFieldConfigs()) {
            String configName = config.getFieldName();
            String simplifiedConfig = configName.replaceAll("[^a-zA-Z0-9]", "").toLowerCase();
            if (simplifiedConfig.equals(simplifiedHeader) || configName.equalsIgnoreCase(cleanHeader)
                    || simplifiedConfig.contains(lookupHeader)) {
                return configName;
            }
        }

        return null;
    }
}
