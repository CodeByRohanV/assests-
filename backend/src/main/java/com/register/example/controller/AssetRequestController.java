package com.register.example.controller;

import com.register.example.entity.AssetRequest;
import com.register.example.service.AssetRequestService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/assets/requests")
@CrossOrigin(origins = "*")
public class AssetRequestController {

    @Autowired
    private AssetRequestService assetRequestService;

    @Autowired
    private com.register.example.repository.AssetRequestRepository requestRepository;

    /**
     * Get all requests across organization for IT/Admin/Asset Manager
     */
    @GetMapping
    public List<AssetRequest> getAllRequests(
            @RequestParam(required = false) String status,
            HttpServletRequest httpRequest) {
        String tenantId = (String) httpRequest.getAttribute("X-Tenant-ID");
        return assetRequestService.getAllRequests(tenantId, status);
    }

    /**
     * Get requests submitted by a specific employee
     */
    @GetMapping("/my/{employeeId}")
    public List<AssetRequest> getMyRequests(
            @PathVariable String employeeId,
            HttpServletRequest httpRequest) {
        String tenantId = (String) httpRequest.getAttribute("X-Tenant-ID");
        return assetRequestService.getMyRequests(employeeId, tenantId);
    }

    @Autowired
    private com.register.example.service.TeamSecurityHelper teamSecurityHelper;

    @Autowired
    private com.register.example.repository.EmployeeRepository employeeRepository;

    /**
     * Get requests awaiting review by a specific manager
     */
    @GetMapping("/team/{managerId}")
    public ResponseEntity<?> getTeamRequests(
            @PathVariable String managerId,
            HttpServletRequest httpRequest) {
        com.register.example.service.TeamSecurityHelper.TeamAuthContext ctx =
                teamSecurityHelper.authorizeTeamAccess(managerId, httpRequest, employeeRepository);
        if (ctx.errorResponse != null) {
            return ctx.errorResponse;
        }
        return ResponseEntity.ok(assetRequestService.getTeamRequests(ctx.targetManagerId, ctx.tenantId));
    }

    /**
     * Get single request with complete audit timeline
     */
    @GetMapping("/{id}")
    public ResponseEntity<?> getRequestDetail(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(assetRequestService.getRequestDetail(id));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }

    /**
     * Submit a new asset request (starts workflow: PENDING_MANAGER_APPROVAL)
     */
    @PostMapping
    public ResponseEntity<?> submitRequest(
            @RequestBody AssetRequest request,
            @RequestParam(defaultValue = "false") boolean isDraft,
            HttpServletRequest httpRequest) {
        try {
            String tenantId = (String) httpRequest.getAttribute("X-Tenant-ID");
            String employeeId = request.getEmployeeId();
            if (employeeId == null || employeeId.isBlank()) {
                employeeId = httpRequest.getHeader("X-User-ID");
            }
            if (employeeId == null || employeeId.isBlank()) {
                return ResponseEntity.badRequest().body(Map.of("error", "employeeId is required"));
            }

            AssetRequest result = isDraft ? 
                    assetRequestService.saveDraft(request, employeeId, tenantId) :
                    assetRequestService.submitRequest(request, employeeId, tenantId);

            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Save or update as draft
     */
    @PostMapping("/draft")
    public ResponseEntity<?> saveDraft(
            @RequestBody AssetRequest request,
            HttpServletRequest httpRequest) {
        try {
            String tenantId = (String) httpRequest.getAttribute("X-Tenant-ID");
            String employeeId = request.getEmployeeId() != null ? request.getEmployeeId() : httpRequest.getHeader("X-User-ID");
            return ResponseEntity.ok(assetRequestService.saveDraft(request, employeeId, tenantId));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Requester cancels their pending request
     */
    @PutMapping("/{id}/cancel")
    public ResponseEntity<?> cancelRequest(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            HttpServletRequest httpRequest) {
        try {
            String actorId = body != null && body.containsKey("actorId") ? body.get("actorId") : httpRequest.getHeader("X-User-ID");
            String reason = body != null ? body.get("reason") : "Cancelled by requester";
            return ResponseEntity.ok(assetRequestService.cancelRequest(id, actorId, reason));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Manager approves or rejects the request
     */
    @PutMapping("/{id}/manager-review")
    public ResponseEntity<?> managerReview(
            @PathVariable Long id,
            @RequestBody Map<String, Object> payload) {
        try {
            String managerId = (String) payload.get("managerId");
            boolean approved = Boolean.TRUE.equals(payload.get("approved")) || 
                              "APPROVE".equalsIgnoreCase(String.valueOf(payload.get("action")));
            String comments = (String) payload.get("comments");
            String rejectionReason = (String) payload.get("rejectionReason");

            AssetRequest result = assetRequestService.managerReview(id, managerId, approved, comments, rejectionReason);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * IT/Admin review action
     */
    @PutMapping("/{id}/it-review")
    public ResponseEntity<?> itAdminReview(
            @PathVariable Long id,
            @RequestBody Map<String, String> payload) {
        try {
            String adminId = payload.get("adminId");
            String decision = payload.get("decision"); // APPROVE, REJECT, AWAITING_PROCUREMENT
            String notes = payload.get("notes");
            return ResponseEntity.ok(assetRequestService.itAdminReview(id, adminId, decision, notes));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Atomically reserve stock equipment for an approved request
     */
    @PutMapping("/{id}/reserve")
    public ResponseEntity<?> reserveAsset(
            @PathVariable Long id,
            @RequestBody Map<String, Object> payload) {
        try {
            Long assetId = Long.valueOf(String.valueOf(payload.get("assetId")));
            String adminId = (String) payload.get("adminId");
            String targetDateStr = (String) payload.get("fulfillmentTargetDate");
            LocalDate targetDate = targetDateStr != null && !targetDateStr.isBlank() ? LocalDate.parse(targetDateStr) : LocalDate.now().plusDays(3);
            String notes = (String) payload.get("notes");

            AssetRequest result = assetRequestService.reserveAsset(id, assetId, adminId, targetDate, notes);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Release a reservation
     */
    @PutMapping("/{id}/release-reservation")
    public ResponseEntity<?> releaseReservation(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> payload) {
        try {
            String adminId = payload != null ? payload.get("adminId") : "ADMIN";
            String reason = payload != null ? payload.get("reason") : "Released by IT Admin";
            return ResponseEntity.ok(assetRequestService.releaseReservation(id, adminId, reason));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Complete physical asset handover / allocation
     */
    @PutMapping("/{id}/allocate")
    public ResponseEntity<?> allocateAsset(
            @PathVariable Long id,
            @RequestBody Map<String, Object> payload) {
        try {
            Long assetId = payload.get("assetId") != null ? Long.valueOf(String.valueOf(payload.get("assetId"))) : null;
            String conditionAtIssue = (String) payload.get("conditionAtIssue");
            String accessories = (String) payload.get("accessories");
            String returnDateStr = (String) payload.get("expectedReturnDate");
            LocalDate returnDate = returnDateStr != null && !returnDateStr.isBlank() ? LocalDate.parse(returnDateStr) : null;
            String deliveryDetails = (String) payload.get("deliveryDetails");
            String adminId = (String) payload.get("adminId");

            AssetRequest result = assetRequestService.allocateAsset(id, assetId, conditionAtIssue, accessories, returnDate, deliveryDetails, adminId);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    /**
     * Employee confirms receipt in My Assets
     */
    @PutMapping("/{id}/acknowledge")
    public ResponseEntity<?> acknowledgeReceipt(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> payload,
            @RequestParam(required = false) String employeeId) {
        try {
            String empId = payload != null && payload.containsKey("employeeId") ? payload.get("employeeId") : employeeId;
            String notes = payload != null ? payload.get("notes") : "Receipt confirmed";
            return ResponseEntity.ok(assetRequestService.acknowledgeReceipt(id, empId, notes));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    // --- Backward Compatibility Handlers ---

    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> payload) {
        return requestRepository.findById(id).map(request -> {
            request.setStatus(payload.get("status"));
            if (payload.containsKey("adminNotes")) {
                request.setAdminNotes(payload.get("adminNotes"));
            }
            return ResponseEntity.ok(requestRepository.save(request));
        }).orElse(ResponseEntity.notFound().build());
    }

    @PutMapping("/{id}/approve")
    public ResponseEntity<?> approveRequestLegacy(@PathVariable Long id, @RequestParam String managerId) {
        try {
            return ResponseEntity.ok(assetRequestService.managerReview(id, managerId, true, "Approved via legacy endpoint", null));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PutMapping("/{id}/reject")
    public ResponseEntity<?> rejectRequestLegacy(@PathVariable Long id, @RequestParam String managerId, @RequestParam(defaultValue = "Rejected by manager") String reason) {
        try {
            return ResponseEntity.ok(assetRequestService.managerReview(id, managerId, false, null, reason));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PutMapping("/{id}/fulfill")
    public ResponseEntity<?> fulfillRequestLegacy(@PathVariable Long id, @RequestParam Long assetId, @RequestParam String adminId) {
        try {
            return ResponseEntity.ok(assetRequestService.allocateAsset(id, assetId, "GOOD", "None", null, "Fulfilled", adminId));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteRequest(@PathVariable Long id) {
        if (!requestRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        requestRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Request deleted successfully"));
    }
}
