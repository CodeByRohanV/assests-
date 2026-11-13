package com.register.example.repository;

import com.register.example.entity.AssetGoodsReceiptItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AssetGoodsReceiptItemRepository extends JpaRepository<AssetGoodsReceiptItem, Long> {
    List<AssetGoodsReceiptItem> findByGoodsReceiptId(Long goodsReceiptId);
}
