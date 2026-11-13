package com.register.example.payload;

public class EmployeeSummaryDTO {

    private String employeeId;
    private String firstName;
    private String lastName;
    private String email;
    private String active;
    private String department;
    private String employeeType;
    private String designation;
    private String role;
    private String profilePic;

    public EmployeeSummaryDTO() {}

    public EmployeeSummaryDTO(String employeeId, String firstName,
                              String lastName, String email) {
        this.employeeId = employeeId;
        this.firstName = firstName;
        this.lastName = lastName;
        this.email = email;
    }

    public EmployeeSummaryDTO(String employeeId, String firstName,
                              String lastName, String email, String active,
                              String department, String employeeType) {
        this.employeeId = employeeId;
        this.firstName = firstName;
        this.lastName = lastName;
        this.email = email;
        this.active = active;
        this.department = department;
        this.employeeType = employeeType;
    }

    public EmployeeSummaryDTO(String employeeId, String firstName,
                              String lastName, String email, String active,
                              String department, String employeeType,
                              String role, String profilePic) {
        this.employeeId = employeeId;
        this.firstName = firstName;
        this.lastName = lastName;
        this.email = email;
        this.active = active;
        this.department = department;
        this.employeeType = employeeType;
        this.role = role;
        this.designation = role;
        this.profilePic = profilePic;
    }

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

    public String getEmail() {
        return email;
    }
    public void setEmail(String email) {
        this.email = email;
    }

    public String getActive() {
        return active;
    }
    public void setActive(String active) {
        this.active = active;
    }

    public String getDepartment() {
        return department;
    }
    public void setDepartment(String department) {
        this.department = department;
    }

    public String getEmployeeType() {
        return employeeType;
    }
    public void setEmployeeType(String employeeType) {
        this.employeeType = employeeType;
    }

    public String getDesignation() {
        return designation;
    }
    public void setDesignation(String designation) {
        this.designation = designation;
        if (this.role == null) {
            this.role = designation;
        }
    }

    public String getRole() {
        return role;
    }
    public void setRole(String role) {
        this.role = role;
        if (this.designation == null) {
            this.designation = role;
        }
    }

    public String getProfilePic() {
        return profilePic;
    }
    public void setProfilePic(String profilePic) {
        this.profilePic = profilePic;
    }
}
