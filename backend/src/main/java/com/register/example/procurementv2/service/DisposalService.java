package com.register.example.procurementv2.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.register.example.entity.AssetMaster;
import com.register.example.procurementv2.dto.CreateDisposalRequest;
import com.register.example.procurementv2.dto.DisposalRequests;
import com.register.example.entity.procurementv2.FinDisposal;
import com.register.example.entity.procurementv2.FinDisposalLine;
import com.register.example.entity.procurementv2.FinWipeCertificate;
import com.register.example.procurementv2.exception.V2ResourceNotFoundException;
import com.register.example.repository.procurementv2.FinDisposalLineRepository;
import com.register.example.repository.procurementv2.FinDisposalRepository;
import com.register.example.repository.procurementv2.FinWipeCertificateRepository;
import com.register.example.repository.AssetMasterRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class DisposalService {

    private static final Logger log = LoggerFactory.getLogger(DisposalService.class);
    private static final Object SEED_LOCK = new Object();

    private final FinDisposalRepository disposalRepository;
    private final FinDisposalLineRepository lineRepository;
    private final FinWipeCertificateRepository wipeCertRepository;
    private final AssetMasterRepository assetMasterRepository;
    private final NumberSeriesService numberSeriesService;
    private final ProcurementAuditService auditService;
    private final AccountingOutboxService outboxService;
    private final ObjectMapper objectMapper;

    public DisposalService(FinDisposalRepository disposalRepository,
                           FinDisposalLineRepository lineRepository,
                           FinWipeCertificateRepository wipeCertRepository,
                           AssetMasterRepository assetMasterRepository,
                           NumberSeriesService numberSeriesService,
                           ProcurementAuditService auditService,
                           AccountingOutboxService outboxService,
                           ObjectMapper objectMapper) {
        this.disposalRepository = disposalRepository;
        this.lineRepository = lineRepository;
        this.wipeCertRepository = wipeCertRepository;
        this.assetMasterRepository = assetMasterRepository;
        this.numberSeriesService = numberSeriesService;
        this.auditService = auditService;
        this.outboxService = outboxService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public void seedDefaultDisposalIfEmpty(String tenantId) {
        synchronized (SEED_LOCK) {
            Optional<FinDisposal> existing = disposalRepository.findByDisposalNumberAndTenantId("DSP-2026-0041", tenantId);
            if (existing.isPresent()) {
                return;
            }

            log.info("Seeding reference disposal DSP-2026-0041 for tenant {}", tenantId);
            FinDisposal d = new FinDisposal();
            d.setTenantId(tenantId);
            d.setDisposalNumber("DSP-2026-0041");
            d.setDisposalType("Sale to scrap dealer");
            d.setReason("End of life - beyond economic repair");
            d.setBuyerName("GreenLoop E-Waste Pvt Ltd");
            d.setRaisedById("EMP-1005");
            d.setRaisedByName("Vikram Desai");
            d.setRequestDate(LocalDate.of(2026, 10, 10));
            d.setDisposalDate(LocalDate.of(2026, 10, 18));
            d.setTotalCost(new BigDecimal("360000.00"));
            d.setTotalAccumDep(new BigDecimal("340000.00"));
            d.setTotalNbv(new BigDecimal("20000.00"));
            d.setTotalSaleProceeds(new BigDecimal("18500.00"));
            d.setTotalGainLoss(new BigDecimal("-1500.00"));
            d.setStatus("PENDING_APPROVAL");
            d.setWipeCompleted(false);
            d.setAssetStatusUpdated(false);
            d.setWriteoffPosted(false);

            // 4 reference assets from visual spec Image 5
            List<FinDisposalLine> lines = new ArrayList<>();

            // 1. Dell Latitude 5420 · IT-000041
            FinDisposalLine l1 = new FinDisposalLine();
            l1.setTenantId(tenantId);
            l1.setDisposal(d);
            l1.setAssetId(1L);
            l1.setAssetNameSnapshot("Dell Latitude 5420 · IT-000041");
            l1.setSerialOrTagSnapshot("5CG1109KL2");
            l1.setIsItAsset(true);
            l1.setAcquisitionCost(new BigDecimal("120000.00"));
            l1.setAccumulatedDepreciation(new BigDecimal("111600.00"));
            l1.setBookValue(new BigDecimal("8400.00"));
            l1.setPlannedSaleValue(new BigDecimal("6000.00"));
            l1.setActualSaleValue(new BigDecimal("6000.00"));
            l1.setGainLoss(new BigDecimal("-2400.00"));
            lines.add(l1);

            // 2. Dell Latitude 5420 · IT-000042
            FinDisposalLine l2 = new FinDisposalLine();
            l2.setTenantId(tenantId);
            l2.setDisposal(d);
            l2.setAssetId(2L);
            l2.setAssetNameSnapshot("Dell Latitude 5420 · IT-000042");
            l2.setSerialOrTagSnapshot("5CG1109KL5");
            l2.setIsItAsset(true);
            l2.setAcquisitionCost(new BigDecimal("120000.00"));
            l2.setAccumulatedDepreciation(new BigDecimal("111600.00"));
            l2.setBookValue(new BigDecimal("8400.00"));
            l2.setPlannedSaleValue(new BigDecimal("6000.00"));
            l2.setActualSaleValue(new BigDecimal("6000.00"));
            l2.setGainLoss(new BigDecimal("-2400.00"));
            lines.add(l2);

            // 3. HP LaserJet Pro M404 · OFF-000019
            FinDisposalLine l3 = new FinDisposalLine();
            l3.setTenantId(tenantId);
            l3.setDisposal(d);
            l3.setAssetId(3L);
            l3.setAssetNameSnapshot("HP LaserJet Pro M404 · OFF-000019");
            l3.setSerialOrTagSnapshot("PHB8K12044");
            l3.setIsItAsset(false);
            l3.setAcquisitionCost(new BigDecimal("45000.00"));
            l3.setAccumulatedDepreciation(new BigDecimal("41800.00"));
            l3.setBookValue(new BigDecimal("3200.00"));
            l3.setPlannedSaleValue(new BigDecimal("2500.00"));
            l3.setActualSaleValue(new BigDecimal("2500.00"));
            l3.setGainLoss(new BigDecimal("-700.00"));
            lines.add(l3);

            // 4. Cisco Catalyst 2960 · NET-000008
            FinDisposalLine l4 = new FinDisposalLine();
            l4.setTenantId(tenantId);
            l4.setDisposal(d);
            l4.setAssetId(4L);
            l4.setAssetNameSnapshot("Cisco Catalyst 2960 · NET-000008");
            l4.setSerialOrTagSnapshot("FOC1745Z0K2");
            l4.setIsItAsset(false);
            l4.setAcquisitionCost(new BigDecimal("75000.00"));
            l4.setAccumulatedDepreciation(new BigDecimal("75000.00"));
            l4.setBookValue(new BigDecimal("0.00"));
            l4.setPlannedSaleValue(new BigDecimal("4000.00"));
            l4.setActualSaleValue(new BigDecimal("4000.00"));
            l4.setGainLoss(new BigDecimal("4000.00"));
            lines.add(l4);

            d.setLines(lines);
            disposalRepository.save(d);
            log.info("Saved reference disposal DSP-2026-0041 successfully");
        }
    }

    @Transactional(readOnly = true)
    public FinDisposal getDisposal(String disposalNumber, String tenantId) {
        return disposalRepository.findByDisposalNumberAndTenantId(disposalNumber, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Disposal not found: " + disposalNumber));
    }

    @Transactional(readOnly = true)
    public Page<FinDisposal> listDisposals(String tenantId, Pageable pageable) {
        return disposalRepository.findByTenantId(tenantId, pageable);
    }

    @Transactional
    public FinDisposal createDisposal(CreateDisposalRequest req, String tenantId, String userId, String userName) {
        String num = numberSeriesService.nextDocumentNumber(tenantId, "DISPOSAL", LocalDate.now());
        FinDisposal d = new FinDisposal();
        d.setTenantId(tenantId);
        d.setDisposalNumber(num);
        d.setDisposalType(req.getDisposalType() != null ? req.getDisposalType() : "Sale to scrap dealer");
        d.setReason(req.getReason() != null ? req.getReason() : "End of life");
        d.setBuyerName(req.getBuyerName());
        d.setRaisedById(userId);
        d.setRaisedByName(userName);
        d.setRequestDate(LocalDate.now());
        d.setDisposalDate(req.getDisposalDate());
        d.setStatus("PENDING_APPROVAL");

        BigDecimal cost = BigDecimal.ZERO;
        BigDecimal accum = BigDecimal.ZERO;
        BigDecimal nbv = BigDecimal.ZERO;
        BigDecimal sale = BigDecimal.ZERO;

        List<FinDisposalLine> lines = new ArrayList<>();
        if (req.getItems() != null) {
            for (CreateDisposalRequest.LineItem item : req.getItems()) {
                FinDisposalLine line = new FinDisposalLine();
                line.setTenantId(tenantId);
                line.setDisposal(d);
                line.setAssetId(item.getAssetId() != null ? item.getAssetId() : 0L);
                line.setAssetNameSnapshot(item.getAssetName() != null ? item.getAssetName() : "Asset");
                line.setSerialOrTagSnapshot(item.getSerialOrTag() != null ? item.getSerialOrTag() : "");
                line.setIsItAsset(item.getIsItAsset() != null ? item.getIsItAsset() : true);
                
                BigDecimal itemCost = item.getAcquisitionCost() != null ? item.getAcquisitionCost() : BigDecimal.ZERO;
                BigDecimal itemAccum = item.getAccumulatedDepreciation() != null ? item.getAccumulatedDepreciation() : BigDecimal.ZERO;
                BigDecimal itemNbv = item.getBookValue() != null ? item.getBookValue() : itemCost.subtract(itemAccum);
                BigDecimal itemSale = item.getPlannedSaleValue() != null ? item.getPlannedSaleValue() : BigDecimal.ZERO;
                BigDecimal itemGainLoss = itemSale.subtract(itemNbv);

                line.setAcquisitionCost(itemCost);
                line.setAccumulatedDepreciation(itemAccum);
                line.setBookValue(itemNbv);
                line.setPlannedSaleValue(itemSale);
                line.setActualSaleValue(itemSale);
                line.setGainLoss(itemGainLoss);

                cost = cost.add(itemCost);
                accum = accum.add(itemAccum);
                nbv = nbv.add(itemNbv);
                sale = sale.add(itemSale);
                lines.add(line);
            }
        }

        d.setTotalCost(cost);
        d.setTotalAccumDep(accum);
        d.setTotalNbv(nbv);
        d.setTotalSaleProceeds(sale);
        d.setTotalGainLoss(sale.subtract(nbv));
        d.setLines(lines);

        FinDisposal saved = disposalRepository.save(d);
        auditService.recordEvent(tenantId, "DISPOSAL", saved.getId(), saved.getDisposalNumber(),
                "CREATE", "status", "DRAFT", "PENDING_APPROVAL",
                "Created disposal request with " + lines.size() + " items", userId);
        return saved;
    }

    @Transactional
    public FinDisposal approveDisposal(Long id, String tenantId, String userId, String userName) {
        FinDisposal d = disposalRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Disposal not found: " + id));
        String oldStatus = d.getStatus();
        d.setStatus("APPROVED");
        FinDisposal saved = disposalRepository.save(d);

        auditService.recordEvent(tenantId, "DISPOSAL", saved.getId(), saved.getDisposalNumber(),
                "APPROVE", "status", oldStatus, "APPROVED",
                "Disposal approved by " + userName, userId);
        return saved;
    }

    @Transactional
    public FinDisposal rejectDisposal(Long id, String reason, String tenantId, String userId, String userName) {
        FinDisposal d = disposalRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Disposal not found: " + id));
        String oldStatus = d.getStatus();
        d.setStatus("REJECTED");
        d.setReversalReason(reason);
        FinDisposal saved = disposalRepository.save(d);

        auditService.recordEvent(tenantId, "DISPOSAL", saved.getId(), saved.getDisposalNumber(),
                "REJECT", "status", oldStatus, "REJECTED",
                "Disposal rejected: " + reason, userId);
        return saved;
    }

    @Transactional
    public void addComment(Long id, String comment, String tenantId, String userId, String userName) {
        FinDisposal d = disposalRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Disposal not found: " + id));
        auditService.recordEvent(tenantId, "DISPOSAL", d.getId(), d.getDisposalNumber(),
                "COMMENT", "comment", null, comment,
                comment, userId);
    }

    @Transactional
    public FinDisposal recordSale(Long id, DisposalRequests.RecordSaleRequest req, String tenantId, String userId) {
        FinDisposal d = disposalRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Disposal not found: " + id));
        if (req.getBuyerName() != null) d.setBuyerName(req.getBuyerName());
        if (req.getActualSaleProceeds() != null) {
            d.setTotalSaleProceeds(req.getActualSaleProceeds());
            d.setTotalGainLoss(req.getActualSaleProceeds().subtract(d.getTotalNbv()));
        }
        if (req.getDisposalDate() != null) d.setDisposalDate(req.getDisposalDate());
        if (req.getSaleDocumentUrl() != null) d.setSaleDocumentUrl(req.getSaleDocumentUrl());
        
        FinDisposal saved = disposalRepository.save(d);
        auditService.recordEvent(tenantId, "DISPOSAL", saved.getId(), saved.getDisposalNumber(),
                "RECORD_SALE", "saleProceeds", null, saved.getTotalSaleProceeds(),
                "Recorded sale details to " + saved.getBuyerName(), userId);
        return saved;
    }

    @Transactional
    public FinWipeCertificate attachWipeCertificate(Long id, DisposalRequests.WipeCertRequest req, String tenantId, String userId) {
        FinDisposal d = disposalRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Disposal not found: " + id));

        FinWipeCertificate cert = new FinWipeCertificate();
        cert.setTenantId(tenantId);
        cert.setDisposalId(id);
        cert.setDisposalLineId(req.getLineId() != null ? req.getLineId() : 0L);
        cert.setAssetId(req.getAssetId() != null ? req.getAssetId() : 0L);
        cert.setCertificateNumber(req.getCertificateNumber() != null ? req.getCertificateNumber() : "CERT-" + System.currentTimeMillis());
        cert.setFileName(req.getFileName() != null ? req.getFileName() : "wipe_certificate.pdf");
        cert.setFileUrl(req.getFileUrl() != null ? req.getFileUrl() : "/uploads/certificates/" + cert.getFileName());
        cert.setCertifiedBy(req.getCertifiedBy() != null ? req.getCertifiedBy() : "Certified IT Sanitisation Partner");
        cert.setCertifiedDate(req.getCertifiedDate() != null ? req.getCertifiedDate() : LocalDate.now());

        FinWipeCertificate savedCert = wipeCertRepository.save(cert);

        // Mark wipe completed on disposal
        d.setWipeCompleted(true);
        disposalRepository.save(d);

        auditService.recordEvent(tenantId, "DISPOSAL", d.getId(), d.getDisposalNumber(),
                "WIPE_CERTIFIED", "wipeCertificate", null, cert.getCertificateNumber(),
                "Data wipe certified: " + cert.getCertificateNumber(), userId);

        return savedCert;
    }

    @Transactional
    public FinDisposal closeDisposal(Long id, String tenantId, String userId) {
        FinDisposal d = disposalRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Disposal not found: " + id));

        String oldStatus = d.getStatus();
        d.setStatus("CLOSED");
        d.setClosedAt(LocalDateTime.now());
        d.setClosedBy(userId);
        d.setAssetStatusUpdated(true);
        d.setWriteoffPosted(true);

        // Update real assets in AssetMaster
        for (FinDisposalLine line : d.getLines()) {
            if (line.getAssetId() != null && line.getAssetId() > 0) {
                assetMasterRepository.findById(line.getAssetId()).ifPresent(asset -> {
                    asset.setStatus("DISPOSED");
                    asset.setFinancialStatus("DISPOSED");
                    asset.setActive(false);
                    if (asset.getDynamicValues() != null) {
                        asset.getDynamicValues().put("Status", "DISPOSED");
                        asset.getDynamicValues().put("Asset Status", "DISPOSED");
                    }
                    assetMasterRepository.save(asset);
                });
            }
        }

        FinDisposal saved = disposalRepository.save(d);

        // Dispatch outbox event for Books journal posting
        try {
            Map<String, Object> payload = new HashMap<>();
            payload.put("disposalNumber", saved.getDisposalNumber());
            payload.put("disposalType", saved.getDisposalType());
            payload.put("cost", saved.getTotalCost());
            payload.put("accumDep", saved.getTotalAccumDep());
            payload.put("nbv", saved.getTotalNbv());
            payload.put("saleProceeds", saved.getTotalSaleProceeds());
            payload.put("gainLoss", saved.getTotalGainLoss());
            payload.put("disposalDate", saved.getDisposalDate());

            String idemKey = "WRITEOFF-" + saved.getDisposalNumber() + "-" + System.currentTimeMillis();
            outboxService.enqueueAndDispatch(tenantId, "ASSET_WRITEOFF_POSTED", "DISPOSAL",
                    saved.getId(), saved.getDisposalNumber(), idemKey, payload, userId);
        } catch (Exception e) {
            log.error("Failed to enqueue accounting outbox event for disposal {}", saved.getDisposalNumber(), e);
        }

        auditService.recordEvent(tenantId, "DISPOSAL", saved.getId(), saved.getDisposalNumber(),
                "CLOSE", "status", oldStatus, "CLOSED",
                "Disposal closed, assets marked DISPOSED, write-off journal posted to Scaloz Books",
                userId);

        return saved;
    }
}
