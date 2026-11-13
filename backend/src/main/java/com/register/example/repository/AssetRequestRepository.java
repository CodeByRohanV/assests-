package com.register.example.repository;

import com.register.example.entity.AssetRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AssetRequestRepository extends JpaRepository<AssetRequest, Long> {
    List<AssetRequest> findByEmployeeId(String employeeId);
    List<AssetRequest> findByLinkedAssetIdAndStatusNot(Long linkedAssetId, String status);
    List<AssetRequest> findByLinkedAssetId(Long linkedAssetId);
    List<AssetRequest> findByEmployeeIdIn(List<String> employeeIds);
    List<AssetRequest> findByEmployeeIdInAndTenantId(List<String> employeeIds, String tenantId);
    
    List<AssetRequest> findAllByTenantId(String tenantId);
    
    long countByStatusIn(List<String> statuses);
    long countByStatusInAndTenantId(List<String> statuses, String tenantId);
}
