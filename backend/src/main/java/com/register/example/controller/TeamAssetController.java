package com.register.example.controller;

import com.register.example.entity.AssetMaster;
import com.register.example.entity.Employee;
import com.register.example.entity.AssetAllocation;
import com.register.example.repository.EmployeeRepository;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.repository.AssetAllocationRepository;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import java.util.*;
import java.util.stream.Collectors;

import org.springframework.transaction.annotation.Transactional;

@RestController
@RequestMapping("/api/team/assets")
@CrossOrigin(origins = "*")
@Transactional(readOnly = true)
public class TeamAssetController {

    private static final Logger logger = LoggerFactory.getLogger(TeamAssetController.class);

    private final EmployeeRepository employeeRepository;
    private final AssetMasterRepository assetMasterRepository;
    private final AssetAllocationRepository allocationRepository;
    private final HttpServletRequest servletRequest;

    public TeamAssetController(
            EmployeeRepository employeeRepository,
            AssetMasterRepository assetMasterRepository,
            AssetAllocationRepository allocationRepository,
            HttpServletRequest servletRequest) {
        this.employeeRepository = employeeRepository;
        this.assetMasterRepository = assetMasterRepository;
        this.allocationRepository = allocationRepository;
        this.servletRequest = servletRequest;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.register.example.repository.OrgChartRepository orgChartRepository;

    private String getAuthenticatedEmployeeId() {
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.getPrincipal() != null) {
                String principal = auth.getPrincipal().toString();
                if (!"anonymousUser".equalsIgnoreCase(principal)) {
                    return principal;
                }
            }
        } catch (Exception e) {
            logger.warn("Could not retrieve authentication principal: {}", e.getMessage());
        }
        // Fallback to header or request param if present
        String headerEmpId = servletRequest.getHeader("X-Employee-ID");
        if (headerEmpId != null && !headerEmpId.isBlank()) {
            return headerEmpId;
        }
        return null;
    }

    private boolean isSameEmployee(String id1, String id2) {
        if (id1 == null || id2 == null) return false;
        if (id1.trim().equalsIgnoreCase(id2.trim())) return true;
        String clean1 = id1.contains("_") ? id1.substring(id1.lastIndexOf("_") + 1) : id1;
        String clean2 = id2.contains("_") ? id2.substring(id2.lastIndexOf("_") + 1) : id2;
        if (clean1.equalsIgnoreCase(clean2)) return true;
        String hyphen1 = id1.contains("-") ? id1.substring(id1.lastIndexOf("-") + 1) : id1;
        String hyphen2 = id2.contains("-") ? id2.substring(id2.lastIndexOf("-") + 1) : id2;
        return hyphen1.equalsIgnoreCase(hyphen2);
    }

    private Set<String> getManagerAliases(String managerId, String tenantId, Employee manager) {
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

    private boolean isManagerOrHasReports(Employee emp, String empId, Set<String> aliases) {
        if (emp != null) {
            String role = (emp.getRole() != null) ? emp.getRole().toUpperCase() : "";
            if (role.contains("MANAGER") || role.contains("ADMIN") || role.contains("HR") || role.contains("LEAD") || role.contains("SUPERVISOR")) {
                return true;
            }
        }
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.getAuthorities() != null) {
                boolean hasAuthority = auth.getAuthorities().stream().anyMatch(a -> {
                    String aStr = a.getAuthority().toUpperCase();
                    return aStr.contains("MANAGER") || aStr.contains("ADMIN") || aStr.contains("HR") || aStr.contains("SUB_ADMIN");
                });
                if (hasAuthority) return true;
            }
        } catch (Exception ignored) {}

        // Check if anyone reports to this employee in employee_portal or org_chart
        if (aliases != null && !aliases.isEmpty()) {
            if (employeeRepository.existsByAssignedManagerIdIn(aliases)) {
                return true;
            }
            if (orgChartRepository != null) {
                List<com.register.example.entity.OrgChart> oReports = orgChartRepository.findByReportingManagerIdIn(aliases);
                if (oReports != null && !oReports.isEmpty()) {
                    return true;
                }
            }
        }
        return false;
    }

    @GetMapping
    public ResponseEntity<?> getTeamAssets(@RequestParam(required = false) String managerId) {
        String authEmpId = getAuthenticatedEmployeeId();
        String targetManagerId = (managerId != null && !managerId.isBlank()) ? managerId : authEmpId;

        if (targetManagerId == null || targetManagerId.isBlank()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }

        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        Employee manager = employeeRepository.findByEmployeeId(targetManagerId).orElse(null);
        if (manager == null) {
            List<Employee> candidates = employeeRepository.findByEmployeeIdOrSuffix(targetManagerId);
            if (!candidates.isEmpty()) {
                manager = candidates.get(0);
            }
        }

        Set<String> mgrAliases = getManagerAliases(targetManagerId, tenantId, manager);

        if (!isManagerOrHasReports(manager, targetManagerId, mgrAliases)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied: Manager, HR, or supervisory role with direct reports required"));
        }

        // Fetch direct reports from employeeRepository using all aliases
        List<Employee> directReportees = employeeRepository.findByAssignedManagerIdIn(mgrAliases);
        Map<String, Employee> unifiedMembersMap = new LinkedHashMap<>();
        if (directReportees != null) {
            for (Employee e : directReportees) {
                if (e.getEmployeeId() != null && !e.getEmployeeId().isBlank()) {
                    unifiedMembersMap.put(e.getEmployeeId(), e);
                }
            }
        }

        // Also fetch direct reports from orgChartRepository
        if (orgChartRepository != null) {
            List<com.register.example.entity.OrgChart> orgReportees = orgChartRepository.findByReportingManagerIdIn(mgrAliases);
            if (orgReportees != null) {
                for (com.register.example.entity.OrgChart o : orgReportees) {
                    if (o.getEmployeeId() == null || o.getEmployeeId().isBlank()) continue;
                    boolean alreadyPresent = unifiedMembersMap.keySet().stream().anyMatch(id -> isSameEmployee(id, o.getEmployeeId()));
                    if (!alreadyPresent) {
                        Optional<Employee> empOpt = employeeRepository.findByEmployeeId(o.getEmployeeId());
                        if (empOpt.isPresent()) {
                            unifiedMembersMap.put(empOpt.get().getEmployeeId(), empOpt.get());
                        } else {
                            Employee mockEmp = new Employee();
                            mockEmp.setEmployeeId(o.getEmployeeId());
                            mockEmp.setFirstName(o.getFirstName());
                            mockEmp.setLastName(o.getLastName());
                            mockEmp.setEmail(o.getEmail());
                            mockEmp.setDesignation(o.getDesignation());
                            mockEmp.setRole(o.getDesignation());
                            mockEmp.setDepartment(o.getDepartment());
                            unifiedMembersMap.put(o.getEmployeeId(), mockEmp);
                        }
                    }
                }
            }
        }

        List<Employee> teamMembers = new ArrayList<>(unifiedMembersMap.values());

        // If the user is HR or Admin and has NO direct reports assigned, fetch active employees for the tenant
        if (teamMembers.isEmpty() && manager != null) {
            String roleStr = (manager.getRole() != null) ? manager.getRole().toUpperCase() : "";
            if (roleStr.contains("ADMIN") || roleStr.contains("HR")) {
                List<Employee> activeEmployees = employeeRepository.findByActive("yes");
                if (activeEmployees != null) {
                    for (Employee te : activeEmployees) {
                        if (te.getEmployeeId() != null && !isSameEmployee(te.getEmployeeId(), targetManagerId)) {
                            if (tenantId == null || tenantId.isBlank() || tenantId.equalsIgnoreCase(te.getTenantId())) {
                                teamMembers.add(te);
                            }
                        }
                    }
                }
            }
        }

        if (teamMembers.isEmpty()) {
            return ResponseEntity.ok(Collections.emptyList());
        }

        List<String> teamEmployeeIds = teamMembers.stream()
                .map(Employee::getEmployeeId)
                .collect(Collectors.toList());

        List<AssetMaster> teamAssetsList;
        if (tenantId != null && !tenantId.isBlank()) {
            teamAssetsList = assetMasterRepository.findByAssignedToEmployee_EmployeeIdInAndActiveTrueAndTenantId(teamEmployeeIds, tenantId);
        } else {
            teamAssetsList = assetMasterRepository.findByAssignedToEmployee_EmployeeIdInAndActiveTrue(teamEmployeeIds);
        }
        if ((teamAssetsList == null || teamAssetsList.isEmpty()) && tenantId != null && !tenantId.isBlank()) {
            teamAssetsList = assetMasterRepository.findByAssignedToEmployee_EmployeeIdInAndActiveTrue(teamEmployeeIds);
        }
        if (teamAssetsList == null) {
            teamAssetsList = Collections.emptyList();
        }

        List<Map<String, Object>> response = new ArrayList<>();

        for (Employee member : teamMembers) {
            Map<String, Object> memberMap = new LinkedHashMap<>();
            memberMap.put("id", member.getEmployeeId());
            String fullName = ((member.getFirstName() != null ? member.getFirstName() : "") + " " + (member.getLastName() != null ? member.getLastName() : "")).trim();
            if (fullName.isEmpty()) {
                fullName = member.getEmployeeId();
            }
            memberMap.put("name", fullName);
            memberMap.put("firstName", member.getFirstName());
            memberMap.put("lastName", member.getLastName());

            String displayRole = (member.getDesignation() != null && !member.getDesignation().isBlank())
                    ? member.getDesignation()
                    : ((member.getRole() != null && !member.getRole().isBlank()) ? member.getRole() : "Team Member");
            memberMap.put("role", displayRole);
            memberMap.put("designation", displayRole);
            memberMap.put("department", member.getDepartment() != null ? member.getDepartment() : "");
            memberMap.put("email", member.getEmail() != null ? member.getEmail() : "");

            List<AssetMaster> empAssets = teamAssetsList.stream()
                    .filter(a -> a.getAssignedToEmployee() != null && isSameEmployee(a.getAssignedToEmployee().getEmployeeId(), member.getEmployeeId()))
                    .collect(Collectors.toList());

            // Also check active allocations in AssetAllocation table
            try {
                List<AssetAllocation> allocs = allocationRepository.findByEmployeeAndActiveTrue(member);
                if (allocs != null) {
                    for (AssetAllocation alloc : allocs) {
                        AssetMaster allocAsset = alloc.getAsset();
                        if (allocAsset != null && empAssets.stream().noneMatch(ea -> ea.getId().equals(allocAsset.getId()))) {
                            empAssets.add(allocAsset);
                        }
                    }
                }
            } catch (Exception ignored) {}

            List<Map<String, Object>> assetList = new ArrayList<>();

            for (AssetMaster am : empAssets) {
                Map<String, Object> aMap = new LinkedHashMap<>();
                aMap.put("id", am.getId());

                String serialNumber = am.getSerialNumber();
                if ((serialNumber == null || serialNumber.isBlank()) && am.getDynamicValues() != null) {
                    serialNumber = am.getDynamicValues().get("Serial Number");
                    if (serialNumber == null) serialNumber = am.getDynamicValues().get("Serial No");
                    if (serialNumber == null) serialNumber = am.getDynamicValues().get("SerialNumber");
                }
                aMap.put("serialNumber", serialNumber != null ? serialNumber : "");
                aMap.put("assetCode", serialNumber != null ? serialNumber : (am.getAssetTag() != null ? am.getAssetTag() : ""));

                String assetName = null;
                if (am.getDynamicValues() != null) {
                    assetName = am.getDynamicValues().get("Asset Model Name");
                    if (assetName == null) assetName = am.getDynamicValues().get("Asset Model");
                    if (assetName == null) assetName = am.getDynamicValues().get("Model");
                    if (assetName == null) assetName = am.getDynamicValues().get("Asset Name");
                }
                if (assetName == null) {
                    assetName = (am.getCategory() != null ? am.getCategory().getName() : "Asset");
                }
                aMap.put("name", assetName);
                aMap.put("category", am.getCategory() != null ? am.getCategory().getName() : "General");
                aMap.put("categoryName", am.getCategory() != null ? am.getCategory().getName() : "General");

                String assignedOn = null;
                try {
                    List<AssetAllocation> aAllocs = allocationRepository.findByAssetAndActiveTrue(am);
                    if (aAllocs != null && !aAllocs.isEmpty()) {
                        AssetAllocation alloc = aAllocs.get(0);
                        if (alloc.getAllocationDate() != null) {
                            assignedOn = alloc.getAllocationDate().toString();
                        }
                    }
                } catch (Exception ignored) {}
                aMap.put("assignedOn", assignedOn);
                aMap.put("assignedDate", assignedOn);

                String cond = (am.getConditionAtStock() != null) ? am.getConditionAtStock().toLowerCase() : "good";
                if (cond.contains("repair") || cond.contains("check") || cond.contains("attention") || cond.contains("damaged") || cond.contains("broken")) {
                    aMap.put("condition", "needs_check");
                } else {
                    aMap.put("condition", "good");
                }

                boolean returnRequested = false;
                if (am.getDynamicValues() != null && "true".equalsIgnoreCase(am.getDynamicValues().get("returnRequested"))) {
                    returnRequested = true;
                }
                aMap.put("returnRequested", returnRequested);

                assetList.add(aMap);
            }

            memberMap.put("assets", assetList);
            response.add(memberMap);
        }

        return ResponseEntity.ok(response);
    }

    @PostMapping("/{assetId}/return-request")
    public ResponseEntity<?> requestReturn(@PathVariable Long assetId) {
        String authEmpId = getAuthenticatedEmployeeId();
        if (authEmpId == null || authEmpId.isBlank()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }

        String tenantId = (String) servletRequest.getAttribute("X-Tenant-ID");
        Employee manager = employeeRepository.findByEmployeeId(authEmpId).orElse(null);
        if (manager == null) {
            List<Employee> candidates = employeeRepository.findByEmployeeIdOrSuffix(authEmpId);
            if (!candidates.isEmpty()) {
                manager = candidates.get(0);
            }
        }
        Set<String> mgrAliases = getManagerAliases(authEmpId, tenantId, manager);

        if (!isManagerOrHasReports(manager, authEmpId, mgrAliases)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied: Manager role required"));
        }

        AssetMaster asset = assetMasterRepository.findById(assetId).orElse(null);
        if (asset == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Asset not found with id: " + assetId));
        }

        // Ensure the asset belongs to a direct report of this manager
        if (asset.getAssignedToEmployee() != null) {
            Employee assignedEmp = asset.getAssignedToEmployee();
            String assignedMgrId = assignedEmp.getAssignedManagerId();
            boolean isDirectReport = (assignedMgrId != null && mgrAliases.stream().anyMatch(a -> isSameEmployee(a, assignedMgrId)));
            if (!isDirectReport) {
                String role = (manager != null && manager.getRole() != null) ? manager.getRole().toUpperCase() : "";
                if (!role.contains("ADMIN") && !role.contains("HR")) {
                    return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Asset does not belong to your team"));
                }
            }
        }

        // Mark return requested in dynamic values
        Map<String, String> dv = asset.getDynamicValues();
        if (dv == null) {
            dv = new HashMap<>();
        }
        dv.put("returnRequested", "true");
        dv.put("returnRequestedBy", authEmpId);
        dv.put("returnRequestedDate", new java.util.Date().toString());
        asset.setDynamicValues(dv);
        assetMasterRepository.save(asset);

        return ResponseEntity.ok(Map.of("message", "Return request submitted successfully", "assetId", assetId));
    }
}
