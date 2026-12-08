package com.register.example.procurementv2.service;

import com.register.example.entity.procurementv2.FinApprovalHistory;
import com.register.example.entity.procurementv2.FinApprovalRequest;
import com.register.example.entity.procurementv2.FinApprovalStep;
import com.register.example.repository.procurementv2.FinApprovalHistoryRepository;
import com.register.example.repository.procurementv2.FinApprovalRequestRepository;
import com.register.example.repository.procurementv2.FinApprovalStepRepository;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Component
public class ApprovalEscalationScheduler {

    private final FinApprovalStepRepository stepRepository;
    private final FinApprovalRequestRepository requestRepository;
    private final FinApprovalHistoryRepository historyRepository;
    private final ProcurementAuditService auditService;

    public ApprovalEscalationScheduler(FinApprovalStepRepository stepRepository,
                                       FinApprovalRequestRepository requestRepository,
                                       FinApprovalHistoryRepository historyRepository,
                                       ProcurementAuditService auditService) {
        this.stepRepository = stepRepository;
        this.requestRepository = requestRepository;
        this.historyRepository = historyRepository;
        this.auditService = auditService;
    }

    @Scheduled(cron = "0 */15 * * * *")
    @SchedulerLock(name = "procurementV2ApprovalEscalation", lockAtLeastFor = "1m", lockAtMostFor = "10m")
    @Transactional
    public void processSlaRemindersAndEscalations() {
        LocalDateTime now = LocalDateTime.now();

        // 1. SLA approaching reminder (due within next 6 hours)
        List<FinApprovalStep> nearingDue = stepRepository
                .findByStatusAndDueAtBetweenAndRemindedAtIsNull("PENDING", now, now.plusHours(6));
        for (FinApprovalStep step : nearingDue) {
            step.setRemindedAt(now);
            stepRepository.save(step);
            requestRepository.findByIdAndTenantId(step.getApprovalRequestId(), step.getTenantId())
                    .ifPresent(req -> auditService.recordEvent(req.getTenantId(), req.getDocumentType(), req.getDocumentId(),
                            req.getDocumentNumber(), "SLA_REMINDER_SENT", "stepOrder", null, step.getStepOrder(),
                            "Approval SLA approaching due time", "SYSTEM"));
        }

        // 2. Overdue escalation
        List<FinApprovalStep> overdue = stepRepository
                .findByStatusAndDueAtBeforeAndEscalatedAtIsNull("PENDING", now);
        for (FinApprovalStep step : overdue) {
            step.setEscalatedAt(now);
            String previousAssignee = step.getAssignedApproverId() != null ? step.getAssignedApproverId() : step.getAssignedRole();
            step.setAssignedApproverId(null);
            step.setAssignedRole("FINANCE_CONTROLLER");
            stepRepository.save(step);

            FinApprovalRequest req = requestRepository.findByIdAndTenantId(step.getApprovalRequestId(), step.getTenantId()).orElse(null);
            if (req != null) {
                FinApprovalHistory h = new FinApprovalHistory();
                h.setTenantId(req.getTenantId());
                h.setApprovalRequestId(req.getId());
                h.setStepOrder(step.getStepOrder());
                h.setAction("ESCALATED");
                h.setActorId("SYSTEM");
                h.setActorName("SLA Escalation Job");
                h.setComments("SLA exceeded; escalated from " + previousAssignee + " to FINANCE_CONTROLLER");
                historyRepository.save(h);

                auditService.recordEvent(req.getTenantId(), req.getDocumentType(), req.getDocumentId(),
                        req.getDocumentNumber(), "APPROVAL_ESCALATED", "assignedRole",
                        previousAssignee, "FINANCE_CONTROLLER", "Approval SLA breached", "SYSTEM");
            }
        }
    }
}
