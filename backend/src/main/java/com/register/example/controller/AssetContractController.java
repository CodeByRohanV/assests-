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
    public List<AssetContract> getAllContracts() {
        return contractRepository.findAll();
    }

    @Autowired
    private com.register.example.repository.AssetVendorRepository vendorRepository;

    @Autowired
    private com.register.example.repository.AssetPurchaseOrderRepository poRepository;

    @PostMapping
    public AssetContract createContract(@RequestBody AssetContract contract) {
        if (contract.getVendor() != null && contract.getVendor().getId() != null) {
            vendorRepository.findById(contract.getVendor().getId()).ifPresent(contract::setVendor);
        }
        if (contract.getPurchaseOrder() != null && contract.getPurchaseOrder().getId() != null) {
            poRepository.findById(contract.getPurchaseOrder().getId()).ifPresent(contract::setPurchaseOrder);
        }
        return contractRepository.save(contract);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteContract(@PathVariable Long id) {
        return contractRepository.findById(id).map(contract -> {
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
    public ResponseEntity<?> renewContract(@PathVariable Long id, @RequestBody AssetContract renewalDetails) {
        Optional<AssetContract> optContract = contractRepository.findById(id);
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

        AssetContract savedContract = contractRepository.save(newContract);
        return ResponseEntity.ok(savedContract);
    }

    // --- KPIs ---
    @GetMapping("/kpis")
    public ResponseEntity<java.util.Map<String, Object>> getContractKPIs() {
        java.util.Map<String, Object> kpis = new java.util.HashMap<>();
        
        List<AssetContract> allContracts = contractRepository.findAll();
        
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
