package com.register.example;

import com.register.example.controller.ReportController;
import com.register.example.entity.AssetAllocation;
import com.register.example.entity.AssetCategory;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.Employee;
import com.register.example.repository.AssetAllocationRepository;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.service.AssetMasterService;
import com.register.example.service.ReportService;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Phase 0 Regression Tests for Reports module.
 */
@ExtendWith(MockitoExtension.class)
class ReportRegressionTest {

    @Mock private AssetMasterRepository assetMasterRepository;
    @Mock private AssetMasterService assetMasterService;
    @Mock private AssetAllocationRepository assetAllocationRepository;
    @Mock private HttpServletRequest servletRequest;

    @InjectMocks
    private ReportService reportService;

    @InjectMocks
    private ReportController reportController;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() throws Exception {
        var field = ReportController.class.getDeclaredField("reportService");
        field.setAccessible(true);
        field.set(reportController, reportService);
        mockMvc = MockMvcBuilders.standaloneSetup(reportController).build();
    }

    private List<AssetMaster> sampleAssets() {
        AssetCategory laptops = new AssetCategory();
        laptops.setId(5L);
        laptops.setName("Laptops");

        Employee emp = new Employee();
        emp.setEmployeeId("EMP-1001");
        emp.setFirstName("Rohan");
        emp.setLastName("Sharma");
        emp.setDepartment("Engineering");

        AssetMaster a1 = new AssetMaster();
        a1.setId(1L);
        a1.setAssetId("AST-0001");
        a1.setAssetTag("TAG-LP-101");
        a1.setCategory(laptops);
        a1.setStatus("ALLOCATED");
        a1.setPrice(120000.0);
        a1.setCurrentBookValue(90000.0);
        a1.setUsefulLifeMonths(36);
        a1.setAssignedToEmployee(emp);
        a1.setCreatedAt(LocalDateTime.now().minusMonths(6));
        a1.setDynamicValues(new HashMap<>(Map.of(
                "Asset Model Name", "Dell Latitude 5450",
                "Ownership Model", "Company Owned",
                "Vendor", "Dell Technologies Direct",
                "Purchase Date", LocalDate.now().minusMonths(6).toString(),
                "Warranty Expiry Date", LocalDate.now().plusDays(20).toString()
        )));

        AssetMaster a2 = new AssetMaster();
        a2.setId(2L);
        a2.setAssetId("AST-0002");
        a2.setAssetTag("TAG-LP-102");
        a2.setCategory(laptops);
        a2.setStatus("UNDER_REPAIR");
        a2.setConditionAtStock("DAMAGED");
        a2.setPrice(80000.0);
        a2.setCurrentBookValue(60000.0);
        a2.setCreatedAt(LocalDateTime.now().minusMonths(3));
        a2.setDynamicValues(new HashMap<>(Map.of(
                "Asset Model Name", "MacBook Air M2",
                "Vendor", "Apple India Enterprise",
                "Project Name", "Platform Core"
        )));

        return List.of(a1, a2);
    }

    @Test
    void inventoryReport_filtersByStatusAndReturnsExpectedFields() throws Exception {
        when(servletRequest.getAttribute("X-Tenant-ID")).thenReturn("rohan-local-dev");
        when(assetMasterService.getAllAssets("rohan-local-dev")).thenReturn(sampleAssets());

        mockMvc.perform(post("/api/v1/reports/inventory")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"statuses\":[\"ALLOCATED\"]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].assetTag").value("TAG-LP-101"))
                .andExpect(jsonPath("$[0].assignedTo").value("Rohan Sharma"))
                .andExpect(jsonPath("$[0].price").value(120000.0));
    }

    @Test
    void exportEndpoints_csvAndXlsxReturnValidPayloads() throws Exception {
        when(servletRequest.getAttribute("X-Tenant-ID")).thenReturn("rohan-local-dev");
        when(assetMasterService.getAllAssets("rohan-local-dev")).thenReturn(sampleAssets());

        AssetAllocation alloc = new AssetAllocation();
        alloc.setAsset(sampleAssets().get(0));
        alloc.setEmployee(sampleAssets().get(0).getAssignedToEmployee());
        alloc.setAllocationDate(LocalDate.now().minusDays(10));
        alloc.setConditionAtIssue("GOOD");
        when(assetAllocationRepository.findAllWithDetails()).thenReturn(List.of(alloc));

        MvcResult depCsv = mockMvc.perform(get("/api/v1/reports/depreciation/export?format=csv"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"depreciation_valuation_report.csv\""))
                .andReturn();
        String depBody = depCsv.getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertTrue(depBody.contains("Asset ID,Name,Category,Purchase Date,Purchase Price,Current Book Value,Depreciation Status"));
        assertTrue(depBody.contains("AST-0001"));

        MvcResult depXlsx = mockMvc.perform(get("/api/v1/reports/depreciation/export?format=xlsx"))
                .andExpect(status().isOk())
                .andReturn();
        assertTrue(depXlsx.getResponse().getContentAsByteArray().length > 100);

        MvcResult vendorCsv = mockMvc.perform(get("/api/v1/reports/vendor-spend/export?format=csv"))
                .andExpect(status().isOk())
                .andReturn();
        assertTrue(vendorCsv.getResponse().getContentAsString(StandardCharsets.UTF_8).contains("Dell Technologies Direct"));

        mockMvc.perform(get("/api/v1/reports/issues/export?format=csv")).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/reports/allocations/export?format=csv")).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/reports/compliance/export?format=csv")).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/reports/project-cost/export?format=csv")).andExpect(status().isOk());
    }
}
