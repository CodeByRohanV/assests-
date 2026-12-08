package com.register.example.procurementv2.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.register.example.entity.procurementv2.FinProcurementAudit;
import com.register.example.procurementv2.security.ProcurementSecurityService;
import com.register.example.procurementv2.security.V2TenantContext;
import com.register.example.repository.procurementv2.FinProcurementAuditRepository;
import com.register.example.service.AuditService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class ProcurementAuditService {

    private final FinProcurementAuditRepository procurementAuditRepository;
    private final AuditService globalAuditService;
    private final V2TenantContext tenantContext;
    private final ProcurementSecurityService securityService;
    private final ObjectMapper objectMapper;

    public ProcurementAuditService(FinProcurementAuditRepository procurementAuditRepository,
                                   AuditService globalAuditService,
                                   V2TenantContext tenantContext,
                                   ProcurementSecurityService securityService,
                                   ObjectMapper objectMapper) {
        this.procurementAuditRepository = procurementAuditRepository;
        this.globalAuditService = globalAuditService;
        this.tenantContext = tenantContext;
        this.securityService = securityService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public FinProcurementAudit recordEvent(String tenantId,
                                           String documentType,
                                           Long documentId,
                                           String documentNumber,
                                           String action,
                                           String fieldName,
                                           Object beforeValue,
                                           Object afterValue,
                                           String reason,
                                           String actorId) {
        String resolvedActor = (actorId == null || actorId.isBlank()) ? tenantContext.currentActorId() : actorId;
        String actorName = securityService.resolveEmployeeDisplayName(tenantId, resolvedActor);
        String ipAddress = safeClientIp();
        String refId = "PV2-" + UUID.randomUUID();

        FinProcurementAudit entry = new FinProcurementAudit();
        entry.setTenantId(tenantId);
        entry.setDocumentType(documentType);
        entry.setDocumentId(documentId != null ? documentId : 0L);
        entry.setDocumentNumber(documentNumber);
        entry.setAction(action);
        entry.setFieldName(fieldName);
        entry.setBeforeValue(stringify(beforeValue));
        entry.setAfterValue(stringify(afterValue));
        entry.setReason(reason);
        entry.setActorId(resolvedActor);
        entry.setActorName(actorName);
        entry.setIpAddress(ipAddress);
        entry.setReferenceId(refId);

        FinProcurementAudit saved = procurementAuditRepository.save(entry);

        // Unique referenceId ensures global audit ledger never drops financial events inside the 5s dedupe window
        String description = String.format("[ProcurementV2] %s %s (%s)%s",
                action,
                documentType,
                documentNumber != null ? documentNumber : String.valueOf(documentId),
                reason != null && !reason.isBlank() ? " — " + reason : "");
        globalAuditService.logAction(
                action,
                "PROCUREMENT_V2_" + documentType,
                documentType,
                documentId,
                resolvedActor,
                "EMPLOYEE",
                description,
                beforeValue,
                afterValue,
                ipAddress,
                null,
                "SUCCESS",
                null,
                refId
        );
        return saved;
    }

    @Transactional(readOnly = true)
    public List<FinProcurementAudit> getDocumentAuditTrail(String tenantId, String documentType, Long documentId) {
        return procurementAuditRepository.findByTenantIdAndDocumentTypeAndDocumentIdOrderByCreatedAtDesc(
                tenantId, documentType, documentId);
    }

    @Transactional(readOnly = true)
    public Page<FinProcurementAudit> listTenantAuditTrail(String tenantId, int page, int size) {
        return procurementAuditRepository.findByTenantIdOrderByCreatedAtDesc(
                tenantId, PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size))));
    }

    private String safeClientIp() {
        try {
            return tenantContext.currentClientIp();
        } catch (Exception ignored) {
            return null;
        }
    }

    private String stringify(Object val) {
        if (val == null) return null;
        if (val instanceof String s) return s;
        try {
            return objectMapper.writeValueAsString(val);
        } catch (Exception e) {
            return String.valueOf(val);
        }
    }
}
