package com.register.example.controller;

import com.register.example.entity.Employee;
import com.register.example.repository.EmployeeRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping({"/api/employees", "/employees"})
@CrossOrigin(origins = "*")
public class EmployeeController {

    private static final Logger logger = LoggerFactory.getLogger(EmployeeController.class);
    private static final String SYNC_PLACEHOLDER_PASSWORD = "$2a$10$ssoExternalPlaceholder000000000000000000000000000000";

    @Autowired
    private EmployeeRepository employeeRepository;

    @Value("${hrms.api.url:http://localhost:8082}")
    private String hrmsApiUrl;

    @Value("${hrms.api.key:}")
    private String hrmsApiKey;

    private final RestTemplate restTemplate = new RestTemplate();

    private String str(Object obj) {
        return obj != null ? obj.toString() : null;
    }

    private List<Employee> syncAndReturnHrmsEmployees(String tenantId, HttpServletRequest request) {
        if (hrmsApiUrl == null || hrmsApiUrl.isBlank()) {
            return java.util.Collections.emptyList();
        }
        try {
            HttpHeaders headers = new HttpHeaders();
            String auth = request.getHeader("Authorization");
            if (auth != null && !auth.isBlank()) {
                headers.set("Authorization", auth);
            }
            if (hrmsApiKey != null && !hrmsApiKey.isBlank()) {
                headers.set("X-Asset-Bridge-Key", hrmsApiKey);
            }
            headers.set("X-Tenant-ID", tenantId);
            HttpEntity<Void> entity = new HttpEntity<>(headers);

            String url = hrmsApiUrl.replaceAll("/+$", "") + "/api/employees?includeAdmin=true";
            ResponseEntity<List<Map<String, Object>>> resp = restTemplate.exchange(
                    url,
                    HttpMethod.GET,
                    entity,
                    new ParameterizedTypeReference<List<Map<String, Object>>>() {}
            );

            List<Map<String, Object>> remoteList = resp.getBody();
            if (remoteList == null) {
                return java.util.Collections.emptyList();
            }

            List<Employee> synced = new java.util.ArrayList<>();
            for (Map<String, Object> item : remoteList) {
                String empId = str(item.get("employeeId"));
                if (empId == null || empId.isBlank()) {
                    continue;
                }
                Employee emp = employeeRepository.findByEmployeeId(empId).orElseGet(Employee::new);
                emp.setEmployeeId(empId);

                String firstName = str(item.get("firstName"));
                String lastName = str(item.get("lastName"));
                String email = str(item.get("email"));
                String active = str(item.get("active"));
                String itemTenant = str(item.get("tenantId"));

                emp.setFirstName(firstName != null && !firstName.isBlank() ? firstName : empId);
                emp.setLastName(lastName != null ? lastName : "");
                emp.setEmail(email != null && !email.isBlank() ? email : empId + "@scaloz.local");
                if (emp.getPassword() == null || emp.getPassword().isBlank()) {
                    emp.setPassword(SYNC_PLACEHOLDER_PASSWORD);
                }
                emp.setRole(str(item.get("role")));
                emp.setDepartment(str(item.get("department")));
                emp.setAssignedManagerId(str(item.get("assignedManagerId")));
                emp.setTenantId(itemTenant != null && !itemTenant.isBlank() ? itemTenant : tenantId);
                emp.setActive(active != null && !active.isBlank() ? active : "yes");

                synced.add(employeeRepository.save(emp));
            }
            return synced;
        } catch (Exception e) {
            logger.warn("HRMS ({}) unavailable ({}), falling back to local employees for tenant {}", hrmsApiUrl, e.getMessage(), tenantId);
            return employeeRepository.findAll().stream()
                    .filter(emp -> tenantId.equalsIgnoreCase(emp.getTenantId()))
                    .toList();
        }
    }

    @GetMapping
    public ResponseEntity<List<Employee>> getAllEmployees(HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId == null || tenantId.isBlank()) {
            return ResponseEntity.ok(java.util.Collections.emptyList());
        }
        return ResponseEntity.ok(syncAndReturnHrmsEmployees(tenantId, request));
    }

    @GetMapping("/{employeeId}")
    public ResponseEntity<Employee> getEmployeeById(@PathVariable String employeeId, HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId == null || tenantId.isBlank()) {
            return ResponseEntity.notFound().build();
        }
        Optional<Employee> emp = employeeRepository.findByEmployeeId(employeeId);
        if (emp.isEmpty()) {
            emp = employeeRepository.findById(employeeId);
        }
        return emp
                .filter(e -> tenantId.equalsIgnoreCase(e.getTenantId()))
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<Employee> createOrUpdateEmployee(@RequestBody Employee employee, HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        if (tenantId != null && !tenantId.isBlank() && (employee.getTenantId() == null || employee.getTenantId().isBlank())) {
            employee.setTenantId(tenantId);
        }
        if (employee.getActive() == null || employee.getActive().isBlank()) {
            employee.setActive("yes");
        }
        Employee saved = employeeRepository.save(employee);
        return ResponseEntity.ok(saved);
    }
}
