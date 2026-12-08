package com.register.example.procurementv2;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.register.example.security.JwtTokenProvider;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.Map;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"features.procurement_v2=true"})
@ActiveProfiles("test")
@AutoConfigureMockMvc
class ProcurementV2SecurityAndTenantIsolationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private ObjectMapper objectMapper;

    private String jwt(String empId, String role, String tenant) {
        return jwtTokenProvider.generateToken(empId,
                Map.of("employeeId", empId, "role", role, "tenant", tenant));
    }

    @Test
    void enforcesAuthenticationTenantClaimHeaderConsistencyAndRolePermissions() throws Exception {
        // 1. Missing token -> 401
        mockMvc.perform(get("/api/procurement-v2/me/permissions"))
                .andExpect(status().isUnauthorized());

        // 2. standalone-dev-token rejected outside dev profile
        mockMvc.perform(get("/api/procurement-v2/me/permissions")
                        .header("Authorization", "Bearer standalone-dev-token"))
                .andExpect(status().isUnauthorized());

        // 3. Valid JWT missing tenant claim -> 401
        String noTenantJwt = jwtTokenProvider.generateToken("EMP-X", Map.of("employeeId", "EMP-X", "role", "ADMIN"));
        mockMvc.perform(get("/api/procurement-v2/me/permissions")
                        .header("Authorization", "Bearer " + noTenantJwt))
                .andExpect(status().isUnauthorized());

        // 4. Cross-tenant X-Tenant-ID header mismatch -> 403
        String tenantAJwt = jwt("EMP-A-ADM", "ADMIN", "tenant-a");
        mockMvc.perform(get("/api/procurement-v2/me/permissions")
                        .header("Authorization", "Bearer " + tenantAJwt)
                        .header("X-Tenant-ID", "tenant-b"))
                .andExpect(status().isForbidden());

        // 5. EMPLOYEE default role cannot access settings or supplier management
        String empJwt = jwt("EMP-A-1", "EMPLOYEE", "tenant-a");
        mockMvc.perform(get("/api/procurement-v2/me/permissions")
                        .header("Authorization", "Bearer " + empJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.permissions", hasItem("purchase:create")))
                .andExpect(jsonPath("$.permissions", not(hasItem("finance:settings"))));

        mockMvc.perform(get("/api/procurement-v2/settings")
                        .header("Authorization", "Bearer " + empJwt))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/procurement-v2/suppliers")
                        .header("Authorization", "Bearer " + empJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vendorName\":\"Blocked Vendor Ltd\"}"))
                .andExpect(status().isForbidden());

        // 6. Granting PROCUREMENT_OFFICER role in Settings gives supplier:manage to EMP-A-1
        mockMvc.perform(post("/api/procurement-v2/settings/roles")
                        .header("Authorization", "Bearer " + tenantAJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"employeeId\":\"EMP-A-1\",\"roleCode\":\"PROCUREMENT_OFFICER\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/procurement-v2/suppliers")
                        .header("Authorization", "Bearer " + empJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vendorName\":\"Acme Corp Pvt. Ltd.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.vendorName").value("Acme Corp Pvt. Ltd."));
    }

    @Test
    void enforcesStrictCrossTenantDataIsolation() throws Exception {
        String adminA = jwt("ADM-A", "ADMIN", "iso-tenant-a");
        String adminB = jwt("ADM-B", "ADMIN", "iso-tenant-b");

        // Tenant A creates a cost centre and supplier
        MvcResult ccRes = mockMvc.perform(post("/api/procurement-v2/settings/cost-centres")
                        .header("Authorization", "Bearer " + adminA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"CC-ALPHA\",\"name\":\"Alpha Dept\"}"))
                .andExpect(status().isOk())
                .andReturn();
        long ccId = objectMapper.readTree(ccRes.getResponse().getContentAsString()).get("id").asLong();

        MvcResult supRes = mockMvc.perform(post("/api/procurement-v2/suppliers")
                        .header("Authorization", "Bearer " + adminA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vendorName\":\"Tenant A Secret Supplier Pvt Ltd\",\"gstin\":\"29AAACD1234E1Z5\"}"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode supNode = objectMapper.readTree(supRes.getResponse().getContentAsString());
        long supId = supNode.get("id").asLong();
        long approvalReqId = supNode.get("approval").get("request").get("id").asLong();

        // Tenant B cannot view or modify Tenant A's supplier, approval, or cost centre
        mockMvc.perform(get("/api/procurement-v2/suppliers/" + supId)
                        .header("Authorization", "Bearer " + adminB))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/procurement-v2/settings/cost-centres/" + ccId)
                        .header("Authorization", "Bearer " + adminB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"CC-ALPHA\",\"name\":\"Hacked\"}"))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/procurement-v2/suppliers/" + supId + "/approve")
                        .header("Authorization", "Bearer " + adminB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/procurement-v2/approvals/" + approvalReqId)
                        .header("Authorization", "Bearer " + adminB))
                .andExpect(status().isNotFound());

        // Tenant B supplier list does not leak Tenant A supplier
        mockMvc.perform(get("/api/procurement-v2/suppliers")
                        .header("Authorization", "Bearer " + adminB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].vendorName", not(hasItem("Tenant A Secret Supplier Pvt Ltd"))));
    }
}
