package com.register.example.dto;

import java.time.LocalDate;
import java.util.List;

public class WorkOrderCompletionDTO {
    private String workPerformed;
    private String findingsRootCause;
    private Double actualLaborHours;
    private Double actualCost;
    private LocalDate completedDate;
    private String assetConditionAfter; // EXCELLENT, GOOD, FAIR, POOR
    private String technicianNotes;
    private List<WorkOrderRequestDTO.PartDTO> parts;
    private List<Long> completedChecklistIds;

    public String getWorkPerformed() { return workPerformed; }
    public void setWorkPerformed(String workPerformed) { this.workPerformed = workPerformed; }

    public String getFindingsRootCause() { return findingsRootCause; }
    public void setFindingsRootCause(String findingsRootCause) { this.findingsRootCause = findingsRootCause; }

    public Double getActualLaborHours() { return actualLaborHours; }
    public void setActualLaborHours(Double actualLaborHours) { this.actualLaborHours = actualLaborHours; }

    public Double getActualCost() { return actualCost; }
    public void setActualCost(Double actualCost) { this.actualCost = actualCost; }

    public LocalDate getCompletedDate() { return completedDate; }
    public void setCompletedDate(LocalDate completedDate) { this.completedDate = completedDate; }

    public String getAssetConditionAfter() { return assetConditionAfter; }
    public void setAssetConditionAfter(String assetConditionAfter) { this.assetConditionAfter = assetConditionAfter; }

    public String getTechnicianNotes() { return technicianNotes; }
    public void setTechnicianNotes(String technicianNotes) { this.technicianNotes = technicianNotes; }

    public List<WorkOrderRequestDTO.PartDTO> getParts() { return parts; }
    public void setParts(List<WorkOrderRequestDTO.PartDTO> parts) { this.parts = parts; }

    public List<Long> getCompletedChecklistIds() { return completedChecklistIds; }
    public void setCompletedChecklistIds(List<Long> completedChecklistIds) { this.completedChecklistIds = completedChecklistIds; }
}
