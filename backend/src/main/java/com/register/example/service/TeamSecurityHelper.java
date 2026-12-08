package com.register.example.service;

import com.register.example.entity.Employee;
import com.register.example.entity.OrgChart;
import com.register.example.repository.EmployeeRepository;
import com.register.example.repository.OrgChartRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.util.*;

/**
 * Shared tenant-isolation, caller-authorization, and financial-privacy helper
 * for Team Assets endpoints in Asset Inventory.
 */
@Component
public class TeamSecurityHelper {

    private static final List<String> BLOCKED_FINANCIAL_TERMS = Arrays.asList(
            "price", "cost", "purchase", "value", "amount", "invoice", "vendor", "book", "depreciation"
    );

    private static final Set<String> ALLOWED_DYNAMIC_KEYS = new HashSet<>(Arrays.asList(
            "configurations", "configuration", "location"
    ));

    public static class TeamAuthContext {
        public final String callerId;
        public final String targetManagerId;
        public final String tenantId;
        public final Employee caller;
        public final Employee targetManager;
        public final boolean callerIsAdminOrHr;
        public final ResponseEntity<?> errorResponse;

        private TeamAuthContext(String callerId, String targetManagerId, String tenantId,
                                Employee caller, Employee targetManager, boolean callerIsAdminOrHr,
                                ResponseEntity<?> errorResponse) {
            this.callerId = callerId;
            this.targetManagerId = targetManagerId;
            this.tenantId = tenantId;
            this.caller = caller;
            this.targetManager = targetManager;
            this.callerIsAdminOrHr = callerIsAdminOrHr;
            this.errorResponse = errorResponse;
        }

        public static TeamAuthContext error(ResponseEntity<?> resp) {
            return new TeamAuthContext(null, null, null, null, null, false, resp);
        }

        public static TeamAuthContext ok(String callerId, String targetManagerId, String tenantId,
                                         Employee caller, Employee targetManager, boolean callerIsAdminOrHr) {
            return new TeamAuthContext(callerId, targetManagerId, tenantId, caller, targetManager, callerIsAdminOrHr, null);
        }
    }

    public String getAuthenticatedEmployeeId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getPrincipal() != null) {
            String principal = auth.getPrincipal().toString().trim();
            if (!principal.isEmpty() && !"anonymousUser".equalsIgnoreCase(principal)) {
                return principal;
            }
        }
        return null;
    }

    public String getVerifiedTenantId(HttpServletRequest request) {
        if (request == null) return null;
        Object attr = request.getAttribute("X-Tenant-ID");
        if (attr == null) return null;
        String t = attr.toString().trim();
        return t.isEmpty() ? null : t;
    }

    public boolean isSameEmployee(String id1, String id2) {
        if (id1 == null || id2 == null) return false;
        String t1 = id1.trim();
        String t2 = id2.trim();
        if (t1.isEmpty() || t2.isEmpty()) return false;
        if (t1.equalsIgnoreCase(t2)) return true;
        String clean1 = t1.contains("_") ? t1.substring(t1.lastIndexOf("_") + 1) : t1;
        String clean2 = t2.contains("_") ? t2.substring(t2.lastIndexOf("_") + 1) : t2;
        if (clean1.equalsIgnoreCase(clean2)) return true;
        String hyphen1 = t1.contains("-") ? t1.substring(t1.lastIndexOf("-") + 1) : t1;
        String hyphen2 = t2.contains("-") ? t2.substring(t2.lastIndexOf("-") + 1) : t2;
        return hyphen1.equalsIgnoreCase(hyphen2);
    }

    public boolean isSameTenant(String recordTenant, String callerTenant) {
        if (callerTenant == null || callerTenant.isBlank()) return false;
        if (recordTenant == null || recordTenant.isBlank()) return false;
        return callerTenant.trim().equalsIgnoreCase(recordTenant.trim());
    }

    public Employee findEmployeeInTenant(EmployeeRepository repo, String employeeId, String tenantId) {
        if (employeeId == null || employeeId.isBlank() || tenantId == null || tenantId.isBlank()) {
            return null;
        }
        Optional<Employee> direct = repo.findByTenantIdAndEmployeeId(tenantId, employeeId.trim());
        if (direct.isPresent()) {
            return direct.get();
        }
        List<Employee> candidates = repo.findByEmployeeIdOrSuffix(employeeId.trim());
        if (candidates != null) {
            for (Employee e : candidates) {
                if (isSameTenant(e.getTenantId(), tenantId) && isSameEmployee(e.getEmployeeId(), employeeId)) {
                    return e;
                }
            }
        }
        return null;
    }

    public boolean isAdminOrHr(Employee emp, Authentication auth) {
        if (emp != null && emp.getRole() != null) {
            String role = emp.getRole().toUpperCase();
            if (role.contains("ADMIN") || role.contains("HR")) {
                return true;
            }
        }
        if (auth != null && auth.getAuthorities() != null) {
            return auth.getAuthorities().stream().anyMatch(a -> {
                String aStr = a.getAuthority().toUpperCase();
                return aStr.contains("ADMIN") || aStr.contains("HR") || aStr.contains("SUB_ADMIN");
            });
        }
        return false;
    }

    public TeamAuthContext authorizeTeamAccess(String requestedManagerId,
                                               HttpServletRequest request,
                                               EmployeeRepository employeeRepository) {
        String callerId = getAuthenticatedEmployeeId();
        if (callerId == null) {
            return TeamAuthContext.error(
                    ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"))
            );
        }

        String tenantId = getVerifiedTenantId(request);
        if (tenantId == null) {
            return TeamAuthContext.error(
                    ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Tenant context is required"))
            );
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Employee caller = findEmployeeInTenant(employeeRepository, callerId, tenantId);
        boolean callerIsAdminOrHr = isAdminOrHr(caller, auth);

        String targetManagerId = (requestedManagerId != null && !requestedManagerId.isBlank())
                ? requestedManagerId.trim()
                : callerId;

        if (!isSameEmployee(callerId, targetManagerId) && !callerIsAdminOrHr) {
            return TeamAuthContext.error(
                    ResponseEntity.status(HttpStatus.FORBIDDEN)
                            .body(Map.of("error", "Access denied: you can only view your own team"))
            );
        }

        Employee targetManager = isSameEmployee(callerId, targetManagerId)
                ? caller
                : findEmployeeInTenant(employeeRepository, targetManagerId, tenantId);

        if (!isSameEmployee(callerId, targetManagerId) && targetManager == null) {
            return TeamAuthContext.error(
                    ResponseEntity.status(HttpStatus.FORBIDDEN)
                            .body(Map.of("error", "Access denied: manager not found in your organization"))
            );
        }

        return TeamAuthContext.ok(callerId, targetManagerId, tenantId, caller, targetManager, callerIsAdminOrHr);
    }

    public ResponseEntity<?> authorizeEmployeeAssetsAccess(String requestedEmployeeId,
                                                           HttpServletRequest request,
                                                           EmployeeRepository employeeRepository,
                                                           OrgChartRepository orgChartRepository) {
        String callerId = getAuthenticatedEmployeeId();
        if (callerId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }
        String tenantId = getVerifiedTenantId(request);
        if (tenantId == null) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Tenant context is required"));
        }
        if (isSameEmployee(callerId, requestedEmployeeId)) {
            return null;
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Employee caller = findEmployeeInTenant(employeeRepository, callerId, tenantId);
        Employee target = findEmployeeInTenant(employeeRepository, requestedEmployeeId, tenantId);
        if (target == null) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Access denied: employee not found in your organization"));
        }
        if (isAdminOrHr(caller, auth)) {
            return null;
        }
        if (target != null) {
            Set<String> callerAliases = getManagerAliases(callerId, tenantId, caller);
            String mgrId = target.getAssignedManagerId();
            if (mgrId != null && callerAliases.stream().anyMatch(a -> isSameEmployee(a, mgrId))) {
                return null;
            }
            if (orgChartRepository != null) {
                try {
                    List<OrgChart> oReports = orgChartRepository.findByReportingManagerIdIn(callerAliases);
                    if (oReports != null && oReports.stream().anyMatch(o ->
                            isSameEmployee(o.getEmployeeId(), target.getEmployeeId()))) {
                        return null;
                    }
                } catch (Exception ignored) {}
            }
        }
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("error", "Access denied: you can only view your own or your direct reports' assets"));
    }

    public Set<String> getManagerAliases(String managerId, String tenantId, Employee manager) {
        Set<String> aliases = new LinkedHashSet<>();
        if (managerId != null && !managerId.isBlank()) {
            String mId = managerId.trim();
            aliases.add(mId);
            aliases.add(mId.toLowerCase());
            if (mId.contains("_")) {
                String shortId = mId.substring(mId.lastIndexOf("_") + 1);
                aliases.add(shortId);
                aliases.add(shortId.toLowerCase());
            }
            if (mId.contains("-")) {
                String shortId = mId.substring(mId.lastIndexOf("-") + 1);
                aliases.add(shortId);
                aliases.add(shortId.toLowerCase());
            }
            if (tenantId != null && !tenantId.isBlank()) {
                aliases.add(tenantId + "_" + mId);
                aliases.add(tenantId + "-" + mId);
                if (mId.contains("_")) {
                    String shortId = mId.substring(mId.lastIndexOf("_") + 1);
                    aliases.add(tenantId + "_" + shortId);
                }
            }
        }
        if (manager != null && manager.getEmployeeId() != null) {
            String mEmpId = manager.getEmployeeId().trim();
            aliases.add(mEmpId);
            aliases.add(mEmpId.toLowerCase());
            if (mEmpId.contains("_")) {
                aliases.add(mEmpId.substring(mEmpId.lastIndexOf("_") + 1));
            }
            if (manager.getTenantId() != null && !manager.getTenantId().isBlank()) {
                String tId = manager.getTenantId().trim();
                if (mEmpId.contains("_")) {
                    String shortId = mEmpId.substring(mEmpId.lastIndexOf("_") + 1);
                    aliases.add(tId + "_" + shortId);
                } else {
                    aliases.add(tId + "_" + mEmpId);
                }
            }
        }
        return aliases;
    }

    public List<Employee> resolveDirectReports(TeamAuthContext ctx,
                                               EmployeeRepository employeeRepository,
                                               OrgChartRepository orgChartRepository,
                                               boolean allowAdminHrFallback) {
        Set<String> mgrAliases = getManagerAliases(ctx.targetManagerId, ctx.tenantId, ctx.targetManager);
        Map<String, Employee> unified = new LinkedHashMap<>();

        List<Employee> directReportees = employeeRepository.findByAssignedManagerIdIn(mgrAliases);
        if (directReportees != null) {
            for (Employee e : directReportees) {
                if (e.getEmployeeId() == null || e.getEmployeeId().isBlank()) continue;
                if (!isSameTenant(e.getTenantId(), ctx.tenantId)) continue;
                if (isSameEmployee(e.getEmployeeId(), ctx.targetManagerId)) continue;
                if (unified.keySet().stream().noneMatch(id -> isSameEmployee(id, e.getEmployeeId()))) {
                    unified.put(e.getEmployeeId(), e);
                }
            }
        }

        if (orgChartRepository != null) {
            try {
                List<OrgChart> orgReportees = orgChartRepository.findByReportingManagerIdIn(mgrAliases);
                if (orgReportees != null) {
                    for (OrgChart o : orgReportees) {
                        if (o.getEmployeeId() == null || o.getEmployeeId().isBlank()) continue;
                        if (isSameEmployee(o.getEmployeeId(), ctx.targetManagerId)) continue;
                        if (unified.keySet().stream().anyMatch(id -> isSameEmployee(id, o.getEmployeeId()))) continue;

                        Employee empInTenant = findEmployeeInTenant(employeeRepository, o.getEmployeeId(), ctx.tenantId);
                        if (empInTenant != null) {
                            unified.put(empInTenant.getEmployeeId(), empInTenant);
                        }
                    }
                }
            } catch (Exception ignored) {}
        }

        if (unified.isEmpty() && allowAdminHrFallback && ctx.targetManager != null) {
            String roleStr = ctx.targetManager.getRole() != null ? ctx.targetManager.getRole().toUpperCase() : "";
            if (roleStr.contains("ADMIN") || roleStr.contains("HR")) {
                List<Employee> activeEmployees = employeeRepository.findByActive("yes");
                if (activeEmployees != null) {
                    for (Employee te : activeEmployees) {
                        if (te.getEmployeeId() == null || te.getEmployeeId().isBlank()) continue;
                        if (!isSameTenant(te.getTenantId(), ctx.tenantId)) continue;
                        if (isSameEmployee(te.getEmployeeId(), ctx.targetManagerId)) continue;
                        if (unified.keySet().stream().noneMatch(id -> isSameEmployee(id, te.getEmployeeId()))) {
                            unified.put(te.getEmployeeId(), te);
                        }
                    }
                }
            }
        }

        return new ArrayList<>(unified.values());
    }

    public boolean isFinancialKey(String key) {
        if (key == null) return false;
        if ("dynamicvalues".equalsIgnoreCase(key.trim())) return false;
        String lower = key.toLowerCase();
        for (String term : BLOCKED_FINANCIAL_TERMS) {
            if (lower.contains(term)) {
                return true;
            }
        }
        return false;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> sanitizeTechnicalSpecs(Object rawSpecs) {
        if (!(rawSpecs instanceof Map<?, ?>)) {
            return null;
        }
        Map<String, Object> sanitized = new LinkedHashMap<>();
        for (Map.Entry<?, ?> entry : ((Map<?, ?>) rawSpecs).entrySet()) {
            if (entry.getKey() == null) continue;
            String k = entry.getKey().toString();
            if (isFinancialKey(k)) continue;
            Object val = entry.getValue();
            if (val instanceof Map<?, ?>) {
                val = sanitizeTechnicalSpecs(val);
            }
            sanitized.put(k, val);
        }
        return sanitized;
    }

    public Map<String, String> allowListedDynamicValues(Object rawDynamicValues) {
        if (!(rawDynamicValues instanceof Map<?, ?>)) {
            return null;
        }
        Map<String, String> allowed = new LinkedHashMap<>();
        for (Map.Entry<?, ?> entry : ((Map<?, ?>) rawDynamicValues).entrySet()) {
            if (entry.getKey() == null || entry.getValue() == null) continue;
            String k = entry.getKey().toString().trim();
            if (ALLOWED_DYNAMIC_KEYS.contains(k.toLowerCase())) {
                allowed.put(k, entry.getValue().toString());
            }
        }
        return allowed.isEmpty() ? null : allowed;
    }

    public void stripFinancialKeysInPlace(Map<String, Object> map) {
        if (map == null) return;
        Iterator<Map.Entry<String, Object>> it = map.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, Object> entry = it.next();
            if (isFinancialKey(entry.getKey())) {
                it.remove();
            } else if (entry.getValue() instanceof Map<?, ?>) {
                @SuppressWarnings("unchecked")
                Map<String, Object> nested = (Map<String, Object>) entry.getValue();
                stripFinancialKeysInPlace(nested);
            }
        }
    }
}
