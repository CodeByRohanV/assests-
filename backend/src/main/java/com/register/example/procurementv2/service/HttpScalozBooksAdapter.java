package com.register.example.procurementv2.service;

import com.register.example.entity.procurementv2.FinAccountingEvent;
import com.register.example.entity.procurementv2.FinProcurementSettings;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

@Component
public class HttpScalozBooksAdapter implements ScalozBooksAdapter {

    private final RestTemplate restTemplate;

    public HttpScalozBooksAdapter() {
        SimpleClientHttpRequestFactory rf = new SimpleClientHttpRequestFactory();
        rf.setConnectTimeout(3000);
        rf.setReadTimeout(5000);
        this.restTemplate = new RestTemplate(rf);
    }

    @Override
    @SuppressWarnings("rawtypes")
    public BooksPostResult post(FinAccountingEvent event, FinProcurementSettings settings) {
        if (settings == null || settings.getBooksApiUrl() == null || settings.getBooksApiUrl().isBlank()) {
            return BooksPostResult.fail("Scaloz Books HTTP API URL is not configured");
        }
        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.set("Idempotency-Key", event.getIdempotencyKey());
            headers.set("X-Tenant-ID", event.getTenantId());
            if (settings.getBooksApiKey() != null && !settings.getBooksApiKey().isBlank()) {
                headers.setBearerAuth(settings.getBooksApiKey());
            }
            HttpEntity<String> entity = new HttpEntity<>(event.getPayloadJson(), headers);
            ResponseEntity<Map> resp = restTemplate.postForEntity(settings.getBooksApiUrl().trim(), entity, Map.class);
            if (resp.getStatusCode().is2xxSuccessful()) {
                String ref = "HTTP-" + resp.getStatusCode().value();
                if (resp.getBody() != null && resp.getBody().get("journalId") != null) {
                    ref = String.valueOf(resp.getBody().get("journalId"));
                }
                return BooksPostResult.ok(ref);
            }
            return BooksPostResult.fail("HTTP status " + resp.getStatusCode().value());
        } catch (Exception ex) {
            return BooksPostResult.fail("HTTP dispatch failed: " + ex.getMessage());
        }
    }
}
