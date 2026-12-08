package com.register.example.procurementv2;

import com.register.example.entity.AssetCategory;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.AssetVendor;
import com.register.example.entity.Employee;
import com.register.example.entity.procurementv2.*;
import com.register.example.procurementv2.dto.purchase.PurchaseLineDTO;
import com.register.example.procurementv2.dto.purchase.PurchaseRequestDTO;
import com.register.example.procurementv2.dto.purchase.PurchaseDetailDTO;
import com.register.example.procurementv2.dto.receiving.*;
import com.register.example.procurementv2.service.PurchaseService;
import com.register.example.procurementv2.service.ReceivingAndCapitalisationService;
import com.register.example.repository.AssetCategoryRepository;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.repository.AssetVendorRepository;
import com.register.example.repository.EmployeeRepository;
import com.register.example.repository.procurementv2.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
public class ReceivingAndCapitalisationTest {

    @Autowired
    private PurchaseService purchaseService;

    @Autowired
    private ReceivingAndCapitalisationService receivingService;

    @Autowired
    private FinPurchaseRepository purchaseRepository;

    @Autowired
    private FinGoodsReceiptRepository grnRepository;

    @Autowired
    private FinSupplierInvoiceRepository invoiceRepository;

    @Autowired
    private FinCapitalisationEntryRepository capitalisationRepository;

    @Autowired
    private AssetMasterRepository assetMasterRepository;

    @Autowired
    private AssetCategoryRepository categoryRepository;

    @Autowired
    private AssetVendorRepository vendorRepository;

    @Autowired
    private FinLegalEntityRepository legalEntityRepository;

    @Autowired
    private FinCostCentreRepository costCentreRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    private final String tenantId = "test-recv-tenant-" + System.currentTimeMillis();
    private AssetVendor supplier;
    private FinLegalEntity legalEntity;
    private FinCostCentre costCentre;
    private AssetCategory category;

    @BeforeEach
    public void setup() {
        // Legal Entity
        legalEntity = new FinLegalEntity();
        legalEntity.setTenantId(tenantId);
        legalEntity.setCode("TEST-LE");
        legalEntity.setName("Test Corp India Pvt Ltd");
        legalEntity.setStateCode("29");
        legalEntity.setStateName("Karnataka");
        legalEntity.setIsDefault(true);
        legalEntity = legalEntityRepository.save(legalEntity);

        // Cost Centre
        costCentre = new FinCostCentre();
        costCentre.setTenantId(tenantId);
        costCentre.setCode("CC-ENG");
        costCentre.setName("Engineering");
        costCentre = costCentreRepository.save(costCentre);

        // Supplier
        supplier = new AssetVendor();
        supplier.setVendorId("VND-DELL-01");
        supplier.setVendorName("Dell Technologies");
        supplier.setEmail("orders@dell.test");
        supplier.setTenantId(tenantId);
        supplier.setStatus("ACTIVE");
        supplier = vendorRepository.save(supplier);

        // Category
        category = new AssetCategory();
        category.setName("Laptops");
        category.setActive(true);
        category = categoryRepository.save(category);

        if (employeeRepository.findById("EMP-RECV").isEmpty()) {
            Employee emp = new Employee();
            emp.setEmployeeId("EMP-RECV");
            emp.setFirstName("Receiver");
            emp.setLastName("User");
            emp.setEmail("receiver@test.local");
            emp.setPassword("hashedpassword");
            emp.setRole("EMPLOYEE");
            emp.setActive("ACTIVE");
            employeeRepository.save(emp);
        }
    }

    @Test
    @DisplayName("End-to-end receiving, 3-way invoice match, and asset capitalisation")
    public void testReceivingAndCapitalisationFlow() {
        // 1. Create a PO with 2 laptops
        PurchaseRequestDTO poDto = PurchaseRequestDTO.builder()
                .supplierId(supplier.getId())
                .legalEntityId(legalEntity.getId())
                .costCentreId(costCentre.getId())
                .purpose("Engineering Laptops")
                .deliveryLocation("Bengaluru HQ - Floor 3")
                .neededByDate(LocalDate.now().plusWeeks(2))
                .submitForApproval(false)
                .lines(List.of(
                        PurchaseLineDTO.builder()
                                .itemName("Dell Latitude 5450")
                                .quantity(2)
                                .unitPrice(new BigDecimal("99000.00"))
                                .gstRate(new BigDecimal("18.00"))
                                .isConsumable(false)
                                .build()
                ))
                .build();

        PurchaseDetailDTO createdDetail = purchaseService.createOrUpdatePurchase(tenantId, "EMP-RECV", "Receiver User", poDto);
        assertNotNull(createdDetail.getId());

        // Approve PO directly for testing receiving
        FinPurchase po = purchaseRepository.findById(createdDetail.getId()).orElseThrow();
        po.setStatus("APPROVED");
        po = purchaseRepository.save(po);
        FinPurchaseLine poLine = po.getLines().get(0);

        // 2. Create Goods Receipt (GRN)
        GoodsReceiptDTO grnDto = new GoodsReceiptDTO();
        grnDto.setPurchaseId(po.getId());
        grnDto.setDeliveryNoteNumber("DN-998877");
        grnDto.setDeliveryNoteDate(LocalDate.now());
        grnDto.setReceiptDate(LocalDate.now());
        grnDto.setRemarks("Delivered in good condition");

        GoodsReceiptLineDTO grnLine = new GoodsReceiptLineDTO();
        grnLine.setPurchaseLineId(poLine.getId());
        grnLine.setQuantityReceived(2);
        grnLine.setQuantityAccepted(2);
        grnLine.setQuantityRejected(0);
        grnLine.setItemCondition("Good");
        grnDto.setLines(List.of(grnLine));

        GoodsReceiptDTO grn = receivingService.createGoodsReceipt(tenantId, "EMP-RECV", grnDto);
        assertNotNull(grn.getId());
        assertTrue(grn.getGrnNumber().startsWith("GRN-"));

        // Check PO status is updated to RECEIVED
        FinPurchase poAfterGrn = purchaseRepository.findById(po.getId()).orElseThrow();
        assertEquals("RECEIVED", poAfterGrn.getStatus());
        assertEquals(2, poAfterGrn.getLines().get(0).getQuantityReceived());
        assertEquals(2, poAfterGrn.getLines().get(0).getQuantityAccepted());

        // 3. Record Supplier Invoice & test 3-way matching
        SupplierInvoiceDTO invDto = new SupplierInvoiceDTO();
        invDto.setPurchaseId(po.getId());
        invDto.setInvoiceNumber("INV-DELL-5544");
        invDto.setInvoiceDate(LocalDate.now());
        invDto.setSupplierGstin("29AABCT1332L1Z1");
        invDto.setSubtotalAmount(new BigDecimal("198000.00"));
        invDto.setTaxAmount(new BigDecimal("35640.00"));
        invDto.setTotalAmount(new BigDecimal("233640.00"));

        SupplierInvoiceLineDTO invLine = new SupplierInvoiceLineDTO();
        invLine.setPurchaseLineId(poLine.getId());
        invLine.setQuantity(2);
        invLine.setUnitPrice(new BigDecimal("99000.00"));
        invLine.setGstRate(new BigDecimal("18.00"));
        invLine.setTaxAmount(new BigDecimal("35640.00"));
        invLine.setLineTotal(new BigDecimal("233640.00"));
        invDto.setLines(List.of(invLine));

        SupplierInvoiceDTO inv = receivingService.createInvoice(tenantId, "EMP-RECV", invDto);
        assertNotNull(inv.getId());
        assertEquals("MATCHED", inv.getMatchStatus());

        // 4. Capitalise Assets into Asset Register
        CapitalisationRequestDTO capReq = new CapitalisationRequestDTO();
        capReq.setPurchaseId(po.getId());
        capReq.setPurchaseLineId(poLine.getId());
        capReq.setPutToUseDate(LocalDate.now());
        capReq.setLocation("Bengaluru HQ - Floor 3");
        capReq.setSerialNumbers(List.of("DELL-SN-001", "DELL-SN-002"));

        CapitalisationResultDTO capResult = receivingService.capitaliseAssets(tenantId, "EMP-RECV", capReq);
        assertNotNull(capResult);
        assertEquals(2, capResult.getCreatedAssetIds().size());
        assertEquals(2, capResult.getCreatedAssetTags().size());

        // Check real AssetMaster records
        for (String assetId : capResult.getCreatedAssetIds()) {
            Optional<AssetMaster> optAsset = assetMasterRepository.findByAssetId(assetId);
            assertTrue(optAsset.isPresent());
            AssetMaster asset = optAsset.get();
            assertTrue(asset.getAssetId().startsWith("AST-"));
            assertEquals("CAPITALISED", asset.getFinancialStatus());
            assertEquals(new BigDecimal("99000.00"), asset.getAcquisitionCost());
            assertEquals(poLine.getId(), asset.getSourcePurchaseLineId());
            assertEquals("Dell Latitude 5450", asset.getDynamicValues().get("Asset Name"));
        }

        // Verify capitalisation entries created
        List<FinCapitalisationEntry> entries = capitalisationRepository.findByTenantIdAndPurchaseId(tenantId, po.getId());
        assertEquals(2, entries.size());

        // Verify PO transitioned to CAPITALISED
        FinPurchase finalPo = purchaseRepository.findById(po.getId()).orElseThrow();
        assertEquals("CAPITALISED", finalPo.getStatus());
    }
}
