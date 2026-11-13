package com.register.example.repository;

import com.register.example.entity.AssetRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AssetRequestRepository extends JpaRepository<AssetRequest, Long> {
    List<AssetRequest> findByEmployeeId(String employeeId);
    List<AssetRequest> findByEmployeeIdOrderByRequestedDateDesc(String employeeId);
    List<AssetRequest> findByEmployeeIdAndTenantIdOrderByRequestedDateDesc(String employeeId, String tenantId);

    List<AssetRequest> findByReportingManagerIdOrderByRequestedDateDesc(String reportingManagerId);
    List<AssetRequest> findByReportingManagerIdAndTenantIdOrderByRequestedDateDesc(String reportingManagerId, String tenantId);

    List<AssetRequest> findByLinkedAssetIdAndStatusNot(Long linkedAssetId, String status);
    List<AssetRequest> findByLinkedAssetId(Long linkedAssetId);
    List<AssetRequest> findByEmployeeIdIn(List<String> employeeIds);
    List<AssetRequest> findByEmployeeIdInAndTenantId(List<String> employeeIds, String tenantId);
    List<AssetRequest> findByEmployeeIdInAndTenantIdOrderByRequestedDateDesc(List<String> employeeIds, String tenantId);
    
    List<AssetRequest> findAllByTenantId(String tenantId);
    List<AssetRequest> findAllByTenantIdOrderByRequestedDateDesc(String tenantId);
    List<AssetRequest> findAllByOrderByRequestedDateDesc();
    
    List<AssetRequest> findByStatusAndTenantIdOrderByRequestedDateDesc(String status, String tenantId);
    Optional<AssetRequest> findByRequestNumber(String requestNumber);

    long countByStatusIn(List<String> statuses);
    long countByStatusInAndTenantId(List<String> statuses, String tenantId);
}
