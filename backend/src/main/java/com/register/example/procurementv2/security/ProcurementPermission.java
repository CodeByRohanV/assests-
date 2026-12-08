package com.register.example.procurementv2.security;

import java.util.Arrays;

public enum ProcurementPermission {
    PURCHASE_CREATE("purchase:create"),
    PURCHASE_VIEW("purchase:view"),
    PURCHASE_VIEW_ALL("purchase:view_all"),
    PURCHASE_APPROVE("purchase:approve"),
    PURCHASE_ISSUE("purchase:issue"),
    PURCHASE_RECEIVE("purchase:receive"),
    INVOICE_MANAGE("invoice:manage"),
    INVOICE_APPROVE("invoice:approve"),
    SUPPLIER_MANAGE("supplier:manage"),
    SUPPLIER_APPROVE("supplier:approve"),
    DEPRECIATION_VIEW("depreciation:view"),
    DEPRECIATION_RUN("depreciation:run"),
    DEPRECIATION_POLICY("depreciation:policy"),
    DEPRECIATION_REVERSE("depreciation:reverse"),
    LEASE_MANAGE("lease:manage"),
    LEASE_APPROVE("lease:approve"),
    DISPOSAL_REQUEST("disposal:request"),
    DISPOSAL_APPROVE("disposal:approve"),
    FINANCE_SETTINGS("finance:settings"),
    BOOKS_RETRY("books:retry");

    private final String code;

    ProcurementPermission(String code) {
        this.code = code;
    }

    public String getCode() {
        return code;
    }

    public static ProcurementPermission fromCode(String code) {
        return Arrays.stream(values())
                .filter(p -> p.code.equalsIgnoreCase(code))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown permission: " + code));
    }
}
