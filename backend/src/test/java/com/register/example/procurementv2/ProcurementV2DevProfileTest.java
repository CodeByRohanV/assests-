package com.register.example.procurementv2;

import com.register.example.security.JwtTokenProvider;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {"features.procurement_v2=true"})
@ActiveProfiles({"test", "dev"})
@AutoConfigureMockMvc
class ProcurementV2DevProfileTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Test
    void devTokenAllowedOnlyUnderDevProfile() throws Exception {
        mockMvc.perform(get("/api/procurement-v2/me/permissions")
                        .header("Authorization", "Bearer standalone-dev-token")
                        .header("X-Tenant-ID", "rohan-local-dev"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tenantId").value("rohan-local-dev"))
                .andExpect(jsonPath("$.roles[0]").value("ADMIN"));

        // Even under dev profile, real JWT still enforces cross-tenant header check
        String jwtA = jwtTokenProvider.generateToken("EMP-A",
                java.util.Map.of("employeeId", "EMP-A", "role", "ADMIN", "tenant", "tenant-a"));
        mockMvc.perform(get("/api/procurement-v2/me/permissions")
                        .header("Authorization", "Bearer " + jwtA)
                        .header("X-Tenant-ID", "tenant-b"))
                .andExpect(status().isForbidden());
    }
}
