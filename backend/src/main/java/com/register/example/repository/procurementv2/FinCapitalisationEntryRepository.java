package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinCapitalisationEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FinCapitalisationEntryRepository extends JpaRepository<FinCapitalisationEntry, Long> {

    List<FinCapitalisationEntry> findByTenantIdAndPurchaseId(String tenantId, Long purchaseId);

    List<FinCapitalisationEntry> findByTenantIdAndPurchaseLineId(String tenantId, Long purchaseLineId);
}
