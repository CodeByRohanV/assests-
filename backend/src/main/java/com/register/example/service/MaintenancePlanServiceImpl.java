package com.register.example.service;

import com.register.example.dto.MaintenancePlanDTO;
import com.register.example.dto.WorkOrderRequestDTO;
import com.register.example.entity.*;
import com.register.example.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;

@Service
@Transactional
public class MaintenancePlanServiceImpl implements MaintenancePlanService {

    @Autowired
    private MaintenancePlanRepository planRepository;

    @Autowired
    private AssetMasterRepository assetRepository;

    @Autowired
    private AssetMaintenanceService maintenanceService;

    @Autowired
    private AssetMaintenanceRepository maintenanceRepository;

    private static final AtomicLong PLAN_SEQUENCE = new AtomicLong(System.currentTimeMillis() % 10000);

    private synchronized String generatePlanNumber() {
        int year = LocalDate.now().getYear();
        long seq = PLAN_SEQUENCE.incrementAndGet();
        return String.format("PLAN-%d-%04d", year, seq);
    }

    private LocalDate calculateNextDueDate(LocalDate currentDue, MaintenancePlanFrequency frequency) {
        if (currentDue == null) currentDue = LocalDate.now();
        if (frequency == null) frequency = MaintenancePlanFrequency.MONTHLY;

        switch (frequency) {
            case DAILY:
                return currentDue.plusDays(1);
            case WEEKLY:
                return currentDue.plusWeeks(1);
            case MONTHLY:
                return currentDue.plusMonths(1);
            case QUARTERLY:
                return currentDue.plusMonths(3);
            case SEMI_ANNUALLY:
                return currentDue.plusMonths(6);
            case ANNUALLY:
                return currentDue.plusYears(1);
            default:
                return currentDue.plusMonths(1);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<MaintenancePlan> getAllPlans(String tenantId) {
        if (tenantId != null && !tenantId.isBlank()) {
            List<MaintenancePlan> list = planRepository.findByTenantIdOrderByIdDesc(tenantId);
            if (list.isEmpty() && !"scaloz".equalsIgnoreCase(tenantId)) {
                list = planRepository.findByTenantIdOrderByIdDesc("scaloz");
            }
            return list;
        }
        return planRepository.findAll(org.springframework.data.domain.Sort.by(org.springframework.data.domain.Sort.Direction.DESC, "id"));
    }

    @Override
    @Transactional(readOnly = true)
    public MaintenancePlan getPlanById(Long id) {
        return planRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Maintenance Plan not found with ID: " + id));
    }

    @Override
    public MaintenancePlan createPlan(MaintenancePlanDTO dto, String tenantId, String userId) {
        if (dto.getAssetId() == null) {
            throw new IllegalArgumentException("Asset ID is required for Maintenance Plan.");
        }

        AssetMaster asset = assetRepository.findById(dto.getAssetId())
                .orElseThrow(() -> new IllegalArgumentException("Asset not found with ID: " + dto.getAssetId()));

        MaintenancePlan plan = new MaintenancePlan();
        plan.setPlanNumber(dto.getPlanNumber() != null && !dto.getPlanNumber().isBlank() ? dto.getPlanNumber() : generatePlanNumber());
        plan.setTitle(dto.getTitle() != null && !dto.getTitle().isBlank() ? dto.getTitle() : "Preventive Plan for " + asset.getAssetTag());
        plan.setDescription(dto.getDescription());
        plan.setAssetId(asset.getId());

        // Snapshot asset info
        String tag = asset.getAssetTag();
        if (tag == null || tag.isBlank()) {
            tag = asset.getDynamicValues() != null ? asset.getDynamicValues().get("Asset Tag") : asset.getAssetId();
        }
        plan.setAssetTagSnapshot(tag);

        String name = asset.getSubCategory() != null ? asset.getSubCategory().getName() : (asset.getCategory() != null ? asset.getCategory().getName() : "Asset #" + asset.getId());
        plan.setAssetNameSnapshot(name);

        plan.setMaintenanceType(dto.getMaintenanceType() != null ? dto.getMaintenanceType() : MaintenanceType.PREVENTIVE);
        plan.setPriority(dto.getPriority() != null ? dto.getPriority() : WorkOrderPriority.MEDIUM);
        plan.setFrequency(dto.getFrequency() != null ? dto.getFrequency() : MaintenancePlanFrequency.MONTHLY);

        plan.setStartDate(dto.getStartDate() != null ? dto.getStartDate() : LocalDate.now());
        plan.setEndDate(dto.getEndDate());
        plan.setNextDueDate(dto.getNextDueDate() != null ? dto.getNextDueDate() : plan.getStartDate());

        plan.setAssignedTechnicianId(dto.getAssignedTechnicianId());
        plan.setAssignedTechnicianName(dto.getAssignedTechnicianName());
        plan.setAssignedTeam(dto.getAssignedTeam());
        plan.setVendorName(dto.getVendor());
        plan.setEstimatedDurationHours(dto.getEstimatedDurationHours() != null ? dto.getEstimatedDurationHours() : 1.0);
        plan.setEstimatedCost(dto.getEstimatedCost() != null ? dto.getEstimatedCost() : 0.0);
        plan.setActive(dto.isActive());
        plan.setTenantId(tenantId != null && !tenantId.isBlank() ? tenantId : "scaloz");

        return planRepository.save(plan);
    }

    @Override
    public MaintenancePlan updatePlan(Long id, MaintenancePlanDTO dto, String userId) {
        MaintenancePlan plan = getPlanById(id);

        if (dto.getTitle() != null) plan.setTitle(dto.getTitle());
        if (dto.getDescription() != null) plan.setDescription(dto.getDescription());
        if (dto.getPriority() != null) plan.setPriority(dto.getPriority());
        if (dto.getFrequency() != null) plan.setFrequency(dto.getFrequency());
        if (dto.getStartDate() != null) plan.setStartDate(dto.getStartDate());
        if (dto.getEndDate() != null) plan.setEndDate(dto.getEndDate());
        if (dto.getNextDueDate() != null) plan.setNextDueDate(dto.getNextDueDate());
        if (dto.getAssignedTechnicianId() != null) plan.setAssignedTechnicianId(dto.getAssignedTechnicianId());
        if (dto.getAssignedTechnicianName() != null) plan.setAssignedTechnicianName(dto.getAssignedTechnicianName());
        if (dto.getAssignedTeam() != null) plan.setAssignedTeam(dto.getAssignedTeam());
        if (dto.getVendor() != null) plan.setVendorName(dto.getVendor());
        if (dto.getEstimatedDurationHours() != null) plan.setEstimatedDurationHours(dto.getEstimatedDurationHours());
        if (dto.getEstimatedCost() != null) plan.setEstimatedCost(dto.getEstimatedCost());
        plan.setActive(dto.isActive());

        return planRepository.save(plan);
    }

    @Override
    public MaintenancePlan togglePlanActive(Long id, boolean active, String userId) {
        MaintenancePlan plan = getPlanById(id);
        plan.setActive(active);
        return planRepository.save(plan);
    }

    @Override
    public void deletePlan(Long id, String userId) {
        MaintenancePlan plan = getPlanById(id);
        planRepository.delete(plan);
    }

    @Override
    public int generateDuePreventiveWorkOrders() {
        LocalDate today = LocalDate.now();
        List<MaintenancePlan> duePlans = planRepository.findByActiveTrueAndNextDueDateLessThanEqual(today);

        int count = 0;
        for (MaintenancePlan plan : duePlans) {
            // Deduplication check: check if an active work order already exists for this plan or asset
            List<AssetMaintenance> activeOrders = maintenanceRepository.findByAssetIdAndStatusIn(
                    plan.getAssetId(), Arrays.asList("DRAFT", "SUBMITTED", "UNDER_REVIEW", "APPROVED", "SCHEDULED", "IN_PROGRESS")
            );

            if (!activeOrders.isEmpty()) {
                // Asset is already undergoing maintenance, advance plan nextDueDate to prevent spam
                plan.setNextDueDate(calculateNextDueDate(plan.getNextDueDate(), plan.getFrequency()));
                planRepository.save(plan);
                continue;
            }

            // Create Preventive Work Order
            WorkOrderRequestDTO woDto = new WorkOrderRequestDTO();
            woDto.setAssetId(plan.getAssetId());
            woDto.setTitle("[PM] " + plan.getTitle());
            woDto.setDescription(plan.getDescription() != null ? plan.getDescription() : "Scheduled Preventive Maintenance based on plan " + plan.getPlanNumber());
            woDto.setType(MaintenanceType.PREVENTIVE);
            woDto.setPriority(plan.getPriority());
            woDto.setReportedDate(today);
            woDto.setScheduledDate(plan.getNextDueDate());
            woDto.setDueDate(plan.getNextDueDate().plusDays(2));
            woDto.setStatus("SCHEDULED");
            woDto.setEstimatedCost(plan.getEstimatedCost());
            woDto.setEstimatedDurationHours(plan.getEstimatedDurationHours());
            woDto.setVendor(plan.getVendorName());
            woDto.setAssignedTechnicianId(plan.getAssignedTechnicianId());
            woDto.setAssignedTechnicianName(plan.getAssignedTechnicianName());
            woDto.setAssignedTeam(plan.getAssignedTeam());
            woDto.setNotes("Automatically generated by Preventive Maintenance Scheduler from plan " + plan.getPlanNumber());

            // Default checklist items for PM
            List<WorkOrderRequestDTO.ChecklistItemDTO> items = new ArrayList<>();
            List<String> defaultChecks = Arrays.asList(
                    "Visual inspection of physical condition and casing",
                    "Clean dust, vents, and internal components",
                    "Check electrical and power connections",
                    "Verify diagnostic logs and hardware health indicators",
                    "Test operational performance and calibrate if needed"
            );
            int idx = 1;
            for (String desc : defaultChecks) {
                WorkOrderRequestDTO.ChecklistItemDTO item = new WorkOrderRequestDTO.ChecklistItemDTO();
                item.setTaskDescription(desc);
                item.setCompleted(false);
                item.setDisplayOrder(idx++);
                items.add(item);
            }
            woDto.setChecklistItems(items);

            try {
                AssetMaintenance created = maintenanceService.createWorkOrder(woDto, plan.getTenantId(), "SCHEDULER");
                created.setMaintenancePlanId(plan.getId());
                maintenanceRepository.save(created);

                // Update plan last generated and advance nextDueDate
                plan.setLastGeneratedDate(today);
                LocalDate next = calculateNextDueDate(plan.getNextDueDate(), plan.getFrequency());
                if (plan.getEndDate() != null && next.isAfter(plan.getEndDate())) {
                    plan.setActive(false);
                }
                plan.setNextDueDate(next);
                planRepository.save(plan);

                count++;
            } catch (Exception ex) {
                System.err.println("Failed to generate work order for plan " + plan.getPlanNumber() + ": " + ex.getMessage());
            }
        }

        return count;
    }
}
