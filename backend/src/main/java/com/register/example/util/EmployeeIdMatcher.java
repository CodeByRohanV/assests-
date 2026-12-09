package com.register.example.util;

/**
 * Strict tolerant employee ID matcher.
 * Rules:
 * 1. Case-insensitive, trims whitespace.
 * 2. Strips a leading "{tenantId}_" prefix ONLY when the prefix matches the caller's verified tenantId (case-insensitive).
 * 3. Allows "{code}-{id}" to match "{id}" (one side is the other side prefixed by a non-empty code and a hyphen).
 * 4. Never performs arbitrary substring or startsWith matching.
 */
public final class EmployeeIdMatcher {

    private EmployeeIdMatcher() {
    }

    public static String stripVerifiedTenantPrefix(String rawId, String verifiedTenantId) {
        if (rawId == null) {
            return null;
        }
        String trimmed = rawId.trim();
        if (trimmed.isEmpty()) {
            return "";
        }
        if (verifiedTenantId != null && !verifiedTenantId.isBlank()) {
            String tenantPrefix = verifiedTenantId.trim() + "_";
            if (trimmed.length() > tenantPrefix.length()
                    && trimmed.regionMatches(true, 0, tenantPrefix, 0, tenantPrefix.length())) {
                return trimmed.substring(tenantPrefix.length()).trim();
            }
        }
        return trimmed;
    }

    public static boolean matches(String id1, String id2, String verifiedTenantId) {
        if (id1 == null || id2 == null) {
            return false;
        }
        String u1 = stripVerifiedTenantPrefix(id1, verifiedTenantId);
        String u2 = stripVerifiedTenantPrefix(id2, verifiedTenantId);
        if (u1.isEmpty() || u2.isEmpty()) {
            return false;
        }

        if (u1.equalsIgnoreCase(u2)) {
            return true;
        }

        return isHyphenPrefixedForm(u1, u2) || isHyphenPrefixedForm(u2, u1);
    }

    private static boolean isHyphenPrefixedForm(String candidateWithPrefix, String baseId) {
        int idx = candidateWithPrefix.indexOf('-');
        if (idx <= 0 || idx >= candidateWithPrefix.length() - 1) {
            return false;
        }
        String suffix = candidateWithPrefix.substring(idx + 1);
        return suffix.equalsIgnoreCase(baseId);
    }
}
