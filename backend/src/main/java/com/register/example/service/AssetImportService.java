package com.register.example.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.register.example.dto.*;
import com.register.example.entity.*;
import com.register.example.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class AssetImportService {

    @Autowired
    private AssetMasterRepository assetMasterRepository;

    @Autowired
    private AssetCategoryRepository categoryRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private AssetVendorRepository vendorRepository;

    @Autowired
    private AssetMasterService assetMasterService;

    @Autowired
    private AssetBulkService assetBulkService;

    @Autowired
    private AssetImportHistoryRepository importHistoryRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    public static String canonicalize(String name) {
        if (name == null) return "";
        String norm = name.replaceAll("[^a-zA-Z0-9]", "").toLowerCase();
        if (norm.equals("category") || norm.equals("assetcategory") || norm.equals("assestcategory")) return "Category";
        if (norm.equals("subcategory") || norm.equals("subcat")) return "Sub-category";
        if (norm.equals("assetmodelname") || norm.equals("assetmodel") || norm.equals("model") || norm.equals("modelname")) return "Asset Model Name";
        if (norm.equals("configuration") || norm.equals("configurations") || norm.equals("config")) return "Configurations";
        if (norm.equals("serialnumber") || norm.equals("serialno") || norm.equals("serial") || norm.equals("sn") || norm.equals("slno")) return "Serial Number";
        if (norm.equals("location") || norm.equals("assetlocation") || norm.equals("site")) return "Location";
        if (norm.equals("ownershipmodel") || norm.equals("ownership") || norm.equals("owner")) return "Ownership Model";
        if (norm.equals("vendor") || norm.equals("supplier") || norm.equals("vendorname")) return "Vendor";
        if (norm.equals("status") || norm.equals("assetstatus")) return "Asset Status";
        if (norm.equals("price") || norm.equals("cost") || norm.equals("purchaseprice") || norm.equals("assetprice")) return "Price";
        if (norm.equals("condition") || norm.equals("conditionatstock") || norm.equals("assetcondition")) return "Condition";
        if (norm.equals("assettag") || norm.equals("tag") || norm.equals("assetid")) return "Asset Tag";
        if (norm.equals("assigntoemployee") || norm.equals("assignedto") || norm.equals("employee") || norm.equals("custodian") || norm.equals("empid") || norm.equals("employeeid")) return "Assign to Employee";
        if (norm.equals("purchasedate") || norm.equals("buydate") || norm.equals("invoice_date")) return "Purchase Date";
        if (norm.equals("warrantyduration") || norm.equals("warranty") || norm.equals("warrantymonths")) return "Warranty Duration";
        if (norm.equals("warrantyenddate") || norm.equals("warrantyexpiry") || norm.equals("warrantyexpirydate")) return "Warranty End Date";
        return name.trim();
    }

    public ImportValidationResponseDTO validateImport(ImportValidationRequestDTO request, String userId, String tenantId) {
        ImportValidationResponseDTO response = new ImportValidationResponseDTO();
        List<Map<String, String>> rows = request.getRows() != null ? request.getRows() : Collections.emptyList();
        Map<String, String> mapping = request.getColumnMapping() != null ? request.getColumnMapping() : Collections.emptyMap();
        ImportOptionsDTO options = request.getOptions() != null ? request.getOptions() : new ImportOptionsDTO();

        response.setTotalRows(rows.size());

        List<AssetCategory> allCategories = loadActiveCategories(tenantId);
        List<Employee> allEmployees = employeeRepository.findAll();
        List<AssetVendor> allVendors = vendorRepository.findAll();

        Map<String, Integer> seenFileSerials = new HashMap<>(); // serial -> first row number

        int validCount = 0;
        int warningCount = 0;
        int errorCount = 0;
        int willCreateCount = 0;
        int willUpdateCount = 0;

        List<ImportRowValidationDTO> rowResults = new ArrayList<>();

        for (int i = 0; i < rows.size(); i++) {
            int rowNum = i + 1;
            Map<String, String> rawRow = rows.get(i);
            ImportRowValidationDTO rowVal = new ImportRowValidationDTO(rowNum);

            // Map row to canonical targets
            Map<String, String> mapped = new HashMap<>();
            for (Map.Entry<String, String> entry : rawRow.entrySet()) {
                String header = entry.getKey();
                String rawVal = entry.getValue() != null ? entry.getValue().trim() : "";
                if (rawVal.isEmpty()) continue;

                String targetField = mapping.get(header);
                if (targetField != null && !targetField.trim().isEmpty() && !targetField.equalsIgnoreCase("SKIP") && !targetField.equalsIgnoreCase("-- Do Not Import --")) {
                    mapped.put(canonicalize(targetField), rawVal);
                } else if (targetField == null) {
                    // Try auto canonicalization
                    mapped.put(canonicalize(header), rawVal);
                }
            }
            rowVal.setMappedData(mapped);

            // 1. Mandatory Fields Validation
            String category = mapped.get("Category");
            String model = mapped.get("Asset Model Name");
            String config = mapped.get("Configurations");
            String serialNumber = mapped.get("Serial Number");
            String location = mapped.get("Location");
            String ownership = mapped.get("Ownership Model");
            String status = mapped.get("Asset Status");

            if (isEmpty(category)) {
                rowVal.getErrors().add("Category is required.");
            }
            if (isEmpty(model)) {
                rowVal.getErrors().add("Asset Model Name is required.");
            }
            if (isEmpty(config)) {
                rowVal.getErrors().add("Configurations is required.");
            }
            if (isEmpty(serialNumber)) {
                rowVal.getErrors().add("Serial Number is required.");
            }
            if (isEmpty(location)) {
                rowVal.getErrors().add("Location is required.");
            }
            if (isEmpty(ownership)) {
                rowVal.getErrors().add("Ownership Model is required.");
            }
            if (isEmpty(status)) {
                rowVal.getErrors().add("Asset Status is required.");
            }

            // 2. Serial Number In-File Duplicate Check
            if (!isEmpty(serialNumber)) {
                String normSerial = serialNumber.trim().toUpperCase();
                if (seenFileSerials.containsKey(normSerial)) {
                    int prevRow = seenFileSerials.get(normSerial);
                    rowVal.getErrors().add("Duplicate Serial Number '" + serialNumber + "' found in uploaded file (Row " + prevRow + ").");
                } else {
                    seenFileSerials.put(normSerial, rowNum);
                }

                // 3. Serial Number Database Existence Check
                List<AssetMaster> existingAssets;
                if (tenantId != null && !tenantId.isBlank()) {
                    existingAssets = assetMasterRepository.findBySerialNumberAndActiveTrueAndTenantId(serialNumber.trim(), tenantId);
                    if (existingAssets.isEmpty()) {
                        List<AssetMaster> global = assetMasterRepository.findBySerialNumberAndActiveTrue(serialNumber.trim());
                        if (!global.isEmpty() && (global.get(0).getTenantId() == null || global.get(0).getTenantId().isBlank())) {
                            existingAssets = global;
                        }
                    }
                } else {
                    existingAssets = assetMasterRepository.findBySerialNumberAndActiveTrue(serialNumber.trim());
                }

                if (!existingAssets.isEmpty()) {
                    AssetMaster existing = existingAssets.get(0);
                    if (options.isUpdateExistingBySerial()) {
                        rowVal.setWillUpdate(true);
                        rowVal.setExistingAssetTag(existing.getAssetTag());
                        rowVal.setExistingAssetModel(existing.getDynamicValues() != null ? existing.getDynamicValues().get("Asset Model Name") : null);
                        rowVal.getWarnings().add("Matches existing asset '" + existing.getAssetTag() + "'. Record will be updated.");
                    } else {
                        rowVal.getErrors().add("Serial Number '" + serialNumber + "' already exists in database (Asset Tag: " + existing.getAssetTag() + "). Enable 'Update Existing Assets' to update.");
                    }
                }
            }

            // 4. Price Validation
            String priceStr = mapped.get("Price");
            if (!isEmpty(priceStr)) {
                try {
                    String cleanPrice = priceStr.replaceAll("[^0-9.]", "");
                    double priceVal = Double.parseDouble(cleanPrice);
                    if (priceVal < 0) {
                        rowVal.getErrors().add("Price cannot be negative.");
                    }
                } catch (Exception e) {
                    rowVal.getErrors().add("Price must be a valid numeric amount (found: '" + priceStr + "').");
                }
            }

            // 5. Category & Sub-category existence check (including Sub-Category-in-Category swap detection)
            String subCatStr = mapped.get("Sub-category");
            if (!isEmpty(category)) {
                AssetCategory topMatch = allCategories.stream()
                        .filter(c -> c.getParentCategory() == null && c.getName() != null && c.getName().equalsIgnoreCase(category.trim()))
                        .findFirst()
                        .orElse(null);

                if (topMatch == null) {
                    AssetCategory subAsCat = allCategories.stream()
                            .filter(c -> c.getParentCategory() != null && c.getName() != null && c.getName().equalsIgnoreCase(category.trim()))
                            .findFirst()
                            .orElse(null);
                    if (subAsCat != null) {
                        String parentName = subAsCat.getParentCategory().getName() != null
                                ? subAsCat.getParentCategory().getName()
                                : "its parent Category";
                        rowVal.getWarnings().add("'" + category + "' is a Sub-Category under '" + parentName + "', not a top-level Category. Map it above before importing.");
                    } else {
                        rowVal.getWarnings().add("Category '" + category + "' is not registered; map it above or it will be assigned to Uncategorized.");
                    }
                } else if (!isEmpty(subCatStr)) {
                    final Long parentId = topMatch.getId();
                    boolean subExists = allCategories.stream().anyMatch(c ->
                            c.getName() != null && c.getName().equalsIgnoreCase(subCatStr.trim()) &&
                            c.getParentCategory() != null && Objects.equals(c.getParentCategory().getId(), parentId));
                    if (!subExists) {
                        rowVal.getWarnings().add("Sub-Category '" + subCatStr + "' is not under '" + topMatch.getName() + "'; map it above or it will be auto-created.");
                    }
                }
            }

            // 6. Employee Assignment Check
            String empStr = mapped.get("Assign to Employee");
            if (!isEmpty(empStr)) {
                boolean empFound = allEmployees.stream().anyMatch(e -> {
                    String eId = e.getEmployeeId();
                    String fullName = ((e.getFirstName() != null ? e.getFirstName() : "") + " " + (e.getLastName() != null ? e.getLastName() : "")).trim();
                    return (eId != null && (eId.equalsIgnoreCase(empStr) || empStr.contains(eId))) || fullName.equalsIgnoreCase(empStr);
                });
                if (!empFound) {
                    rowVal.getWarnings().add("Employee '" + empStr + "' not found in directory. Asset will remain in inventory unallocated.");
                }
            }

            // 7. Vendor check
            String vendorStr = mapped.get("Vendor");
            if (!isEmpty(vendorStr)) {
                boolean vendorFound = allVendors.stream().anyMatch(v -> v.getVendorName() != null && v.getVendorName().equalsIgnoreCase(vendorStr.trim()));
                if (!vendorFound) {
                    rowVal.getWarnings().add("Vendor '" + vendorStr + "' is not in vendor master list.");
                }
            }

            // 8. Warranty & Dates calculation & validation
            String warrantyDuration = mapped.get("Warranty Duration");
            String purchaseDateStr = mapped.get("Purchase Date");
            String warrantyEndDateStr = mapped.get("Warranty End Date");

            if (!isEmpty(warrantyDuration) && !isEmpty(purchaseDateStr) && isEmpty(warrantyEndDateStr)) {
                try {
                    String numMonthsStr = warrantyDuration.replaceAll("[^0-9]", "");
                    if (!numMonthsStr.isEmpty()) {
                        int months = Integer.parseInt(numMonthsStr);
                        LocalDate pDate = parseDate(purchaseDateStr);
                        if (pDate != null) {
                            LocalDate calculatedEnd = pDate.plusMonths(months);
                            mapped.put("Warranty End Date", calculatedEnd.format(DateTimeFormatter.ofPattern("dd-MM-yyyy")));
                            rowVal.getWarnings().add("Calculated Warranty End Date as " + mapped.get("Warranty End Date") + " from duration (" + months + " months).");
                        }
                    }
                } catch (Exception ignored) {
                }
            }

            // Determine row status
            if (!rowVal.getErrors().isEmpty()) {
                rowVal.setStatus("ERROR");
                errorCount++;
            } else if (!rowVal.getWarnings().isEmpty()) {
                rowVal.setStatus("WARNING");
                warningCount++;
                validCount++;
                if (rowVal.isWillUpdate()) {
                    willUpdateCount++;
                } else {
                    willCreateCount++;
                }
            } else {
                rowVal.setStatus("VALID");
                validCount++;
                if (rowVal.isWillUpdate()) {
                    willUpdateCount++;
                } else {
                    willCreateCount++;
                }
            }

            rowResults.add(rowVal);
        }

        response.setValidRows(validCount);
        response.setWarningRows(warningCount);
        response.setErrorRows(errorCount);
        response.setWillCreateCount(willCreateCount);
        response.setWillUpdateCount(willUpdateCount);
        response.setRowValidations(rowResults);
        response.setCanProceed(errorCount == 0 || (validCount > 0 && options.isSkipInvalidRows()));

        return response;
    }

    @Transactional
    public ImportExecutionResponseDTO executeImport(ImportExecutionRequestDTO request, String userId, String tenantId) {
        ImportExecutionResponseDTO response = new ImportExecutionResponseDTO();
        List<Map<String, String>> rows = request.getRows() != null ? request.getRows() : Collections.emptyList();
        ImportOptionsDTO options = request.getOptions() != null ? request.getOptions() : new ImportOptionsDTO();

        String batchId = generateBatchId();
        response.setBatchId(batchId);

        String effectiveUserId = (userId != null && !userId.isBlank()) ? userId : "ADMIN";

        List<AssetCategory> allCategories = loadActiveCategories(tenantId);
        List<Employee> allEmployees = employeeRepository.findAll();
        List<AssetVendor> allVendors = vendorRepository.findAll();

        int createdCount = 0;
        int updatedCount = 0;
        int skippedCount = 0;
        int failedCount = 0;

        List<String> createdAssetTags = new ArrayList<>();
        List<Map<String, Object>> errorReports = new ArrayList<>();

        for (int i = 0; i < rows.size(); i++) {
            int rowNum = i + 1;
            Map<String, String> row = rows.get(i);

            // Re-map row to canonical targets
            Map<String, String> mapped = new HashMap<>();
            for (Map.Entry<String, String> entry : row.entrySet()) {
                String header = entry.getKey();
                String rawVal = entry.getValue() != null ? entry.getValue().trim() : "";
                if (rawVal.isEmpty()) continue;

                String targetField = request.getColumnMapping() != null ? request.getColumnMapping().get(header) : null;
                if (targetField != null && !targetField.trim().isEmpty() && !targetField.equalsIgnoreCase("SKIP") && !targetField.equalsIgnoreCase("-- Do Not Import --")) {
                    mapped.put(canonicalize(targetField), rawVal);
                } else if (targetField == null) {
                    mapped.put(canonicalize(header), rawVal);
                }
            }

            String categoryName = mapped.get("Category");
            String model = mapped.get("Asset Model Name");
            String config = mapped.get("Configurations");
            String serialNumber = mapped.get("Serial Number");
            String location = mapped.get("Location");
            String ownership = mapped.get("Ownership Model");
            String status = mapped.get("Asset Status");

            // Essential validation
            List<String> rowErrors = new ArrayList<>();
            if (isEmpty(categoryName)) rowErrors.add("Category is required");
            if (isEmpty(model)) rowErrors.add("Asset Model Name is required");
            if (isEmpty(config)) rowErrors.add("Configurations is required");
            if (isEmpty(serialNumber)) rowErrors.add("Serial Number is required");
            if (isEmpty(location)) rowErrors.add("Location is required");
            if (isEmpty(ownership)) rowErrors.add("Ownership Model is required");
            if (isEmpty(status)) rowErrors.add("Asset Status is required");

            if (!rowErrors.isEmpty()) {
                if (options.isSkipInvalidRows()) {
                    skippedCount++;
                    Map<String, Object> err = new HashMap<>();
                    err.put("rowNumber", rowNum);
                    err.put("serialNumber", serialNumber != null ? serialNumber : "N/A");
                    err.put("reason", String.join("; ", rowErrors));
                    err.put("action", "SKIPPED");
                    errorReports.add(err);
                    continue;
                } else {
                    failedCount++;
                    Map<String, Object> err = new HashMap<>();
                    err.put("rowNumber", rowNum);
                    err.put("serialNumber", serialNumber != null ? serialNumber : "N/A");
                    err.put("reason", String.join("; ", rowErrors));
                    err.put("action", "FAILED");
                    errorReports.add(err);
                    continue;
                }
            }

            try {
                // Find or prepare Category (match top-level category first)
                AssetCategory category = allCategories.stream()
                        .filter(c -> c.getParentCategory() == null && c.getName() != null && c.getName().equalsIgnoreCase(categoryName.trim()))
                        .findFirst()
                        .orElse(null);

                if (category == null) {
                    // Fallback to Uncategorized or create new category
                    AssetCategory uncategorized = allCategories.stream()
                            .filter(c -> c.getParentCategory() == null && c.getName() != null && c.getName().equalsIgnoreCase("Uncategorized"))
                            .findFirst()
                            .orElse(null);
                    if (uncategorized == null) {
                        uncategorized = new AssetCategory();
                        uncategorized.setName("Uncategorized");
                        uncategorized.setActive(true);
                        if (tenantId != null && !tenantId.isBlank()) {
                            uncategorized.setTenantId(tenantId);
                        }
                        uncategorized = categoryRepository.save(uncategorized);
                        allCategories.add(uncategorized);
                    }
                    category = uncategorized;
                }

                // Check Sub-category
                String subCatName = mapped.get("Sub-category");
                AssetCategory subCategory = null;
                if (!isEmpty(subCatName)) {
                    final AssetCategory parentCat = category;
                    subCategory = allCategories.stream()
                            .filter(c -> c.getName() != null && c.getName().equalsIgnoreCase(subCatName.trim()) &&
                                    (c.getParentCategory() == null || (c.getParentCategory().getId() != null && c.getParentCategory().getId().equals(parentCat.getId()))))
                            .findFirst()
                            .orElse(null);
                    if (subCategory == null) {
                        subCategory = new AssetCategory();
                        subCategory.setName(subCatName.trim());
                        subCategory.setParentCategory(category);
                        subCategory.setActive(true);
                        if (tenantId != null && !tenantId.isBlank()) {
                            subCategory.setTenantId(tenantId);
                        }
                        subCategory = categoryRepository.save(subCategory);
                        allCategories.add(subCategory);
                    }
                }

                // Check existing asset by serial number
                List<AssetMaster> existingList;
                if (tenantId != null && !tenantId.isBlank()) {
                    existingList = assetMasterRepository.findBySerialNumberAndActiveTrueAndTenantId(serialNumber.trim(), tenantId);
                    if (existingList.isEmpty()) {
                        List<AssetMaster> global = assetMasterRepository.findBySerialNumberAndActiveTrue(serialNumber.trim());
                        if (!global.isEmpty() && (global.get(0).getTenantId() == null || global.get(0).getTenantId().isBlank())) {
                            existingList = global;
                        }
                    }
                } else {
                    existingList = assetMasterRepository.findBySerialNumberAndActiveTrue(serialNumber.trim());
                }

                AssetMaster existingAsset = !existingList.isEmpty() ? existingList.get(0) : null;

                // Price
                Double price = null;
                String priceStr = mapped.get("Price");
                if (!isEmpty(priceStr)) {
                    try {
                        price = Double.parseDouble(priceStr.replaceAll("[^0-9.]", ""));
                    } catch (Exception ignored) {
                    }
                }

                // Employee
                String empStr = mapped.get("Assign to Employee");
                Employee employee = null;
                if (!isEmpty(empStr)) {
                    employee = allEmployees.stream().filter(e -> {
                        String eId = e.getEmployeeId();
                        String fullName = ((e.getFirstName() != null ? e.getFirstName() : "") + " " + (e.getLastName() != null ? e.getLastName() : "")).trim();
                        return (eId != null && (eId.equalsIgnoreCase(empStr) || empStr.contains(eId))) || fullName.equalsIgnoreCase(empStr);
                    }).findFirst().orElse(null);
                }

                // Dynamic values payload
                Map<String, String> dynamicValues = new HashMap<>(mapped);

                if (existingAsset != null && options.isUpdateExistingBySerial()) {
                    // UPDATE Existing Asset
                    AssetMaster incoming = new AssetMaster();
                    incoming.setCategory(category);
                    incoming.setSubCategory(subCategory);
                    incoming.setSerialNumber(serialNumber.trim());
                    incoming.setLocation(location.trim());
                    incoming.setStatus(status.trim());
                    incoming.setPrice(price);
                    incoming.setAssignedToEmployee(employee);
                    if (tenantId != null && !tenantId.isBlank()) {
                        incoming.setTenantId(tenantId);
                    }

                    AssetMaster updated = assetMasterService.upsertAssetFromImport(existingAsset, incoming, dynamicValues, effectiveUserId);
                    updatedCount++;
                } else if (existingAsset != null && !options.isUpdateExistingBySerial()) {
                    // Duplicate not allowed when update is disabled
                    if (options.isSkipInvalidRows()) {
                        skippedCount++;
                        Map<String, Object> err = new HashMap<>();
                        err.put("rowNumber", rowNum);
                        err.put("serialNumber", serialNumber);
                        err.put("reason", "Duplicate serial number in database; skipped because 'Update Existing Assets' is off");
                        err.put("action", "SKIPPED");
                        errorReports.add(err);
                    } else {
                        failedCount++;
                        Map<String, Object> err = new HashMap<>();
                        err.put("rowNumber", rowNum);
                        err.put("serialNumber", serialNumber);
                        err.put("reason", "Duplicate serial number in database");
                        err.put("action", "FAILED");
                        errorReports.add(err);
                    }
                } else {
                    // CREATE New Asset
                    AssetMaster newAsset = new AssetMaster();
                    newAsset.setCategory(category);
                    newAsset.setSubCategory(subCategory);
                    newAsset.setSerialNumber(serialNumber.trim());
                    newAsset.setLocation(location.trim());
                    newAsset.setStatus(status.trim());
                    newAsset.setPrice(price);
                    newAsset.setAssignedToEmployee(employee);
                    newAsset.setCreationMode(AssetMaster.CreationMode.IMPORT);
                    if (tenantId != null && !tenantId.isBlank()) {
                        newAsset.setTenantId(tenantId);
                    }

                    // Explicit asset tag or auto generated
                    String explicitTag = mapped.get("Asset Tag");
                    if (!options.isAutoGenerateAssetTag() && !isEmpty(explicitTag)) {
                        newAsset.setAssetTag(explicitTag.trim());
                    }

                    newAsset.setDynamicValues(dynamicValues);

                    AssetMaster created = assetMasterService.createAsset(newAsset, effectiveUserId);
                    createdCount++;
                    if (created.getAssetTag() != null) {
                        createdAssetTags.add(created.getAssetTag());
                    }
                }
            } catch (Exception e) {
                System.err.println("Error importing row " + rowNum + ": " + e.getMessage());
                if (options.isSkipInvalidRows()) {
                    skippedCount++;
                    Map<String, Object> err = new HashMap<>();
                    err.put("rowNumber", rowNum);
                    err.put("serialNumber", serialNumber != null ? serialNumber : "N/A");
                    err.put("reason", e.getMessage());
                    err.put("action", "SKIPPED");
                    errorReports.add(err);
                } else {
                    failedCount++;
                    Map<String, Object> err = new HashMap<>();
                    err.put("rowNumber", rowNum);
                    err.put("serialNumber", serialNumber != null ? serialNumber : "N/A");
                    err.put("reason", e.getMessage());
                    err.put("action", "FAILED");
                    errorReports.add(err);
                }
            }
        }

        // Determine final import status
        String finalStatus = "COMPLETED";
        if (failedCount > 0 || skippedCount > 0) {
            finalStatus = (createdCount > 0 || updatedCount > 0) ? "COMPLETED_WITH_ERRORS" : "FAILED";
        }

        String summary = String.format("Processed %d rows: %d created, %d updated, %d skipped, %d failed.",
                rows.size(), createdCount, updatedCount, skippedCount, failedCount);

        // Persist AssetImportHistory
        AssetImportHistory history = new AssetImportHistory();
        history.setBatchId(batchId);
        history.setFileName(request.getFileName() != null ? request.getFileName() : "import_" + System.currentTimeMillis());
        history.setFileType(request.getFileType() != null ? request.getFileType() : "EXCEL");
        history.setFileSize(request.getFileSize() != null ? request.getFileSize() : 0L);
        history.setImportedBy(effectiveUserId);
        history.setImportedAt(LocalDateTime.now());
        history.setTotalRows(rows.size());
        history.setCreatedCount(createdCount);
        history.setUpdatedCount(updatedCount);
        history.setSkippedCount(skippedCount);
        history.setFailedCount(failedCount);
        history.setStatus(finalStatus);
        history.setTenantId(tenantId);
        history.setSummaryMessage(summary);

        try {
            history.setOptionsJson(objectMapper.writeValueAsString(options));
            history.setErrorReportJson(objectMapper.writeValueAsString(errorReports));
            history.setCreatedAssetTagsJson(objectMapper.writeValueAsString(createdAssetTags));
        } catch (Exception ignored) {
        }

        AssetImportHistory savedHistory = importHistoryRepository.save(history);

        response.setImportId(savedHistory.getId());
        response.setTotalProcessed(rows.size());
        response.setCreatedCount(createdCount);
        response.setUpdatedCount(updatedCount);
        response.setSkippedCount(skippedCount);
        response.setFailedCount(failedCount);
        response.setStatus(finalStatus);
        response.setSummaryMessage(summary);
        response.setCreatedAssetTags(createdAssetTags);
        response.setErrors(errorReports);

        return response;
    }

    public List<AssetImportHistoryDTO> getHistory(String tenantId) {
        List<AssetImportHistory> list;
        if (tenantId != null && !tenantId.isBlank()) {
            list = importHistoryRepository.findByTenantIdOrderByImportedAtDesc(tenantId);
        } else {
            list = importHistoryRepository.findAllByOrderByImportedAtDesc();
        }

        List<AssetImportHistoryDTO> dtos = new ArrayList<>();
        for (AssetImportHistory h : list) {
            AssetImportHistoryDTO dto = mapToDto(h);
            dtos.add(dto);
        }
        return dtos;
    }

    public AssetImportHistoryDTO getHistoryDetail(Long id, String tenantId) {
        AssetImportHistory h;
        if (tenantId != null && !tenantId.isBlank()) {
            h = importHistoryRepository.findByIdAndTenantId(id, tenantId)
                    .orElseThrow(() -> new RuntimeException("Import history record not found"));
        } else {
            h = importHistoryRepository.findById(id)
                    .orElseThrow(() -> new RuntimeException("Import history record not found"));
        }
        return mapToDto(h);
    }

    public byte[] generateCsvTemplate(List<String> specificFields) {
        List<String> headers = specificFields != null && !specificFields.isEmpty() ? specificFields : Arrays.asList(
                "Category *", "Sub-Category", "Asset Model Name *", "Configurations *",
                "Serial Number *", "Location *", "Ownership Model *", "Vendor",
                "Asset Status *", "Price", "Condition", "Assign to Employee"
        );

        StringBuilder sb = new StringBuilder();
        sb.append(String.join(",", headers)).append("\r\n");

        // Add 2 clean sample rows to demonstrate formatting
        sb.append("Laptops,Ultrabook,ThinkPad X1 Carbon Gen 11,Intel i7 32GB 1TB SSD,SN-THK-2026-001,Bangalore Headquarters,Company Owned,Lenovo Direct,In_Stock,125000,New,\r\n");
        sb.append("Monitors,4K Displays,Dell UltraSharp U2723QE,27 inch 4K IPS USB-C,SN-MN-4K-9002,Bangalore Headquarters,Company Owned,Dell Direct,In_Stock,48500,New,\r\n");

        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private AssetImportHistoryDTO mapToDto(AssetImportHistory h) {
        AssetImportHistoryDTO dto = new AssetImportHistoryDTO();
        dto.setId(h.getId());
        dto.setBatchId(h.getBatchId());
        dto.setFileName(h.getFileName());
        dto.setFileType(h.getFileType());
        dto.setFileSize(h.getFileSize());
        dto.setImportedBy(h.getImportedBy());
        dto.setImportedAt(h.getImportedAt());
        dto.setTotalRows(h.getTotalRows());
        dto.setCreatedCount(h.getCreatedCount());
        dto.setUpdatedCount(h.getUpdatedCount());
        dto.setSkippedCount(h.getSkippedCount());
        dto.setFailedCount(h.getFailedCount());
        dto.setStatus(h.getStatus());
        dto.setSummaryMessage(h.getSummaryMessage());
        dto.setOptionsJson(h.getOptionsJson());
        dto.setErrorReportJson(h.getErrorReportJson());
        dto.setCreatedAssetTagsJson(h.getCreatedAssetTagsJson());
        return dto;
    }

    private List<AssetCategory> loadActiveCategories(String tenantId) {
        List<AssetCategory> list = (tenantId != null && !tenantId.isBlank())
                ? categoryRepository.findByTenantIdAndDeletedAtIsNullOrderBySortOrderAscIdAsc(tenantId)
                : categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
        if (list.isEmpty()) {
            list = categoryRepository.findByDeletedAtIsNullOrderBySortOrderAscIdAsc();
        }
        return list;
    }

    private String generateBatchId() {
        int year = LocalDate.now().getYear();
        long seq = System.currentTimeMillis() % 10000;
        return String.format("IMP-%d-%04d", year, seq);
    }

    private boolean isEmpty(String s) {
        return s == null || s.trim().isEmpty();
    }

    private LocalDate parseDate(String dateStr) {
        if (dateStr == null || dateStr.trim().isEmpty()) return null;
        String s = dateStr.trim();
        List<DateTimeFormatter> formatters = Arrays.asList(
                DateTimeFormatter.ofPattern("yyyy-MM-dd"),
                DateTimeFormatter.ofPattern("dd-MM-yyyy"),
                DateTimeFormatter.ofPattern("dd/MM/yyyy"),
                DateTimeFormatter.ofPattern("MM/dd/yyyy"),
                DateTimeFormatter.ofPattern("yyyy/MM/dd")
        );
        for (DateTimeFormatter fmt : formatters) {
            try {
                return LocalDate.parse(s, fmt);
            } catch (Exception ignored) {
            }
        }
        return null;
    }
}
