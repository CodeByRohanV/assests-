package com.register.example.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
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

    @Autowired(required = false)
    private Environment environment;

    private static final String CONST_APPLICATION_JSON = "application/json";

    private boolean isDevProfileActive() {
        if (environment == null) {
            return false;
        }
        for (String profile : environment.getActiveProfiles()) {
            if ("dev".equalsIgnoreCase(profile)) {
                return true;
            }
        }
        return false;
    }

    private String normalizeTenantForCompare(String value) {
        return value == null ? "" : value.trim().replace('_', '-').toLowerCase(java.util.Locale.ROOT);
    }

    private String resolveHeaderTenant(HttpServletRequest request) {
        String headerTenant = request.getHeader("X-Tenant-ID");
        if (headerTenant == null || headerTenant.isBlank()) {
            headerTenant = request.getHeader("tenant-id");
        }
        if (headerTenant == null || headerTenant.isBlank()) {
            headerTenant = request.getHeader("tenant");
        }
        return (headerTenant == null || headerTenant.isBlank()) ? null : headerTenant.trim();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        // Bypass OPTIONS requests for CORS preflight
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        boolean isV2Api = path != null && (path.equals("/api/procurement-v2") || path.startsWith("/api/procurement-v2/"));
        boolean isDevProfile = isDevProfileActive();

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

        // For V2 Procurement APIs, require authentication (no anonymous ADMIN fallback outside dev profile)
        if (!hasToken) {
            if (isV2Api && !isDevProfile) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType(CONST_APPLICATION_JSON);
                response.getWriter().write("{\"error\": \"Authentication required for Procurement V2 APIs.\"}");
                return;
            }
            String headerTenant = resolveHeaderTenant(request);
            if (headerTenant == null) {
                headerTenant = "scaloz";
            }
            request.setAttribute("X-Tenant-ID", headerTenant);
            request.setAttribute("tenant", headerTenant);
            if (isV2Api) {
                request.setAttribute("V2_JWT_TENANT", headerTenant);
                request.setAttribute("V2_DEV_FALLBACK", Boolean.TRUE);
            }

            String devPrincipal = request.getHeader("X-Employee-ID");
            if (devPrincipal != null) {
                devPrincipal = devPrincipal.trim();
                if (devPrincipal.isEmpty() || "ADMIN".equalsIgnoreCase(devPrincipal)) {
                    devPrincipal = null;
                }
            }
            UsernamePasswordAuthenticationToken devAuth = new UsernamePasswordAuthenticationToken(
                    devPrincipal, null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_ADMIN")));
            devAuth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
            SecurityContextHolder.getContext().setAuthentication(devAuth);

            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(7);

        // Support standalone / local development tokens seamlessly without external IAM requirement (for V2 only under dev profile)
        if ("standalone-dev-token".equals(token) || "dev-token".equals(token) || token.startsWith("standalone-")) {
            if (isV2Api && !isDevProfile) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                response.setContentType(CONST_APPLICATION_JSON);
                response.getWriter().write("{\"error\": \"Development fallback token is disabled for Procurement V2 outside dev profile.\"}");
                return;
            }
            String headerTenant = resolveHeaderTenant(request);
            if (headerTenant == null) {
                headerTenant = "scaloz";
            }
            request.setAttribute("X-Tenant-ID", headerTenant);
            request.setAttribute("tenant", headerTenant);
            if (isV2Api) {
                request.setAttribute("V2_JWT_TENANT", headerTenant);
                request.setAttribute("V2_DEV_FALLBACK", Boolean.TRUE);
            }

            String devPrincipal = request.getHeader("X-Employee-ID");
            if (devPrincipal != null) {
                devPrincipal = devPrincipal.trim();
                if (devPrincipal.isEmpty() || "ADMIN".equalsIgnoreCase(devPrincipal)) {
                    devPrincipal = null;
                }
            }
            UsernamePasswordAuthenticationToken devAuth = new UsernamePasswordAuthenticationToken(
                    devPrincipal, null, Collections.singletonList(new SimpleGrantedAuthority("ROLE_ADMIN")));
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

            String headerTenant = resolveHeaderTenant(request);
            String jwtTenant = (tenant != null && !tenant.trim().isEmpty()) ? tenant.trim()
                    : (tenantId != null && !tenantId.trim().isEmpty() ? tenantId.trim() : null);

            if (jwtTenant != null && headerTenant != null
                    && !normalizeTenantForCompare(headerTenant).equals(normalizeTenantForCompare(jwtTenant))) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                response.setContentType(CONST_APPLICATION_JSON);
                response.getWriter().write("{\"error\": \"Cross-tenant access denied: tenant header does not match authenticated token.\"}");
                return;
            }

            if (isV2Api) {
                if (jwtTenant == null) {
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.setContentType(CONST_APPLICATION_JSON);
                    response.getWriter().write("{\"error\": \"Authenticated JWT missing required tenant claim.\"}");
                    return;
                }
                request.setAttribute("V2_JWT_TENANT", jwtTenant);
                request.setAttribute("X-Tenant-ID", jwtTenant);
                request.setAttribute("tenant", jwtTenant);
            } else {
                String effectiveTenant = (jwtTenant != null) ? jwtTenant : headerTenant;
                if (effectiveTenant != null) {
                    request.setAttribute("X-Tenant-ID", effectiveTenant.trim());
                    request.setAttribute("tenant", effectiveTenant.trim());
                }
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

            String jwtFirstName = tokenProvider.extractStringClaim(token, "firstName");
            String jwtLastName = tokenProvider.extractStringClaim(token, "lastName");
            String jwtName = tokenProvider.extractStringClaim(token, "name");
            if (jwtName == null || jwtName.isBlank()) {
                jwtName = tokenProvider.extractStringClaim(token, "fullName");
            }
            String resolvedJwtName = ((jwtFirstName != null ? jwtFirstName.trim() : "") + " "
                    + (jwtLastName != null ? jwtLastName.trim() : "")).trim();
            if (resolvedJwtName.isEmpty() && jwtName != null && !jwtName.isBlank()) {
                resolvedJwtName = jwtName.trim();
            }
            if (!resolvedJwtName.isEmpty()) {
                request.setAttribute("X-JWT-Employee-Name", resolvedJwtName);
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
