package com.register.example.repository;

import com.register.example.entity.OrgChart;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrgChartRepository extends JpaRepository<OrgChart, String> {
    @Query("SELECT o FROM OrgChart o, Employee e WHERE o.employeeId = e.employeeId AND e.tenantId = :tenantId")
    List<OrgChart> findByTenantId(@Param("tenantId") String tenantId);

    @Query("SELECT o FROM OrgChart o, Employee e WHERE o.employeeId = e.employeeId AND o.employeeId = :employeeId AND e.tenantId = :tenantId")
    Optional<OrgChart> findByEmployeeIdAndTenantId(@Param("employeeId") String employeeId, @Param("tenantId") String tenantId);

    List<OrgChart> findByReportingManagerId(String reportingManagerId);

    List<OrgChart> findByReportingManagerIdIn(Collection<String> reportingManagerIds);

    Optional<OrgChart> findByEmployeeId(String employeeId);
}
