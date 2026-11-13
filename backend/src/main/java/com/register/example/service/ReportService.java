package com.register.example.service;

import com.register.example.dto.InventoryReportRequest;
import com.register.example.dto.InventoryReportResponse;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.Employee;
import com.register.example.repository.AssetAllocationRepository;
import com.register.example.repository.AssetMasterRepository;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ReportService {

    @Autowired
    private AssetMasterRepository assetMasterRepository;

    @Autowired
    private AssetMasterService assetMasterService;

    @Autowired
    private AssetAllocationRepository assetAllocationRepository;

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("dd-MM-yyyy");

    // ==========================================
    // 1. ASSET INVENTORY & UTILIZATION
    // ==========================================

    @Transactional(readOnly = true)
    public List<InventoryReportResponse> getInventoryReport(InventoryReportRequest request, String tenantId) {
        List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId);

        return assets.stream()
                .filter(asset -> matchesInventoryFilters(asset, request))
                .map(asset -> {
                    String ownershipModel = asset.getDynamicValues() != null ? asset.getDynamicValues().get("Ownership Model") : "";
                    if (ownershipModel == null || ownershipModel.isBlank()) {
                        ownershipModel = "Company Owned";
                    }

                    String name = asset.getDynamicValues() != null ? asset.getDynamicValues().get("Asset Model Name") : "";
                    if (name == null || name.isBlank()) {
                        name = asset.getCategory() != null ? asset.getCategory().getName() : asset.getAssetId();
                    }

                    String assignedTo = "Unassigned";
                    if (asset.getAssignedToEmployee() != null) {
                        Employee emp = asset.getAssignedToEmployee();
                        String first = emp.getFirstName() != null && !emp.getFirstName().equalsIgnoreCase("null") ? emp.getFirstName().trim() : "";
                        String last = emp.getLastName() != null && !emp.getLastName().equalsIgnoreCase("null") ? emp.getLastName().trim() : "";
                        String full = (first + " " + last).trim();
                        assignedTo = !full.isEmpty() ? full : (emp.getEmployeeId() != null ? emp.getEmployeeId() : "Assigned");
                    }

                    Double price = getAssetPrice(asset);

                    String tag = asset.getAssetTag();
                    if (tag == null || tag.isBlank()) {
                        tag = asset.getDynamicValues() != null ? asset.getDynamicValues().get("Asset Tag") : null;
                    }
                    if (tag == null || tag.isBlank()) {
                        tag = asset.getAssetId();
                    }

                    String status = asset.getStatus();
                    if (status == null || status.isBlank()) {
                        status = asset.getDynamicValues() != null ? asset.getDynamicValues().get("Status") : "IN_STOCK";
                    }

                    return InventoryReportResponse.builder()
                            .assetTag(tag)
                            .name(name)
                            .category(asset.getCategory() != null ? asset.getCategory().getName() : "")
                            .ownershipModel(ownershipModel)
                            .status(status)
                            .assignedTo(assignedTo)
                            .price(price)
                            .build();
                })
                .collect(Collectors.toList());
    }

    public List<InventoryReportResponse> getInventoryReport(InventoryReportRequest request) {
        return getInventoryReport(request, null);
    }

    private boolean matchesInventoryFilters(AssetMaster asset, InventoryReportRequest request) {
        if (request == null) return true;

        // Status Filter
        if (request.getStatuses() != null && !request.getStatuses().isEmpty()) {
            String entityStatus = asset.getStatus() != null ? asset.getStatus().trim() : "";
            String dynStatus = asset.getDynamicValues() != null ? asset.getDynamicValues().get("Status") : null;
            String dynAssetStatus = asset.getDynamicValues() != null ? asset.getDynamicValues().get("Asset Status") : null;

            boolean statusMatch = request.getStatuses().stream().anyMatch(s ->
                    s.equalsIgnoreCase(entityStatus) ||
                    (dynStatus != null && s.equalsIgnoreCase(dynStatus.trim())) ||
                    (dynAssetStatus != null && s.equalsIgnoreCase(dynAssetStatus.trim()))
            );
            if (!statusMatch) return false;
        }

        // Category Filter
        if (request.getCategories() != null && !request.getCategories().isEmpty()) {
            String catName = asset.getCategory() != null && asset.getCategory().getName() != null
                    ? asset.getCategory().getName().trim() : "";
            boolean catMatch = request.getCategories().stream().anyMatch(c -> c.equalsIgnoreCase(catName));
            if (!catMatch) return false;
        }

        // Ownership Model Filter
        if (request.getOwnershipModels() != null && !request.getOwnershipModels().isEmpty()) {
            String om = asset.getDynamicValues() != null ? asset.getDynamicValues().get("Ownership Model") : "";
            if (om == null || om.isBlank()) om = "Company Owned";
            String finalOm = om.trim();
            boolean omMatch = request.getOwnershipModels().stream().anyMatch(m -> m.equalsIgnoreCase(finalOm));
            if (!omMatch) return false;
        }

        // Department Filter
        if (request.getDepartmentId() != null && !request.getDepartmentId().trim().isEmpty()) {
            String targetDept = request.getDepartmentId().trim().toLowerCase();
            String dept = asset.getAssignedToEmployee() != null && asset.getAssignedToEmployee().getDepartment() != null
                    ? asset.getAssignedToEmployee().getDepartment().trim().toLowerCase() : "";
            if (!dept.contains(targetDept)) return false;
        }

        // Date Filters
        if (request.getStartDate() != null) {
            if (asset.getCreatedAt() == null || asset.getCreatedAt().toLocalDate().isBefore(request.getStartDate())) {
                return false;
            }
        }
        if (request.getEndDate() != null) {
            if (asset.getCreatedAt() == null || asset.getCreatedAt().toLocalDate().isAfter(request.getEndDate())) {
                return false;
            }
        }

        return true;
    }

    // ==========================================
    // 2. MISSING / DAMAGED ASSETS REPORT
    // ==========================================

    private boolean isIssueAsset(AssetMaster asset) {
        if (asset == null) return false;

        String status = asset.getStatus() != null ? asset.getStatus().trim().toUpperCase() : "";
        if (status.isEmpty() && asset.getDynamicValues() != null) {
            String dynStatus = asset.getDynamicValues().get("Status");
            if (dynStatus == null) dynStatus = asset.getDynamicValues().get("Asset Status");
            if (dynStatus != null) status = dynStatus.trim().toUpperCase();
        }

        // Assets that are in stock, allocated, or active are healthy assets, NOT issues
        if ("IN_STOCK".equals(status) || "ALLOCATED".equals(status) || "AVAILABLE".equals(status)
                || "ASSIGNED".equals(status) || "ACCEPTED".equals(status) || "RETURNED".equals(status)) {
            // Only include if physical condition was explicitly flagged as damaged or broken
            String cond = asset.getConditionAtStock() != null ? asset.getConditionAtStock().trim().toUpperCase() : "";
            return cond.contains("DAMAGED") || cond.contains("BROKEN") || cond.contains("FAULTY");
        }

        // Issue statuses
        if (status.contains("LOST") || status.contains("MISSING") || status.contains("DAMAGED")
                || status.contains("REPAIR") || status.contains("MAINTENANCE")) {
            return true;
        }

        if (asset.getLifecycleState() != null) {
            String lc = asset.getLifecycleState().name().toUpperCase();
            if (lc.contains("MAINTENANCE") || lc.contains("REPAIR") || lc.contains("DAMAGED") || lc.contains("LOST")) {
                return true;
            }
        }

        String cond = asset.getConditionAtStock() != null ? asset.getConditionAtStock().trim().toUpperCase() : "";
        if (cond.contains("DAMAGED") || cond.contains("BROKEN") || cond.contains("POOR") || cond.contains("FAULTY")) {
            return true;
        }

        return false;
    }

    @Transactional(readOnly = true)
    public byte[] generateIssuesReportExcel(String tenantId) {
        List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId).stream()
                .filter(this::isIssueAsset)
                .collect(Collectors.toList());

        String[] headers = {"Asset ID", "Name", "Category", "Status", "Condition", "Assigned Department"};
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Issues Report");
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) headerRow.createCell(i).setCellValue(headers[i]);

            int rowIdx = 1;
            for (AssetMaster asset : assets) {
                Row row = sheet.createRow(rowIdx++);
                String name = asset.getDynamicValues() != null && asset.getDynamicValues().get("Asset Model Name") != null
                        ? asset.getDynamicValues().get("Asset Model Name")
                        : (asset.getCategory() != null ? asset.getCategory().getName() : "");
                row.createCell(0).setCellValue(asset.getAssetId() != null ? asset.getAssetId() : "");
                row.createCell(1).setCellValue(name);
                row.createCell(2).setCellValue(asset.getCategory() != null ? asset.getCategory().getName() : "");
                row.createCell(3).setCellValue(asset.getStatus() != null ? asset.getStatus() : "");
                row.createCell(4).setCellValue(asset.getConditionAtStock() != null ? asset.getConditionAtStock() : "");
                row.createCell(5).setCellValue(asset.getAssignedToEmployee() != null && asset.getAssignedToEmployee().getDepartment() != null
                        ? asset.getAssignedToEmployee().getDepartment() : "");
            }
            for (int i = 0; i < headers.length; i++) sheet.autoSizeColumn(i);
            workbook.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            return createEmptyWorkbook("Issues Report", headers);
        }
    }

    public byte[] generateIssuesReportExcel() {
        return generateIssuesReportExcel(null);
    }

    @Transactional(readOnly = true)
    public byte[] generateIssuesReportCsv(String tenantId) {
        List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId).stream()
                .filter(this::isIssueAsset)
                .collect(Collectors.toList());

        StringBuilder sb = new StringBuilder();
        sb.append("Asset ID,Name,Category,Status,Condition,Assigned Department\n");
        for (AssetMaster asset : assets) {
            String id = asset.getAssetId() != null ? asset.getAssetId() : "";
            String name = asset.getDynamicValues() != null && asset.getDynamicValues().get("Asset Model Name") != null
                    ? asset.getDynamicValues().get("Asset Model Name")
                    : (asset.getCategory() != null ? asset.getCategory().getName() : "");
            String category = asset.getCategory() != null ? asset.getCategory().getName() : "";
            String status = asset.getStatus() != null ? asset.getStatus() : "";
            String cond = asset.getConditionAtStock() != null ? asset.getConditionAtStock() : "";
            String dept = asset.getAssignedToEmployee() != null && asset.getAssignedToEmployee().getDepartment() != null
                    ? asset.getAssignedToEmployee().getDepartment() : "";

            sb.append(escapeCsv(id)).append(",")
              .append(escapeCsv(name)).append(",")
              .append(escapeCsv(category)).append(",")
              .append(escapeCsv(status)).append(",")
              .append(escapeCsv(cond)).append(",")
              .append(escapeCsv(dept)).append("\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    // ==========================================
    // 3. ALLOCATION HISTORY REPORT
    // ==========================================

    @Transactional(readOnly = true)
    public byte[] generateAllocationHistoryReportExcel(String tenantId) {
        List<com.register.example.entity.AssetAllocation> allocations = assetAllocationRepository.findAllWithDetails().stream()
                .filter(a -> tenantId == null || tenantId.isBlank() || (a.getAsset() != null && tenantId.equalsIgnoreCase(a.getAsset().getTenantId())))
                .collect(Collectors.toList());

        String[] headers = {"Asset ID", "Asset Name", "Employee ID", "Employee Name", "Check Out Date", "Check In Date", "Condition At Issue", "Condition At Return"};
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Allocation History");
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) headerRow.createCell(i).setCellValue(headers[i]);

            int rowIdx = 1;
            for (com.register.example.entity.AssetAllocation allocation : allocations) {
                Row row = sheet.createRow(rowIdx++);
                AssetMaster asset = allocation.getAsset();
                Employee employee = allocation.getEmployee();

                String empName = "Unassigned";
                if (employee != null) {
                    String first = employee.getFirstName() == null || employee.getFirstName().trim().equalsIgnoreCase("null") ? "" : employee.getFirstName().trim();
                    String last = employee.getLastName() == null || employee.getLastName().trim().equalsIgnoreCase("null") ? "" : employee.getLastName().trim();
                    if (!first.isEmpty() || !last.isEmpty()) empName = (first + " " + last).trim();
                }

                String assetName = asset != null && asset.getDynamicValues() != null && asset.getDynamicValues().get("Asset Model Name") != null
                        ? asset.getDynamicValues().get("Asset Model Name")
                        : (asset != null && asset.getCategory() != null ? asset.getCategory().getName() : "");

                row.createCell(0).setCellValue(asset != null && asset.getAssetId() != null ? asset.getAssetId() : "");
                row.createCell(1).setCellValue(assetName);
                row.createCell(2).setCellValue(employee != null && employee.getEmployeeId() != null ? employee.getEmployeeId() : "");
                row.createCell(3).setCellValue(empName);
                row.createCell(4).setCellValue(formatLocalDate(allocation.getAllocationDate()));
                row.createCell(5).setCellValue(formatLocalDate(allocation.getReturnDate()));
                row.createCell(6).setCellValue(allocation.getConditionAtIssue() != null ? allocation.getConditionAtIssue() : "");
                row.createCell(7).setCellValue(allocation.getConditionAtReturn() != null ? allocation.getConditionAtReturn() : "");
            }
            for (int i = 0; i < headers.length; i++) sheet.autoSizeColumn(i);
            workbook.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            return createEmptyWorkbook("Allocation History", headers);
        }
    }

    public byte[] generateAllocationHistoryReportExcel() {
        return generateAllocationHistoryReportExcel(null);
    }

    @Transactional(readOnly = true)
    public byte[] generateAllocationHistoryReportCsv(String tenantId) {
        List<com.register.example.entity.AssetAllocation> allocations = assetAllocationRepository.findAllWithDetails().stream()
                .filter(a -> tenantId == null || tenantId.isBlank() || (a.getAsset() != null && tenantId.equalsIgnoreCase(a.getAsset().getTenantId())))
                .collect(Collectors.toList());

        StringBuilder sb = new StringBuilder();
        sb.append("Asset ID,Asset Name,Employee ID,Employee Name,Check Out Date,Check In Date,Condition At Issue,Condition At Return\n");
        for (com.register.example.entity.AssetAllocation allocation : allocations) {
            AssetMaster asset = allocation.getAsset();
            Employee employee = allocation.getEmployee();

            String empName = "Unassigned";
            if (employee != null) {
                String first = employee.getFirstName() == null || employee.getFirstName().trim().equalsIgnoreCase("null") ? "" : employee.getFirstName().trim();
                String last = employee.getLastName() == null || employee.getLastName().trim().equalsIgnoreCase("null") ? "" : employee.getLastName().trim();
                if (!first.isEmpty() || !last.isEmpty()) empName = (first + " " + last).trim();
            }

            String assetId = asset != null && asset.getAssetId() != null ? asset.getAssetId() : "";
            String assetName = asset != null && asset.getDynamicValues() != null && asset.getDynamicValues().get("Asset Model Name") != null
                    ? asset.getDynamicValues().get("Asset Model Name")
                    : (asset != null && asset.getCategory() != null ? asset.getCategory().getName() : "");
            String empId = employee != null && employee.getEmployeeId() != null ? employee.getEmployeeId() : "";
            String checkOut = formatLocalDate(allocation.getAllocationDate());
            String checkIn = formatLocalDate(allocation.getReturnDate());
            String condIssue = allocation.getConditionAtIssue() != null ? allocation.getConditionAtIssue() : "";
            String condReturn = allocation.getConditionAtReturn() != null ? allocation.getConditionAtReturn() : "";

            sb.append(escapeCsv(assetId)).append(",")
              .append(escapeCsv(assetName)).append(",")
              .append(escapeCsv(empId)).append(",")
              .append(escapeCsv(empName)).append(",")
              .append(escapeCsv(checkOut)).append(",")
              .append(escapeCsv(checkIn)).append(",")
              .append(escapeCsv(condIssue)).append(",")
              .append(escapeCsv(condReturn)).append("\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    // ==========================================
    // 4. DEPRECIATION & VALUATION REPORT
    // ==========================================

    @Transactional(readOnly = true)
    public byte[] generateDepreciationReportExcel(String tenantId) {
        List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId);
        String[] headers = {"Asset ID", "Name", "Category", "Purchase Date", "Purchase Price", "Current Book Value", "Depreciation Status"};

        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Depreciation Report");
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) headerRow.createCell(i).setCellValue(headers[i]);

            LocalDate today = LocalDate.now();
            int rowIdx = 1;
            for (AssetMaster asset : assets) {
                Double price = getAssetPrice(asset);
                if (price == null || price <= 0.0) continue;

                LocalDate pDate = getPurchaseDate(asset);
                Double currentBookValue = asset.getCurrentBookValue() != null ? asset.getCurrentBookValue() : price;
                String status = "ACTIVE";

                if (pDate != null) {
                    Integer usefulLife = asset.getUsefulLifeMonths();
                    if (usefulLife == null || usefulLife <= 0) {
                        usefulLife = (asset.getCategory() != null && asset.getCategory().getName() != null
                                && asset.getCategory().getName().toLowerCase().contains("laptop")) ? 36 : 60;
                    }
                    long monthsElapsed = ChronoUnit.MONTHS.between(pDate, today);
                    if (monthsElapsed >= usefulLife) {
                        status = "FULLY_DEPRECIATED";
                    }
                }

                Row row = sheet.createRow(rowIdx++);
                String name = asset.getDynamicValues() != null && asset.getDynamicValues().get("Asset Model Name") != null
                        ? asset.getDynamicValues().get("Asset Model Name")
                        : (asset.getCategory() != null ? asset.getCategory().getName() : "");

                row.createCell(0).setCellValue(asset.getAssetId() != null ? asset.getAssetId() : "");
                row.createCell(1).setCellValue(name);
                row.createCell(2).setCellValue(asset.getCategory() != null ? asset.getCategory().getName() : "");
                row.createCell(3).setCellValue(formatLocalDate(pDate));
                row.createCell(4).setCellValue(String.format("%.2f", price));
                row.createCell(5).setCellValue(String.format("%.2f", currentBookValue));
                row.createCell(6).setCellValue(status);
            }
            for (int i = 0; i < headers.length; i++) sheet.autoSizeColumn(i);
            workbook.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            return createEmptyWorkbook("Depreciation Report", headers);
        }
    }

    public byte[] generateDepreciationReportExcel() {
        return generateDepreciationReportExcel(null);
    }

    @Transactional(readOnly = true)
    public byte[] generateDepreciationReportCsv(String tenantId) {
        List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId);
        StringBuilder sb = new StringBuilder();
        sb.append("Asset ID,Name,Category,Purchase Date,Purchase Price,Current Book Value,Depreciation Status\n");

        LocalDate today = LocalDate.now();
        for (AssetMaster asset : assets) {
            Double price = getAssetPrice(asset);
            if (price == null || price <= 0.0) continue;

            LocalDate pDate = getPurchaseDate(asset);
            Double currentBookValue = asset.getCurrentBookValue() != null ? asset.getCurrentBookValue() : price;
            String status = "ACTIVE";

            if (pDate != null) {
                Integer usefulLife = asset.getUsefulLifeMonths();
                if (usefulLife == null || usefulLife <= 0) {
                    usefulLife = (asset.getCategory() != null && asset.getCategory().getName() != null
                            && asset.getCategory().getName().toLowerCase().contains("laptop")) ? 36 : 60;
                }
                long monthsElapsed = ChronoUnit.MONTHS.between(pDate, today);
                if (monthsElapsed >= usefulLife) {
                    status = "FULLY_DEPRECIATED";
                }
            }

            String id = asset.getAssetId() != null ? asset.getAssetId() : "";
            String name = asset.getDynamicValues() != null && asset.getDynamicValues().get("Asset Model Name") != null
                    ? asset.getDynamicValues().get("Asset Model Name")
                    : (asset.getCategory() != null ? asset.getCategory().getName() : "");
            String category = asset.getCategory() != null ? asset.getCategory().getName() : "";
            String pDateStr = formatLocalDate(pDate);

            sb.append(escapeCsv(id)).append(",")
              .append(escapeCsv(name)).append(",")
              .append(escapeCsv(category)).append(",")
              .append(escapeCsv(pDateStr)).append(",")
              .append(String.format("%.2f", price)).append(",")
              .append(String.format("%.2f", currentBookValue)).append(",")
              .append(escapeCsv(status)).append("\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    // ==========================================
    // 5. VENDOR SPEND REPORT
    // ==========================================

    @Transactional(readOnly = true)
    public byte[] generateVendorSpendReportExcel(String tenantId) {
        List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId);
        String[] headers = {"Vendor Name", "Total Assets Purchased", "Total Spend Amount"};

        Map<String, com.register.example.dto.VendorSpendReportResponse> vendorMap = buildVendorSpendMap(assets);

        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Vendor Spend");
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) headerRow.createCell(i).setCellValue(headers[i]);

            int rowIdx = 1;
            for (com.register.example.dto.VendorSpendReportResponse v : vendorMap.values()) {
                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(v.getVendorName());
                row.createCell(1).setCellValue(v.getTotalAssetsPurchased());
                row.createCell(2).setCellValue(String.format("%.2f", v.getTotalSpendAmount()));
            }
            for (int i = 0; i < headers.length; i++) sheet.autoSizeColumn(i);
            workbook.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            return createEmptyWorkbook("Vendor Spend", headers);
        }
    }

    public byte[] generateVendorSpendReportExcel() {
        return generateVendorSpendReportExcel(null);
    }

    @Transactional(readOnly = true)
    public byte[] generateVendorSpendReportCsv(String tenantId) {
        List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId);
        Map<String, com.register.example.dto.VendorSpendReportResponse> vendorMap = buildVendorSpendMap(assets);

        StringBuilder sb = new StringBuilder();
        sb.append("Vendor Name,Total Assets Purchased,Total Spend Amount\n");
        for (com.register.example.dto.VendorSpendReportResponse v : vendorMap.values()) {
            sb.append(escapeCsv(v.getVendorName())).append(",")
              .append(v.getTotalAssetsPurchased()).append(",")
              .append(String.format("%.2f", v.getTotalSpendAmount())).append("\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private Map<String, com.register.example.dto.VendorSpendReportResponse> buildVendorSpendMap(List<AssetMaster> assets) {
        Map<String, com.register.example.dto.VendorSpendReportResponse> vendorMap = new LinkedHashMap<>();
        for (AssetMaster asset : assets) {
            String vendor = null;
            if (asset.getDynamicValues() != null) {
                vendor = asset.getDynamicValues().get("Vendor");
                if (vendor == null) vendor = asset.getDynamicValues().get("Vendor Name");
            }
            if (vendor == null || vendor.trim().isEmpty()) {
                vendor = "Direct / Unspecified";
            }
            Double price = getAssetPrice(asset);
            vendorMap.putIfAbsent(vendor, com.register.example.dto.VendorSpendReportResponse.builder()
                    .vendorName(vendor)
                    .totalAssetsPurchased(0)
                    .totalSpendAmount(0.0)
                    .build());
            com.register.example.dto.VendorSpendReportResponse v = vendorMap.get(vendor);
            v.setTotalAssetsPurchased(v.getTotalAssetsPurchased() + 1);
            v.setTotalSpendAmount(v.getTotalSpendAmount() + (price != null ? price : 0.0));
        }
        return vendorMap;
    }

    // ==========================================
    // 6. COMPLIANCE & AUDIT REPORT
    // ==========================================

    @Transactional(readOnly = true)
    public byte[] generateComplianceReportExcel(String tenantId) {
        List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId);
        String[] headers = {"Asset ID", "Name", "Category", "Vendor", "Expiry Date", "Compliance Status"};

        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Compliance Report");
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) headerRow.createCell(i).setCellValue(headers[i]);

            LocalDate today = LocalDate.now();
            LocalDate warningDate = today.plusDays(90);

            int rowIdx = 1;
            for (AssetMaster asset : assets) {
                LocalDate expiry = getExpiryDate(asset);
                if (expiry == null) continue;
                if (expiry.isAfter(warningDate)) continue;

                String status = expiry.isBefore(today) ? "EXPIRED" : "EXPIRING_SOON";
                String name = asset.getDynamicValues() != null && asset.getDynamicValues().get("Asset Model Name") != null
                        ? asset.getDynamicValues().get("Asset Model Name")
                        : (asset.getCategory() != null ? asset.getCategory().getName() : "");
                String vendor = asset.getDynamicValues() != null && asset.getDynamicValues().get("Vendor") != null
                        ? asset.getDynamicValues().get("Vendor") : "";

                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(asset.getAssetId() != null ? asset.getAssetId() : "");
                row.createCell(1).setCellValue(name);
                row.createCell(2).setCellValue(asset.getCategory() != null ? asset.getCategory().getName() : "");
                row.createCell(3).setCellValue(vendor);
                row.createCell(4).setCellValue(formatLocalDate(expiry));
                row.createCell(5).setCellValue(status);
            }
            for (int i = 0; i < headers.length; i++) sheet.autoSizeColumn(i);
            workbook.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            return createEmptyWorkbook("Compliance Report", headers);
        }
    }

    public byte[] generateComplianceReportExcel() {
        return generateComplianceReportExcel(null);
    }

    @Transactional(readOnly = true)
    public byte[] generateComplianceReportCsv(String tenantId) {
        List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId);
        StringBuilder sb = new StringBuilder();
        sb.append("Asset ID,Name,Category,Vendor,Expiry Date,Compliance Status\n");

        LocalDate today = LocalDate.now();
        LocalDate warningDate = today.plusDays(90);

        for (AssetMaster asset : assets) {
            LocalDate expiry = getExpiryDate(asset);
            if (expiry == null) continue;
            if (expiry.isAfter(warningDate)) continue;

            String status = expiry.isBefore(today) ? "EXPIRED" : "EXPIRING_SOON";
            String id = asset.getAssetId() != null ? asset.getAssetId() : "";
            String name = asset.getDynamicValues() != null && asset.getDynamicValues().get("Asset Model Name") != null
                    ? asset.getDynamicValues().get("Asset Model Name")
                    : (asset.getCategory() != null ? asset.getCategory().getName() : "");
            String category = asset.getCategory() != null ? asset.getCategory().getName() : "";
            String vendor = asset.getDynamicValues() != null && asset.getDynamicValues().get("Vendor") != null
                    ? asset.getDynamicValues().get("Vendor") : "";

            sb.append(escapeCsv(id)).append(",")
              .append(escapeCsv(name)).append(",")
              .append(escapeCsv(category)).append(",")
              .append(escapeCsv(vendor)).append(",")
              .append(escapeCsv(formatLocalDate(expiry))).append(",")
              .append(escapeCsv(status)).append("\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    // ==========================================
    // 7. PROJECT COST ALLOCATION REPORT
    // ==========================================

    @Transactional(readOnly = true)
    public byte[] generateProjectCostReportExcel(String tenantId) {
        List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId);
        String[] headers = {"Project Name", "Allocated Asset Count", "Total Allocated Cost"};

        Map<String, com.register.example.dto.ProjectCostReportResponse> projectMap = buildProjectCostMap(assets);

        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet("Project Cost Report");
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) headerRow.createCell(i).setCellValue(headers[i]);

            int rowIdx = 1;
            for (com.register.example.dto.ProjectCostReportResponse p : projectMap.values()) {
                Row row = sheet.createRow(rowIdx++);
                row.createCell(0).setCellValue(p.getProjectName());
                row.createCell(1).setCellValue(p.getAllocatedAssetCount());
                row.createCell(2).setCellValue(String.format("%.2f", p.getTotalAllocatedCost()));
            }
            for (int i = 0; i < headers.length; i++) sheet.autoSizeColumn(i);
            workbook.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            return createEmptyWorkbook("Project Cost Report", headers);
        }
    }

    public byte[] generateProjectCostReportExcel() {
        return generateProjectCostReportExcel(null);
    }

    @Transactional(readOnly = true)
    public byte[] generateProjectCostReportCsv(String tenantId) {
        List<AssetMaster> assets = assetMasterService.getAllAssets(tenantId);
        Map<String, com.register.example.dto.ProjectCostReportResponse> projectMap = buildProjectCostMap(assets);

        StringBuilder sb = new StringBuilder();
        sb.append("Project Name,Allocated Asset Count,Total Allocated Cost\n");
        for (com.register.example.dto.ProjectCostReportResponse p : projectMap.values()) {
            sb.append(escapeCsv(p.getProjectName())).append(",")
              .append(p.getAllocatedAssetCount()).append(",")
              .append(String.format("%.2f", p.getTotalAllocatedCost())).append("\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private Map<String, com.register.example.dto.ProjectCostReportResponse> buildProjectCostMap(List<AssetMaster> assets) {
        Map<String, com.register.example.dto.ProjectCostReportResponse> projectMap = new LinkedHashMap<>();
        for (AssetMaster asset : assets) {
            String project = null;
            if (asset.getDynamicValues() != null) {
                project = asset.getDynamicValues().get("Project Name");
                if (project == null) project = asset.getDynamicValues().get("Project");
            }
            if (project == null || project.trim().isEmpty()) continue;

            Double price = getAssetPrice(asset);
            projectMap.putIfAbsent(project, com.register.example.dto.ProjectCostReportResponse.builder()
                    .projectName(project)
                    .allocatedAssetCount(0)
                    .totalAllocatedCost(0.0)
                    .build());
            com.register.example.dto.ProjectCostReportResponse p = projectMap.get(project);
            p.setAllocatedAssetCount(p.getAllocatedAssetCount() + 1);
            p.setTotalAllocatedCost(p.getTotalAllocatedCost() + (price != null ? price : 0.0));
        }
        return projectMap;
    }

    // ==========================================
    // HELPER METHODS
    // ==========================================

    private Double getAssetPrice(AssetMaster asset) {
        if (asset.getPrice() != null && asset.getPrice() > 0) {
            return asset.getPrice();
        }
        if (asset.getDynamicValues() != null && asset.getDynamicValues().containsKey("Price")) {
            try {
                String pStr = asset.getDynamicValues().get("Price");
                if (pStr != null && !pStr.trim().isEmpty()) {
                    return Double.parseDouble(pStr.replaceAll("[^\\d.]", ""));
                }
            } catch (Exception ignored) {}
        }
        return 0.0;
    }

    private LocalDate getPurchaseDate(AssetMaster asset) {
        if (asset.getDynamicValues() != null) {
            String pDateStr = asset.getDynamicValues().get("Purchase Date");
            if (pDateStr != null && !pDateStr.trim().isEmpty()) {
                try {
                    return LocalDate.parse(pDateStr.trim());
                } catch (Exception ignored) {}
            }
        }
        return asset.getCreatedAt() != null ? asset.getCreatedAt().toLocalDate() : null;
    }

    private LocalDate getExpiryDate(AssetMaster asset) {
        if (asset.getDynamicValues() != null) {
            String expiryStr = asset.getDynamicValues().get("Warranty Expiry Date");
            if (expiryStr == null) expiryStr = asset.getDynamicValues().get("Warranty Expiry");
            if (expiryStr == null) expiryStr = asset.getDynamicValues().get("License Expiry Date");
            if (expiryStr == null) expiryStr = asset.getDynamicValues().get("License Expiry");
            if (expiryStr != null && !expiryStr.trim().isEmpty()) {
                try {
                    return LocalDate.parse(expiryStr.trim());
                } catch (Exception ignored) {}
            }
        }
        return null;
    }

    private String formatLocalDate(LocalDate date) {
        if (date == null) return "";
        return date.format(DATE_FORMATTER);
    }

    private String escapeCsv(String val) {
        if (val == null) return "";
        String s = val.trim();
        if (s.contains("\"") || s.contains(",") || s.contains("\n") || s.contains("\r")) {
            return "\"" + s.replace("\"", "\"\"") + "\"";
        }
        return s;
    }

    private byte[] createEmptyWorkbook(String sheetName, String[] headers) {
        try (Workbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = workbook.createSheet(sheetName);
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                headerRow.createCell(i).setCellValue(headers[i]);
            }
            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
            }
            workbook.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            return new byte[0];
        }
    }
}
