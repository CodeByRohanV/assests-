package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinSupplierInvoice;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinSupplierInvoiceRepository extends JpaRepository<FinSupplierInvoice, Long> {

    Optional<FinSupplierInvoice> findByTenantIdAndId(String tenantId, Long id);

    List<FinSupplierInvoice> findByTenantIdAndPurchaseId(String tenantId, Long purchaseId);

    Page<FinSupplierInvoice> findByTenantIdOrderByInvoiceDateDesc(String tenantId, Pageable pageable);

    boolean existsByTenantIdAndSupplierIdAndInvoiceNumber(String tenantId, Long supplierId, String invoiceNumber);
}
