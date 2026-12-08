package com.register.example.entity.procurementv2;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "fin_lease_events",
       indexes = @Index(name = "idx_le_evt_date", columnList = "tenant_id, event_date"))
@Getter
@Setter
public class FinLeaseEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "tenant_id", nullable = false, length = 100)
    private String tenantId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "lease_id", nullable = false)
    @JsonIgnore
    private FinLease lease;

    @Column(name = "event_type", nullable = false, length = 40)
    private String eventType; // EXPIRING, ESCALATION, PURCHASE_OPTION, PAYMENT_DUE

    @Column(name = "event_date", nullable = false)
    private LocalDate eventDate;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "subtitle", length = 255)
    private String subtitle;

    @Column(name = "highlight_value", length = 50)
    private String highlightValue;

    @Column(name = "acknowledged", nullable = false)
    private Boolean acknowledged = false;

    @PrePersist
    public void onPrePersist() {
        if (acknowledged == null) acknowledged = false;
    }
}
