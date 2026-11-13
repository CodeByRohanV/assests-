package com.register.example.repository;

import com.register.example.entity.AssetWarrantyClaim;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface AssetWarrantyClaimRepository extends JpaRepository<AssetWarrantyClaim, Long> {
    List<AssetWarrantyClaim> findByAssetId(Long assetId);
    List<AssetWarrantyClaim> findByContractId(Long contractId);
}
