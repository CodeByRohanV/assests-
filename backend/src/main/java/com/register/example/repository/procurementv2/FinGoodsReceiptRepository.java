package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinGoodsReceipt;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinGoodsReceiptRepository extends JpaRepository<FinGoodsReceipt, Long> {

    Optional<FinGoodsReceipt> findByTenantIdAndId(String tenantId, Long id);

    List<FinGoodsReceipt> findByTenantIdAndPurchaseIdOrderByReceiptDateDesc(String tenantId, Long purchaseId);

    Page<FinGoodsReceipt> findByTenantIdOrderByReceiptDateDesc(String tenantId, Pageable pageable);

    boolean existsByTenantIdAndGrnNumber(String tenantId, String grnNumber);
}
