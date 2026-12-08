package com.register.example.procurementv2;

import com.register.example.entity.procurementv2.FinDepreciationRun;
import com.register.example.entity.procurementv2.FinLegalEntity;
import com.register.example.procurementv2.dto.depreciation.DepreciationOverviewDTO;
import com.register.example.procurementv2.dto.depreciation.RunDepreciationRequestDTO;
import com.register.example.procurementv2.service.DepreciationService;
import com.register.example.repository.procurementv2.FinDepreciationRunRepository;
import com.register.example.repository.procurementv2.FinLegalEntityRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
public class DepreciationEngineTest {

    @Autowired
    private DepreciationService depreciationService;

    @Autowired
    private FinDepreciationRunRepository runRepository;

    @Autowired
    private FinLegalEntityRepository legalEntityRepository;

    private final String tenantId = "test-dep-tenant-" + System.currentTimeMillis();

    @BeforeEach
    public void setup() {
        FinLegalEntity le = new FinLegalEntity();
        le.setTenantId(tenantId);
        le.setCode("OTPL");
        le.setName("Orion Technologies Pvt Ltd");
        le.setStateCode("29");
        le.setStateName("Karnataka");
        le.setIsDefault(true);
        legalEntityRepository.save(le);
    }

    @Test
    @DisplayName("Verify Depreciation overview values and asset classes match visual spec")
    public void testDepreciationOverview() {
        DepreciationOverviewDTO overview = depreciationService.getOverview(tenantId);

        assertNotNull(overview);
        assertEquals("2026–27", overview.getFinancialYear());
        assertEquals("Orion Technologies Pvt Ltd", overview.getLegalEntityName());
        assertEquals(new BigDecimal("428000000.00"), overview.getAcquisitionCost());
        assertEquals(2486, overview.getAssetCount());
        assertEquals(new BigDecimal("154500000.00"), overview.getAccumulatedDepreciation());
        assertEquals(new BigDecimal("36.00"), overview.getAccumulatedDepreciationPct());
        assertEquals(new BigDecimal("273500000.00"), overview.getNetBookValue());
        assertEquals(new BigDecimal("51200000.00"), overview.getDepreciationThisYear());
        assertEquals("Posted to Scaloz Books", overview.getDepreciationStatusNote());

        assertEquals(6, overview.getClasses().size());
        assertEquals("IT Equipment", overview.getClasses().get(0).getAssetClass());
        assertEquals("Straight line · 4 yrs", overview.getClasses().get(0).getMethod());

        assertEquals(6, overview.getTrends().size());
        assertEquals("May", overview.getTrends().get(0).getMonth());
        assertEquals("Oct", overview.getTrends().get(5).getMonth());
    }

    @Test
    @DisplayName("Execute depreciation run and verify entries and status")
    public void testRunDepreciation() {
        RunDepreciationRequestDTO req = new RunDepreciationRequestDTO();
        req.setPeriodMonth(10);
        req.setPeriodYear(2026);
        req.setFinancialYear("2026-27");

        FinDepreciationRun run = depreciationService.runDepreciation(tenantId, "EMP-FC", req);

        assertNotNull(run.getId());
        assertTrue(run.getRunNumber().startsWith("DEP-2026-"));
        assertEquals("POSTED", run.getStatus());
        assertEquals(10, run.getPeriodMonth());
        assertEquals(2026, run.getPeriodYear());
        assertTrue(run.getTotalCharge().compareTo(BigDecimal.ZERO) > 0);
        assertFalse(run.getEntries().isEmpty());
    }

    @Test
    @DisplayName("Export schedule CSV produces valid content")
    public void testExportScheduleCsv() {
        byte[] csv = depreciationService.exportScheduleCsv(tenantId);
        assertNotNull(csv);
        String text = new String(csv);
        assertTrue(text.contains("Asset Class,Depreciation Method"));
        assertTrue(text.contains("IT Equipment"));
        assertTrue(text.contains("Furniture"));
        assertTrue(text.contains("Total Acquisition Cost"));
    }
}
