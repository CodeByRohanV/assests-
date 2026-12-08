package com.register.example.repository.procurementv2;

import com.register.example.entity.procurementv2.FinApprovalDelegation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface FinApprovalDelegationRepository extends JpaRepository<FinApprovalDelegation, Long> {
    List<FinApprovalDelegation> findByTenantIdOrderByValidFromDesc(String tenantId);
    Optional<FinApprovalDelegation> findByIdAndTenantId(Long id, String tenantId);

    @Query("""
            SELECT d FROM FinApprovalDelegation d
            WHERE d.tenantId = :tenantId
              AND d.delegatorId = :delegatorId
              AND d.active = true
              AND d.validFrom <= :onDate
              AND d.validTo >= :onDate
              AND (d.documentType IS NULL OR d.documentType = '' OR d.documentType = :documentType)
            ORDER BY d.id DESC
            """)
    List<FinApprovalDelegation> findActiveDelegations(@Param("tenantId") String tenantId,
                                                      @Param("delegatorId") String delegatorId,
                                                      @Param("documentType") String documentType,
                                                      @Param("onDate") LocalDate onDate);

    @Query("""
            SELECT d FROM FinApprovalDelegation d
            WHERE d.tenantId = :tenantId
              AND d.delegateId = :delegateId
              AND d.active = true
              AND d.validFrom <= :onDate
              AND d.validTo >= :onDate
              AND (d.documentType IS NULL OR d.documentType = '' OR d.documentType = :documentType)
            """)
    List<FinApprovalDelegation> findActiveDelegationsToUser(@Param("tenantId") String tenantId,
                                                            @Param("delegateId") String delegateId,
                                                            @Param("documentType") String documentType,
                                                            @Param("onDate") LocalDate onDate);
}
