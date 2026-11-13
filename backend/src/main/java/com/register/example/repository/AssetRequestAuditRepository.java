package com.register.example.repository;

import com.register.example.entity.AssetRequestAudit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AssetRequestAuditRepository extends JpaRepository<AssetRequestAudit, Long> {
    List<AssetRequestAudit> findByRequestIdOrderByCreatedAtAsc(Long requestId);
    List<AssetRequestAudit> findByRequestIdOrderByCreatedAtDesc(Long requestId);
}
