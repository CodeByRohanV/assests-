package com.register.example.procurementv2.security;

import com.register.example.entity.Employee;
import com.register.example.entity.procurementv2.FinUserRole;
import com.register.example.procurementv2.exception.V2AccessDeniedException;
import com.register.example.repository.EmployeeRepository;
import com.register.example.repository.procurementv2.FinUserRoleRepository;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service("v2Auth")
public class ProcurementSecurityService {

    private final V2TenantContext tenantContext;
    private final FinUserRoleRepository userRoleRepository;
    private final EmployeeRepository employeeRepository;

    public ProcurementSecurityService(V2TenantContext tenantContext,
                                      FinUserRoleRepository userRoleRepository,
                                      EmployeeRepository employeeRepository) {
        this.tenantContext = tenantContext;
        this.userRoleRepository = userRoleRepository;
        this.employeeRepository = employeeRepository;
    }

    public boolean hasPermission(String permissionCode) {
        ProcurementPermission target = ProcurementPermission.fromCode(permissionCode);
        return getEffectivePermissions(tenantContext.requireTenantId(), tenantContext.currentActorId())
                .contains(target.getCode());
    }

    public void requirePermission(String permissionCode) {
        if (!hasPermission(permissionCode)) {
            throw new V2AccessDeniedException("Missing required permission: " + permissionCode);
        }
    }

    public boolean hasRole(String roleCode) {
        return getEffectiveRoles(tenantContext.requireTenantId(), tenantContext.currentActorId())
                .contains(roleCode.toUpperCase(Locale.ROOT));
    }

    public Set<String> getEffectiveRoles(String tenantId, String actorId) {
        Set<String> roles = new LinkedHashSet<>();
        for (String authority : tenantContext.currentAuthorities()) {
            ProcurementRole mapped = ProcurementRole.fromCodeOrNull(authority);
            if (mapped != null) {
                roles.add(mapped.name());
            }
        }
        List<FinUserRole> assigned = userRoleRepository.findByTenantIdAndEmployeeIdAndActiveTrue(tenantId, actorId);
        for (FinUserRole ur : assigned) {
            ProcurementRole mapped = ProcurementRole.fromCodeOrNull(ur.getRoleCode());
            if (mapped != null) {
                roles.add(mapped.name());
            }
        }
        if (roles.isEmpty()) {
            roles.add(ProcurementRole.EMPLOYEE.name());
        }
        return roles;
    }

    public Set<String> getEffectivePermissions(String tenantId, String actorId) {
        Set<String> roles = getEffectiveRoles(tenantId, actorId);
        Set<String> perms = new LinkedHashSet<>();
        for (String r : roles) {
            ProcurementRole role = ProcurementRole.fromCodeOrNull(r);
            if (role != null) {
                perms.addAll(role.getPermissionCodes());
            }
        }
        return perms;
    }

    public Set<String> getPermissionsForEmployeeInTenant(String tenantId, String employeeId, Collection<String> tokenAuthorities) {
        Set<String> roles = new LinkedHashSet<>();
        if (tokenAuthorities != null) {
            for (String authority : tokenAuthorities) {
                ProcurementRole mapped = ProcurementRole.fromCodeOrNull(authority);
                if (mapped != null) {
                    roles.add(mapped.name());
                }
            }
        }
        for (FinUserRole ur : userRoleRepository.findByTenantIdAndEmployeeIdAndActiveTrue(tenantId, employeeId)) {
            ProcurementRole mapped = ProcurementRole.fromCodeOrNull(ur.getRoleCode());
            if (mapped != null) {
                roles.add(mapped.name());
            }
        }
        return roles.stream()
                .map(ProcurementRole::fromCodeOrNull)
                .filter(Objects::nonNull)
                .flatMap(r -> r.getPermissionCodes().stream())
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    public boolean canAccessEmployeeDocument(String tenantId, String actorId, String ownerEmployeeId) {
        if (hasPermission(ProcurementPermission.PURCHASE_VIEW_ALL.getCode())) {
            return true;
        }
        if (ownerEmployeeId != null && ownerEmployeeId.equalsIgnoreCase(actorId)) {
            return true;
        }
        if (ownerEmployeeId != null && hasRole(ProcurementRole.MANAGER.name())) {
            Optional<Employee> emp = employeeRepository.findByTenantIdAndEmployeeId(tenantId, ownerEmployeeId);
            return emp.isPresent() && actorId.equalsIgnoreCase(emp.get().getAssignedManagerId());
        }
        return false;
    }

    public String resolveEmployeeDisplayName(String tenantId, String employeeId) {
        if (employeeId == null || employeeId.isBlank()) {
            return "System";
        }
        Optional<Employee> emp = employeeRepository.findByTenantIdAndEmployeeId(tenantId, employeeId);
        if (emp.isEmpty()) {
            emp = employeeRepository.findByEmployeeId(employeeId);
        }
        if (emp.isPresent()) {
            String first = emp.get().getFirstName() != null ? emp.get().getFirstName().trim() : "";
            String last = emp.get().getLastName() != null ? emp.get().getLastName().trim() : "";
            String full = (first + " " + last).trim();
            return full.isEmpty() ? employeeId : full;
        }
        return employeeId;
    }
}
