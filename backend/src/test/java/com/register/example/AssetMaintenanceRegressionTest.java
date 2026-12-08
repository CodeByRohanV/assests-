package com.register.example;

import com.register.example.controller.AssetMaintenanceController;
import com.register.example.dto.MaintenanceKPIDTO;
import com.register.example.dto.StatusTransitionDTO;
import com.register.example.dto.WorkOrderRequestDTO;
import com.register.example.entity.AssetCategory;
import com.register.example.entity.AssetLifecycleState;
import com.register.example.entity.AssetMaintenance;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.MaintenanceType;
import com.register.example.entity.WorkOrderPriority;
import com.register.example.entity.WorkOrderStatus;
import com.register.example.repository.*;
import com.register.example.service.AssetAuditService;
import com.register.example.service.AssetMaintenanceServiceImpl;
import com.register.example.service.AssetStateMachineService;
import com.register.example.service.MaintenancePlanService;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.LocalDate;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Phase 0 Regression Tests for Maintenance module.
 */
@ExtendWith(MockitoExtension.class)
class AssetMaintenanceRegressionTest {

    @Mock private AssetMaintenanceRepository maintenanceRepository;
    @Mock private AssetMasterRepository assetRepository;
    @Mock private WorkOrderChecklistItemRepository checklistRepository;
    @Mock private WorkOrderPartRepository partRepository;
    @Mock private WorkOrderHistoryRepository historyRepository;
    @Mock private AssetWarrantyClaimRepository warrantyClaimRepository;
    @Mock private AssetContractAssignmentRepository assignmentRepository;
    @Mock private AssetStateMachineService stateMachineService;
    @Mock private AssetAuditService auditService;
    @Mock private MaintenancePlanService planService;
    @Mock private HttpServletRequest servletRequest;

    @InjectMocks
    private AssetMaintenanceServiceImpl maintenanceService;

    @InjectMocks
    private AssetMaintenanceController controller;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() throws Exception {
        // Inject service into controller (controller uses @Autowired field injection)
        var field = AssetMaintenanceController.class.getDeclaredField("maintenanceService");
        field.setAccessible(true);
        field.set(controller, maintenanceService);
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void createWorkOrder_blocksDuplicateActiveWorkOrder() {
        AssetMaster asset = new AssetMaster();
        asset.setId(7L);
        when(assetRepository.findById(7L)).thenReturn(Optional.of(asset));
        when(maintenanceRepository.findByAssetIdAndStatusIn(eq(7L), anyList()))
                .thenReturn(List.of(new AssetMaintenance()));

        WorkOrderRequestDTO dto = new WorkOrderRequestDTO();
        dto.setAssetId(7L);

        assertThrows(IllegalStateException.class,
                () -> maintenanceService.createWorkOrder(dto, "rohan-local-dev", "ADMIN"));
    }

    @Test
    void createAndTransitionWorkOrder_updatesAssetLifecycleState() {
        AssetCategory cat = new AssetCategory();
        cat.setId(1L);
        cat.setName("Laptops");

        AssetMaster asset = new AssetMaster();
        asset.setId(8L);
        asset.setAssetId("AST-0008");
        asset.setAssetTag("TAG-8");
        asset.setCategory(cat);
        asset.setDynamicValues(new HashMap<>(Map.of("Brand", "Dell", "Model", "Latitude 5450")));

        when(assetRepository.findById(8L)).thenReturn(Optional.of(asset));
        when(maintenanceRepository.findByAssetIdAndStatusIn(eq(8L), anyList())).thenReturn(Collections.emptyList());
        when(assignmentRepository.findByAssetIdAndStatusAndRelationshipTypeIn(eq(8L), eq("ACTIVE"), anyList()))
                .thenReturn(Collections.emptyList());
        when(maintenanceRepository.save(any(AssetMaintenance.class))).thenAnswer(inv -> {
            AssetMaintenance wo = inv.getArgument(0);
            if (wo.getId() == null) wo.setId(80L);
            return wo;
        });

        WorkOrderRequestDTO dto = new WorkOrderRequestDTO();
        dto.setAssetId(8L);
        dto.setTitle("Battery Replacement");
        dto.setType(MaintenanceType.CORRECTIVE);
        dto.setPriority(WorkOrderPriority.HIGH);
        dto.setStatus("SCHEDULED");
        dto.setVendor("Dell Technologies Direct");
        dto.setEstimatedCost(4500.0);

        AssetMaintenance created = maintenanceService.createWorkOrder(dto, "rohan-local-dev", "ADMIN");
        assertEquals("SCHEDULED", created.getStatus());
        assertEquals("Dell Latitude 5450", created.getAssetNameSnapshot());
        verify(stateMachineService).transitionState(8L, AssetLifecycleState.IN_MAINTENANCE);

        when(maintenanceRepository.findById(80L)).thenReturn(Optional.of(created));
        StatusTransitionDTO transition = new StatusTransitionDTO();
        transition.setTargetStatus(WorkOrderStatus.IN_PROGRESS);
        transition.setComments("Technician started work");

        AssetMaintenance inProgress = maintenanceService.transitionStatus(80L, transition, "ADMIN");
        assertEquals("IN_PROGRESS", inProgress.getStatus());
    }

    @Test
    void maintenanceController_listCreateAndCountsEndpointsWork() throws Exception {
        AssetMaintenance wo = new AssetMaintenance();
        wo.setId(81L);
        wo.setMaintenanceId("WO-2026-0001");
        wo.setTitle("Screen hinge repair");
        wo.setStatus("SCHEDULED");
        wo.setScheduledDate(LocalDate.now());
        wo.setVendor("Apple India Enterprise");
        wo.setCost(3500.0);

        when(servletRequest.getAttribute("X-Tenant-ID")).thenReturn("rohan-local-dev");
        when(maintenanceRepository.findByTenantIdOrderByIdDesc("rohan-local-dev")).thenReturn(List.of(wo));

        mockMvc.perform(get("/api/assets/maintenance"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].maintenanceId").value("WO-2026-0001"))
                .andExpect(jsonPath("$[0].vendor").value("Apple India Enterprise"));

        mockMvc.perform(get("/api/assets/maintenance/counts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(1));
    }
}
