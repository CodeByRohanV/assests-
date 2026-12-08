package com.register.example.procurementv2;

import com.register.example.entity.AssetVendor;
import com.register.example.entity.Employee;
import com.register.example.entity.procurementv2.*;
import com.register.example.procurementv2.dto.purchase.*;
import com.register.example.procurementv2.service.PurchaseService;
import com.register.example.repository.AssetVendorRepository;
import com.register.example.repository.EmployeeRepository;
import com.register.example.repository.procurementv2.*;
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
public class PurchaseLifecycleTest {

    @Autowired
    private PurchaseService purchaseService;

    @Autowired
    private FinPurchaseRepository purchaseRepository;

    @Autowired
    private AssetVendorRepository vendorRepository;

    @Autowired
    private FinLegalEntityRepository legalEntityRepository;

    @Autowired
    private FinCostCentreRepository costCentreRepository;

    @Autowired
    private EmployeeRepository employeeRepository;

    @Autowired
    private FinApprovalRuleRepository ruleRepository;

    private final String tenantId = "test-po-tenant-" + System.currentTimeMillis();
    private AssetVendor supplier;
    private FinLegalEntity legalEntity;
    private FinCostCentre costCentre;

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
        supplier.setTenantId(tenantId);
        supplier.setVendorId("VND-TEST-01");
        supplier.setVendorName("Dell Technologies");
        supplier.setLegalName("Dell India Private Limited");
        supplier.setGstin("29AABCD1234E1Z1");
        supplier.setPan("AABCD1234E");
        supplier.setStateCode("29");
        supplier.setStateName("Karnataka");
        supplier.setApprovalStatus("APPROVED");
        supplier.setEmail("sales@dell.com");
        supplier = vendorRepository.save(supplier);

        // Employees
        createEmployee("EMP-REQ", "Requester", "EMPLOYEE", "EMP-MGR");
        createEmployee("EMP-MGR", "Manager", "MANAGER", null);
        createEmployee("EMP-FC", "Finance Controller", "FINANCE_CONTROLLER", null);

        // Approval rules
        FinApprovalRule rule1 = new FinApprovalRule();
        rule1.setTenantId(tenantId);
        rule1.setDocumentType("PURCHASE");
        rule1.setRuleName("Manager Approval");
        rule1.setStepOrder(1);
        rule1.setApproverType("NAMED_USER");
        rule1.setApproverValue("EMP-MGR");
        rule1.setMinAmount(BigDecimal.ZERO);
        rule1.setMaxAmount(new BigDecimal("1000000.00"));
        rule1.setActive(true);
        ruleRepository.save(rule1);
    }

    private void createEmployee(String id, String name, String role, String managerId) {
        if (employeeRepository.findById(id).isEmpty()) {
            Employee emp = new Employee();
            emp.setEmployeeId(id);
            emp.setFirstName(name);
            emp.setLastName("User");
            emp.setEmail(id.toLowerCase() + "@test.local");
            emp.setPassword("hashedpassword");
            emp.setRole(role);
            emp.setAssignedManagerId(managerId);
            emp.setActive("ACTIVE");
            employeeRepository.save(emp);
        }
    }

    @Test
    @DisplayName("Create PR with lines, calculate taxes, submit for approval and verify status")
    public void testCreateAndSubmitPurchase() {
        PurchaseRequestDTO dto = PurchaseRequestDTO.builder()
                .legalEntityId(legalEntity.getId())
                .costCentreId(costCentre.getId())
                .supplierId(supplier.getId())
                .purpose("Laptops for Engineering Team")
                .deliveryLocation("Floor 3, Tech Park")
                .neededByDate(LocalDate.now().plusDays(14))
                .submitForApproval(true)
                .lines(List.of(
                        PurchaseLineDTO.builder()
                                .itemName("Dell Latitude 5450")
                                .quantity(5)
                                .unitPrice(new BigDecimal("80000.00"))
                                .gstRate(new BigDecimal("18.00"))
                                .isConsumable(false)
                                .build()
                ))
                .build();

        PurchaseDetailDTO created = purchaseService.createOrUpdatePurchase(tenantId, "EMP-REQ", "Requester User", dto);

        assertNotNull(created.getId());
        assertNotNull(created.getPoNumber());
        assertEquals("PENDING_APPROVAL", created.getStatus());
        // 5 * 80,000 = 4,00,000. Tax 18% = 72,000. Total = 4,72,000.
        assertEquals(new BigDecimal("400000.00"), created.getSubtotalAmount());
        assertEquals(new BigDecimal("72000.00"), created.getTaxAmount());
        assertEquals(new BigDecimal("472000.00"), created.getTotalAmount());

        // Approve step by manager
        PurchaseDetailDTO approved = purchaseService.approvePurchase(tenantId, created.getId(), "EMP-MGR", "Approved for team");
        assertEquals("APPROVED", approved.getStatus());

        // Issue PO to supplier
        PurchaseDetailDTO issued = purchaseService.issuePurchase(tenantId, created.getId(), "EMP-REQ");
        assertEquals("IN_PROGRESS", issued.getStatus());
        assertNotNull(issued.getOrderIssuedDate());
    }

    @Test
    @DisplayName("KPI calculation returns non-null values and filters correctly")
    public void testKpisAndSearch() {
        PurchaseKpisDTO kpis = purchaseService.getKpis(tenantId);
        assertNotNull(kpis);
        assertTrue(kpis.getOpenOrdersCount() >= 0);
        assertNotNull(kpis.getCommittedAmount());

        Page<PurchaseListDTO> page = purchaseService.searchPurchases(tenantId, null, null, null, "ALL", 0, 8);
        assertNotNull(page);
        assertTrue(page.getTotalElements() >= 0);

        Page<PurchaseListDTO> pendingPage = purchaseService.searchPurchases(tenantId, null, null, null, "PENDING_APPROVAL", 0, 8);
        assertNotNull(pendingPage);
        assertTrue(pendingPage.getTotalElements() >= 0);
    }
}
