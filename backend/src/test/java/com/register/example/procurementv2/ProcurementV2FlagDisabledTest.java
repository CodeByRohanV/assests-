package com.register.example.procurementv2;

import com.register.example.security.JwtTokenProvider;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = {"features.procurement_v2=false"})
@ActiveProfiles("test")
@AutoConfigureMockMvc
class ProcurementV2FlagDisabledTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Test
    void v2EndpointsReturn404WhenFlagOffAndRequireAuthEvenThen() throws Exception {
        // 1. Unauthenticated request is rejected with 401
        mockMvc.perform(get("/api/procurement-v2/settings"))
                .andExpect(status().isUnauthorized());

        // 2. Dev fallback token is rejected outside dev profile
        mockMvc.perform(get("/api/procurement-v2/settings")
                        .header("Authorization", "Bearer standalone-dev-token"))
                .andExpect(status().isUnauthorized());

        // 3. Authenticated ADMIN request returns 404 because feature flag is OFF
        String adminJwt = jwtTokenProvider.generateToken("EMP-ADMIN",
                Map.of("employeeId", "EMP-ADMIN", "role", "ADMIN", "tenant", "tenant-a"));
        mockMvc.perform(get("/api/procurement-v2/me/permissions")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isNotFound());

        // 4. Legacy endpoints remain completely unaffected
        mockMvc.perform(get("/api/asset-vendors")
                        .header("X-Tenant-ID", "scaloz"))
                .andExpect(status().isOk());
    }
}
