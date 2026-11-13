package com.register.example.repository;

import com.register.example.entity.Tenant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface TenantRepository extends JpaRepository<Tenant, Long> {
    Optional<Tenant> findByTenantId(String tenantId);
    Optional<Tenant> findByTenantIdIgnoreCase(String tenantId);
    Optional<Tenant> findByTenantName(String tenantName);
    Optional<Tenant> findByTenantNameIgnoreCase(String tenantName);
}
