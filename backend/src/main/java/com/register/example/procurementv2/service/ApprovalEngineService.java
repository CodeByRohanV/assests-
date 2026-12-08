package com.register.example.procurementv2.service;

import com.register.example.entity.Employee;
import com.register.example.entity.procurementv2.*;
import com.register.example.procurementv2.exception.V2AccessDeniedException;
import com.register.example.procurementv2.exception.V2BadRequestException;
import com.register.example.procurementv2.exception.V2ConflictException;
import com.register.example.procurementv2.exception.V2ResourceNotFoundException;
import com.register.example.procurementv2.security.ProcurementSecurityService;
import com.register.example.repository.EmployeeRepository;
import com.register.example.repository.procurementv2.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class ApprovalEngineService {

    private final FinApprovalRuleRepository ruleRepository;
    private final FinApprovalRequestRepository requestRepository;
    private final FinApprovalStepRepository stepRepository;
    private final FinApprovalDelegationRepository delegationRepository;
    private final FinApprovalHistoryRepository historyRepository;
    private final FinCostCentreRepository costCentreRepository;
    private final EmployeeRepository employeeRepository;
    private final ProcurementSecurityService securityService;
    private final ProcurementAuditService auditService;

    public ApprovalEngineService(FinApprovalRuleRepository ruleRepository,
                                 FinApprovalRequestRepository requestRepository,
                                 FinApprovalStepRepository stepRepository,
                                 FinApprovalDelegationRepository delegationRepository,
                                 FinApprovalHistoryRepository historyRepository,
                                 FinCostCentreRepository costCentreRepository,
                                 EmployeeRepository employeeRepository,
                                 ProcurementSecurityService securityService,
                                 ProcurementAuditService auditService) {
        this.ruleRepository = ruleRepository;
        this.requestRepository = requestRepository;
        this.stepRepository = stepRepository;
        this.delegationRepository = delegationRepository;
        this.historyRepository = historyRepository;
        this.costCentreRepository = costCentreRepository;
        this.employeeRepository = employeeRepository;
        this.securityService = securityService;
        this.auditService = auditService;
    }

    @Transactional
    public FinApprovalRequest submit(String tenantId,
                                     String documentType,
                                     Long documentId,
                                     String documentNumber,
                                     String requesterId,
                                     Long costCentreId,
                                     Long categoryId,
                                     BigDecimal amount) {
        // Supersede prior open approval request for this document if re-submitted
        requestRepository.findTopByTenantIdAndDocumentTypeAndDocumentIdOrderByIdDesc(tenantId, documentType, documentId)
                .ifPresent(prev -> {
                    if ("PENDING".equals(prev.getStatus())) {
                        prev.setStatus("SUPERSEDED");
                        prev.setCompletedAt(LocalDateTime.now());
                        requestRepository.save(prev);
                        addHistory(tenantId, prev.getId(), prev.getCurrentStepOrder(), "SUPERSEDED", requesterId, "Resubmitted");
                    }
                });

        BigDecimal safeAmount = amount != null ? amount : BigDecimal.ZERO;
        List<FinApprovalRule> rules = ruleRepository
                .findByTenantIdAndDocumentTypeAndActiveTrueOrderByStepOrderAsc(tenantId, documentType)
                .stream()
                .filter(r -> safeAmount.compareTo(r.getMinAmount()) >= 0)
                .filter(r -> r.getMaxAmount() == null || safeAmount.compareTo(r.getMaxAmount()) <= 0)
                .filter(r -> r.getCategoryId() == null || r.getCategoryId().equals(categoryId))
                .toList();

        FinApprovalRequest req = new FinApprovalRequest();
        req.setTenantId(tenantId);
        req.setDocumentType(documentType);
        req.setDocumentId(documentId);
        req.setDocumentNumber(documentNumber != null ? documentNumber : String.valueOf(documentId));
        req.setRequesterId(requesterId);
        req.setCostCentreId(costCentreId);
        req.setCategoryId(categoryId);
        req.setAmount(safeAmount);
        req.setSubmittedAt(LocalDateTime.now());

        if (rules.isEmpty()) {
            req.setStatus("APPROVED");
            req.setCurrentStepOrder(null);
            req.setCompletedAt(LocalDateTime.now());
            FinApprovalRequest saved = requestRepository.save(req);
            addHistory(tenantId, saved.getId(), null, "AUTO_APPROVED", requesterId, "No matching approval rule threshold");
            auditService.recordEvent(tenantId, documentType, documentId, req.getDocumentNumber(),
                    "APPROVAL_AUTO_APPROVED", "status", "DRAFT", "APPROVED", "No threshold rule triggered", requesterId);
            return saved;
        }

        req.setStatus("PENDING");
        req.setCurrentStepOrder(rules.get(0).getStepOrder());
        FinApprovalRequest savedReq = requestRepository.save(req);

        LocalDate today = LocalDate.now();
        for (int i = 0; i < rules.size(); i++) {
            FinApprovalRule rule = rules.get(i);
            FinApprovalStep step = new FinApprovalStep();
            step.setTenantId(tenantId);
            step.setApprovalRequestId(savedReq.getId());
            step.setStepOrder(rule.getStepOrder());
            step.setStepName(rule.getRuleName());
            step.setApproverType(rule.getApproverType());
            step.setSlaHours(rule.getSlaHours() != null ? rule.getSlaHours() : 48);

            resolveApproverTarget(step, tenantId, documentType, requesterId, costCentreId, rule, today);

            if (i == 0) {
                step.setStatus("PENDING");
                step.setDueAt(LocalDateTime.now().plusHours(step.getSlaHours()));
            } else {
                step.setStatus("WAITING");
            }
            stepRepository.save(step);
        }

        addHistory(tenantId, savedReq.getId(), savedReq.getCurrentStepOrder(), "SUBMITTED", requesterId, "Submitted for approval");
        auditService.recordEvent(tenantId, documentType, documentId, savedReq.getDocumentNumber(),
                "SUBMITTED_FOR_APPROVAL", "status", "DRAFT", "PENDING", null, requesterId);
        return savedReq;
    }

    @Transactional
    public FinApprovalRequest approve(String tenantId, Long requestId, String actorId, String comments) {
        FinApprovalRequest req = requestRepository.findByIdAndTenantId(requestId, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Approval request not found"));
        ensurePending(req);
        // Separation of duties: requester can never approve their own submission
        if (actorId.equalsIgnoreCase(req.getRequesterId())) {
            throw new V2AccessDeniedException("Requester cannot approve their own " + req.getDocumentType() + " request");
        }

        List<FinApprovalStep> steps = stepRepository.findByTenantIdAndApprovalRequestIdOrderByStepOrderAsc(tenantId, requestId);
        FinApprovalStep current = steps.stream()
                .filter(s -> "PENDING".equals(s.getStatus()))
                .findFirst()
                .orElseThrow(() -> new V2ConflictException("No active pending approval step"));

        ensureActorCanActOnStep(tenantId, req.getDocumentType(), current, actorId);

        current.setStatus("APPROVED");
        current.setActedById(actorId);
        current.setActedAt(LocalDateTime.now());
        current.setComments(comments);
        stepRepository.save(current);

        addHistory(tenantId, requestId, current.getStepOrder(), "APPROVED", actorId, comments);

        Optional<FinApprovalStep> nextStep = steps.stream()
                .filter(s -> "WAITING".equals(s.getStatus()))
                .findFirst();

        if (nextStep.isPresent()) {
            FinApprovalStep nxt = nextStep.get();
            nxt.setStatus("PENDING");
            nxt.setDueAt(LocalDateTime.now().plusHours(nxt.getSlaHours() != null ? nxt.getSlaHours() : 48));
            stepRepository.save(nxt);
            req.setCurrentStepOrder(nxt.getStepOrder());
            auditService.recordEvent(tenantId, req.getDocumentType(), req.getDocumentId(), req.getDocumentNumber(),
                    "STEP_APPROVED", "currentStepOrder", current.getStepOrder(), nxt.getStepOrder(), comments, actorId);
        } else {
            req.setStatus("APPROVED");
            req.setCurrentStepOrder(null);
            req.setCompletedAt(LocalDateTime.now());
            auditService.recordEvent(tenantId, req.getDocumentType(), req.getDocumentId(), req.getDocumentNumber(),
                    "APPROVAL_COMPLETED", "status", "PENDING", "APPROVED", comments, actorId);
        }
        return requestRepository.save(req);
    }

    @Transactional
    public FinApprovalRequest reject(String tenantId, Long requestId, String actorId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new V2BadRequestException("Rejection reason is mandatory");
        }
        FinApprovalRequest req = requestRepository.findByIdAndTenantId(requestId, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Approval request not found"));
        ensurePending(req);
        if (actorId.equalsIgnoreCase(req.getRequesterId())) {
            throw new V2AccessDeniedException("Requester cannot reject as approver; use recall instead");
        }

        List<FinApprovalStep> steps = stepRepository.findByTenantIdAndApprovalRequestIdOrderByStepOrderAsc(tenantId, requestId);
        FinApprovalStep current = steps.stream()
                .filter(s -> "PENDING".equals(s.getStatus()))
                .findFirst()
                .orElseThrow(() -> new V2ConflictException("No active pending approval step"));

        ensureActorCanActOnStep(tenantId, req.getDocumentType(), current, actorId);

        current.setStatus("REJECTED");
        current.setActedById(actorId);
        current.setActedAt(LocalDateTime.now());
        current.setComments(reason.trim());
        stepRepository.save(current);

        for (FinApprovalStep s : steps) {
            if ("WAITING".equals(s.getStatus())) {
                s.setStatus("SKIPPED");
                stepRepository.save(s);
            }
        }

        req.setStatus("REJECTED");
        req.setCompletedAt(LocalDateTime.now());
        requestRepository.save(req);

        addHistory(tenantId, requestId, current.getStepOrder(), "REJECTED", actorId, reason.trim());
        auditService.recordEvent(tenantId, req.getDocumentType(), req.getDocumentId(), req.getDocumentNumber(),
                "APPROVAL_REJECTED", "status", "PENDING", "REJECTED", reason.trim(), actorId);
        return req;
    }

    @Transactional
    public FinApprovalRequest returnForRevision(String tenantId, Long requestId, String actorId, String comments) {
        if (comments == null || comments.isBlank()) {
            throw new V2BadRequestException("Comments are required when returning a request for revision");
        }
        FinApprovalRequest req = requestRepository.findByIdAndTenantId(requestId, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Approval request not found"));
        ensurePending(req);
        if (actorId.equalsIgnoreCase(req.getRequesterId())) {
            throw new V2AccessDeniedException("Requester cannot return their own approval step");
        }

        List<FinApprovalStep> steps = stepRepository.findByTenantIdAndApprovalRequestIdOrderByStepOrderAsc(tenantId, requestId);
        FinApprovalStep current = steps.stream()
                .filter(s -> "PENDING".equals(s.getStatus()))
                .findFirst()
                .orElseThrow(() -> new V2ConflictException("No active pending approval step"));

        ensureActorCanActOnStep(tenantId, req.getDocumentType(), current, actorId);

        current.setStatus("RETURNED");
        current.setActedById(actorId);
        current.setActedAt(LocalDateTime.now());
        current.setComments(comments.trim());
        stepRepository.save(current);

        for (FinApprovalStep s : steps) {
            if ("WAITING".equals(s.getStatus())) {
                s.setStatus("SKIPPED");
                stepRepository.save(s);
            }
        }

        req.setStatus("RETURNED");
        req.setCompletedAt(LocalDateTime.now());
        requestRepository.save(req);

        addHistory(tenantId, requestId, current.getStepOrder(), "RETURNED", actorId, comments.trim());
        auditService.recordEvent(tenantId, req.getDocumentType(), req.getDocumentId(), req.getDocumentNumber(),
                "APPROVAL_RETURNED", "status", "PENDING", "RETURNED", comments.trim(), actorId);
        return req;
    }

    @Transactional
    public FinApprovalRequest recall(String tenantId, Long requestId, String actorId, String reason) {
        FinApprovalRequest req = requestRepository.findByIdAndTenantId(requestId, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Approval request not found"));
        ensurePending(req);
        if (!actorId.equalsIgnoreCase(req.getRequesterId()) && !securityService.hasRole("ADMIN")) {
            throw new V2AccessDeniedException("Only requester or admin can recall an approval request");
        }

        List<FinApprovalStep> steps = stepRepository.findByTenantIdAndApprovalRequestIdOrderByStepOrderAsc(tenantId, requestId);
        for (FinApprovalStep s : steps) {
            if ("PENDING".equals(s.getStatus()) || "WAITING".equals(s.getStatus())) {
                s.setStatus("SKIPPED");
                stepRepository.save(s);
            }
        }

        req.setStatus("RECALLED");
        req.setCompletedAt(LocalDateTime.now());
        requestRepository.save(req);

        addHistory(tenantId, requestId, req.getCurrentStepOrder(), "RECALLED", actorId, reason);
        auditService.recordEvent(tenantId, req.getDocumentType(), req.getDocumentId(), req.getDocumentNumber(),
                "APPROVAL_RECALLED", "status", "PENDING", "RECALLED", reason, actorId);
        return req;
    }

    @Transactional
    public FinApprovalStep reassignStep(String tenantId, Long requestId, String newApproverId, String actorId, String reason) {
        if (newApproverId == null || newApproverId.isBlank()) {
            throw new V2BadRequestException("newApproverId is required");
        }
        FinApprovalRequest req = requestRepository.findByIdAndTenantId(requestId, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Approval request not found"));
        ensurePending(req);

        List<FinApprovalStep> steps = stepRepository.findByTenantIdAndApprovalRequestIdOrderByStepOrderAsc(tenantId, requestId);
        FinApprovalStep current = steps.stream()
                .filter(s -> "PENDING".equals(s.getStatus()))
                .findFirst()
                .orElseThrow(() -> new V2ConflictException("No active pending approval step"));

        String prev = current.getAssignedApproverId() != null ? current.getAssignedApproverId() : current.getAssignedRole();
        current.setAssignedApproverId(newApproverId.trim());
        current.setAssignedRole(null);
        stepRepository.save(current);

        addHistory(tenantId, requestId, current.getStepOrder(), "REASSIGNED", actorId,
                "Reassigned from " + prev + " to " + newApproverId.trim() + (reason != null ? ": " + reason : ""));
        auditService.recordEvent(tenantId, req.getDocumentType(), req.getDocumentId(), req.getDocumentNumber(),
                "APPROVAL_REASSIGNED", "assignedApproverId", prev, newApproverId.trim(), reason, actorId);
        return current;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> getPendingInbox(String tenantId, String actorId) {
        List<FinApprovalStep> pendingSteps = stepRepository.findByTenantIdAndStatusOrderByDueAtAsc(tenantId, "PENDING");
        List<Map<String, Object>> inbox = new ArrayList<>();
        for (FinApprovalStep step : pendingSteps) {
            Optional<FinApprovalRequest> reqOpt = requestRepository.findByIdAndTenantId(step.getApprovalRequestId(), tenantId);
            if (reqOpt.isEmpty()) continue;
            FinApprovalRequest req = reqOpt.get();
            if (!"PENDING".equals(req.getStatus())) continue;
            if (actorId.equalsIgnoreCase(req.getRequesterId())) continue;
            if (isActorAuthorizedForStep(tenantId, req.getDocumentType(), step, actorId)) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("request", req);
                item.put("currentStep", step);
                item.put("requesterName", securityService.resolveEmployeeDisplayName(tenantId, req.getRequesterId()));
                inbox.add(item);
            }
        }
        return inbox;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getApprovalDetail(String tenantId, Long requestId) {
        FinApprovalRequest req = requestRepository.findByIdAndTenantId(requestId, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Approval request not found"));
        return buildDetailMap(tenantId, req);
    }

    @Transactional(readOnly = true)
    public Optional<Map<String, Object>> findLatestDetailForDocument(String tenantId, String documentType, Long documentId) {
        return requestRepository.findTopByTenantIdAndDocumentTypeAndDocumentIdOrderByIdDesc(tenantId, documentType, documentId)
                .map(req -> buildDetailMap(tenantId, req));
    }

    private Map<String, Object> buildDetailMap(String tenantId, FinApprovalRequest req) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("request", req);
        out.put("steps", stepRepository.findByTenantIdAndApprovalRequestIdOrderByStepOrderAsc(tenantId, req.getId()));
        out.put("history", historyRepository.findByTenantIdAndApprovalRequestIdOrderByCreatedAtAsc(tenantId, req.getId()));
        return out;
    }

    @Transactional(readOnly = true)
    public List<FinApprovalRule> listRules(String tenantId) {
        return ruleRepository.findByTenantIdOrderByDocumentTypeAscStepOrderAsc(tenantId);
    }

    @Transactional
    public FinApprovalRule saveRule(String tenantId, Long id, FinApprovalRule payload, String actorId) {
        FinApprovalRule rule = id != null
                ? ruleRepository.findByIdAndTenantId(id, tenantId).orElseThrow(() -> new V2ResourceNotFoundException("Rule not found"))
                : new FinApprovalRule();
        rule.setTenantId(tenantId);
        if (payload.getDocumentType() == null || payload.getDocumentType().isBlank()) {
            throw new V2BadRequestException("documentType is required");
        }
        if (payload.getRuleName() == null || payload.getRuleName().isBlank()) {
            throw new V2BadRequestException("ruleName is required");
        }
        rule.setDocumentType(payload.getDocumentType().trim().toUpperCase());
        rule.setRuleName(payload.getRuleName().trim());
        rule.setStepOrder(payload.getStepOrder() != null ? payload.getStepOrder() : 1);
        rule.setMinAmount(payload.getMinAmount() != null ? payload.getMinAmount() : BigDecimal.ZERO);
        rule.setMaxAmount(payload.getMaxAmount());
        rule.setCategoryId(payload.getCategoryId());
        rule.setApproverType(payload.getApproverType().trim().toUpperCase());
        rule.setApproverValue(payload.getApproverValue());
        rule.setSlaHours(payload.getSlaHours() != null ? payload.getSlaHours() : 48);
        rule.setEscalationTargetType(payload.getEscalationTargetType());
        rule.setEscalationTargetValue(payload.getEscalationTargetValue());
        rule.setActive(payload.getActive() != null ? payload.getActive() : true);
        FinApprovalRule saved = ruleRepository.save(rule);
        auditService.recordEvent(tenantId, "APPROVAL_RULE", saved.getId(), saved.getDocumentType(),
                id == null ? "CREATED" : "UPDATED", "rule", null, saved.getRuleName(), null, actorId);
        return saved;
    }

    @Transactional
    public void deleteRule(String tenantId, Long id, String actorId) {
        FinApprovalRule rule = ruleRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Rule not found"));
        rule.setActive(false);
        ruleRepository.save(rule);
        auditService.recordEvent(tenantId, "APPROVAL_RULE", rule.getId(), rule.getDocumentType(),
                "DEACTIVATED", "active", "true", "false", null, actorId);
    }

    @Transactional(readOnly = true)
    public List<FinApprovalDelegation> listDelegations(String tenantId) {
        return delegationRepository.findByTenantIdOrderByValidFromDesc(tenantId);
    }

    @Transactional
    public FinApprovalDelegation createDelegation(String tenantId, FinApprovalDelegation payload, String actorId) {
        if (payload.getDelegatorId() == null || payload.getDelegatorId().isBlank()
                || payload.getDelegateId() == null || payload.getDelegateId().isBlank()) {
            throw new V2BadRequestException("delegatorId and delegateId are required");
        }
        if (payload.getDelegatorId().equalsIgnoreCase(payload.getDelegateId())) {
            throw new V2BadRequestException("Cannot delegate approvals to yourself");
        }
        if (payload.getValidFrom() == null || payload.getValidTo() == null || payload.getValidTo().isBefore(payload.getValidFrom())) {
            throw new V2BadRequestException("Valid date range is required");
        }
        FinApprovalDelegation d = new FinApprovalDelegation();
        d.setTenantId(tenantId);
        d.setDelegatorId(payload.getDelegatorId().trim());
        d.setDelegateId(payload.getDelegateId().trim());
        d.setDocumentType(payload.getDocumentType() != null && !payload.getDocumentType().isBlank()
                ? payload.getDocumentType().trim().toUpperCase() : null);
        d.setValidFrom(payload.getValidFrom());
        d.setValidTo(payload.getValidTo());
        d.setReason(payload.getReason());
        d.setActive(true);
        FinApprovalDelegation saved = delegationRepository.save(d);
        auditService.recordEvent(tenantId, "APPROVAL_DELEGATION", saved.getId(),
                saved.getDelegatorId() + "->" + saved.getDelegateId(),
                "CREATED", "delegation", null, saved.getValidFrom() + ".." + saved.getValidTo(), saved.getReason(), actorId);
        return saved;
    }

    @Transactional
    public void deactivateDelegation(String tenantId, Long id, String actorId) {
        FinApprovalDelegation d = delegationRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Delegation not found"));
        d.setActive(false);
        delegationRepository.save(d);
        auditService.recordEvent(tenantId, "APPROVAL_DELEGATION", d.getId(),
                d.getDelegatorId() + "->" + d.getDelegateId(),
                "DEACTIVATED", "active", "true", "false", null, actorId);
    }

    private void resolveApproverTarget(FinApprovalStep step,
                                       String tenantId,
                                       String documentType,
                                       String requesterId,
                                       Long costCentreId,
                                       FinApprovalRule rule,
                                       LocalDate today) {
        String type = rule.getApproverType().toUpperCase(Locale.ROOT);
        switch (type) {
            case "REPORTING_MANAGER" -> {
                String managerId = employeeRepository.findByTenantIdAndEmployeeId(tenantId, requesterId)
                        .map(Employee::getAssignedManagerId)
                        .orElse(null);
                if (managerId != null && !managerId.isBlank() && !managerId.equalsIgnoreCase(requesterId)) {
                    applyDelegationIfPresent(step, tenantId, managerId, documentType, today);
                } else {
                    step.setAssignedRole("ASSET_MANAGER");
                }
            }
            case "COST_CENTRE_OWNER" -> {
                String ownerId = costCentreId != null
                        ? costCentreRepository.findByIdAndTenantId(costCentreId, tenantId)
                        .map(FinCostCentre::getBudgetOwnerId).orElse(null)
                        : null;
                if (ownerId != null && !ownerId.isBlank() && !ownerId.equalsIgnoreCase(requesterId)) {
                    applyDelegationIfPresent(step, tenantId, ownerId, documentType, today);
                } else {
                    step.setAssignedRole("FINANCE_CONTROLLER");
                }
            }
            case "NAMED_USER" -> {
                if (rule.getApproverValue() != null && !rule.getApproverValue().isBlank()) {
                    applyDelegationIfPresent(step, tenantId, rule.getApproverValue().trim(), documentType, today);
                } else {
                    step.setAssignedRole("FINANCE_CONTROLLER");
                }
            }
            default -> step.setAssignedRole(rule.getApproverValue() != null ? rule.getApproverValue().trim().toUpperCase() : "FINANCE_CONTROLLER");
        }
    }

    private void applyDelegationIfPresent(FinApprovalStep step, String tenantId, String targetApproverId,
                                          String documentType, LocalDate today) {
        List<FinApprovalDelegation> delegations = delegationRepository
                .findActiveDelegations(tenantId, targetApproverId, documentType, today);
        if (!delegations.isEmpty()) {
            FinApprovalDelegation d = delegations.get(0);
            step.setAssignedApproverId(d.getDelegateId());
            step.setDelegatedFromId(targetApproverId);
        } else {
            step.setAssignedApproverId(targetApproverId);
        }
    }

    private void ensureActorCanActOnStep(String tenantId, String documentType, FinApprovalStep step, String actorId) {
        if (!isActorAuthorizedForStep(tenantId, documentType, step, actorId)) {
            throw new V2AccessDeniedException("You are not the designated approver or delegate for step: " + step.getStepName());
        }
    }

    private boolean isActorAuthorizedForStep(String tenantId, String documentType, FinApprovalStep step, String actorId) {
        if (step.getAssignedApproverId() != null) {
            if (actorId.equalsIgnoreCase(step.getAssignedApproverId())) {
                return true;
            }
            List<FinApprovalDelegation> activeDels = delegationRepository
                    .findActiveDelegationsToUser(tenantId, actorId, documentType, LocalDate.now());
            for (FinApprovalDelegation d : activeDels) {
                if (d.getDelegatorId().equalsIgnoreCase(step.getAssignedApproverId())) {
                    return true;
                }
            }
        }
        if (step.getAssignedRole() != null) {
            Set<String> effectiveRoles = securityService.getEffectiveRoles(tenantId, actorId);
            if (effectiveRoles.contains(step.getAssignedRole().toUpperCase(Locale.ROOT))) {
                return true;
            }
        }
        return securityService.hasRole("ADMIN");
    }

    private void ensurePending(FinApprovalRequest req) {
        if (!"PENDING".equals(req.getStatus())) {
            throw new V2ConflictException("Approval request is already " + req.getStatus());
        }
    }

    private void addHistory(String tenantId, Long reqId, Integer stepOrder, String action, String actorId, String comments) {
        FinApprovalHistory hist = new FinApprovalHistory();
        hist.setTenantId(tenantId);
        hist.setApprovalRequestId(reqId);
        hist.setStepOrder(stepOrder);
        hist.setAction(action);
        hist.setActorId(actorId);
        hist.setActorName(securityService.resolveEmployeeDisplayName(tenantId, actorId));
        hist.setComments(comments);
        historyRepository.save(hist);
    }
}
