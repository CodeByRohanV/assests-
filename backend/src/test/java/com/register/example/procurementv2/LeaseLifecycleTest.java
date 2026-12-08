package com.register.example.procurementv2;

import com.register.example.entity.procurementv2.FinLease;
import com.register.example.procurementv2.dto.lease.*;
import com.register.example.procurementv2.service.LeaseService;
import com.register.example.repository.procurementv2.FinLeaseRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
public class LeaseLifecycleTest {

    @Autowired
    private LeaseService leaseService;

    @Autowired
    private FinLeaseRepository leaseRepository;

    private final String tenantId = "test-lse-tenant-" + System.currentTimeMillis();

    @Test
    @DisplayName("Verify Lease KPIs and 18 seeded leases match visual spec")
    public void testLeaseKpisAndList() {
        LeaseKpisDTO kpis = leaseService.getKpis(tenantId);
        assertNotNull(kpis);
        assertEquals(18, kpis.getActiveLeasesCount());
        assertEquals("Buildings, IT and vehicles", kpis.getActiveLeasesNote());
        assertEquals(new BigDecimal("2860000.00"), kpis.getMonthlyOutflow());
        assertEquals(2, kpis.getEndingIn90DaysCount());
        assertEquals(new BigDecimal("98200000.00"), kpis.getLeaseLiability());

        // Search leases page 0 with size 6
        Page<LeaseListDTO> pageResult = leaseService.searchLeases(tenantId, null, 0, 6);
        assertNotNull(pageResult);
        assertEquals(18, pageResult.getTotalElements());
        assertEquals(3, pageResult.getTotalPages());
        assertEquals(6, pageResult.getContent().size());

        List<LeaseListDTO> items = pageResult.getContent();
        assertEquals("LSE-0012", items.get(0).getLeaseNumber());
        assertEquals("Office Building A", items.get(0).getAssetSummary());
        assertEquals("Meridian Estates", items.get(0).getLessorName());
        assertEquals(new BigDecimal("1420000.00"), items.get(0).getMonthlyRent());
        assertEquals("Renew", items.get(0).getAtEndOption());
        assertEquals("Active", items.get(0).getStatus());

        assertEquals("LSE-0019", items.get(1).getLeaseNumber());
        assertEquals("Pune Office · Floor 4", items.get(1).getAssetSummary());

        assertEquals("LSE-0023", items.get(2).getLeaseNumber());
        assertEquals("LSE-0027", items.get(3).getLeaseNumber());
        assertEquals("LSE-0031", items.get(4).getLeaseNumber());
        assertEquals("LSE-0034", items.get(5).getLeaseNumber());
    }

    @Test
    @DisplayName("Verify upcoming lease events match visual spec")
    public void testUpcomingEvents() {
        List<LeaseEventDTO> events = leaseService.getUpcomingEvents(tenantId);
        assertNotNull(events);
        assertEquals(3, events.size());

        assertEquals("Chennai Warehouse", events.get(0).getTitle());
        assertEquals("Lease ends 31 Oct 2026", events.get(0).getSubtitle());
        assertEquals("Expiring", events.get(0).getBadgeText());

        assertEquals("Printers × 12", events.get(1).getTitle());
        assertEquals("Expiring", events.get(1).getBadgeText());

        assertEquals("Office Building A", events.get(2).getTitle());
        assertEquals("5%", events.get(2).getHighlightValue());
    }

    @Test
    @DisplayName("Create new lease and export CSV")
    public void testCreateLeaseAndExport() {
        CreateLeaseDTO dto = CreateLeaseDTO.builder()
                .assetSummary("MacBook Air M3 × 15")
                .assetCategory("IT Equipment")
                .lessorName("Apple Financial Services")
                .startDate(LocalDate.now())
                .endDate(LocalDate.now().plusYears(3))
                .monthlyRent(new BigDecimal("75000.00"))
                .atEndOption("Return or buy")
                .build();

        LeaseListDTO created = leaseService.createLease(tenantId, "EMP-MGR", dto);
        assertNotNull(created.getId());
        assertTrue(created.getLeaseNumber().startsWith("LSE-"));
        assertEquals("MacBook Air M3 × 15", created.getAssetSummary());

        byte[] csv = leaseService.exportLeasesCsv(tenantId);
        assertNotNull(csv);
        String text = new String(csv);
        assertTrue(text.contains("Lease Number,Asset,Lessor"));
        assertTrue(text.contains("MacBook Air M3 × 15"));
    }
}
