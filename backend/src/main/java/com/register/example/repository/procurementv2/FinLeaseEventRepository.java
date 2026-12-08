package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinLeaseEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FinLeaseEventRepository extends JpaRepository<FinLeaseEvent, Long> {
    List<FinLeaseEvent> findByTenantIdOrderByEventDateAsc(String tenantId);
}
