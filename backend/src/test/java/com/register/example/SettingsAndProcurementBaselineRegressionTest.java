package com.register.example;

import com.register.example.controller.*;
import com.register.example.dto.CategoriesTreeResponseDTO;
import com.register.example.entity.*;
import com.register.example.repository.*;
import com.register.example.service.*;
import jakarta.servlet.http.HttpServletRequest;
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

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Phase 0 Regression Tests for Settings (Dropdowns & Categories) and Existing Procurement V1 endpoints.
 */
@ExtendWith(MockitoExtension.class)
class SettingsAndProcurementBaselineRegressionTest {

    @Mock private AssetDropdownOptionService dropdownOptionService;
    @Mock private AssetCategoryService categoryService;
    @Mock private EmployeeService employeeService;
    @Mock private HttpServletRequest servletRequest;

    @Mock private AssetVendorRepository vendorRepository;
    @Mock private AssetPurchaseOrderRepository poRepository;
    @Mock private AssetPurchaseOrderItemRepository poItemRepository;
    @Mock private AssetContractRepository contractRepository;
    @Mock private AssetContractAssignmentRepository assignmentRepository;

    @InjectMocks private AssetVendorController vendorController;
    @InjectMocks private AssetPurchaseOrderController poController;
    @InjectMocks private AssetContractController contractController;

    @Test
    void settingsDropdownOptions_getBatchAndConflictWork() throws Exception {
        AssetDropdownOptionController controller = new AssetDropdownOptionController(
                dropdownOptionService, servletRequest, employeeService);
        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(controller).build();

        AssetDropdownOption opt = new AssetDropdownOption("STATUS", "IN_STOCK", true);
        opt.setId(1L);
        when(dropdownOptionService.getOptionsByType("STATUS")).thenReturn(List.of(opt));
        when(dropdownOptionService.getOptionsByType("CONDITION")).thenReturn(List.of(new AssetDropdownOption("CONDITION", "GOOD")));
        when(dropdownOptionService.addOption("STATUS", "RESERVED", false))
                .thenReturn(new AssetDropdownOption("STATUS", "RESERVED", false));

        mockMvc.perform(get("/api/assets/options/STATUS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].value").value("IN_STOCK"));

        mockMvc.perform(get("/api/assets/options/batch?types=STATUS,CONDITION"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.STATUS[0].value").value("IN_STOCK"))
                .andExpect(jsonPath("$.CONDITION[0].value").value("GOOD"));

        mockMvc.perform(post("/api/assets/options/STATUS")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"value\":\"RESERVED\",\"mandatory\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.value").value("RESERVED"));
    }

    @Test
    void settingsCategories_listAndTreeEndpointsWork() throws Exception {
        AssetCategoryController controller = new AssetCategoryController(
                categoryService, servletRequest, employeeService);
        MockMvc mockMvc = MockMvcBuilders.standaloneSetup(controller).build();

        AssetCategory hardware = new AssetCategory();
        hardware.setId(1L);
        hardware.setName("Hardware");
        hardware.setCode("HDW");
        hardware.setActive(true);

        CategoriesTreeResponseDTO tree = new CategoriesTreeResponseDTO();
        tree.setTotalCategories(1);
        tree.setActiveCategories(1);

        when(servletRequest.getAttribute("X-Tenant-ID")).thenReturn("rohan-local-dev");
        when(categoryService.getAllCategories()).thenReturn(List.of(hardware));
        when(categoryService.getCategoriesTreeWithCounts("rohan-local-dev")).thenReturn(tree);

        mockMvc.perform(get("/api/assets/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Hardware"));

        mockMvc.perform(get("/api/assets/categories/tree"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalCategories").value(1));
    }

    @Test
    void existingProcurementV1ContractsRemainIntact() throws Exception {
        MockMvc vendorMvc = MockMvcBuilders.standaloneSetup(vendorController).build();
        MockMvc poMvc = MockMvcBuilders.standaloneSetup(poController).build();
        MockMvc contractMvc = MockMvcBuilders.standaloneSetup(contractController).build();

        AssetVendor v = new AssetVendor();
        v.setId(1L);
        v.setVendorId("VEND-002");
        v.setVendorName("Apple India Commercial");
        v.setStatus("ACTIVE");
        when(vendorRepository.findByTenantId("rohan-local-dev")).thenReturn(Collections.emptyList());
        when(vendorRepository.findByTenantId("scaloz")).thenReturn(List.of(v));

        vendorMvc.perform(get("/api/asset-vendors").requestAttr("X-Tenant-ID", "rohan-local-dev"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].vendorName").value("Apple India Commercial"));

        AssetPurchaseOrder po = new AssetPurchaseOrder();
        po.setId(1L);
        po.setPoNumber("PO-2026-001");
        po.setTotalAmount(450000.0);
        po.setStatus("APPROVED");
        AssetPurchaseOrderItem item = new AssetPurchaseOrderItem();
        item.setDescription("MacBook Pro 16-inch M3 Max");
        when(poRepository.findAll()).thenReturn(List.of(po));
        when(poItemRepository.findByPurchaseOrderId(1L)).thenReturn(List.of(item));

        poMvc.perform(get("/api/asset-purchase-orders"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].poNumber").value("PO-2026-001"))
                .andExpect(jsonPath("$[0].primaryItemName").value("MacBook Pro 16-inch M3 Max"));

        AssetContract contract = new AssetContract();
        contract.setId(1L);
        contract.setContractNumber("CNT-APPL-2026-01");
        contract.setContractType("WARRANTY");
        contract.setStatus("ACTIVE");
        contract.setEndDate(LocalDate.now().plusDays(10));
        when(contractRepository.findAll()).thenReturn(List.of(contract));

        contractMvc.perform(get("/api/asset-contracts/kpis"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeContracts").value(1))
                .andExpect(jsonPath("$.activeWarranties").value(1))
                .andExpect(jsonPath("$.expiringContracts").value(1));
    }
}
