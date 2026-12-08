package com.register.example.repository;

import com.register.example.entity.MaintenancePlan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface MaintenancePlanRepository extends JpaRepository<MaintenancePlan, Long> {
    List<MaintenancePlan> findByTenantIdOrderByIdDesc(String tenantId);
    List<MaintenancePlan> findByActiveTrueAndNextDueDateLessThanEqual(LocalDate date);
    Optional<MaintenancePlan> findByPlanNumber(String planNumber);
    boolean existsByPlanNumber(String planNumber);
    List<MaintenancePlan> findByAssetIdAndActiveTrue(Long assetId);
}
