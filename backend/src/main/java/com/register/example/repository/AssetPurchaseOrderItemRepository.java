package com.register.example.repository;

import com.register.example.entity.AssetPurchaseOrderItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AssetPurchaseOrderItemRepository extends JpaRepository<AssetPurchaseOrderItem, Long> {
    List<AssetPurchaseOrderItem> findByPurchaseOrderId(Long purchaseOrderId);
}
