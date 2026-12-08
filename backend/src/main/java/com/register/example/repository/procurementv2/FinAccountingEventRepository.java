package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinAccountingEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface FinAccountingEventRepository extends JpaRepository<FinAccountingEvent, Long> {
    Optional<FinAccountingEvent> findByIdAndTenantId(Long id, String tenantId);
    Optional<FinAccountingEvent> findByIdempotencyKey(String idempotencyKey);
    Page<FinAccountingEvent> findByTenantIdOrderByCreatedAtDesc(String tenantId, Pageable pageable);
    Page<FinAccountingEvent> findByTenantIdAndStatusOrderByCreatedAtDesc(String tenantId, String status, Pageable pageable);

    @Query("""
            SELECT e FROM FinAccountingEvent e
            WHERE (e.status = 'PENDING' OR e.status = 'FAILED')
              AND (e.nextRetryAt IS NULL OR e.nextRetryAt <= :now)
              AND e.attempts < :maxAttempts
            ORDER BY e.createdAt ASC
            """)
    List<FinAccountingEvent> findDueForRetry(@Param("now") LocalDateTime now, @Param("maxAttempts") int maxAttempts);
}
