package com.register.example.controller;

import com.register.example.dto.*;
import com.register.example.service.AssetBulkService;
import com.register.example.service.AssetImportService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/assets/import")
@CrossOrigin(origins = "*")
public class AssetImportController {

    @Autowired
    private AssetImportService assetImportService;

    @Autowired
    private AssetBulkService assetBulkService;

    @Autowired
    private HttpServletRequest servletRequest;

    /**
     * Download import template in Excel (.xlsx) or CSV format.
     */
    @GetMapping("/template")
    public ResponseEntity<byte[]> downloadTemplate(
            @RequestParam(required = false, defaultValue = "xlsx") String format,
            @RequestParam(required = false) List<String> columns) {
        try {
            if ("csv".equalsIgnoreCase(format)) {
                byte[] csvData = assetImportService.generateCsvTemplate(columns);
                return ResponseEntity.ok()
                        .header(HttpHeaders.CONTENT_TYPE, "text/csv; charset=UTF-8")
                        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"asset_import_template.csv\"")
                        .body(csvData);
            } else {
                String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
                byte[] xlsxData = assetBulkService.generateTemplate(columns, tenantId);
                return ResponseEntity.ok()
                        .header(HttpHeaders.CONTENT_TYPE, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
                        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"asset_import_template.xlsx\"")
                        .body(xlsxData);
            }
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    /**
     * Pre-import validation endpoint: checks required fields, duplicates, formats, references.
     */
    @PostMapping("/validate")
    public ResponseEntity<ImportValidationResponseDTO> validateImport(
            @RequestBody ImportValidationRequestDTO request,
            @RequestParam(required = false) String userId) {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        ImportValidationResponseDTO response = assetImportService.validateImport(request, userId, tenantId);
        return ResponseEntity.ok(response);
    }

    /**
     * Execute import: persists valid records, handles updates, and logs history in DB.
     */
    @PostMapping("/execute")
    public ResponseEntity<ImportExecutionResponseDTO> executeImport(
            @RequestBody ImportExecutionRequestDTO request,
            @RequestParam(required = false) String userId) {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        if (userId == null || userId.isBlank()) {
            userId = servletRequest.getHeader("X-User-Id");
        }
        if (userId == null || userId.isBlank()) {
            userId = "ADMIN";
        }
        ImportExecutionResponseDTO response = assetImportService.executeImport(request, userId, tenantId);
        return ResponseEntity.ok(response);
    }

    /**
     * Get list of all import history records.
     */
    @GetMapping("/history")
    public ResponseEntity<List<AssetImportHistoryDTO>> getImportHistory() {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        List<AssetImportHistoryDTO> history = assetImportService.getHistory(tenantId);
        return ResponseEntity.ok(history);
    }

    /**
     * Get detail of a specific import history record by ID.
     */
    @GetMapping("/history/{id}")
    public ResponseEntity<AssetImportHistoryDTO> getImportHistoryDetail(@PathVariable Long id) {
        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        AssetImportHistoryDTO detail = assetImportService.getHistoryDetail(id, tenantId);
        return ResponseEntity.ok(detail);
    }
}
