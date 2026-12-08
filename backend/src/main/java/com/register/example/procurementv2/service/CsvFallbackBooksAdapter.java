package com.register.example.procurementv2.service;

import com.register.example.entity.procurementv2.FinAccountingEvent;
import com.register.example.entity.procurementv2.FinProcurementSettings;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.time.LocalDateTime;

@Component
public class CsvFallbackBooksAdapter implements ScalozBooksAdapter {

    @Override
    public BooksPostResult post(FinAccountingEvent event, FinProcurementSettings settings) {
        try {
            String dirSetting = (settings != null && settings.getBooksCsvExportDir() != null && !settings.getBooksCsvExportDir().isBlank())
                    ? settings.getBooksCsvExportDir().trim()
                    : "./exports/scaloz-books";
            Path dir = Paths.get(dirSetting);
            Files.createDirectories(dir);
            String safeTenant = event.getTenantId().replaceAll("[^a-zA-Z0-9._-]", "_");
            Path file = dir.resolve("scaloz-books-" + safeTenant + ".csv");

            boolean needsHeader = !Files.exists(file) || Files.size(file) == 0;
            StringBuilder line = new StringBuilder();
            if (needsHeader) {
                line.append("event_id,tenant_id,event_type,document_type,document_number,idempotency_key,exported_at,payload_json\n");
            }
            String escapedPayload = event.getPayloadJson() != null ? event.getPayloadJson().replace("\"", "\"\"") : "{}";
            line.append(event.getId()).append(",")
                .append(csvSafe(event.getTenantId())).append(",")
                .append(csvSafe(event.getEventType())).append(",")
                .append(csvSafe(event.getDocumentType())).append(",")
                .append(csvSafe(event.getDocumentNumber())).append(",")
                .append(csvSafe(event.getIdempotencyKey())).append(",")
                .append(LocalDateTime.now()).append(",")
                .append("\"").append(escapedPayload).append("\"\n");

            Files.writeString(file, line.toString(), StandardCharsets.UTF_8,
                    StandardOpenOption.CREATE, StandardOpenOption.APPEND);

            return BooksPostResult.ok("CSV-" + file.getFileName() + "#" + event.getId());
        } catch (Exception ex) {
            return BooksPostResult.fail("CSV fallback export error: " + ex.getMessage());
        }
    }

    private String csvSafe(String s) {
        if (s == null) return "";
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}
