package com.register.example.service;

import com.register.example.entity.Employee;
import com.register.example.repository.EmployeeRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class EmployeeService {

    @Autowired
    private EmployeeRepository employeeRepository;

    public List<Employee> getAllEmployees() {
        return employeeRepository.findAll();
    }

    public Optional<Employee> findByEmployeeId(String employeeId) {
        Optional<Employee> emp = employeeRepository.findByEmployeeId(employeeId);
        if (emp.isEmpty()) {
            emp = employeeRepository.findById(employeeId);
        }
        return emp;
    }

    public Optional<Employee> findByEmail(String email) {
        return employeeRepository.findByEmail(email);
    }

    public Employee save(Employee employee) {
        return employeeRepository.save(employee);
    }
}
