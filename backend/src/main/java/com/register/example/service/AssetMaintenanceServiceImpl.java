package com.register.example.service;

import com.register.example.dto.*;
import com.register.example.entity.*;
import com.register.example.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Collectors;

@Service
@Transactional
public class AssetMaintenanceServiceImpl implements AssetMaintenanceService {

    @Autowired
    private AssetMaintenanceRepository maintenanceRepository;

    @Autowired
    private AssetMasterRepository assetRepository;

    @Autowired
    private WorkOrderChecklistItemRepository checklistRepository;

    @Autowired
    private WorkOrderPartRepository partRepository;

    @Autowired
    private WorkOrderHistoryRepository historyRepository;

    @Autowired
    private AssetWarrantyClaimRepository warrantyClaimRepository;

    @Autowired
    private AssetContractAssignmentRepository assignmentRepository;

    @Autowired
    private AssetStateMachineService stateMachineService;

    @Autowired
    private AssetAuditService auditService;

    private static final AtomicLong SEQUENCE = new AtomicLong(System.currentTimeMillis() % 10000);

    private synchronized String generateWorkOrderNumber() {
        int year = LocalDate.now().getYear();
        long seq = SEQUENCE.incrementAndGet();
        return String.format("WO-%d-%04d", year, seq);
    }

    private void captureAssetSnapshot(AssetMaintenance wo, AssetMaster asset) {
        if (asset == null) return;
        String tag = asset.getAssetTag();
        if (tag == null || tag.isBlank()) {
            if (asset.getDynamicValues() != null && asset.getDynamicValues().containsKey("Asset Tag")) {
                tag = asset.getDynamicValues().get("Asset Tag");
            } else {
                tag = asset.getAssetId();
            }
        }
        wo.setAssetTagSnapshot(tag);

        StringBuilder nameBuilder = new StringBuilder();
        if (asset.getDynamicValues() != null) {
            String brand = asset.getDynamicValues().get("Brand");
            String model = asset.getDynamicValues().get("Model");
            if (brand != null && !brand.isBlank()) nameBuilder.append(brand).append(" ");
            if (model != null && !model.isBlank()) nameBuilder.append(model).append(" ");
        }
        if (nameBuilder.length() == 0) {
            if (asset.getSubCategory() != null) {
                nameBuilder.append(asset.getSubCategory().getName());
            } else if (asset.getCategory() != null) {
                nameBuilder.append(asset.getCategory().getName());
            } else {
                nameBuilder.append("Asset #").append(asset.getId());
            }
        }
        wo.setAssetNameSnapshot(nameBuilder.toString().trim());

        String loc = "N/A";
        if (asset.getDynamicValues() != null) {
            if (asset.getDynamicValues().containsKey("location")) {
                loc = asset.getDynamicValues().get("location");
            } else if (asset.getDynamicValues().containsKey("Location")) {
                loc = asset.getDynamicValues().get("Location");
            }
        }
        wo.setAssetLocationSnapshot(loc);
    }

    private void recordHistory(AssetMaintenance wo, String fromStatus, String toStatus, String action, String performedBy, String comments) {
        WorkOrderHistory history = new WorkOrderHistory();
        history.setFromStatus(fromStatus);
        history.setToStatus(toStatus);
        history.setAction(action);
        history.setPerformedBy(performedBy != null && !performedBy.isBlank() ? performedBy : "SYSTEM");
        history.setComments(comments);
        history.setTimestamp(LocalDateTime.now());
        wo.getHistory().add(history);
        maintenanceRepository.save(wo);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssetMaintenance> getAllWorkOrders(String tenantId, String status, String type, String priority, String search) {
        List<AssetMaintenance> list;
        if (tenantId != null && !tenantId.isBlank()) {
            list = maintenanceRepository.findByTenantIdOrderByIdDesc(tenantId);
            if (list.isEmpty() && !"scaloz".equalsIgnoreCase(tenantId)) {
                list = maintenanceRepository.findByTenantIdOrderByIdDesc("scaloz");
            }
        } else {
            list = maintenanceRepository.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "id"));
        }

        return list.stream().filter(wo -> {
            if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
                if (!status.equalsIgnoreCase(wo.getStatus())) return false;
            }
            if (type != null && !type.isBlank() && !"ALL".equalsIgnoreCase(type)) {
                String woType = wo.getType() != null ? wo.getType().name() : wo.getMaintenanceType();
                if (!type.equalsIgnoreCase(woType)) return false;
            }
            if (priority != null && !priority.isBlank() && !"ALL".equalsIgnoreCase(priority)) {
                if (wo.getPriority() == null || !priority.equalsIgnoreCase(wo.getPriority().name())) return false;
            }
            if (search != null && !search.isBlank()) {
                String s = search.toLowerCase();
                boolean matches = (wo.getMaintenanceId() != null && wo.getMaintenanceId().toLowerCase().contains(s)) ||
                                  (wo.getTitle() != null && wo.getTitle().toLowerCase().contains(s)) ||
                                  (wo.getAssetTagSnapshot() != null && wo.getAssetTagSnapshot().toLowerCase().contains(s)) ||
                                  (wo.getAssetNameSnapshot() != null && wo.getAssetNameSnapshot().toLowerCase().contains(s)) ||
                                  (wo.getVendor() != null && wo.getVendor().toLowerCase().contains(s)) ||
                                  (wo.getAssignedTechnicianName() != null && wo.getAssignedTechnicianName().toLowerCase().contains(s)) ||
                                  (wo.getPerformedBy() != null && wo.getPerformedBy().toLowerCase().contains(s));
                if (!matches) return false;
            }
            return true;
        }).collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public AssetMaintenance getWorkOrderById(Long id) {
        AssetMaintenance wo = maintenanceRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Work order not found with ID: " + id));
        // Force lazy collections initialization within transaction
        wo.getChecklistItems().size();
        wo.getParts().size();
        wo.getHistory().size();
        return wo;
    }

    @Override
    public AssetMaintenance createWorkOrder(WorkOrderRequestDTO dto, String tenantId, String userId) {
        if (dto.getAssetId() == null) {
            throw new IllegalArgumentException("Asset ID is mandatory for Work Order creation.");
        }

        AssetMaster asset = assetRepository.findById(dto.getAssetId())
                .orElseThrow(() -> new IllegalArgumentException("Asset not found with ID: " + dto.getAssetId()));

        // Check if asset already has active maintenance
        List<AssetMaintenance> activeRecords = maintenanceRepository.findByAssetIdAndStatusIn(
                dto.getAssetId(), Arrays.asList("SCHEDULED", "IN_PROGRESS", "UNDER_REVIEW")
        );
        if (!activeRecords.isEmpty()) {
            throw new IllegalStateException("Asset already has an active work order in progress/scheduled.");
        }

        AssetMaintenance wo = new AssetMaintenance();
        wo.setMaintenanceId(dto.getMaintenanceId() != null && !dto.getMaintenanceId().isBlank() ? dto.getMaintenanceId() : generateWorkOrderNumber());
        wo.setAsset(asset);
        wo.setAssetId(asset.getId());
        captureAssetSnapshot(wo, asset);

        wo.setTitle(dto.getTitle() != null && !dto.getTitle().isBlank() ? dto.getTitle() : "Maintenance for " + wo.getAssetNameSnapshot());
        wo.setDescription(dto.getDescription());
        wo.setType(dto.getType() != null ? dto.getType() : MaintenanceType.CORRECTIVE);
        wo.setMaintenanceType(wo.getType().name());
        wo.setPriority(dto.getPriority() != null ? dto.getPriority() : WorkOrderPriority.MEDIUM);

        wo.setReportedDate(dto.getReportedDate() != null ? dto.getReportedDate() : LocalDate.now());
        wo.setScheduledDate(dto.getScheduledDate() != null ? dto.getScheduledDate() : LocalDate.now());
        wo.setDueDate(dto.getDueDate() != null ? dto.getDueDate() : wo.getScheduledDate().plusDays(2));

        String initialStatusStr = dto.getStatus() != null && !dto.getStatus().isBlank() ? dto.getStatus().toUpperCase() : "DRAFT";
        wo.setStatus(initialStatusStr);

        wo.setEstimatedCost(dto.getEstimatedCost() != null ? dto.getEstimatedCost() : (dto.getCost() != null ? dto.getCost() : 0.0));
        wo.setCost(wo.getEstimatedCost());
        wo.setEstimatedDurationHours(dto.getEstimatedDurationHours() != null ? dto.getEstimatedDurationHours() : 2.0);

        wo.setVendor(dto.getVendor());
        wo.setVendorId(dto.getVendorId());
        wo.setAssignedTechnicianId(dto.getAssignedTechnicianId());
        wo.setAssignedTechnicianName(dto.getAssignedTechnicianName());
        wo.setAssignedTeam(dto.getAssignedTeam());
        wo.setPerformedBy(dto.getPerformedBy() != null ? dto.getPerformedBy() : dto.getAssignedTechnicianName());
        wo.setCreatedBy(userId != null ? userId : "SYSTEM");
        wo.setNotes(dto.getNotes());
        wo.setTenantId(tenantId != null && !tenantId.isBlank() ? tenantId : "scaloz");

        // Check active warranty
        List<AssetContractAssignment> activeWarranties = assignmentRepository.findByAssetIdAndStatusAndRelationshipTypeIn(
                asset.getId(), "ACTIVE", Arrays.asList("MANUFACTURER_WARRANTY", "EXTENDED_WARRANTY", "AMC", "WARRANTY")
        );
        if (!activeWarranties.isEmpty()) {
            AssetContractAssignment warranty = activeWarranties.get(0);
            try {
                AssetWarrantyClaim claim = new AssetWarrantyClaim();
                claim.setClaimNumber("CLM-" + System.currentTimeMillis());
                claim.setAsset(warranty.getAsset());
                claim.setContract(warranty.getContract());
                claim.setIssueDescription(wo.getDescription() != null ? wo.getDescription() : "Auto-routed from work order " + wo.getMaintenanceId());
                claim.setClaimDate(LocalDate.now());
                claim.setStatus("OPEN");
                claim.setCostCovered(0.0);
                claim.setNotes("Auto-created from Work Order " + wo.getMaintenanceId());
                warrantyClaimRepository.save(claim);

                wo.setMaintenanceType("WARRANTY_CLAIM");
                wo.setNotes((wo.getNotes() != null ? wo.getNotes() + " | " : "") + "Auto-routed to Warranty Claim: " + claim.getClaimNumber());
            } catch (Exception ex) {
                System.err.println("Notice: Could not auto-create warranty claim: " + ex.getMessage());
            }
        }

        // Add Checklist Items
        if (dto.getChecklistItems() != null && !dto.getChecklistItems().isEmpty()) {
            int order = 1;
            for (WorkOrderRequestDTO.ChecklistItemDTO itemDto : dto.getChecklistItems()) {
                if (itemDto.getTaskDescription() != null && !itemDto.getTaskDescription().isBlank()) {
                    WorkOrderChecklistItem item = new WorkOrderChecklistItem();
                    item.setMaintenance(wo);
                    item.setTaskDescription(itemDto.getTaskDescription());
                    item.setCompleted(itemDto.isCompleted());
                    item.setDisplayOrder(order++);
                    wo.getChecklistItems().add(item);
                }
            }
        }

        // Add Parts
        if (dto.getParts() != null && !dto.getParts().isEmpty()) {
            for (WorkOrderRequestDTO.PartDTO partDto : dto.getParts()) {
                if (partDto.getPartName() != null && !partDto.getPartName().isBlank()) {
                    WorkOrderPart part = new WorkOrderPart();
                    part.setMaintenance(wo);
                    part.setPartName(partDto.getPartName());
                    part.setPartNumber(partDto.getPartNumber());
                    part.setQuantity(partDto.getQuantity() != null ? partDto.getQuantity() : 1);
                    part.setUnitCost(partDto.getUnitCost() != null ? partDto.getUnitCost() : 0.0);
                    part.setTotalCost(part.getQuantity() * part.getUnitCost());
                    wo.getParts().add(part);
                }
            }
        }

        AssetMaintenance saved = maintenanceRepository.save(wo);

        recordHistory(saved, null, saved.getStatus(), "CREATED", userId, "Work Order created with status " + saved.getStatus());

        // Update core asset lifecycle state if scheduled or in progress
        if ("SCHEDULED".equalsIgnoreCase(saved.getStatus()) || "IN_PROGRESS".equalsIgnoreCase(saved.getStatus())) {
            try {
                stateMachineService.transitionState(saved.getAssetId(), AssetLifecycleState.IN_MAINTENANCE);
                auditService.log("MAINTENANCE_SCHEDULED", saved.getAssetId(), saved.getAssetTagSnapshot(), userId, null, "Asset sent for maintenance: " + saved.getMaintenanceId());
            } catch (Exception e) {
                System.err.println("Asset lifecycle update warning: " + e.getMessage());
            }
        }

        return saved;
    }

    @Override
    public AssetMaintenance updateWorkOrder(Long id, WorkOrderRequestDTO dto, String userId) {
        AssetMaintenance wo = getWorkOrderById(id);
        String previousStatus = wo.getStatus();

        if (dto.getTitle() != null) wo.setTitle(dto.getTitle());
        if (dto.getDescription() != null) wo.setDescription(dto.getDescription());
        if (dto.getType() != null) {
            wo.setType(dto.getType());
            wo.setMaintenanceType(dto.getType().name());
        }
        if (dto.getPriority() != null) wo.setPriority(dto.getPriority());
        if (dto.getScheduledDate() != null) wo.setScheduledDate(dto.getScheduledDate());
        if (dto.getDueDate() != null) wo.setDueDate(dto.getDueDate());
        if (dto.getVendor() != null) wo.setVendor(dto.getVendor());
        if (dto.getVendorId() != null) wo.setVendorId(dto.getVendorId());
        if (dto.getAssignedTechnicianId() != null) wo.setAssignedTechnicianId(dto.getAssignedTechnicianId());
        if (dto.getAssignedTechnicianName() != null) wo.setAssignedTechnicianName(dto.getAssignedTechnicianName());
        if (dto.getAssignedTeam() != null) wo.setAssignedTeam(dto.getAssignedTeam());
        if (dto.getPerformedBy() != null) wo.setPerformedBy(dto.getPerformedBy());
        if (dto.getEstimatedCost() != null) wo.setEstimatedCost(dto.getEstimatedCost());
        if (dto.getEstimatedDurationHours() != null) wo.setEstimatedDurationHours(dto.getEstimatedDurationHours());
        if (dto.getCost() != null) wo.setCost(dto.getCost());
        if (dto.getNotes() != null) wo.setNotes(dto.getNotes());

        if (dto.getStatus() != null && !dto.getStatus().equalsIgnoreCase(previousStatus)) {
            transitionStatus(id, new StatusTransitionDTO() {{
                setTargetStatus(WorkOrderStatus.valueOf(dto.getStatus().toUpperCase()));
                setComments("Status updated via work order edit");
                setPerformedBy(userId);
            }}, userId);
            return getWorkOrderById(id);
        }

        AssetMaintenance updated = maintenanceRepository.save(wo);
        recordHistory(updated, previousStatus, updated.getStatus(), "UPDATED", userId, "Work Order details updated");
        return updated;
    }

    @Override
    public AssetMaintenance transitionStatus(Long id, StatusTransitionDTO transition, String userId) {
        AssetMaintenance wo = getWorkOrderById(id);
        String fromStatusStr = wo.getStatus();
        WorkOrderStatus fromStatus;
        try {
            fromStatus = WorkOrderStatus.valueOf(fromStatusStr.toUpperCase());
        } catch (Exception e) {
            fromStatus = WorkOrderStatus.DRAFT;
        }

        WorkOrderStatus targetStatus = transition.getTargetStatus();
        if (targetStatus == null) {
            throw new IllegalArgumentException("Target status is required for transition.");
        }

        if (!fromStatus.canTransitionTo(targetStatus)) {
            throw new IllegalStateException(String.format("Invalid status transition from %s to %s.", fromStatus, targetStatus));
        }

        wo.setStatus(targetStatus.name());

        if (targetStatus == WorkOrderStatus.REJECTED && transition.getReason() != null) {
            wo.setRejectionReason(transition.getReason());
        }

        AssetMaintenance saved = maintenanceRepository.save(wo);
        recordHistory(saved, fromStatus.name(), targetStatus.name(), "TRANSITION", userId, transition.getComments());

        // Asset lifecycle reactions
        if (targetStatus == WorkOrderStatus.SCHEDULED || targetStatus == WorkOrderStatus.IN_PROGRESS) {
            try {
                stateMachineService.transitionState(saved.getAssetId(), AssetLifecycleState.IN_MAINTENANCE);
                auditService.log("MAINTENANCE_IN_PROGRESS", saved.getAssetId(), saved.getAssetTagSnapshot(), userId, null, "Work order " + saved.getMaintenanceId() + " status is " + targetStatus);
            } catch (Exception e) {
                System.err.println("State machine notice: " + e.getMessage());
            }
        } else if (targetStatus == WorkOrderStatus.COMPLETED || targetStatus == WorkOrderStatus.CLOSED || targetStatus == WorkOrderStatus.CANCELLED) {
            try {
                stateMachineService.returnFromMaintenance(saved.getAssetId());
                auditService.log("MAINTENANCE_STATUS_CHANGE", saved.getAssetId(), saved.getAssetTagSnapshot(), userId, null, "Work order " + saved.getMaintenanceId() + " transitioned to " + targetStatus);
            } catch (Exception e) {
                System.err.println("State machine notice: " + e.getMessage());
            }
        }

        return saved;
    }

    @Override
    public AssetMaintenance completeWorkOrder(Long id, WorkOrderCompletionDTO completion, String userId) {
        AssetMaintenance wo = getWorkOrderById(id);
        String previousStatus = wo.getStatus();

        wo.setWorkPerformed(completion.getWorkPerformed());
        wo.setFindingsRootCause(completion.getFindingsRootCause());
        wo.setActualLaborHours(completion.getActualLaborHours() != null ? completion.getActualLaborHours() : 0.0);
        wo.setActualCost(completion.getActualCost() != null ? completion.getActualCost() : (wo.getCost() != null ? wo.getCost() : 0.0));
        wo.setCost(wo.getActualCost());
        wo.setCompletedDate(completion.getCompletedDate() != null ? completion.getCompletedDate() : LocalDate.now());
        wo.setAssetConditionAfter(completion.getAssetConditionAfter() != null ? completion.getAssetConditionAfter() : "GOOD");
        wo.setTechnicianNotes(completion.getTechnicianNotes());
        wo.setStatus(WorkOrderStatus.COMPLETED.name());

        // Add or update parts used
        if (completion.getParts() != null) {
            wo.getParts().clear();
            for (WorkOrderRequestDTO.PartDTO partDto : completion.getParts()) {
                if (partDto.getPartName() != null && !partDto.getPartName().isBlank()) {
                    WorkOrderPart part = new WorkOrderPart();
                    part.setMaintenance(wo);
                    part.setPartName(partDto.getPartName());
                    part.setPartNumber(partDto.getPartNumber());
                    part.setQuantity(partDto.getQuantity() != null ? partDto.getQuantity() : 1);
                    part.setUnitCost(partDto.getUnitCost() != null ? partDto.getUnitCost() : 0.0);
                    part.setTotalCost(part.getQuantity() * part.getUnitCost());
                    wo.getParts().add(part);
                }
            }
        }

        // Complete marked checklist items
        if (completion.getCompletedChecklistIds() != null && !completion.getCompletedChecklistIds().isEmpty()) {
            Set<Long> idsToComplete = new HashSet<>(completion.getCompletedChecklistIds());
            for (WorkOrderChecklistItem item : wo.getChecklistItems()) {
                if (idsToComplete.contains(item.getId())) {
                    item.setCompleted(true);
                    item.setCompletedBy(userId);
                    item.setCompletedAt(LocalDateTime.now());
                }
            }
        }

        AssetMaintenance saved = maintenanceRepository.save(wo);
        recordHistory(saved, previousStatus, WorkOrderStatus.COMPLETED.name(), "COMPLETED", userId, "Work Order marked completed: " + completion.getWorkPerformed());

        // Return asset from maintenance
        try {
            stateMachineService.returnFromMaintenance(saved.getAssetId());
            auditService.log("MAINTENANCE_COMPLETED", saved.getAssetId(), saved.getAssetTagSnapshot(), userId, null, "Work order completed: " + saved.getMaintenanceId());
        } catch (Exception e) {
            System.err.println("State machine notice: " + e.getMessage());
        }

        return saved;
    }

    @Override
    public AssetMaintenance verifyWorkOrder(Long id, WorkOrderVerificationDTO verification, String userId) {
        AssetMaintenance wo = getWorkOrderById(id);
        String previousStatus = wo.getStatus();

        wo.setVerificationNotes(verification.getVerificationNotes());
        wo.setVerifiedBy(verification.getVerifiedBy() != null ? verification.getVerifiedBy() : userId);

        if (verification.isPassed()) {
            wo.setStatus(WorkOrderStatus.VERIFIED.name());
            recordHistory(wo, previousStatus, WorkOrderStatus.VERIFIED.name(), "VERIFIED", userId, "Maintenance verified successfully: " + verification.getVerificationNotes());
        } else {
            wo.setStatus(WorkOrderStatus.IN_PROGRESS.name());
            wo.setRejectionReason(verification.getVerificationNotes());
            recordHistory(wo, previousStatus, WorkOrderStatus.IN_PROGRESS.name(), "VERIFICATION_FAILED", userId, "Verification failed, returned to in-progress: " + verification.getVerificationNotes());
        }

        return maintenanceRepository.save(wo);
    }

    @Override
    public WorkOrderChecklistItem toggleChecklistItem(Long workOrderId, Long itemId, boolean completed, String userId) {
        WorkOrderChecklistItem item = checklistRepository.findById(itemId)
                .orElseThrow(() -> new IllegalArgumentException("Checklist item not found: " + itemId));
        item.setCompleted(completed);
        item.setCompletedBy(completed ? userId : null);
        item.setCompletedAt(completed ? LocalDateTime.now() : null);
        return checklistRepository.save(item);
    }

    @Override
    public void deleteWorkOrder(Long id, String userId) {
        maintenanceRepository.findById(id).ifPresent(wo -> maintenanceRepository.delete(wo));
    }

    @Override
    @Transactional(readOnly = true)
    public MaintenanceKPIDTO getKPIs(String tenantId) {
        List<AssetMaintenance> all;
        if (tenantId != null && !tenantId.isBlank()) {
            all = maintenanceRepository.findByTenantIdOrderByIdDesc(tenantId);
            if (all.isEmpty() && !"scaloz".equalsIgnoreCase(tenantId)) {
                all = maintenanceRepository.findByTenantIdOrderByIdDesc("scaloz");
            }
        } else {
            all = maintenanceRepository.findAll();
        }

        LocalDate today = LocalDate.now();

        long open = all.stream().filter(wo -> {
            String s = wo.getStatus() != null ? wo.getStatus().toUpperCase() : "";
            return s.equals("DRAFT") || s.equals("SUBMITTED") || s.equals("UNDER_REVIEW") || s.equals("APPROVED") || s.equals("SCHEDULED");
        }).count();

        long inProgress = all.stream().filter(wo -> {
            String s = wo.getStatus() != null ? wo.getStatus().toUpperCase() : "";
            return s.equals("IN_PROGRESS") || s.equals("ON_HOLD");
        }).count();

        long completed = all.stream().filter(wo -> {
            String s = wo.getStatus() != null ? wo.getStatus().toUpperCase() : "";
            return s.equals("COMPLETED") || s.equals("VERIFIED") || s.equals("CLOSED");
        }).count();

        long overdue = all.stream().filter(wo -> {
            String s = wo.getStatus() != null ? wo.getStatus().toUpperCase() : "";
            if (s.equals("COMPLETED") || s.equals("VERIFIED") || s.equals("CLOSED") || s.equals("CANCELLED")) {
                return false;
            }
            LocalDate due = wo.getDueDate() != null ? wo.getDueDate() : wo.getScheduledDate();
            return due != null && due.isBefore(today);
        }).count();

        double totalCost = all.stream()
                .mapToDouble(wo -> wo.getActualCost() != null ? wo.getActualCost() : (wo.getCost() != null ? wo.getCost() : 0.0))
                .sum();

        MaintenanceKPIDTO kpi = new MaintenanceKPIDTO();
        kpi.setOpenCount(open);
        kpi.setInProgressCount(inProgress);
        kpi.setCompletedCount(completed);
        kpi.setOverdueCount(overdue);
        kpi.setTotalCount(all.size());
        kpi.setTotalCost(totalCost);
        return kpi;
    }
}
