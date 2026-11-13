package com.register.example.repository;

import com.register.example.entity.AssetContractAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface AssetContractAssignmentRepository extends JpaRepository<AssetContractAssignment, Long> {
    List<AssetContractAssignment> findByAssetId(Long assetId);
    List<AssetContractAssignment> findByContractId(Long contractId);
    
    // To support automatic routing for active warranties
    List<AssetContractAssignment> findByAssetIdAndStatusAndRelationshipTypeIn(Long assetId, String status, List<String> relationshipTypes);
}
