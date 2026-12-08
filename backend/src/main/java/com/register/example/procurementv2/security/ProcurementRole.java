package com.register.example.procurementv2.security;

import java.util.Collections;
import java.util.EnumSet;
import java.util.Set;
import java.util.stream.Collectors;

import static com.register.example.procurementv2.security.ProcurementPermission.*;

public enum ProcurementRole {
    ADMIN(EnumSet.allOf(ProcurementPermission.class)),
    ASSET_MANAGER(EnumSet.of(
            PURCHASE_CREATE, PURCHASE_VIEW, PURCHASE_VIEW_ALL, PURCHASE_APPROVE, PURCHASE_ISSUE, PURCHASE_RECEIVE,
            SUPPLIER_MANAGE, DEPRECIATION_VIEW, DEPRECIATION_RUN, DEPRECIATION_POLICY,
            LEASE_MANAGE, DISPOSAL_REQUEST, DISPOSAL_APPROVE
    )),
    PROCUREMENT_OFFICER(EnumSet.of(
            PURCHASE_CREATE, PURCHASE_VIEW, PURCHASE_VIEW_ALL, PURCHASE_ISSUE, PURCHASE_RECEIVE,
            SUPPLIER_MANAGE, INVOICE_MANAGE
    )),
    RECEIVER(EnumSet.of(
            PURCHASE_VIEW, PURCHASE_VIEW_ALL, PURCHASE_RECEIVE
    )),
    FINANCE_AP(EnumSet.of(
            PURCHASE_VIEW, PURCHASE_VIEW_ALL, INVOICE_MANAGE, INVOICE_APPROVE,
            SUPPLIER_MANAGE, SUPPLIER_APPROVE, DEPRECIATION_VIEW, LEASE_MANAGE, BOOKS_RETRY
    )),
    FINANCE_CONTROLLER(EnumSet.of(
            PURCHASE_VIEW, PURCHASE_VIEW_ALL, PURCHASE_APPROVE, INVOICE_MANAGE, INVOICE_APPROVE,
            SUPPLIER_MANAGE, SUPPLIER_APPROVE, DEPRECIATION_VIEW, DEPRECIATION_RUN,
            DEPRECIATION_POLICY, DEPRECIATION_REVERSE, LEASE_MANAGE, LEASE_APPROVE,
            DISPOSAL_APPROVE, FINANCE_SETTINGS, BOOKS_RETRY
    )),
    AUDITOR(EnumSet.of(
            PURCHASE_VIEW, PURCHASE_VIEW_ALL, DEPRECIATION_VIEW
    )),
    MANAGER(EnumSet.of(
            PURCHASE_CREATE, PURCHASE_VIEW, PURCHASE_APPROVE, DISPOSAL_REQUEST, DISPOSAL_APPROVE, DEPRECIATION_VIEW
    )),
    EMPLOYEE(EnumSet.of(
            PURCHASE_CREATE, PURCHASE_VIEW, DISPOSAL_REQUEST
    ));

    private final Set<ProcurementPermission> permissions;

    ProcurementRole(Set<ProcurementPermission> permissions) {
        this.permissions = Collections.unmodifiableSet(permissions);
    }

    public Set<ProcurementPermission> getPermissions() {
        return permissions;
    }

    public Set<String> getPermissionCodes() {
        return permissions.stream().map(ProcurementPermission::getCode).collect(Collectors.toSet());
    }

    public static ProcurementRole fromCodeOrNull(String roleCode) {
        if (roleCode == null || roleCode.isBlank()) {
            return null;
        }
        String normalized = roleCode.trim().toUpperCase().replace(' ', '_').replace('-', '_');
        if (normalized.startsWith("ROLE_")) {
            normalized = normalized.substring(5);
        }
        if ("SUB_ADMIN".equals(normalized)) {
            return ADMIN;
        }
        if ("USER".equals(normalized)) {
            return EMPLOYEE;
        }
        try {
            return ProcurementRole.valueOf(normalized);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }
}
