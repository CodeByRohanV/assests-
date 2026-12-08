package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinGoodsReceiptLine;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface FinGoodsReceiptLineRepository extends JpaRepository<FinGoodsReceiptLine, Long> {

    List<FinGoodsReceiptLine> findByGoodsReceiptId(Long goodsReceiptId);

    List<FinGoodsReceiptLine> findByPurchaseLineId(Long purchaseLineId);
}
