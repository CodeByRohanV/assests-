package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinUserRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinUserRoleRepository extends JpaRepository<FinUserRole, Long> {
    List<FinUserRole> findByTenantIdOrderByEmployeeIdAscRoleCodeAsc(String tenantId);
    List<FinUserRole> findByTenantIdAndEmployeeIdAndActiveTrue(String tenantId, String employeeId);
    List<FinUserRole> findByTenantIdAndRoleCodeIgnoreCaseAndActiveTrue(String tenantId, String roleCode);
    Optional<FinUserRole> findByIdAndTenantId(Long id, String tenantId);
    Optional<FinUserRole> findByTenantIdAndEmployeeIdAndRoleCode(String tenantId, String employeeId, String roleCode);
}
