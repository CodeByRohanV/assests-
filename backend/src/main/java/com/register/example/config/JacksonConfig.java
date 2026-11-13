package com.register.example.config;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.core.StreamReadConstraints;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.datatype.jsr310.ser.LocalDateSerializer;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.IOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;

@Configuration
public class JacksonConfig {

    private static final DateTimeFormatter ISO_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private static final DateTimeFormatter DISPLAY_FORMATTER = DateTimeFormatter.ofPattern("dd-MM-yyyy");

    public static class FlexibleLocalDateDeserializer extends JsonDeserializer<LocalDate> {
        @Override
        public LocalDate deserialize(JsonParser p, DeserializationContext ctxt) throws IOException {
            String text = p.getText();
            if (text == null || text.trim().isEmpty()) {
                return null;
            }
            String clean = text.split("T")[0].split(" ")[0].trim();
            try {
                if (clean.matches("^\\d{4}-\\d{1,2}-\\d{1,2}$")) {
                    String[] parts = clean.split("-");
                    return LocalDate.of(Integer.parseInt(parts[0]), Integer.parseInt(parts[1]), Integer.parseInt(parts[2]));
                }
                if (clean.matches("^\\d{1,2}-\\d{1,2}-\\d{4}$")) {
                    String[] parts = clean.split("-");
                    return LocalDate.of(Integer.parseInt(parts[2]), Integer.parseInt(parts[1]), Integer.parseInt(parts[0]));
                }
                if (clean.matches("^\\d{1,2}/\\d{1,2}/\\d{4}$")) {
                    String[] parts = clean.split("/");
                    return LocalDate.of(Integer.parseInt(parts[2]), Integer.parseInt(parts[1]), Integer.parseInt(parts[0]));
                }
                if (clean.matches("^\\d{4}/\\d{1,2}/\\d{1,2}$")) {
                    String[] parts = clean.split("/");
                    return LocalDate.of(Integer.parseInt(parts[0]), Integer.parseInt(parts[1]), Integer.parseInt(parts[2]));
                }
                return LocalDate.parse(clean);
            } catch (Exception e) {
                return null;
            }
        }
    }

    @Bean
    public Jackson2ObjectMapperBuilderCustomizer jacksonCustomizer() {
        return builder -> {
            builder.deserializerByType(LocalDate.class, new FlexibleLocalDateDeserializer());
            builder.serializerByType(LocalDate.class, new LocalDateSerializer(ISO_FORMATTER));
            builder.postConfigurer(objectMapper ->
                objectMapper.getFactory().setStreamReadConstraints(
                    StreamReadConstraints.builder()
                        .maxStringLength(20 * 1024 * 1024) // 20MB
                        .build()
                )
            );
        };
    }
}

