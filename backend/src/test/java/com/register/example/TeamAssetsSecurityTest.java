package com.register.example;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.register.example.controller.AssetMasterController;
import com.register.example.controller.AssetRequestController;
import com.register.example.controller.TeamAssetController;
import com.register.example.entity.AssetCategory;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.Employee;
import com.register.example.repository.AssetAllocationRepository;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.repository.EmployeeRepository;
import com.register.example.service.AssetRequestService;
import com.register.example.service.TeamSecurityHelper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDate;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TeamAssetsSecurityTest {

    @Mock private EmployeeRepository employeeRepository;
    @Mock private AssetMasterRepository assetMasterRepository;
    @Mock private AssetAllocationRepository allocationRepository;
    @Mock private AssetRequestService assetRequestService;

    private TeamSecurityHelper teamSecurityHelper;
    private MockHttpServletRequest servletRequest;
    private TeamAssetController teamAssetController;
    private AssetMasterController assetMasterController;
    private AssetRequestController assetRequestController;

    private Employee rohanMgr;
    private Employee rohanSelfReport;
    private Employee rohanReport;
    private Employee t100Report;
    private Employee otherMgrRohan;
    private Employee adminRohan;
    private Employee adminT100;
    private Employee normalEmp;

    @BeforeEach
    void setUp() {
        teamSecurityHelper = new TeamSecurityHelper();
        servletRequest = new MockHttpServletRequest();

        teamAssetController = new TeamAssetController(employeeRepository, assetMasterRepository, allocationRepository, servletRequest);
        ReflectionTestUtils.setField(teamAssetController, "teamSecurityHelper", teamSecurityHelper);

        assetMasterController = new AssetMasterController(null, null, servletRequest, null, employeeRepository, assetMasterRepository, allocationRepository, null);
        ReflectionTestUtils.setField(assetMasterController, "teamSecurityHelper", teamSecurityHelper);

        assetRequestController = new AssetRequestController();
        ReflectionTestUtils.setField(assetRequestController, "assetRequestService", assetRequestService);
        ReflectionTestUtils.setField(assetRequestController, "teamSecurityHelper", teamSecurityHelper);
        ReflectionTestUtils.setField(assetRequestController, "employeeRepository", employeeRepository);

        rohanMgr = makeEmp("rohan_EMP001", "Rohan", "V", "MANAGER", "rohan", null);
        rohanSelfReport = makeEmp("rohan_01", "emp", "1", "UI/UX", "rohan", "rohan_01");
        rohanReport = makeEmp("EMP001-366ed5dc", "Test", "User", null, "rohan", "rohan_EMP001");
        rohanReport.setJoiningDate(LocalDate.of(2026, 11, 1));
        t100Report = makeEmp("EMP001-7e73298a", "Test", "User", null, "T100", "rohan_EMP001");
        otherMgrRohan = makeEmp("rohan_EMP003", "Rajesh", "Kumar", "MANAGER", "rohan", null);
        adminRohan = makeEmp("rohan_admin", "Rohan", "Admin", "ADMIN", "rohan", null);
        adminT100 = makeEmp("t100_admin", "T100", "Admin", "ADMIN", "T100", null);
        normalEmp = makeEmp("rohan_EMP004", "Neha", "Gupta", "EMPLOYEE", "rohan", "rohan_EMP003");

        lenient().when(employeeRepository.findByTenantIdAndEmployeeId("rohan", "rohan_EMP001")).thenReturn(Optional.of(rohanMgr));
        lenient().when(employeeRepository.findByTenantIdAndEmployeeId("rohan", "rohan_01")).thenReturn(Optional.of(rohanSelfReport));
        lenient().when(employeeRepository.findByTenantIdAndEmployeeId("rohan", "rohan_EMP003")).thenReturn(Optional.of(otherMgrRohan));
        lenient().when(employeeRepository.findByTenantIdAndEmployeeId("rohan", "rohan_admin")).thenReturn(Optional.of(adminRohan));
        lenient().when(employeeRepository.findByTenantIdAndEmployeeId("T100", "t100_admin")).thenReturn(Optional.of(adminT100));
        lenient().when(employeeRepository.findByTenantIdAndEmployeeId("rohan", "rohan_EMP004")).thenReturn(Optional.of(normalEmp));
        lenient().when(employeeRepository.findByAssignedManagerIdIn(anyCollection())).thenReturn(Arrays.asList(rohanReport, t100Report));
        lenient().when(assetMasterRepository.findByAssignedToEmployee_EmployeeIdInAndActiveTrueAndTenantId(anyList(), eq("rohan")))
                .thenReturn(Collections.emptyList());
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private Employee makeEmp(String id, String fn, String ln, String role, String tenant, String mgr) {
        Employee e = new Employee();
        e.setEmployeeId(id);
        e.setFirstName(fn);
        e.setLastName(ln);
        e.setRole(role);
        e.setTenantId(tenant);
        e.setAssignedManagerId(mgr);
        e.setActive("yes");
        return e;
    }

    private void authAs(String empId, String role, String tenant) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(empId, null, List.of(new SimpleGrantedAuthority("ROLE_" + role)))
        );
        servletRequest.setAttribute("X-Tenant-ID", tenant);
    }

    @Test
    void case1_rohanSeesOnlySameTenantDirectReport() {
        authAs("rohan_EMP001", "MANAGER", "rohan");
        ResponseEntity<?> resp = teamAssetController.getTeamAssets(null);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> list = (List<Map<String, Object>>) resp.getBody();
        assertNotNull(list);
        assertEquals(1, list.size());
        assertEquals("EMP001-366ed5dc", list.get(0).get("id"));
        assertEquals("2026-11-01", list.get(0).get("joiningDate"));
    }

    @Test
    void case2_managerRequestingDifferentManagerGets403() {
        authAs("rohan_EMP001", "MANAGER", "rohan");
        assertEquals(HttpStatus.FORBIDDEN, teamAssetController.getTeamAssets("rohan_EMP003").getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assetMasterController.getTeamAssets("rohan_EMP003").getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assetRequestController.getTeamRequests("rohan_EMP003", servletRequest).getStatusCode());
    }

    @Test
    void case3_crossTenantManagerGets403() {
        authAs("t100_mgr", "MANAGER", "T100");
        assertEquals(HttpStatus.FORBIDDEN, teamAssetController.getTeamAssets("rohan_EMP001").getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assetMasterController.getTeamAssets("rohan_EMP001").getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assetRequestController.getTeamRequests("rohan_EMP001", servletRequest).getStatusCode());
    }

    @Test
    void case4_normalEmployeeGetsEmptyForSelfAnd403ForOther() {
        authAs("rohan_EMP004", "EMPLOYEE", "rohan");
        when(employeeRepository.findByAssignedManagerIdIn(anyCollection())).thenReturn(Collections.emptyList());

        ResponseEntity<?> selfResp = teamAssetController.getTeamAssets(null);
        assertEquals(HttpStatus.OK, selfResp.getStatusCode());
        assertTrue(((List<?>) selfResp.getBody()).isEmpty());

        assertEquals(HttpStatus.FORBIDDEN, teamAssetController.getTeamAssets("rohan_EMP001").getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assetMasterController.getTeamAssets("rohan_EMP001").getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assetRequestController.getTeamRequests("rohan_EMP001", servletRequest).getStatusCode());
    }

    @Test
    void case5_sameTenantAdminAllowedCrossTenantAdminForbidden() {
        authAs("rohan_admin", "ADMIN", "rohan");
        assertEquals(HttpStatus.OK, teamAssetController.getTeamAssets("rohan_EMP001").getStatusCode());
        assertEquals(HttpStatus.OK, assetMasterController.getTeamAssets("rohan_EMP001").getStatusCode());
        assertEquals(HttpStatus.OK, assetRequestController.getTeamRequests("rohan_EMP001", servletRequest).getStatusCode());

        authAs("t100_admin", "ADMIN", "T100");
        assertEquals(HttpStatus.FORBIDDEN, teamAssetController.getTeamAssets("rohan_EMP001").getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assetMasterController.getTeamAssets("rohan_EMP001").getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, assetRequestController.getTeamRequests("rohan_EMP001", servletRequest).getStatusCode());
    }

    @Test
    void case6_unauthenticatedGets401() {
        SecurityContextHolder.clearContext();
        assertEquals(HttpStatus.UNAUTHORIZED, teamAssetController.getTeamAssets(null).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED, assetMasterController.getTeamAssets("rohan_EMP001").getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED, assetRequestController.getTeamRequests("rohan_EMP001", servletRequest).getStatusCode());
    }

    @Test
    void case9_selfReportingManagerExcludedFromOwnTeam() {
        authAs("rohan_01", "UI/UX", "rohan");
        when(employeeRepository.findByAssignedManagerIdIn(anyCollection())).thenReturn(List.of(rohanSelfReport));
        ResponseEntity<?> resp = teamAssetController.getTeamAssets(null);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        assertTrue(((List<?>) resp.getBody()).isEmpty());
    }

    @Test
    void case10_financialKeysStrippedFromTeamResponse() throws Exception {
        authAs("rohan_EMP001", "MANAGER", "rohan");
        AssetMaster asset = new AssetMaster();
        asset.setId(99L);
        asset.setTenantId("rohan");
        asset.setAssignedToEmployee(rohanReport);
        AssetCategory cat = new AssetCategory();
        cat.setName("Laptop");
        asset.setCategory(cat);
        Map<String, String> dv = new HashMap<>();
        dv.put("Asset Model Name", "ThinkPad X1");
        dv.put("Configurations", "16GB RAM");
        dv.put("Location", "Delhi HQ");
        dv.put("Purchase Price", "120000");
        dv.put("Vendor Name", "Acme Corp");
        dv.put("Invoice Number", "INV-99");
        asset.setDynamicValues(dv);
        Map<String, Object> specs = new HashMap<>();
        specs.put("RAM", "16GB");
        specs.put("purchaseCost", 120000);
        specs.put("bookValue", 90000);
        asset.setTechnicalSpecs(specs);

        when(assetMasterRepository.findByAssignedToEmployee_EmployeeIdInAndActiveTrueAndTenantId(anyList(), eq("rohan")))
                .thenReturn(List.of(asset));

        ResponseEntity<?> resp = teamAssetController.getTeamAssets(null);
        assertEquals(HttpStatus.OK, resp.getStatusCode());
        String json = new ObjectMapper().registerModule(new JavaTimeModule()).writeValueAsString(resp.getBody()).toLowerCase();
        assertTrue(json.contains("16gb ram"));
        assertTrue(json.contains("delhi hq"));
        assertFalse(json.contains("price"));
        assertFalse(json.contains("cost"));
        assertFalse(json.contains("purchase"));
        assertFalse(json.contains("vendor"));
        assertFalse(json.contains("invoice"));
        assertFalse(json.contains("book"));
    }

    @Test
    void returnRequestEnforcesTenantAndHolder() {
        authAs("rohan_EMP001", "MANAGER", "rohan");
        AssetMaster unheld = new AssetMaster();
        unheld.setId(50L);
        unheld.setTenantId("rohan");
        unheld.setAssignedToEmployee(null);
        when(assetMasterRepository.findById(50L)).thenReturn(Optional.of(unheld));
        assertEquals(HttpStatus.FORBIDDEN, teamAssetController.requestReturn(50L).getStatusCode());

        AssetMaster crossTenant = new AssetMaster();
        crossTenant.setId(51L);
        crossTenant.setTenantId("T100");
        crossTenant.setAssignedToEmployee(t100Report);
        when(assetMasterRepository.findById(51L)).thenReturn(Optional.of(crossTenant));
        assertEquals(HttpStatus.FORBIDDEN, teamAssetController.requestReturn(51L).getStatusCode());
    }

    @Test
    void employeeAssetsEndpointEnforcesSelfManagerAdminAndDeniesOthers() {
        // Same employee -> 200
        lenient().when(employeeRepository.findByTenantIdAndEmployeeId("rohan", "EMP001-366ed5dc"))
                .thenReturn(Optional.of(rohanReport));
        authAs("EMP001-366ed5dc", "EMPLOYEE", "rohan");
        assertEquals(HttpStatus.OK, assetMasterController.getAssetsByEmployeeId("EMP001-366ed5dc").getStatusCode());

        // Direct manager of same tenant -> 200
        authAs("rohan_EMP001", "MANAGER", "rohan");
        assertEquals(HttpStatus.OK, assetMasterController.getAssetsByEmployeeId("EMP001-366ed5dc").getStatusCode());

        // Same-tenant Admin -> 200
        authAs("rohan_admin", "ADMIN", "rohan");
        assertEquals(HttpStatus.OK, assetMasterController.getAssetsByEmployeeId("EMP001-366ed5dc").getStatusCode());

        // Unrelated coworker in same tenant -> 403
        authAs("rohan_EMP004", "EMPLOYEE", "rohan");
        assertEquals(HttpStatus.FORBIDDEN, assetMasterController.getAssetsByEmployeeId("EMP001-366ed5dc").getStatusCode());

        // Cross-tenant Admin -> 403
        authAs("t100_admin", "ADMIN", "T100");
        assertEquals(HttpStatus.FORBIDDEN, assetMasterController.getAssetsByEmployeeId("EMP001-366ed5dc").getStatusCode());
    }
}
