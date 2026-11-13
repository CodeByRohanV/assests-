package com.register.example.repository;

import com.register.example.entity.AssetVendor;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AssetVendorRepository extends JpaRepository<AssetVendor, Long> {
    List<AssetVendor> findByTenantId(String tenantId);
    boolean existsByVendorNameIgnoreCaseAndTenantId(String vendorName, String tenantId);
    boolean existsByVendorNameIgnoreCase(String vendorName);
}
