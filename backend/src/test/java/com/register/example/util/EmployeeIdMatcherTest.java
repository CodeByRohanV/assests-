package com.register.example.util;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class EmployeeIdMatcherTest {

    @Test
    void matchesVerifiedTenantPrefixAndExactIds() {
        assertTrue(EmployeeIdMatcher.matches("EMP999", "rohan_EMP999", "rohan"));
        assertTrue(EmployeeIdMatcher.matches("rohan_EMP999", "EMP999", "rohan"));
        assertTrue(EmployeeIdMatcher.matches("EMP001", "rohan_EMP001", "rohan"));
        assertTrue(EmployeeIdMatcher.matches(" emp001 ", "ROHAN_EMP001", "rohan"));
    }

    @Test
    void matchesHyphenPrefixedForm() {
        assertTrue(EmployeeIdMatcher.matches("366ed5dc", "EMP001-366ed5dc", "rohan"));
        assertTrue(EmployeeIdMatcher.matches("EMP001-366ed5dc", "366ed5dc", "rohan"));
    }

    @Test
    void rejectsNonMatchingAndPartialIds() {
        assertFalse(EmployeeIdMatcher.matches("EMP001", "EMP0011", "rohan"));
        assertFalse(EmployeeIdMatcher.matches("EMP999", "EMP001", "rohan"));
        assertFalse(EmployeeIdMatcher.matches("EMP001-366ed5dc", "EMP001", "rohan"));
        assertFalse(EmployeeIdMatcher.matches("otherco_EMP001", "EMP001", "rohan"));
        assertFalse(EmployeeIdMatcher.matches(null, "EMP001", "rohan"));
        assertFalse(EmployeeIdMatcher.matches("", "EMP001", "rohan"));
    }
}
