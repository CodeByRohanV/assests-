package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinPurchaseLine;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinPurchaseLineRepository extends JpaRepository<FinPurchaseLine, Long> {

    List<FinPurchaseLine> findByPurchaseIdOrderByLineNoAsc(Long purchaseId);

    Optional<FinPurchaseLine> findByTenantIdAndId(String tenantId, Long id);

    List<FinPurchaseLine> findByTenantIdAndPurchaseId(String tenantId, Long purchaseId);
}
