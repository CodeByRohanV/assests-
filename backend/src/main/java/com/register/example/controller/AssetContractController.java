package com.register.example.controller;

import com.register.example.entity.AssetContract;
import com.register.example.entity.AssetContractAssignment;
import com.register.example.repository.AssetContractRepository;
import com.register.example.repository.AssetContractAssignmentRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping("/api/asset-contracts")
@CrossOrigin(origins = "*")
public class AssetContractController {

    @Autowired
    private AssetContractRepository contractRepository;

    @Autowired
    private AssetContractAssignmentRepository assignmentRepository;

    @GetMapping
    public List<AssetContract> getAllContracts(jakarta.servlet.http.HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId == null || tenantId.isBlank()) {
            return java.util.Collections.emptyList();
        }
        return contractRepository.findByTenantId(tenantId);
    }

    @Autowired
    private com.register.example.repository.AssetVendorRepository vendorRepository;

    @Autowired
    private com.register.example.repository.AssetPurchaseOrderRepository poRepository;

    @PostMapping
    public AssetContract createContract(@RequestBody AssetContract contract, jakarta.servlet.http.HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        contract.setTenantId(tenantId);
        if (contract.getVendor() != null && contract.getVendor().getId() != null) {
            vendorRepository.findById(contract.getVendor().getId())
                    .filter(v -> tenantId != null && tenantId.equalsIgnoreCase(v.getTenantId()))
                    .ifPresent(contract::setVendor);
        }
        if (contract.getPurchaseOrder() != null && contract.getPurchaseOrder().getId() != null) {
            poRepository.findById(contract.getPurchaseOrder().getId())
                    .filter(p -> tenantId != null && tenantId.equalsIgnoreCase(p.getTenantId()))
                    .ifPresent(contract::setPurchaseOrder);
        }
        return contractRepository.save(contract);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteContract(@PathVariable Long id, jakarta.servlet.http.HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId == null || tenantId.isBlank()) {
            return ResponseEntity.notFound().build();
        }
        return contractRepository.findById(id)
                .filter(c -> tenantId.equalsIgnoreCase(c.getTenantId()))
                .map(contract -> {
            contractRepository.delete(contract);
            return ResponseEntity.ok().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }

    // --- Assignment Endpoints ---

    @GetMapping("/assignments/asset/{assetId}")
    public List<AssetContractAssignment> getAssignmentsByAsset(@PathVariable Long assetId) {
        return assignmentRepository.findByAssetId(assetId);
    }

    // --- Lifecycle & Renewal ---

    @PostMapping("/{id}/renew")
    public ResponseEntity<?> renewContract(@PathVariable Long id, @RequestBody AssetContract renewalDetails, jakarta.servlet.http.HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId == null || tenantId.isBlank()) {
            return ResponseEntity.notFound().build();
        }
        Optional<AssetContract> optContract = contractRepository.findById(id)
                .filter(c -> tenantId.equalsIgnoreCase(c.getTenantId()));
        if (optContract.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        AssetContract oldContract = optContract.get();
        oldContract.setStatus("RENEWED");
        contractRepository.save(oldContract);

        // Create new contract record
        AssetContract newContract = new AssetContract();
        newContract.setContractNumber(renewalDetails.getContractNumber());
        newContract.setContractName(renewalDetails.getContractName());
        newContract.setContractType(oldContract.getContractType());
        newContract.setVendor(oldContract.getVendor());
        newContract.setPurchaseOrder(oldContract.getPurchaseOrder());
        newContract.setStartDate(renewalDetails.getStartDate());
        newContract.setEndDate(renewalDetails.getEndDate());
        newContract.setCost(renewalDetails.getCost());
        newContract.setNotes(renewalDetails.getNotes());
        newContract.setStatus("ACTIVE");
        newContract.setTenantId(tenantId);

        AssetContract savedContract = contractRepository.save(newContract);
        return ResponseEntity.ok(savedContract);
    }

    // --- KPIs ---
    @GetMapping("/kpis")
    public ResponseEntity<java.util.Map<String, Object>> getContractKPIs(jakarta.servlet.http.HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        java.util.Map<String, Object> kpis = new java.util.HashMap<>();
        
        List<AssetContract> allContracts = (tenantId != null && !tenantId.isBlank())
                ? contractRepository.findByTenantId(tenantId)
                : java.util.Collections.emptyList();
        
        long activeContracts = allContracts.stream().filter(c -> "ACTIVE".equals(c.getStatus())).count();
        long activeWarranties = allContracts.stream().filter(c -> "ACTIVE".equals(c.getStatus()) && ("WARRANTY".equals(c.getContractType()) || "AMC".equals(c.getContractType()))).count();
        
        java.time.LocalDate thirtyDaysFromNow = java.time.LocalDate.now().plusDays(30);
        long expiringContracts = allContracts.stream().filter(c -> "ACTIVE".equals(c.getStatus()) && c.getEndDate() != null && c.getEndDate().isBefore(thirtyDaysFromNow)).count();
        
        kpis.put("activeContracts", activeContracts);
        kpis.put("activeWarranties", activeWarranties);
        kpis.put("expiringContracts", expiringContracts);
        
        return ResponseEntity.ok(kpis);
    }
}
