package com.register.example.repository;

import com.register.example.entity.AssetVendor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AssetVendorRepository extends JpaRepository<AssetVendor, Long> {
    List<AssetVendor> findByTenantId(String tenantId);
    boolean existsByVendorNameIgnoreCaseAndTenantId(String vendorName, String tenantId);
    boolean existsByVendorNameIgnoreCase(String vendorName);

    // V2 tenant-scoped supplier queries
    boolean existsByVendorId(String vendorId);
    Optional<AssetVendor> findByIdAndTenantId(Long id, String tenantId);
    Optional<AssetVendor> findByVendorIdAndTenantId(String vendorId, String tenantId);
    List<AssetVendor> findByTenantIdOrderByVendorNameAsc(String tenantId);
    List<AssetVendor> findByTenantIdAndGstinIgnoreCase(String tenantId, String gstin);
    List<AssetVendor> findByTenantIdAndPanIgnoreCase(String tenantId, String pan);
    List<AssetVendor> findByTenantIdAndVendorNameIgnoreCase(String tenantId, String vendorName);

    @Query("""
            SELECT v FROM AssetVendor v
            WHERE v.tenantId = :tenantId
              AND (:status IS NULL OR :status = '' OR UPPER(v.status) = UPPER(:status))
              AND (:approvalStatus IS NULL OR :approvalStatus = '' OR UPPER(COALESCE(v.approvalStatus, 'APPROVED')) = UPPER(:approvalStatus))
              AND (:q IS NULL OR :q = '' OR
                   LOWER(v.vendorName) LIKE LOWER(CONCAT('%', :q, '%')) OR
                   LOWER(COALESCE(v.legalName, '')) LIKE LOWER(CONCAT('%', :q, '%')) OR
                   LOWER(v.vendorId) LIKE LOWER(CONCAT('%', :q, '%')) OR
                   LOWER(COALESCE(v.gstin, '')) LIKE LOWER(CONCAT('%', :q, '%')) OR
                   LOWER(COALESCE(v.pan, '')) LIKE LOWER(CONCAT('%', :q, '%')) OR
                   LOWER(COALESCE(v.contactPerson, '')) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY v.id DESC
            """)
    Page<AssetVendor> searchSuppliersV2(@Param("tenantId") String tenantId,
                                        @Param("q") String q,
                                        @Param("status") String status,
                                        @Param("approvalStatus") String approvalStatus,
                                        Pageable pageable);
}
