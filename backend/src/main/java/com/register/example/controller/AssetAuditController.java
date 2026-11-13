package com.register.example.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.register.example.service.AssetAuditService;

import java.util.List;
import java.util.Map;

import org.springframework.security.access.prepost.PreAuthorize;
@RestController
// @PreAuthorize("@assetSecurity.hasRole('ADMIN', 'IT_ADMIN')")
@RequestMapping("/api/assets/audit-logs")
@CrossOrigin(origins = "*")
public class AssetAuditController {

    private final AssetAuditService auditService;
    private final jakarta.servlet.http.HttpServletRequest servletRequest;
    private final com.register.example.service.EmployeeService employeeService;

    public AssetAuditController(
            AssetAuditService auditService,
            jakarta.servlet.http.HttpServletRequest servletRequest,
            com.register.example.service.EmployeeService employeeService) {
        this.auditService = auditService;
        this.servletRequest = servletRequest;
        this.employeeService = employeeService;
    }

@GetMapping
    public List<Map<String, Object>> getRecentLogs(@RequestParam(defaultValue = "5") int limit) {
        return auditService.getRecentLogs(limit);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Object> deleteAuditLog(@PathVariable Long id, @RequestParam String userId) {
        try {
            auditService.deleteAuditLog(id, userId);
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @DeleteMapping("/all")
    public ResponseEntity<Object> deleteAllAuditLogs(@RequestParam String userId) {
        try {
            auditService.deleteAllAuditLogs(userId);
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @DeleteMapping("/older-than")
    public ResponseEntity<Object> deleteAuditLogsOlderThan(@RequestParam int days, @RequestParam String userId) {
        try {
            auditService.deleteAuditLogsOlderThan(days, userId);
            return ResponseEntity.ok().build();
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}

