package com.register.example.procurementv2.service;

import com.register.example.entity.AssetCategory;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.procurementv2.*;
import com.register.example.procurementv2.dto.receiving.*;
import com.register.example.procurementv2.exception.V2BadRequestException;
import com.register.example.procurementv2.exception.V2ConflictException;
import com.register.example.procurementv2.exception.V2ResourceNotFoundException;
import com.register.example.repository.AssetCategoryRepository;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.repository.procurementv2.*;
import com.register.example.service.AssetMasterService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

@Service
@Slf4j
public class ReceivingAndCapitalisationService {

    private final FinPurchaseRepository purchaseRepository;
    private final FinPurchaseLineRepository lineRepository;
    private final FinGoodsReceiptRepository receiptRepository;
    private final FinGoodsReceiptLineRepository receiptLineRepository;
    private final FinSupplierInvoiceRepository invoiceRepository;
    private final FinCapitalisationEntryRepository capitalisationRepository;
    private final FinProcurementSettingsRepository settingsRepository;
    private final AssetCategoryRepository categoryRepository;
    private final AssetMasterRepository assetMasterRepository;
    private final AssetMasterService assetMasterService;
    private final NumberSeriesService numberSeriesService;
    private final ProcurementAuditService auditService;
    private final AccountingOutboxService accountingOutboxService;

    @Autowired
    public ReceivingAndCapitalisationService(FinPurchaseRepository purchaseRepository,
                                            FinPurchaseLineRepository lineRepository,
                                            FinGoodsReceiptRepository receiptRepository,
                                            FinGoodsReceiptLineRepository receiptLineRepository,
                                            FinSupplierInvoiceRepository invoiceRepository,
                                            FinCapitalisationEntryRepository capitalisationRepository,
                                            FinProcurementSettingsRepository settingsRepository,
                                            AssetCategoryRepository categoryRepository,
                                            AssetMasterRepository assetMasterRepository,
                                            AssetMasterService assetMasterService,
                                            NumberSeriesService numberSeriesService,
                                            ProcurementAuditService auditService,
                                            AccountingOutboxService accountingOutboxService) {
        this.purchaseRepository = purchaseRepository;
        this.lineRepository = lineRepository;
        this.receiptRepository = receiptRepository;
        this.receiptLineRepository = receiptLineRepository;
        this.invoiceRepository = invoiceRepository;
        this.capitalisationRepository = capitalisationRepository;
        this.settingsRepository = settingsRepository;
        this.categoryRepository = categoryRepository;
        this.assetMasterRepository = assetMasterRepository;
        this.assetMasterService = assetMasterService;
        this.numberSeriesService = numberSeriesService;
        this.auditService = auditService;
        this.accountingOutboxService = accountingOutboxService;
    }

    @Transactional
    public GoodsReceiptDTO createGoodsReceipt(String tenantId, String actorId, GoodsReceiptDTO dto) {
        FinPurchase po = purchaseRepository.findByTenantIdAndId(tenantId, dto.getPurchaseId())
                .orElseThrow(() -> new V2ResourceNotFoundException("Purchase order not found with ID: " + dto.getPurchaseId()));

        if ("DRAFT".equals(po.getStatus()) || "PENDING_APPROVAL".equals(po.getStatus()) || "REJECTED".equals(po.getStatus())) {
            throw new V2ConflictException("Cannot receive goods for PO in status: " + po.getStatus());
        }

        LocalDate receiptDate = dto.getReceiptDate() != null ? dto.getReceiptDate() : LocalDate.now();
        String grnNumber = numberSeriesService.nextDocumentNumber(tenantId, NumberSeriesService.SERIES_RECEIPT, receiptDate);

        FinGoodsReceipt grn = new FinGoodsReceipt();
        grn.setTenantId(tenantId);
        grn.setPurchase(po);
        grn.setGrnNumber(grnNumber);
        grn.setDeliveryNoteNumber(dto.getDeliveryNoteNumber());
        grn.setDeliveryNoteDate(dto.getDeliveryNoteDate());
        grn.setReceiptDate(receiptDate);
        grn.setReceivedById(actorId);
        grn.setRemarks(dto.getRemarks());
        grn.setStatus("POSTED");

        int totalOrderedQty = 0;
        int totalReceivedQty = 0;

        if (dto.getLines() != null) {
            for (GoodsReceiptLineDTO lineDto : dto.getLines()) {
                FinPurchaseLine pol = lineRepository.findByTenantIdAndId(tenantId, lineDto.getPurchaseLineId())
                        .orElseThrow(() -> new V2ResourceNotFoundException("PO line not found: " + lineDto.getPurchaseLineId()));

                int recQty = (lineDto.getQuantityReceived() != null && lineDto.getQuantityReceived() > 0)
                        ? lineDto.getQuantityReceived() : 0;
                int accQty = (lineDto.getQuantityAccepted() != null) ? lineDto.getQuantityAccepted() : recQty;
                int rejQty = (lineDto.getQuantityRejected() != null) ? lineDto.getQuantityRejected() : (recQty - accQty);

                pol.setQuantityReceived(pol.getQuantityReceived() + recQty);
                pol.setQuantityAccepted(pol.getQuantityAccepted() + accQty);
                pol.setQuantityRejected(pol.getQuantityRejected() + rejQty);
                lineRepository.save(pol);

                FinGoodsReceiptLine grnl = new FinGoodsReceiptLine();
                grnl.setTenantId(tenantId);
                grnl.setGoodsReceipt(grn);
                grnl.setPurchaseLine(pol);
                grnl.setQuantityReceived(recQty);
                grnl.setQuantityAccepted(accQty);
                grnl.setQuantityRejected(rejQty);
                grnl.setItemCondition(lineDto.getItemCondition() != null ? lineDto.getItemCondition() : "Good");
                grn.getLines().add(grnl);
            }
        }

        // Recalculate PO percentage received across all lines
        for (FinPurchaseLine l : po.getLines()) {
            totalOrderedQty += l.getQuantity();
            totalReceivedQty += l.getQuantityReceived();
        }

        BigDecimal pct = (totalOrderedQty > 0)
                ? BigDecimal.valueOf(totalReceivedQty).multiply(BigDecimal.valueOf(100)).divide(BigDecimal.valueOf(totalOrderedQty), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        po.setReceivedPercentage(pct);

        if (pct.compareTo(BigDecimal.valueOf(100)) >= 0) {
            po.setStatus("RECEIVED");
        } else if (pct.compareTo(BigDecimal.ZERO) > 0) {
            po.setStatus("PARTIALLY_RECEIVED");
        }
        purchaseRepository.save(po);

        FinGoodsReceipt savedGrn = receiptRepository.save(grn);

        // Accounting event for GRN
        Map<String, Object> payload = new HashMap<>();
        payload.put("grnNumber", savedGrn.getGrnNumber());
        payload.put("poNumber", po.getPoNumber());
        payload.put("deliveryNote", savedGrn.getDeliveryNoteNumber());
        payload.put("receiptDate", savedGrn.getReceiptDate().toString());

        accountingOutboxService.enqueueAndDispatch(
                tenantId,
                "GOODS_RECEIPT",
                "GRN",
                savedGrn.getId(),
                savedGrn.getGrnNumber(),
                "GRN_" + savedGrn.getId(),
                payload,
                actorId
        );

        auditService.recordEvent(tenantId, "GRN", savedGrn.getId(), savedGrn.getGrnNumber(),
                "CREATE_GRN", "status", null, "POSTED",
                "Created GRN against PO: " + po.getPoNumber(), actorId);

        dto.setId(savedGrn.getId());
        dto.setGrnNumber(savedGrn.getGrnNumber());
        return dto;
    }

    @Transactional
    public SupplierInvoiceDTO createInvoice(String tenantId, String actorId, SupplierInvoiceDTO dto) {
        FinPurchase po = purchaseRepository.findByTenantIdAndId(tenantId, dto.getPurchaseId())
                .orElseThrow(() -> new V2ResourceNotFoundException("Purchase order not found with ID: " + dto.getPurchaseId()));

        if (invoiceRepository.existsByTenantIdAndSupplierIdAndInvoiceNumber(tenantId, po.getSupplier().getId(), dto.getInvoiceNumber())) {
            throw new V2ConflictException("Invoice " + dto.getInvoiceNumber() + " already exists for this supplier");
        }

        FinProcurementSettings settings = settingsRepository.findByTenantId(tenantId).orElseGet(FinProcurementSettings::new);
        BigDecimal tolerancePct = settings.getInvoiceMatchTolerancePct() != null ? settings.getInvoiceMatchTolerancePct() : new BigDecimal("2.00");

        // 3-way match validation: Invoice total vs PO total
        BigDecimal variance = dto.getTotalAmount().subtract(po.getTotalAmount()).abs();
        BigDecimal allowedVariance = po.getTotalAmount().multiply(tolerancePct).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        boolean matched = (variance.compareTo(allowedVariance) <= 0);

        FinSupplierInvoice inv = new FinSupplierInvoice();
        inv.setTenantId(tenantId);
        inv.setPurchase(po);
        inv.setSupplier(po.getSupplier());
        inv.setInvoiceNumber(dto.getInvoiceNumber());
        inv.setInvoiceDate(dto.getInvoiceDate() != null ? dto.getInvoiceDate() : LocalDate.now());
        inv.setSupplierGstin(dto.getSupplierGstin() != null ? dto.getSupplierGstin() : (po.getSupplier() != null ? po.getSupplier().getGstin() : ""));
        inv.setSubtotalAmount(dto.getSubtotalAmount() != null ? dto.getSubtotalAmount() : po.getSubtotalAmount());
        inv.setTaxAmount(dto.getTaxAmount() != null ? dto.getTaxAmount() : po.getTaxAmount());
        inv.setFreightAmount(dto.getFreightAmount() != null ? dto.getFreightAmount() : BigDecimal.ZERO);
        inv.setInstallationAmount(dto.getInstallationAmount() != null ? dto.getInstallationAmount() : BigDecimal.ZERO);
        inv.setTotalAmount(dto.getTotalAmount());
        inv.setMatchStatus(matched ? "MATCHED" : "VARIANCE_FLAGGED");
        inv.setStatus("SUBMITTED");
        inv.setCreatedBy(actorId);

        FinSupplierInvoice savedInv = invoiceRepository.save(inv);

        // Accounting event for AP invoice
        Map<String, Object> payload = new HashMap<>();
        payload.put("invoiceNumber", savedInv.getInvoiceNumber());
        payload.put("poNumber", po.getPoNumber());
        payload.put("totalAmount", savedInv.getTotalAmount());
        payload.put("matchStatus", savedInv.getMatchStatus());

        accountingOutboxService.enqueueAndDispatch(
                tenantId,
                "SUPPLIER_INVOICE",
                "INVOICE",
                savedInv.getId(),
                savedInv.getInvoiceNumber(),
                "INV_" + savedInv.getId(),
                payload,
                actorId
        );

        auditService.recordEvent(tenantId, "INVOICE", savedInv.getId(), savedInv.getInvoiceNumber(),
                "RECORD_INVOICE", "matchStatus", null, savedInv.getMatchStatus(),
                "Entered vendor invoice. Match status: " + savedInv.getMatchStatus(), actorId);

        dto.setId(savedInv.getId());
        dto.setMatchStatus(savedInv.getMatchStatus());
        dto.setStatus(savedInv.getStatus());
        return dto;
    }

    @Transactional
    public CapitalisationResultDTO capitaliseAssets(String tenantId, String actorId, CapitalisationRequestDTO req) {
        FinPurchase po = purchaseRepository.findByTenantIdAndId(tenantId, req.getPurchaseId())
                .orElseThrow(() -> new V2ResourceNotFoundException("Purchase order not found with ID: " + req.getPurchaseId()));

        FinPurchaseLine line = lineRepository.findByTenantIdAndId(tenantId, req.getPurchaseLineId())
                .orElseThrow(() -> new V2ResourceNotFoundException("Purchase line not found with ID: " + req.getPurchaseLineId()));

        if (Boolean.TRUE.equals(line.getIsConsumable())) {
            throw new V2BadRequestException("Consumable lines cannot be capitalised as fixed assets");
        }

        int remainingToCap = line.getQuantityReceived() - line.getQuantityCapitalised();
        if (remainingToCap <= 0) {
            throw new V2ConflictException("All received items for line " + line.getItemName() + " have already been capitalised");
        }

        List<String> serials = req.getSerialNumbers();
        int countToCreate = (serials != null && !serials.isEmpty()) ? serials.size() : (req.getQuantity() != null ? req.getQuantity() : remainingToCap);
        if (countToCreate > remainingToCap) {
            countToCreate = remainingToCap;
        }

        LocalDate putToUse = req.getPutToUseDate() != null ? req.getPutToUseDate() : LocalDate.now();
        List<String> createdIds = new ArrayList<>();
        List<String> createdTags = new ArrayList<>();

        for (int i = 0; i < countToCreate; i++) {
            String serial = (serials != null && i < serials.size() && !serials.get(i).trim().isEmpty())
                    ? serials.get(i).trim()
                    : "SN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

            // Create AssetMaster entity
            AssetMaster asset = new AssetMaster();
            asset.setTenantId(tenantId);
            AssetCategory cat = null;
            if (line.getCategoryId() != null) {
                cat = categoryRepository.findById(line.getCategoryId()).orElse(null);
            }
            if (cat == null) {
                cat = categoryRepository.findAll().stream().findFirst().orElse(null);
            }
            asset.setCategory(cat);
            asset.setStatus(req.getCustodianId() != null && !req.getCustodianId().trim().isEmpty() ? "ALLOCATED" : "IN_STOCK");
            asset.setSerialNumber(serial);
            asset.setPrice(line.getUnitPrice().doubleValue());
            asset.setAcquisitionCost(line.getUnitPrice());
            asset.setPutToUseDate(putToUse);
            asset.setFinancialStatus("CAPITALISED");
            asset.setSourcePurchaseLineId(line.getId());
            asset.setLegalEntityId(po.getLegalEntity() != null ? po.getLegalEntity().getId() : null);
            asset.setCostCentreId(po.getCostCentre() != null ? po.getCostCentre().getId() : null);

            // Populate dynamic values required by AssetMasterService
            Map<String, String> dv = new HashMap<>();
            dv.put("Asset Name", line.getItemName());
            dv.put("Serial Number", serial);
            dv.put("Status", asset.getStatus());
            dv.put("Cost", line.getUnitPrice().toPlainString());
            dv.put("Price", line.getUnitPrice().toPlainString());
            dv.put("PO Number", po.getPoNumber());
            if (po.getSupplier() != null) {
                dv.put("Vendor", po.getSupplier().getVendorName());
                dv.put("Vendor Name", po.getSupplier().getVendorName());
            }
            if (po.getRequestDate() != null) {
                dv.put("Purchase Date", po.getRequestDate().toString());
            }
            if (req.getLocation() != null) {
                dv.put("Location", req.getLocation());
            }
            asset.setDynamicValues(dv);

            AssetMaster savedAsset = assetMasterService.createAsset(asset, actorId);
            createdIds.add(savedAsset.getAssetId());
            createdTags.add(savedAsset.getAssetTag());

            // Save capitalisation entry record
            FinCapitalisationEntry entry = new FinCapitalisationEntry();
            entry.setTenantId(tenantId);
            entry.setPurchaseId(po.getId());
            entry.setPurchaseLine(line);
            entry.setAsset(savedAsset);
            entry.setBaseCost(line.getUnitPrice());
            entry.setTotalCapitalisedCost(line.getUnitPrice());
            entry.setPutToUseDate(putToUse);
            entry.setCreatedBy(actorId);
            capitalisationRepository.save(entry);

            line.setQuantityCapitalised(line.getQuantityCapitalised() + 1);
        }

        lineRepository.save(line);

        // Check if all non-consumable received lines on PO are fully capitalised
        boolean allCapitalised = po.getLines().stream()
                .filter(l -> !Boolean.TRUE.equals(l.getIsConsumable()))
                .allMatch(l -> l.getQuantityCapitalised() >= l.getQuantityReceived() && l.getQuantityReceived() > 0);

        if (allCapitalised && "RECEIVED".equals(po.getStatus())) {
            po.setStatus("CAPITALISED");
            purchaseRepository.save(po);
        }

        // Accounting event for asset capitalisation
        Map<String, Object> payload = new HashMap<>();
        payload.put("poNumber", po.getPoNumber());
        payload.put("lineId", line.getId());
        payload.put("assetsCreatedCount", countToCreate);
        payload.put("assetIds", createdIds);

        accountingOutboxService.enqueueAndDispatch(
                tenantId,
                "ASSET_CAPITALISATION",
                "CAPITALISATION",
                po.getId(),
                po.getPoNumber(),
                "CAP_" + line.getId() + "_" + System.currentTimeMillis(),
                payload,
                actorId
        );

        auditService.recordEvent(tenantId, "CAPITALISATION", po.getId(), po.getPoNumber(),
                "CAPITALISE_ASSETS", "status", null, po.getStatus(),
                "Capitalised " + countToCreate + " assets into Asset Register from PO line: " + line.getItemName(), actorId);

        return CapitalisationResultDTO.builder()
                .assetsCreatedCount(countToCreate)
                .createdAssetIds(createdIds)
                .createdAssetTags(createdTags)
                .purchaseStatus(po.getStatus())
                .message("Successfully capitalised " + countToCreate + " assets into Asset Register")
                .build();
    }}
