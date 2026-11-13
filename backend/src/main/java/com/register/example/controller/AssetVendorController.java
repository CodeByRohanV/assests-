package com.register.example.controller;

import com.register.example.entity.AssetVendor;
import com.register.example.repository.AssetVendorRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;

@RestController
@RequestMapping("/api/asset-vendors")
@CrossOrigin(origins = "*")
public class AssetVendorController {

    @Autowired
    private AssetVendorRepository vendorRepository;

    @GetMapping
    public List<AssetVendor> getAllVendors(HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId != null && !tenantId.trim().isEmpty()) {
            List<AssetVendor> list = vendorRepository.findByTenantId(tenantId);
            if (!list.isEmpty() || "scaloz".equalsIgnoreCase(tenantId)) {
                return list;
            }
            return vendorRepository.findByTenantId("scaloz");
        }
        return vendorRepository.findAll();
    }

    @PostMapping
    public ResponseEntity<?> createVendor(@RequestBody AssetVendor vendor, HttpServletRequest request) {
        String name = vendor.getVendorName();
        if (name != null && !name.trim().isEmpty() && !name.matches("^[a-zA-Z\\s]+$")) {
            return ResponseEntity.badRequest().body("Vendor Name can only contain letters and spaces.");
        }

        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        
        if (tenantId != null && !tenantId.trim().isEmpty()) {
            if (vendorRepository.existsByVendorNameIgnoreCaseAndTenantId(name, tenantId)) {
                return ResponseEntity.badRequest().body("Vendor with this name already exists.");
            }
            vendor.setTenantId(tenantId);
        } else {
            if (vendorRepository.existsByVendorNameIgnoreCase(name)) {
                return ResponseEntity.badRequest().body("Vendor with this name already exists.");
            }
        }

        if (vendor.getVendorId() == null || vendor.getVendorId().trim().isEmpty()) {
            vendor.setVendorId("VND-" + System.currentTimeMillis());
        }
        return ResponseEntity.ok(vendorRepository.save(vendor));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateVendor(@PathVariable Long id, @RequestBody AssetVendor vendorDetails, HttpServletRequest request) {
        String name = vendorDetails.getVendorName();
        if (name != null && !name.trim().isEmpty() && !name.matches("^[a-zA-Z\\s]+$")) {
            return ResponseEntity.badRequest().body("Vendor Name can only contain letters and spaces.");
        }
        
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        
        return vendorRepository.findById(id).map(vendor -> {
            if (!vendor.getVendorName().equalsIgnoreCase(name)) {
                if (tenantId != null && !tenantId.trim().isEmpty()) {
                    if (vendorRepository.existsByVendorNameIgnoreCaseAndTenantId(name, tenantId)) {
                        return ResponseEntity.badRequest().body("Vendor with this name already exists.");
                    }
                } else {
                    if (vendorRepository.existsByVendorNameIgnoreCase(name)) {
                        return ResponseEntity.badRequest().body("Vendor with this name already exists.");
                    }
                }
            }
            
            vendor.setVendorName(vendorDetails.getVendorName());
            vendor.setContactPerson(vendorDetails.getContactPerson());
            vendor.setEmail(vendorDetails.getEmail());
            vendor.setPhone(vendorDetails.getPhone());
            vendor.setTaxId(vendorDetails.getTaxId());
            vendor.setStatus(vendorDetails.getStatus());
            vendor.setAddress(vendorDetails.getAddress());
            vendor.setNotes(vendorDetails.getNotes());
            return ResponseEntity.ok(vendorRepository.save(vendor));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteVendor(@PathVariable Long id) {
        return vendorRepository.findById(id).map(vendor -> {
            vendorRepository.delete(vendor);
            return ResponseEntity.ok().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
