package com.register.example;

import com.register.example.controller.AssetAllocationController;
import com.register.example.entity.AssetAllocation;
import com.register.example.entity.AssetCategory;
import com.register.example.entity.AssetLifecycleState;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.Employee;
import com.register.example.repository.AssetAllocationRepository;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.repository.EmployeeRepository;
import com.register.example.repository.TenantRepository;
import com.register.example.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Phase 0 Regression Tests for Allocations module.
 */
@ExtendWith(MockitoExtension.class)
class AssetAllocationRegressionTest {

    @Mock private AssetAllocationRepository allocationRepository;
    @Mock private AssetMasterRepository assetMasterRepository;
    @Mock private AssetAuditService auditService;
    @Mock private AuditService systemAuditService;
    @Mock private NotificationService notificationService;
    @Mock private EmailService emailService;
    @Mock private EmployeeRepository employeeRepository;
    @Mock private TenantRepository tenantRepository;
    @Mock private AssetStateMachineService stateMachineService;
    @Mock private EmployeeService employeeService;

    @InjectMocks
    private AssetAllocationService allocationService;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        AssetAllocationController controller = new AssetAllocationController(
                allocationService,
                allocationRepository,
                systemAuditService,
                employeeService
        );
        mockMvc = MockMvcBuilders.standaloneSetup(controller).build();
    }

    @Test
    void allocateAsset_rejectsPastExpectedReturnDate() {
        AssetAllocation alloc = new AssetAllocation();
        alloc.setExpectedReturnDate(LocalDate.now().minusDays(1));

        assertThrows(IllegalArgumentException.class,
                () -> allocationService.allocateAsset(alloc, null, "ADMIN"));
    }

    @Test
    void allocateAndReturnLifecycle_updatesAssetAndAudit() {
        Employee emp = new Employee();
        emp.setEmployeeId("EMP-1001");
        emp.setFirstName("Rohan");
        emp.setLastName("Sharma");
        emp.setEmail("rohan@scaloz.com");

        AssetCategory cat = new AssetCategory();
        cat.setId(1L);
        cat.setName("Laptops");

        AssetMaster asset = new AssetMaster();
        asset.setId(5L);
        asset.setAssetId("AST-0005");
        asset.setAssetTag("TAG-5");
        asset.setCategory(cat);
        asset.setTenantId("rohan-local-dev");
        asset.setLifecycleState(AssetLifecycleState.IN_INVENTORY);
        asset.setDynamicValues(new HashMap<>());

        when(employeeRepository.findByEmployeeId("EMP-1001")).thenReturn(Optional.of(emp));
        when(stateMachineService.transitionState(5L, AssetLifecycleState.PENDING_ACCEPTANCE)).thenReturn(asset);
        when(allocationRepository.findTopByOrderByIdDesc()).thenReturn(null);
        when(allocationRepository.save(any(AssetAllocation.class))).thenAnswer(inv -> {
            AssetAllocation saved = inv.getArgument(0);
            saved.setId(50L);
            return saved;
        });

        AssetAllocation request = new AssetAllocation();
        AssetMaster assetRef = new AssetMaster();
        assetRef.setId(5L);
        request.setAsset(assetRef);
        Employee empRef = new Employee();
        empRef.setEmployeeId("EMP-1001");
        request.setEmployee(empRef);
        request.setConditionAtIssue("EXCELLENT");

        AssetAllocation allocated = allocationService.allocateAsset(request, null, "ADMIN");
        assertNotNull(allocated.getAllocationId());
        assertTrue(allocated.getAllocationId().startsWith("ALOC-"));
        assertTrue(allocated.isActive());
        assertEquals("ALLOCATED", asset.getStatus());

        when(allocationRepository.findById(50L)).thenReturn(Optional.of(allocated));
        when(stateMachineService.transitionState(5L, AssetLifecycleState.RETURNED)).thenReturn(asset);

        AssetAllocation returned = allocationService.processReturn(50L, "GOOD", null, "Clean", "ADMIN", "ADMIN");
        assertFalse(returned.isActive());
        assertEquals("GOOD", returned.getConditionAtReturn());
        assertEquals(AssetMaster.Constants.IN_STOCK, asset.getStatus());
        assertNull(asset.getAssignedToEmployee());
    }

    @Test
    void allocationController_getAndAllocateEndpointsWork() throws Exception {
        AssetMaster asset = new AssetMaster();
        asset.setId(5L);
        asset.setAssetTag("TAG-5");
        asset.setStatus("ALLOCATED");
        asset.setDynamicValues(new HashMap<>());

        Employee emp = new Employee();
        emp.setEmployeeId("EMP-1001");
        emp.setFirstName("Rohan");
        emp.setLastName("Sharma");
        emp.setEmail("rohan@scaloz.com");

        AssetAllocation alloc = new AssetAllocation();
        alloc.setId(50L);
        alloc.setAllocationId("ALOC-2026-001");
        alloc.setAsset(asset);
        alloc.setEmployee(emp);
        alloc.setAllocationDate(LocalDate.now());
        alloc.setConditionAtIssue("GOOD");
        alloc.setActive(true);

        when(allocationRepository.findAllWithDetailsPaginatedAndTenantId(eq("rohan-local-dev"), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(alloc), PageRequest.of(0, 20), 1));

        mockMvc.perform(get("/api/assets/allocations")
                        .requestAttr("X-Tenant-ID", "rohan-local-dev"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].allocationId").value("ALOC-2026-001"))
                .andExpect(jsonPath("$.content[0].asset.assetTag").value("TAG-5"));

        when(employeeRepository.findByEmployeeId("EMP-1001")).thenReturn(Optional.of(emp));
        when(stateMachineService.transitionState(5L, AssetLifecycleState.PENDING_ACCEPTANCE)).thenReturn(asset);
        when(allocationRepository.save(any(AssetAllocation.class))).thenAnswer(inv -> {
            AssetAllocation saved = inv.getArgument(0);
            saved.setId(51L);
            return saved;
        });

        mockMvc.perform(post("/api/assets/allocations")
                        .param("userId", "ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"asset\":{\"id\":5},\"employee\":{\"employeeId\":\"EMP-1001\"},\"conditionAtIssue\":\"GOOD\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(51))
                .andExpect(jsonPath("$.message").value("Success"));
    }
}
