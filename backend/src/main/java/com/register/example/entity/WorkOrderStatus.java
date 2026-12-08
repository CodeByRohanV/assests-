package com.register.example.entity;

public enum WorkOrderStatus {
    DRAFT,
    SUBMITTED,
    UNDER_REVIEW,
    APPROVED,
    SCHEDULED,
    IN_PROGRESS,
    ON_HOLD,
    COMPLETED,
    VERIFIED,
    CLOSED,
    REJECTED,
    CANCELLED;

    public boolean canTransitionTo(WorkOrderStatus target) {
        if (target == null) return false;
        if (this == target) return true;
        switch (this) {
            case DRAFT:
                return target == SUBMITTED || target == APPROVED || target == SCHEDULED || target == CANCELLED;
            case SUBMITTED:
                return target == UNDER_REVIEW || target == APPROVED || target == REJECTED || target == CANCELLED;
            case UNDER_REVIEW:
                return target == APPROVED || target == REJECTED || target == CANCELLED;
            case APPROVED:
                return target == SCHEDULED || target == IN_PROGRESS || target == ON_HOLD || target == CANCELLED;
            case SCHEDULED:
                return target == IN_PROGRESS || target == ON_HOLD || target == COMPLETED || target == CANCELLED;
            case IN_PROGRESS:
                return target == ON_HOLD || target == COMPLETED || target == CANCELLED;
            case ON_HOLD:
                return target == IN_PROGRESS || target == SCHEDULED || target == CANCELLED;
            case COMPLETED:
                return target == VERIFIED || target == CLOSED || target == IN_PROGRESS || target == REJECTED;
            case VERIFIED:
                return target == CLOSED;
            case REJECTED:
                return target == DRAFT || target == SUBMITTED;
            case CLOSED:
            case CANCELLED:
                return false;
            default:
                return false;
        }
    }
}
