package com.register.example;

import com.register.example.controller.AssetMasterController;
import com.register.example.entity.AssetCategory;
import com.register.example.entity.AssetLifecycleState;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.Employee;
import com.register.example.repository.*;
import com.register.example.service.*;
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

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Phase 0 Regression Tests for Asset Register (AssetMaster, StateMachine, ID Generation).
 */
@ExtendWith(MockitoExtension.class)
class AssetMasterRegressionTest {

    @Mock private AssetMasterRepository assetMasterRepository;
    @Mock private AssetAllocationRepository allocationRepository;
    @Mock private AssetAuditService auditService;
    @Mock private AssetDropdownOptionService dropdownOptionService;
    @Mock private AssetCategoryRepository categoryRepository;
    @Mock private AssetFieldConfigRepository fieldConfigRepository;
    @Mock private EmployeeRepository employeeRepository;
    @Mock private AssetAllocationService allocationService;
    @Mock private AssetRequestRepository requestRepository;
    @Mock private AssetContractRepository contractRepository;
    @Mock private AssetBulkService assetBulkService;
    @Mock private EmployeeService employeeService;
    @Mock private HttpServletRequest servletRequest;

    @InjectMocks
    private AssetStateMachineService stateMachineService;

    @InjectMocks
    private AssetMasterService assetMasterService;

    private MockMvc mockMvc;
    private AssetMasterController controller;

    @BeforeEach
    void setUp() {
        controller = new AssetMasterController(
                assetMasterService,
                assetBulkService,
                servletRequest,
                employeeService,
                employeeRepository,
                assetMasterRepository,
                allocationRepository,
                stateMachineService
        );
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void stateMachine_transitionsInventoryToAllocatedReturnAndDisposed() {
        AssetMaster asset = new AssetMaster();
        asset.setId(10L);
        asset.setAssetId("AST-0010");
        asset.setAssetTag("TAG-10");
        asset.setLifecycleState(AssetLifecycleState.IN_INVENTORY);
        asset.setActive(true);
        asset.setDynamicValues(new HashMap<>());

        when(assetMasterRepository.findById(10L)).thenReturn(Optional.of(asset));
        when(assetMasterRepository.save(any(AssetMaster.class))).thenAnswer(inv -> inv.getArgument(0));

        AssetMaster pending = stateMachineService.transitionState(10L, AssetLifecycleState.PENDING_ACCEPTANCE);
        assertEquals(AssetLifecycleState.PENDING_ACCEPTANCE, pending.getLifecycleState());
        assertTrue(pending.isActive());

        AssetMaster accepted = stateMachineService.transitionState(10L, AssetLifecycleState.ACCEPTED);
        assertEquals("ALLOCATED", accepted.getStatus());

        AssetMaster returned = stateMachineService.transitionState(10L, AssetLifecycleState.RETURNED);
        assertEquals("IN_STOCK", returned.getStatus());

        AssetMaster disposed = stateMachineService.transitionState(10L, AssetLifecycleState.DISPOSED);
        assertEquals(AssetLifecycleState.DISPOSED, disposed.getLifecycleState());
        assertEquals("DISPOSED", disposed.getStatus());
        assertFalse(disposed.isActive());
    }

    @Test
    void stateMachine_blocksDisposingAllocatedAsset() {
        AssetMaster asset = new AssetMaster();
        asset.setId(11L);
        asset.setLifecycleState(AssetLifecycleState.ALLOCATED);
        when(assetMasterRepository.findById(11L)).thenReturn(Optional.of(asset));

        assertThrows(IllegalStateException.class,
                () -> stateMachineService.transitionState(11L, AssetLifecycleState.DISPOSED));
    }

    @Test
    void stateMachine_returnFromMaintenanceRestoresAssignedOrInventory() {
        AssetMaster assigned = new AssetMaster();
        assigned.setId(12L);
        assigned.setLifecycleState(AssetLifecycleState.IN_MAINTENANCE);
        assigned.setAssetTag("TAG-12");
        Employee emp = new Employee();
        emp.setEmployeeId("EMP-1");
        assigned.setAssignedToEmployee(emp);

        when(assetMasterRepository.findById(12L)).thenReturn(Optional.of(assigned));
        when(assetMasterRepository.save(any(AssetMaster.class))).thenAnswer(inv -> inv.getArgument(0));

        AssetMaster result = stateMachineService.returnFromMaintenance(12L);
        assertEquals(AssetLifecycleState.ALLOCATED, result.getLifecycleState());
    }

    @Test
    void assetMasterService_preservesSequentialAst0000IdGeneration() {
        when(assetMasterRepository.findAllAssetIdsStartingWithAST())
                .thenReturn(Arrays.asList("AST-0001", "AST-0005", "AST-TAG-E2E-123"));
        when(assetMasterRepository.existsByAssetTagAndActiveTrueAndTenantId(anyString(), anyString())).thenReturn(false);
        when(assetMasterRepository.save(any(AssetMaster.class))).thenAnswer(inv -> {
            AssetMaster a = inv.getArgument(0);
            a.setId(99L);
            return a;
        });

        AssetCategory cat = new AssetCategory();
        cat.setId(1L);
        cat.setName("Hardware");

        AssetMaster newAsset = new AssetMaster();
        newAsset.setCategory(cat);
        newAsset.setTenantId("rohan-local-dev");
        newAsset.setDynamicValues(new HashMap<>(Map.of(
                "Asset Tag", "TAG-LAP-99",
                "Status", "IN_STOCK",
                "Price", "85000"
        )));

        AssetMaster saved = assetMasterService.createAsset(newAsset, "ADMIN");
        assertEquals("AST-0006", saved.getAssetId());
        assertEquals("TAG-LAP-99", saved.getAssetTag());
        verify(auditService).log(eq("CREATE"), eq(99L), eq("TAG-LAP-99"), eq("ADMIN"), isNull(), anyString());
    }

    @Test
    void assetMasterController_getAssetsAndDisposeEndpointWork() throws Exception {
        AssetMaster asset = new AssetMaster();
        asset.setId(20L);
        asset.setAssetId("AST-0020");
        asset.setAssetTag("TAG-20");
        asset.setStatus("IN_STOCK");
        asset.setLifecycleState(AssetLifecycleState.IN_INVENTORY);
        asset.setDynamicValues(new HashMap<>(Map.of("Price", "50000")));

        when(servletRequest.getAttribute("X-Tenant-ID")).thenReturn("rohan-local-dev");
        when(assetMasterRepository.findByActiveTrueAndTenantId("rohan-local-dev")).thenReturn(List.of(asset));
        when(assetMasterRepository.findById(20L)).thenReturn(Optional.of(asset));
        when(assetMasterRepository.save(any(AssetMaster.class))).thenAnswer(inv -> inv.getArgument(0));

        mockMvc.perform(get("/api/assets"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].assetId").value("AST-0020"))
                .andExpect(jsonPath("$[0].assetTag").value("TAG-20"));

        mockMvc.perform(post("/api/assets/20/dispose")
                        .param("userId", "ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"method\":\"E-WASTE\",\"reason\":\"End of life\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISPOSED"))
                .andExpect(jsonPath("$.active").value(false));
    }
}
