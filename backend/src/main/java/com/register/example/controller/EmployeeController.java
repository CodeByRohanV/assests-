package com.register.example.controller;

import com.register.example.entity.Employee;
import com.register.example.repository.EmployeeRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@RestController
@RequestMapping({"/api/employees", "/employees"})
@CrossOrigin(origins = "*")
public class EmployeeController {

    @Autowired
    private EmployeeRepository employeeRepository;

    @GetMapping
    public ResponseEntity<List<Employee>> getAllEmployees(HttpServletRequest request) {
        String tenantId = (String) request.getAttribute("X-Tenant-ID");
        List<Employee> employees;
        if (tenantId != null && !tenantId.isBlank()) {
            employees = employeeRepository.findAll().stream()
                    .filter(e -> tenantId.equalsIgnoreCase(e.getTenantId()) || e.getTenantId() == null)
                    .toList();
            if (employees.isEmpty()) {
                employees = employeeRepository.findAll();
            }
        } else {
            employees = employeeRepository.findAll();
        }
        return ResponseEntity.ok(employees);
    }

    @GetMapping("/{employeeId}")
    public ResponseEntity<Employee> getEmployeeById(@PathVariable String employeeId) {
        Optional<Employee> emp = employeeRepository.findByEmployeeId(employeeId);
        if (emp.isEmpty()) {
            emp = employeeRepository.findById(employeeId);
        }
        return emp.map(ResponseEntity::ok).orElseGet(() -> ResponseEntity.notFound().build());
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
