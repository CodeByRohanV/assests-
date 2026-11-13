package com.register.example.controller;

import com.register.example.entity.AssetTransfer;
import com.register.example.service.AssetTransferService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/assets/transfers")
@CrossOrigin(origins = "*")
public class AssetTransferController {

    private final AssetTransferService transferService;

    public AssetTransferController(AssetTransferService transferService) {
        this.transferService = transferService;
    }

    @PostMapping
    public ResponseEntity<?> initiateTransfer(@RequestBody Map<String, String> payload) {
        try {
            Long assetId = Long.valueOf(payload.get("assetId"));
            String fromEmployeeId = payload.get("fromEmployeeId");
            String toEmployeeId = payload.get("toEmployeeId");
            String notes = payload.get("notes");

            AssetTransfer transfer = transferService.initiateTransfer(assetId, fromEmployeeId, toEmployeeId, notes);
            return ResponseEntity.ok(transfer);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PutMapping("/{id}/complete")
    public ResponseEntity<?> completeTransfer(@PathVariable Long id) {
        try {
            AssetTransfer transfer = transferService.completeTransfer(id);
            return ResponseEntity.ok(transfer);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping
    public ResponseEntity<List<AssetTransfer>> getAllTransfers() {
        return ResponseEntity.ok(transferService.getAllTransfers());
    }
}
