package com.register.example.procurementv2;

import com.register.example.entity.AssetCategory;
import com.register.example.entity.AssetMaster;
import com.register.example.procurementv2.service.NumberSeriesService;
import com.register.example.repository.AssetCategoryRepository;
import com.register.example.service.AssetMasterService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(properties = {"features.procurement_v2=true"})
@ActiveProfiles("test")
class NumberSeriesAndAssetIdConcurrencyTest {

    @Autowired
    private NumberSeriesService numberSeriesService;

    @Autowired
    private AssetMasterService assetMasterService;

    @Autowired
    private AssetCategoryRepository categoryRepository;

    @Test
    void indianFinancialYearCalculationAprilToMarch() {
        assertEquals("2025-26", NumberSeriesService.resolveFinancialYear(LocalDate.of(2026, 3, 31)));
        assertEquals("2025", NumberSeriesService.resolveFyYearCode(LocalDate.of(2026, 3, 31)));

        assertEquals("2026-27", NumberSeriesService.resolveFinancialYear(LocalDate.of(2026, 4, 1)));
        assertEquals("2026", NumberSeriesService.resolveFyYearCode(LocalDate.of(2026, 4, 1)));

        assertEquals("2026-27", NumberSeriesService.resolveFinancialYear(LocalDate.of(2027, 1, 15)));
    }

    @Test
    void concurrentPoNumberGenerationHasZeroCollisionsOrGaps() throws Exception {
        int threads = 12;
        int totalCalls = 24;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch startGate = new CountDownLatch(1);
        List<Future<String>> futures = new ArrayList<>();

        LocalDate octDate = LocalDate.of(2026, 10, 15);
        for (int i = 0; i < totalCalls; i++) {
            futures.add(pool.submit(() -> {
                startGate.await();
                return numberSeriesService.nextDocumentNumber("conc-tenant", NumberSeriesService.SERIES_PO, octDate);
            }));
        }
        startGate.countDown();

        Set<String> issued = new HashSet<>();
        for (Future<String> f : futures) {
            String num = f.get(15, TimeUnit.SECONDS);
            assertTrue(num.startsWith("PO-2026-"), "Unexpected PO prefix: " + num);
            assertTrue(issued.add(num), "Duplicate PO number issued: " + num);
        }
        pool.shutdown();

        assertEquals(totalCalls, issued.size());
        for (int n = 1; n <= totalCalls; n++) {
            assertTrue(issued.contains(String.format("PO-2026-%04d", n)),
                    "Missing sequence number " + n);
        }
    }

    @Test
    void concurrentAssetCreationProducesUniqueFormattedAstIds() throws Exception {
        AssetCategory cat = new AssetCategory();
        cat.setName("Conc Laptop " + UUID.randomUUID().toString().substring(0, 8));
        cat.setActive(true);
        AssetCategory savedCat = categoryRepository.save(cat);

        // Warm up initial dropdown option before parallel threads race
        AssetMaster warmup = new AssetMaster();
        warmup.setCategory(savedCat);
        warmup.setTenantId("conc-asset-tenant");
        warmup.setStatus("IN_STOCK");
        warmup.setPrice(75000.0);
        Map<String, String> wdv = new HashMap<>();
        wdv.put("Asset Tag", "WARMUP-TAG-" + UUID.randomUUID().toString().substring(0, 6));
        wdv.put("Status", "IN_STOCK");
        warmup.setDynamicValues(wdv);
        String warmupId = assetMasterService.createAsset(warmup, "tester").getAssetId();
        assertTrue(warmupId.matches("^AST-\\d{4,}$"));

        int totalAssets = 8;
        ExecutorService pool = Executors.newFixedThreadPool(4);
        CountDownLatch startGate = new CountDownLatch(1);
        List<Future<String>> futures = new ArrayList<>();

        for (int i = 0; i < totalAssets; i++) {
            final int idx = i;
            futures.add(pool.submit(() -> {
                startGate.await();
                AssetMaster asset = new AssetMaster();
                asset.setCategory(savedCat);
                asset.setTenantId("conc-asset-tenant");
                asset.setStatus("IN_STOCK");
                asset.setPrice(75000.0);
                Map<String, String> dv = new HashMap<>();
                dv.put("Asset Tag", "CONC-TAG-" + idx + "-" + UUID.randomUUID().toString().substring(0, 6));
                dv.put("Status", "IN_STOCK");
                asset.setDynamicValues(dv);
                AssetMaster created = assetMasterService.createAsset(asset, "tester");
                return created.getAssetId();
            }));
        }
        startGate.countDown();

        Set<String> ids = new HashSet<>();
        for (Future<String> f : futures) {
            String id = f.get(20, TimeUnit.SECONDS);
            assertTrue(id.matches("^AST-\\d{4,}$"), "Invalid Asset ID format: " + id);
            assertTrue(ids.add(id), "Duplicate Asset ID generated: " + id);
        }
        pool.shutdown();
        assertEquals(totalAssets, ids.size());
    }
}
