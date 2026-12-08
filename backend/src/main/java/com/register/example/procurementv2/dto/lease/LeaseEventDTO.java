package com.register.example.procurementv2.dto.lease;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LeaseEventDTO {
    private Long id;
    private Long leaseId;
    private String eventType;
    private LocalDate eventDate;
    private String title;
    private String subtitle;
    private String highlightValue;
    private String badgeText;
}
