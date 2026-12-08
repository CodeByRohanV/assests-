package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinNumberSeries;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FinNumberSeriesRepository extends JpaRepository<FinNumberSeries, Long> {

    List<FinNumberSeries> findByTenantIdOrderBySeriesTypeAscFinancialYearDesc(String tenantId);

    Optional<FinNumberSeries> findByIdAndTenantId(Long id, String tenantId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT n FROM FinNumberSeries n WHERE n.tenantId = :tenantId AND n.seriesType = :seriesType AND n.financialYear = :fy")
    Optional<FinNumberSeries> findForUpdate(@Param("tenantId") String tenantId,
                                            @Param("seriesType") String seriesType,
                                            @Param("fy") String fy);

    Optional<FinNumberSeries> findByTenantIdAndSeriesTypeAndFinancialYear(String tenantId, String seriesType, String financialYear);
}
