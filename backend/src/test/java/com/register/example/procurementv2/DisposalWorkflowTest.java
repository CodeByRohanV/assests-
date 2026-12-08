package com.register.example.procurementv2;

import com.register.example.entity.AssetCategory;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.procurementv2.FinDisposal;
import com.register.example.entity.procurementv2.FinWipeCertificate;
import com.register.example.procurementv2.dto.CreateDisposalRequest;
import com.register.example.procurementv2.dto.DisposalRequests;
import com.register.example.procurementv2.service.DisposalService;
import com.register.example.repository.AssetCategoryRepository;
import com.register.example.repository.AssetMasterRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
public class DisposalWorkflowTest {

    @Autowired
    private DisposalService disposalService;

    @Autowired
    private AssetMasterRepository assetMasterRepository;

    @Autowired
    private AssetCategoryRepository categoryRepository;

    private final String tenantId = "test-dsp-tenant-" + System.currentTimeMillis();

    @Test
    @DisplayName("Verify reference disposal DSP-2026-0041 seeding and financial calculations")
    public void testReferenceDisposalSeeding() {
        FinDisposal d = disposalService.getDisposal("DSP-2026-0041", tenantId);
        assertNotNull(d);
        assertEquals("DSP-2026-0041", d.getDisposalNumber());
        assertEquals("Sale to scrap dealer", d.getDisposalType());
        assertEquals("End of life - beyond economic repair", d.getReason());
        assertEquals("GreenLoop E-Waste Pvt Ltd", d.getBuyerName());
        assertEquals("Vikram Desai", d.getRaisedByName());

        // Check exact financial amounts from Image 5
        assertEquals(new BigDecimal("360000.00"), d.getTotalCost());
        assertEquals(new BigDecimal("340000.00"), d.getTotalAccumDep());
        assertEquals(new BigDecimal("20000.00"), d.getTotalNbv());
        assertEquals(new BigDecimal("18500.00"), d.getTotalSaleProceeds());
        assertEquals(new BigDecimal("-1500.00"), d.getTotalGainLoss());

        // Check 4 lines
        assertNotNull(d.getLines());
        assertEquals(4, d.getLines().size());
        assertEquals("Dell Latitude 5420 · IT-000041", d.getLines().get(0).getAssetNameSnapshot());
        assertEquals("5CG1109KL2", d.getLines().get(0).getSerialOrTagSnapshot());
        assertEquals(new BigDecimal("8400.00"), d.getLines().get(0).getBookValue());
        assertEquals(new BigDecimal("6000.00"), d.getLines().get(0).getActualSaleValue());
        assertEquals(new BigDecimal("-2400.00"), d.getLines().get(0).getGainLoss());

        assertEquals("Cisco Catalyst 2960 · NET-000008", d.getLines().get(3).getAssetNameSnapshot());
        assertEquals(new BigDecimal("0.00"), d.getLines().get(3).getBookValue());
        assertEquals(new BigDecimal("4000.00"), d.getLines().get(3).getActualSaleValue());
        assertEquals(new BigDecimal("4000.00"), d.getLines().get(3).getGainLoss());
    }

    @Test
    @DisplayName("Verify full disposal lifecycle: create -> approve -> record sale -> wipe cert -> close")
    public void testDisposalLifecycle() {
        // Create an asset in AssetMaster to test real write-off
        AssetCategory cat = new AssetCategory();
        cat.setName("IT Server");
        cat.setActive(true);
        cat = categoryRepository.save(cat);

        AssetMaster asset = new AssetMaster();
        asset.setCategory(cat);
        asset.setAssetId("AST-9999");
        asset.setAssetTag("TAG-9999");
        asset.setStatus("IN_USE");
        asset.setFinancialStatus("CAPITALISED");
        asset.setAcquisitionCost(new BigDecimal("50000.00"));
        asset.setActive(true);
        AssetMaster savedAsset = assetMasterRepository.save(asset);

        // 1. Create disposal
        CreateDisposalRequest req = new CreateDisposalRequest();
        req.setDisposalType("Sale to scrap dealer");
        req.setReason("Decommissioned test server");
        req.setBuyerName("Scrap Solutions");
        req.setDisposalDate(LocalDate.now());

        CreateDisposalRequest.LineItem item = new CreateDisposalRequest.LineItem();
        item.setAssetId(savedAsset.getId());
        item.setAssetName("Test Server");
        item.setSerialOrTag("SRV-001");
        item.setIsItAsset(true);
        item.setAcquisitionCost(new BigDecimal("50000.00"));
        item.setAccumulatedDepreciation(new BigDecimal("45000.00"));
        item.setBookValue(new BigDecimal("5000.00"));
        item.setPlannedSaleValue(new BigDecimal("4000.00"));
        req.setItems(List.of(item));

        FinDisposal created = disposalService.createDisposal(req, tenantId, "test-user", "Test Creator");
        assertNotNull(created);
        assertNotNull(created.getDisposalNumber());
        assertTrue(created.getDisposalNumber().startsWith("DSP-"));
        assertEquals("PENDING_APPROVAL", created.getStatus());
        assertEquals(new BigDecimal("50000.00"), created.getTotalCost());
        assertEquals(new BigDecimal("45000.00"), created.getTotalAccumDep());
        assertEquals(new BigDecimal("5000.00"), created.getTotalNbv());
        assertEquals(new BigDecimal("4000.00"), created.getTotalSaleProceeds());
        assertEquals(new BigDecimal("-1000.00"), created.getTotalGainLoss());

        // 2. Approve disposal
        FinDisposal approved = disposalService.approveDisposal(created.getId(), tenantId, "admin-user", "Admin Approver");
        assertEquals("APPROVED", approved.getStatus());

        // 3. Record Sale
        DisposalRequests.RecordSaleRequest saleReq = new DisposalRequests.RecordSaleRequest();
        saleReq.setBuyerName("Scrap Solutions Final");
        saleReq.setActualSaleProceeds(new BigDecimal("4200.00"));
        FinDisposal saleRecorded = disposalService.recordSale(created.getId(), saleReq, tenantId, "admin-user");
        assertEquals(new BigDecimal("4200.00"), saleRecorded.getTotalSaleProceeds());
        assertEquals(new BigDecimal("-800.00"), saleRecorded.getTotalGainLoss());

        // 4. Attach Wipe Cert
        DisposalRequests.WipeCertRequest wipeReq = new DisposalRequests.WipeCertRequest();
        wipeReq.setLineId(created.getLines().get(0).getId());
        wipeReq.setAssetId(savedAsset.getId());
        wipeReq.setCertificateNumber("CERT-TEST-001");
        wipeReq.setCertifiedBy("DataWipe Pros");
        FinWipeCertificate cert = disposalService.attachWipeCertificate(created.getId(), wipeReq, tenantId, "admin-user");
        assertNotNull(cert);
        assertEquals("CERT-TEST-001", cert.getCertificateNumber());

        // 5. Close disposal and verify asset status write-off
        FinDisposal closed = disposalService.closeDisposal(created.getId(), tenantId, "admin-user");
        assertEquals("CLOSED", closed.getStatus());
        assertTrue(closed.getAssetStatusUpdated());
        assertTrue(closed.getWriteoffPosted());

        // Verify the asset in AssetMaster is now DISPOSED
        AssetMaster updatedAsset = assetMasterRepository.findById(savedAsset.getId()).orElseThrow();
        assertEquals("DISPOSED", updatedAsset.getStatus());
        assertEquals("DISPOSED", updatedAsset.getFinancialStatus());
        assertFalse(updatedAsset.isActive());
    }
}
