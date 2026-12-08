package com.register.example.dto;

import com.register.example.entity.WorkOrderStatus;

public class StatusTransitionDTO {
    private WorkOrderStatus targetStatus;
    private String comments;
    private String performedBy;
    private String reason;

    public WorkOrderStatus getTargetStatus() { return targetStatus; }
    public void setTargetStatus(WorkOrderStatus targetStatus) { this.targetStatus = targetStatus; }

    public String getComments() { return comments; }
    public void setComments(String comments) { this.comments = comments; }

    public String getPerformedBy() { return performedBy; }
    public void setPerformedBy(String performedBy) { this.performedBy = performedBy; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }
}
