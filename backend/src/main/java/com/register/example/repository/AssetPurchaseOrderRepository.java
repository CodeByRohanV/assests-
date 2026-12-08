package com.register.example.repository;

import com.register.example.entity.AssetPurchaseOrder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AssetPurchaseOrderRepository extends JpaRepository<AssetPurchaseOrder, Long> {
    List<AssetPurchaseOrder> findByTenantId(String tenantId);
}
