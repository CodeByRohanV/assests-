package com.register.example;

import com.register.example.dto.IdleStockDTO;
import com.register.example.entity.AssetLifecycleState;
import com.register.example.entity.AssetMaster;
import com.register.example.repository.AssetAllocationRepository;
import com.register.example.repository.AssetAuditLogRepository;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.service.AssetMasterService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class IdleStockUnitTest {

    @Mock
    private AssetMasterRepository assetMasterRepository;

    @Mock
    private AssetAllocationRepository allocationRepository;

    @Mock
    private AssetAuditLogRepository auditLogRepository;

    @InjectMocks
    private AssetMasterService assetMasterService;

    private AssetMaster makeAsset(Long id, String tag, String status, AssetLifecycleState life, Double price, LocalDateTime createdAt) {
        AssetMaster a = new AssetMaster();
        a.setId(id);
        a.setAssetTag(tag);
        a.setStatus(status);
        a.setLifecycleState(life);
        a.setPrice(price);
        a.setCreatedAt(createdAt);
        a.setActive(true);
        a.setTenantId("org-a");
        return a;
    }

    @Test
    void testIdleBandsMostRecentSourceExclusionsAndTenantIsolation() {
        LocalDate today = LocalDate.now(ZoneId.of("Asia/Kolkata"));

        // 10d (via createdAt), 45d (via returnDate > older statusChange), 120d (via statusChange > older returnDate), 200d (via createdAt, null price)
        AssetMaster a10 = makeAsset(1L, "IDLE-TEST-10D", "IN_STOCK", AssetLifecycleState.IN_INVENTORY, 10000.0, today.minusDays(10).atStartOfDay());
        AssetMaster a45 = makeAsset(2L, "IDLE-TEST-45D", "IN_STOCK", AssetLifecycleState.IN_INVENTORY, 20000.0, today.minusDays(300).atStartOfDay());
        AssetMaster a120 = makeAsset(3L, "IDLE-TEST-120D", "IN_STOCK", AssetLifecycleState.IN_INVENTORY, 30000.0, today.minusDays(300).atStartOfDay());
        AssetMaster a200 = makeAsset(4L, "IDLE-TEST-200D", "IN_STOCK", AssetLifecycleState.IN_INVENTORY, null, today.minusDays(200).atStartOfDay());

        // Excluded: Assigned, In Repair, Disposed
        AssetMaster assigned = makeAsset(5L, "IDLE-TEST-ASSIGNED", "ALLOCATED", AssetLifecycleState.ALLOCATED, 50000.0, today.minusDays(250).atStartOfDay());
        AssetMaster repair = makeAsset(6L, "IDLE-TEST-REPAIR", "IN_MAINTENANCE", AssetLifecycleState.IN_MAINTENANCE, 60000.0, today.minusDays(250).atStartOfDay());
        AssetMaster disposed = makeAsset(7L, "IDLE-TEST-DISPOSED", "DISPOSED", AssetLifecycleState.DISPOSED, 70000.0, today.minusDays(250).atStartOfDay());

        when(assetMasterRepository.findByActiveTrueAndTenantId("org-a"))
                .thenReturn(List.of(a10, a45, a120, a200, assigned, repair, disposed));
        when(assetMasterRepository.findByActiveTrueAndTenantId("org-b"))
                .thenReturn(List.of());

        // a45: returnDate = 45d ago (more recent than statusChange 80d ago)
        // a120: returnDate = 150d ago (older than statusChange 120d ago)
        when(allocationRepository.findMaxReturnDateByAssetIds(anyList()))
                .thenReturn(List.of(
                        new Object[]{2L, today.minusDays(45)},
                        new Object[]{3L, today.minusDays(150)}
                ));

        when(auditLogRepository.findMaxStatusChangeTimestampByAssetIds(anyList()))
                .thenReturn(List.of(
                        new Object[]{2L, today.minusDays(80).atTime(10, 0)},
                        new Object[]{3L, today.minusDays(120).atTime(14, 30)}
                ));

        IdleStockDTO dto = assetMasterService.getIdleStockSummary("org-a");
        assertEquals(4L, dto.getTotalIdleCount());
        assertEquals(60000.0, dto.getTotalIdleValue(), 0.01);

        // Bands
        assertEquals(1L, dto.getBands().get(0).getCount()); // 0-30
        assertEquals(1L, dto.getBands().get(1).getCount()); // 31-90
        assertEquals(1L, dto.getBands().get(2).getCount()); // 91-180
        assertEquals(1L, dto.getBands().get(3).getCount()); // 180+

        // Top 5 order: 200, 120, 45, 10
        assertEquals(4, dto.getTopLongestIdle().size());
        assertEquals(200L, dto.getTopLongestIdle().get(0).getDaysIdle());
        assertEquals(120L, dto.getTopLongestIdle().get(1).getDaysIdle());
        assertEquals(45L, dto.getTopLongestIdle().get(2).getDaysIdle());
        assertEquals(10L, dto.getTopLongestIdle().get(3).getDaysIdle());

        // Sources: 1 returnDate (a45), 1 statusChange (a120), 2 createdAt (a10, a200)
        assertEquals(1L, dto.getIdleDateSource().get("returnDate"));
        assertEquals(1L, dto.getIdleDateSource().get("statusChange"));
        assertEquals(2L, dto.getIdleDateSource().get("createdAt"));

        // Shared filter function matches each band
        assertEquals(1, assetMasterService.getIdleAssetsByBand("org-a", "0-30").size());
        assertEquals(1, assetMasterService.getIdleAssetsByBand("org-a", "31-90").size());
        assertEquals(1, assetMasterService.getIdleAssetsByBand("org-a", "91-180").size());
        assertEquals(1, assetMasterService.getIdleAssetsByBand("org-a", "180plus").size());

        // Cross-tenant isolation
        IdleStockDTO other = assetMasterService.getIdleStockSummary("org-b");
        assertEquals(0L, other.getTotalIdleCount());
        assertEquals(0.0, other.getTotalIdleValue(), 0.01);
        assertTrue(other.getTopLongestIdle().isEmpty());
    }
}
