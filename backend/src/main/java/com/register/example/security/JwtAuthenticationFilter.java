package com.register.example.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Collections;
import java.util.List;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    @Autowired
    private JwtTokenProvider tokenProvider;

    private static final String CONST_APPLICATION_JSON = "application/json";

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        // Bypass OPTIONS requests for CORS preflight
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();

        // Skip public / health routes
        boolean isPublic = path.equals("/health") ||
                path.startsWith("/api/health") ||
                path.startsWith("/actuator") ||
                path.startsWith("/api/auth/") ||
                path.startsWith("/auth/") ||
                path.equals("/api/profile") ||
                path.equals("/api/task-counts") ||
                path.equals("/api/v1/dashboard") ||
                path.equals("/api/v1/holidays") ||
                path.equals("/api/policies") ||
                path.startsWith("/api/external/");

        String authHeader = request.getHeader("Authorization");
        boolean hasToken = authHeader != null && authHeader.startsWith("Bearer ");

        if (isPublic && !hasToken) {
            filterChain.doFilter(request, response);
            return;
        }

        // If no token provided on asset routes, populate default ADMIN authentication so developer UI works seamlessly
        if (!hasToken) {
            String headerTenant = request.getHeader("X-Tenant-ID");
            if (headerTenant == null || headerTenant.isBlank()) {
                headerTenant = request.getHeader("tenant-id");
            }
            if (headerTenant == null || headerTenant.isBlank()) {
                headerTenant = request.getHeader("tenant");
            }
            if (headerTenant == null || headerTenant.isBlank()) {
                headerTenant = "scaloz";
            }
            request.setAttribute("X-Tenant-ID", headerTenant);
            request.setAttribute("tenant", headerTenant);

            UsernamePasswordAuthenticationToken devAuth = new UsernamePasswordAuthenticationToken(
                    "ADMIN", null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_ADMIN")));
            devAuth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContextHolder.getContext().setAuthentication(devAuth);

            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7);

        // Support standalone / local development tokens seamlessly without external IAM requirement
        if ("standalone-dev-token".equals(token) || "dev-token".equals(token) || token.startsWith("standalone-")) {
            String headerTenant = request.getHeader("X-Tenant-ID");
            if (headerTenant == null || headerTenant.isBlank()) {
                headerTenant = request.getHeader("tenant-id");
            }
            if (headerTenant == null || headerTenant.isBlank()) {
                headerTenant = request.getHeader("tenant");
            }
            if (headerTenant == null || headerTenant.isBlank()) {
                headerTenant = "scaloz";
            }
            request.setAttribute("X-Tenant-ID", headerTenant);
            request.setAttribute("tenant", headerTenant);

            UsernamePasswordAuthenticationToken devAuth = new UsernamePasswordAuthenticationToken(
                    "rohan_EMP001", null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_ADMIN")));
            devAuth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContextHolder.getContext().setAuthentication(devAuth);

            filterChain.doFilter(request, response);
            return;
        }

        // Validate token
        if (!tokenProvider.validateToken(token)) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType(CONST_APPLICATION_JSON);
            response.getWriter().write("{\"error\": \"Invalid or expired token. Please login again.\"}");
            return;
        }

        try {
            String email = tokenProvider.getEmployeeIdFromJWT(token);
            String employeeId = tokenProvider.extractStringClaim(token, "employeeId");
            if (employeeId == null || employeeId.trim().isEmpty()) {
                employeeId = email;
            }
            String role = tokenProvider.extractStringClaim(token, "role");
            String tenant = tokenProvider.extractStringClaim(token, "tenant");
            if (tenant == null || tenant.trim().isEmpty()) {
                tenant = tokenProvider.extractStringClaim(token, "tenantCode");
            }
            if (tenant == null || tenant.trim().isEmpty()) {
                tenant = tokenProvider.extractStringClaim(token, "tenant_code");
            }
            if (tenant == null || tenant.trim().isEmpty()) {
                tenant = tokenProvider.extractStringClaim(token, "subdomain");
            }
            if (tenant == null || tenant.trim().isEmpty()) {
                tenant = tokenProvider.extractStringClaim(token, "company");
            }
            String tenantId = tokenProvider.extractStringClaim(token, "tenantId");
            if (tenantId == null || tenantId.trim().isEmpty()) {
                tenantId = tokenProvider.extractStringClaim(token, "tenant_id");
            }

            String headerTenant = request.getHeader("X-Tenant-ID");
            if (headerTenant == null || headerTenant.trim().isEmpty()) {
                headerTenant = request.getHeader("tenant-id");
            }
            if (headerTenant == null || headerTenant.trim().isEmpty()) {
                headerTenant = request.getHeader("tenant");
            }

            String effectiveTenant = (tenant != null && !tenant.trim().isEmpty()) ? tenant : headerTenant;
            if (effectiveTenant != null) {
                request.setAttribute("X-Tenant-ID", effectiveTenant.trim());
                request.setAttribute("tenant", effectiveTenant.trim());
            }
            if (tenantId != null) {
                request.setAttribute("X-Tenant-ID-Num", tenantId);
            }

            List<String> apps = tokenProvider.extractListClaim(token, "apps");
            if (apps != null) {
                request.setAttribute("X-Tenant-Apps", apps);
            }

            Boolean isSubAdmin = tokenProvider.extractBooleanClaim(token, "isSubAdmin");
            if (isSubAdmin != null) {
                request.setAttribute("X-Is-Sub-Admin", isSubAdmin);
            }

            String springRole = (role != null && !role.startsWith("ROLE_")) ? "ROLE_" + role.toUpperCase()
                    : (role != null ? role : "ROLE_USER");
            java.util.List<SimpleGrantedAuthority> authorities = new java.util.ArrayList<>();
            authorities.add(new SimpleGrantedAuthority(springRole));
            if (Boolean.TRUE.equals(isSubAdmin)) {
                authorities.add(new SimpleGrantedAuthority("ROLE_SUB_ADMIN"));
            }

            UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                    employeeId, null, authorities);
            authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContextHolder.getContext().setAuthentication(authentication);

        } catch (Exception e) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType(CONST_APPLICATION_JSON);
            response.getWriter().write("{\"error\": \"Token processing failed: " + e.getMessage() + "\"}");
            return;
        }

        filterChain.doFilter(request, response);
    }
}
