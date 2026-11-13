package com.register.example.controller;

import com.register.example.dto.InventoryReportRequest;
import com.register.example.dto.InventoryReportResponse;
import com.register.example.service.ReportService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/reports")
@CrossOrigin(origins = "*")
public class ReportController {

    @Autowired
    private ReportService reportService;

    @Autowired
    private jakarta.servlet.http.HttpServletRequest servletRequest;

    private String getTenantId() {
        return (String) servletRequest.getAttribute("X-Tenant-ID");
    }

    @PostMapping("/inventory")
    public ResponseEntity<List<InventoryReportResponse>> getInventoryReport(@RequestBody InventoryReportRequest request) {
        List<InventoryReportResponse> report = reportService.getInventoryReport(request, getTenantId());
        return ResponseEntity.ok(report);
    }
    
    @GetMapping("/issues/export")
    public ResponseEntity<byte[]> exportIssuesReport(@RequestParam(defaultValue = "xlsx") String format) {
        boolean isCsv = "csv".equalsIgnoreCase(format);
        byte[] data = isCsv ? reportService.generateIssuesReportCsv(getTenantId()) : reportService.generateIssuesReportExcel(getTenantId());
        String filename = isCsv ? "missing_assets_report.csv" : "missing_assets_report.xlsx";
        String contentType = isCsv ? "text/csv; charset=UTF-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType(contentType))
                .body(data);
    }

    @GetMapping("/allocations/export")
    public ResponseEntity<byte[]> exportAllocationHistoryReport(@RequestParam(defaultValue = "xlsx") String format) {
        boolean isCsv = "csv".equalsIgnoreCase(format);
        byte[] data = isCsv ? reportService.generateAllocationHistoryReportCsv(getTenantId()) : reportService.generateAllocationHistoryReportExcel(getTenantId());
        String filename = isCsv ? "allocation_history.csv" : "allocation_history.xlsx";
        String contentType = isCsv ? "text/csv; charset=UTF-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType(contentType))
                .body(data);
    }

    @GetMapping("/depreciation/export")
    public ResponseEntity<byte[]> exportDepreciationReport(@RequestParam(defaultValue = "xlsx") String format) {
        boolean isCsv = "csv".equalsIgnoreCase(format);
        byte[] data = isCsv ? reportService.generateDepreciationReportCsv(getTenantId()) : reportService.generateDepreciationReportExcel(getTenantId());
        String filename = isCsv ? "depreciation_valuation_report.csv" : "depreciation_valuation_report.xlsx";
        String contentType = isCsv ? "text/csv; charset=UTF-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType(contentType))
                .body(data);
    }

    @GetMapping("/vendor-spend/export")
    public ResponseEntity<byte[]> exportVendorSpendReport(@RequestParam(defaultValue = "xlsx") String format) {
        boolean isCsv = "csv".equalsIgnoreCase(format);
        byte[] data = isCsv ? reportService.generateVendorSpendReportCsv(getTenantId()) : reportService.generateVendorSpendReportExcel(getTenantId());
        String filename = isCsv ? "vendor_spend_report.csv" : "vendor_spend_report.xlsx";
        String contentType = isCsv ? "text/csv; charset=UTF-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType(contentType))
                .body(data);
    }

    @GetMapping("/compliance/export")
    public ResponseEntity<byte[]> exportComplianceReport(@RequestParam(defaultValue = "xlsx") String format) {
        boolean isCsv = "csv".equalsIgnoreCase(format);
        byte[] data = isCsv ? reportService.generateComplianceReportCsv(getTenantId()) : reportService.generateComplianceReportExcel(getTenantId());
        String filename = isCsv ? "compliance_audit_report.csv" : "compliance_audit_report.xlsx";
        String contentType = isCsv ? "text/csv; charset=UTF-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType(contentType))
                .body(data);
    }

    @GetMapping("/project-cost/export")
    public ResponseEntity<byte[]> exportProjectCostReport(@RequestParam(defaultValue = "xlsx") String format) {
        boolean isCsv = "csv".equalsIgnoreCase(format);
        byte[] data = isCsv ? reportService.generateProjectCostReportCsv(getTenantId()) : reportService.generateProjectCostReportExcel(getTenantId());
        String filename = isCsv ? "project_cost_allocation.csv" : "project_cost_allocation.xlsx";
        String contentType = isCsv ? "text/csv; charset=UTF-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType(contentType))
                .body(data);
    }
}
