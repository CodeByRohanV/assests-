package com.register.example.repository;

import com.register.example.entity.AssetTransfer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AssetTransferRepository extends JpaRepository<AssetTransfer, Long> {
    List<AssetTransfer> findByAssetId(Long assetId);
    List<AssetTransfer> findByFromEmployee_EmployeeId(String fromEmployeeId);
    List<AssetTransfer> findByToEmployee_EmployeeId(String toEmployeeId);
}
