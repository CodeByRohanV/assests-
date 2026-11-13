package com.register.example.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "org_chart", indexes = {
    @Index(name = "idx_org_manager_id", columnList = "reporting_manager_id"),
    @Index(name = "idx_org_dept", columnList = "department"),
    @Index(name = "idx_org_work_loc", columnList = "work_location")
})
public class OrgChart {

    @Id
    @Column(name = "employee_id", nullable = false, length = 50)
    private String employeeId;

    @Column(name = "first_name", length = 100)
    private String firstName;

    @Column(name = "last_name", length = 100)
    private String lastName;

    @Column(name = "designation", length = 100)
    private String designation;

    @Column(name = "department", length = 150)
    private String department;

    @Column(name = "reporting_manager_id", length = 50)
    private String reportingManagerId;

    @Column(name = "work_location", length = 100)
    private String workLocation;

    @Column(name = "email", length = 255)
    private String email;

    @Column(name = "gender", length = 20)
    private String gender;

    @Column(name = "joining_date")
    private LocalDate joiningDate;

    @Column(name = "employee_type", length = 50)
    private String employeeType;

    @Column(name = "active", length = 20)
    private String active = "yes";



    public String getEmployeeId() {
        return employeeId;
    }

    public void setEmployeeId(String employeeId) {
        this.employeeId = employeeId;
    }

    public String getFirstName() {
        return firstName;
    }

    public void setFirstName(String firstName) {
        this.firstName = firstName;
    }

    public String getLastName() {
        return lastName;
    }

    public void setLastName(String lastName) {
        this.lastName = lastName;
    }

    public String getDesignation() {
        return designation;
    }

    public void setDesignation(String designation) {
        this.designation = designation;
    }

    public String getDepartment() {
        return department;
    }

    public void setDepartment(String department) {
        this.department = department;
    }

    public String getRole() {
        return designation;
    }

    public String getReportingManagerId() {
        return reportingManagerId;
    }

    public void setReportingManagerId(String reportingManagerId) {
        this.reportingManagerId = reportingManagerId;
    }

    public String getAssignedManagerId() {
        return reportingManagerId;
    }

    public void setAssignedManagerId(String assignedManagerId) {
        this.reportingManagerId = assignedManagerId;
    }

    public String getWorkLocation() {
        return workLocation;
    }

    public void setWorkLocation(String workLocation) {
        this.workLocation = workLocation;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getGender() {
        return gender;
    }

    public void setGender(String gender) {
        this.gender = gender;
    }

    public LocalDate getJoiningDate() {
        return joiningDate;
    }

    public void setJoiningDate(LocalDate joiningDate) {
        this.joiningDate = joiningDate;
    }

    public String getEmployeeType() {
        return employeeType;
    }

    public void setEmployeeType(String employeeType) {
        this.employeeType = employeeType;
    }

    public String getActive() {
        return active;
    }

    public void setActive(String active) {
        this.active = active;
    }
}
