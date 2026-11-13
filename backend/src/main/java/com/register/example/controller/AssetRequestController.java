package com.register.example.controller;

import com.register.example.entity.AssetRequest;
import com.register.example.repository.AssetRequestRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/assets/requests")
@CrossOrigin(origins = "*")
public class AssetRequestController {

    @Autowired
    private AssetRequestRepository requestRepository;

    @GetMapping
    public List<AssetRequest> getAllRequests(jakarta.servlet.http.HttpServletRequest httpRequest) {
        String tenantId = (String) httpRequest.getAttribute("X-Tenant-ID");
        if (tenantId != null && !tenantId.isBlank()) {
            List<AssetRequest> list = requestRepository.findAllByTenantId(tenantId);
            if (!list.isEmpty() || "scaloz".equalsIgnoreCase(tenantId)) {
                return list;
            }
            return requestRepository.findAllByTenantId("scaloz");
        }
        return requestRepository.findAll();
    }

    @GetMapping("/my/{employeeId}")
    public List<AssetRequest> getMyRequests(@PathVariable String employeeId) {
        return requestRepository.findByEmployeeId(employeeId);
    }

    @PostMapping
    public AssetRequest createRequest(@RequestBody AssetRequest request, jakarta.servlet.http.HttpServletRequest httpRequest) {
        String tenantId = (String) httpRequest.getAttribute("X-Tenant-ID");
        if (tenantId != null && !tenantId.isBlank()) {
            request.setTenantId(tenantId);
        }
        return requestRepository.save(request);
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<AssetRequest> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> payload) {
        return requestRepository.findById(id).map(request -> {
            request.setStatus(payload.get("status"));
            if (payload.containsKey("adminNotes")) {
                request.setAdminNotes(payload.get("adminNotes"));
            }
            return ResponseEntity.ok(requestRepository.save(request));
        }).orElse(ResponseEntity.notFound().build());
    }

    @Autowired
    private com.register.example.repository.EmployeeRepository employeeRepository;

    @Autowired
    private com.register.example.service.AssetAllocationService allocationService;

    @Autowired
    private com.register.example.repository.AssetMasterRepository assetMasterRepository;

    @GetMapping("/team/{managerId}")
    public List<AssetRequest> getTeamRequests(@PathVariable String managerId, jakarta.servlet.http.HttpServletRequest httpRequest) {
        String tenantId = (String) httpRequest.getAttribute("X-Tenant-ID");
        java.util.Set<String> mgrAliases = new java.util.LinkedHashSet<>();
        if (managerId != null && !managerId.isBlank()) {
            String mId = managerId.trim();
            mgrAliases.add(mId);
            mgrAliases.add(mId.toLowerCase());
            if (mId.contains("_")) {
                String s = mId.substring(mId.lastIndexOf("_") + 1);
                mgrAliases.add(s);
                mgrAliases.add(s.toLowerCase());
            }
            if (mId.contains("-")) {
                String s = mId.substring(mId.lastIndexOf("-") + 1);
                mgrAliases.add(s);
                mgrAliases.add(s.toLowerCase());
            }
            if (tenantId != null && !tenantId.isBlank()) {
                mgrAliases.add(tenantId + "_" + mId);
                mgrAliases.add(tenantId + "-" + mId);
                if (mId.contains("_")) {
                    String s = mId.substring(mId.lastIndexOf("_") + 1);
                    mgrAliases.add(tenantId + "_" + s);
                }
            }
        }

        List<com.register.example.entity.Employee> teamMembers = employeeRepository.findByAssignedManagerIdIn(mgrAliases);
        java.util.Set<String> teamIds = new java.util.LinkedHashSet<>();
        if (teamMembers != null) {
            for (com.register.example.entity.Employee e : teamMembers) {
                if (e.getEmployeeId() != null) teamIds.add(e.getEmployeeId());
            }
        }
        

        if (teamIds.isEmpty()) return java.util.Collections.emptyList();
        
        List<String> teamIdList = new java.util.ArrayList<>(teamIds);
        if (tenantId != null && !tenantId.isBlank()) {
            return requestRepository.findByEmployeeIdInAndTenantId(teamIdList, tenantId);
        }
        return requestRepository.findByEmployeeIdIn(teamIdList);
    }

    @PutMapping("/{id}/approve")
    public ResponseEntity<?> approveRequest(@PathVariable Long id, @RequestParam String managerId) {
        return handleManagerAction(id, managerId, "APPROVED");
    }

    @PutMapping("/{id}/reject")
    public ResponseEntity<?> rejectRequest(@PathVariable Long id, @RequestParam String managerId) {
        return handleManagerAction(id, managerId, "REJECTED");
    }

    @PutMapping("/{id}/acknowledge")
    public ResponseEntity<?> acknowledgeRequest(@PathVariable Long id, @RequestParam String managerId) {
        return handleManagerAction(id, managerId, "ACKNOWLEDGED"); // Or just leave PENDING but log it
    }

    @PutMapping("/{id}/fulfill")
    public ResponseEntity<?> fulfillRequest(@PathVariable Long id, @RequestParam Long assetId, @RequestParam String adminId) {
        java.util.Optional<AssetRequest> optRequest = requestRepository.findById(id);
        if (optRequest.isEmpty()) return ResponseEntity.notFound().build();
        
        AssetRequest req = optRequest.get();
        if (!"APPROVED".equals(req.getStatus())) {
            return ResponseEntity.badRequest().body("Request must be APPROVED before it can be fulfilled.");
        }

        com.register.example.entity.AssetMaster asset = assetMasterRepository.findById(assetId).orElse(null);
        com.register.example.entity.Employee employee = employeeRepository.findByEmployeeId(req.getEmployeeId()).orElse(null);
        
        if (asset == null || employee == null) {
            return ResponseEntity.badRequest().body("Asset or Employee not found.");
        }

        com.register.example.entity.AssetAllocation allocation = new com.register.example.entity.AssetAllocation();
        allocation.setAsset(asset);
        allocation.setEmployee(employee);
        
        // Allocate the asset
        try {
            allocationService.allocateAsset(allocation, null, adminId);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }

        req.setLinkedAssetId(assetId);
        req.setStatus("FULFILLED");
        requestRepository.save(req);

        return ResponseEntity.ok(req);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteRequest(@PathVariable Long id) {
        if (!requestRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        requestRepository.deleteById(id);
        return ResponseEntity.ok(java.util.Map.of("message", "Request deleted successfully"));
    }

    private ResponseEntity<?> handleManagerAction(Long id, String managerId, String newStatus) {
        java.util.Optional<AssetRequest> optRequest = requestRepository.findById(id);
        if (optRequest.isEmpty()) return ResponseEntity.notFound().build();
        
        AssetRequest req = optRequest.get();
        // Verify manager
        com.register.example.entity.Employee requester = employeeRepository.findByEmployeeId(req.getEmployeeId()).orElse(null);
        if (requester == null || !managerId.equals(requester.getAssignedManagerId())) {
            return ResponseEntity.status(403).body("Not authorized to approve this request.");
        }
        
        req.setStatus(newStatus);
        requestRepository.save(req);
        return ResponseEntity.ok(req);
    }
}
