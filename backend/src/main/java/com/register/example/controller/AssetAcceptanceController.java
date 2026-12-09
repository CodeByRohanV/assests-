package com.register.example.controller;

import com.register.example.entity.AssetAcceptanceRecord;
import com.register.example.service.AssetAcceptanceService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/assets/acceptance-records")
@CrossOrigin(origins = "*")
public class AssetAcceptanceController {

    private final AssetAcceptanceService acceptanceService;

    public AssetAcceptanceController(AssetAcceptanceService acceptanceService) {
        this.acceptanceService = acceptanceService;
    }

    @GetMapping
    public ResponseEntity<?> listAcceptanceRecords(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            HttpServletRequest request) {
        try {
            Page<AssetAcceptanceRecord> records = acceptanceService.listAcceptanceRecordsForAdmin(page, size, request);
            return ResponseEntity.ok(records);
        } catch (ResponseStatusException e) {
            return ResponseEntity.status(e.getStatusCode())
                    .body(Map.of("message", e.getReason() != null ? e.getReason() : "Access denied"));
        }
    }
}
