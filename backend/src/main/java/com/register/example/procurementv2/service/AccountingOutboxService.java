package com.register.example.procurementv2.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.register.example.entity.procurementv2.FinAccountingEvent;
import com.register.example.entity.procurementv2.FinProcurementSettings;
import com.register.example.procurementv2.exception.V2ResourceNotFoundException;
import com.register.example.repository.procurementv2.FinAccountingEventRepository;
import com.register.example.repository.procurementv2.FinProcurementSettingsRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class AccountingOutboxService {

    private static final int MAX_ATTEMPTS = 10;

    private final FinAccountingEventRepository eventRepository;
    private final FinProcurementSettingsRepository settingsRepository;
    private final CsvFallbackBooksAdapter csvAdapter;
    private final HttpScalozBooksAdapter httpAdapter;
    private final ProcurementAuditService auditService;
    private final ObjectMapper objectMapper;

    public AccountingOutboxService(FinAccountingEventRepository eventRepository,
                                   FinProcurementSettingsRepository settingsRepository,
                                   CsvFallbackBooksAdapter csvAdapter,
                                   HttpScalozBooksAdapter httpAdapter,
                                   ProcurementAuditService auditService,
                                   ObjectMapper objectMapper) {
        this.eventRepository = eventRepository;
        this.settingsRepository = settingsRepository;
        this.csvAdapter = csvAdapter;
        this.httpAdapter = httpAdapter;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public FinAccountingEvent enqueueAndDispatch(String tenantId,
                                                   String eventType,
                                                   String documentType,
                                                   Long documentId,
                                                   String documentNumber,
                                                   String idempotencyKey,
                                                   Map<String, Object> payload,
                                                   String actorId) {
        Optional<FinAccountingEvent> existing = eventRepository.findByIdempotencyKey(idempotencyKey);
        if (existing.isPresent()) {
            return existing.get();
        }

        FinAccountingEvent evt = new FinAccountingEvent();
        evt.setTenantId(tenantId);
        evt.setEventType(eventType);
        evt.setDocumentType(documentType);
        evt.setDocumentId(documentId);
        evt.setDocumentNumber(documentNumber);
        evt.setIdempotencyKey(idempotencyKey);
        evt.setPayloadJson(toJson(payload));
        evt.setStatus("PENDING");
        evt.setAttempts(0);
        evt.setCreatedBy(actorId);
        evt = eventRepository.saveAndFlush(evt);

        return attemptDispatch(evt, actorId);
    }

    @Transactional
    public FinAccountingEvent retryEvent(String tenantId, Long eventId, String actorId) {
        FinAccountingEvent evt = eventRepository.findByIdAndTenantId(eventId, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Accounting event not found"));
        if ("POSTED".equals(evt.getStatus())) {
            return evt;
        }
        return attemptDispatch(evt, actorId);
    }

    @Transactional
    public int retryDueEvents() {
        List<FinAccountingEvent> due = eventRepository.findDueForRetry(LocalDateTime.now(), MAX_ATTEMPTS);
        int processed = 0;
        for (FinAccountingEvent evt : due) {
            attemptDispatch(evt, "SYSTEM");
            processed++;
        }
        return processed;
    }

    @Transactional(readOnly = true)
    public Page<FinAccountingEvent> listEvents(String tenantId, String status, int page, int size) {
        PageRequest pageable = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)));
        if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
            return eventRepository.findByTenantIdAndStatusOrderByCreatedAtDesc(tenantId, status.trim().toUpperCase(), pageable);
        }
        return eventRepository.findByTenantIdOrderByCreatedAtDesc(tenantId, pageable);
    }

    private FinAccountingEvent attemptDispatch(FinAccountingEvent evt, String actorId) {
        FinProcurementSettings settings = settingsRepository.findByTenantId(evt.getTenantId()).orElse(null);
        String mode = settings != null && settings.getBooksAdapterMode() != null
                ? settings.getBooksAdapterMode().toUpperCase()
                : "CSV_FALLBACK";

        ScalozBooksAdapter adapter = "HTTP".equals(mode) ? httpAdapter : csvAdapter;
        ScalozBooksAdapter.BooksPostResult result = adapter.post(evt, settings);

        int attempts = (evt.getAttempts() != null ? evt.getAttempts() : 0) + 1;
        evt.setAttempts(attempts);

        if (result.success()) {
            evt.setStatus("POSTED");
            evt.setExternalReference(result.externalReference());
            evt.setPostedAt(LocalDateTime.now());
            evt.setLastError(null);
            evt.setNextRetryAt(null);
            FinAccountingEvent saved = eventRepository.save(evt);
            auditService.recordEvent(evt.getTenantId(), "ACCOUNTING_EVENT", saved.getId(), saved.getDocumentNumber(),
                    "BOOKS_POSTED", "status", "PENDING", "POSTED", "Ref: " + saved.getExternalReference(), actorId);
            return saved;
        } else {
            evt.setStatus("FAILED");
            evt.setLastError(result.errorMessage());
            long delayMinutes = Math.min(240, (long) Math.pow(2, Math.min(attempts, 6)) * 5L);
            evt.setNextRetryAt(LocalDateTime.now().plusMinutes(delayMinutes));
            FinAccountingEvent saved = eventRepository.save(evt);
            auditService.recordEvent(evt.getTenantId(), "ACCOUNTING_EVENT", saved.getId(), saved.getDocumentNumber(),
                    "BOOKS_POST_FAILED", "status", "PENDING", "FAILED", result.errorMessage(), actorId);
            return saved;
        }
    }

    private String toJson(Map<String, Object> payload) {
        try {
            return objectMapper.writeValueAsString(payload != null ? payload : Map.of());
        } catch (Exception e) {
            return "{}";
        }
    }
}
