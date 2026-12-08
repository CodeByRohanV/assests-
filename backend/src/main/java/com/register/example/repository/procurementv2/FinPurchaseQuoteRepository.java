package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinPurchaseQuote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FinPurchaseQuoteRepository extends JpaRepository<FinPurchaseQuote, Long> {

    List<FinPurchaseQuote> findByPurchaseIdOrderByCreatedAtAsc(Long purchaseId);

    List<FinPurchaseQuote> findByTenantIdAndPurchaseId(String tenantId, Long purchaseId);
}
