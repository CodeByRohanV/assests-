package com.register.example.procurementv2.service;

import com.register.example.entity.AssetVendor;
import com.register.example.entity.procurementv2.FinApprovalRequest;
import com.register.example.procurementv2.exception.V2AccessDeniedException;
import com.register.example.procurementv2.exception.V2BadRequestException;
import com.register.example.procurementv2.exception.V2ResourceNotFoundException;
import com.register.example.repository.AssetVendorRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.regex.Pattern;

@Service
public class SupplierV2Service {

    public static final Pattern GSTIN_PATTERN = Pattern.compile("^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$");
    public static final Pattern PAN_PATTERN = Pattern.compile("^[A-Z]{5}[0-9]{4}[A-Z]$");
    public static final Pattern IFSC_PATTERN = Pattern.compile("^[A-Z]{4}0[A-Z0-9]{6}$");

    private static final Map<String, String> GST_STATE_CODES = Map.ofEntries(
            Map.entry("01", "Jammu & Kashmir"), Map.entry("02", "Himachal Pradesh"), Map.entry("03", "Punjab"),
            Map.entry("04", "Chandigarh"), Map.entry("05", "Uttarakhand"), Map.entry("06", "Haryana"),
            Map.entry("07", "Delhi"), Map.entry("08", "Rajasthan"), Map.entry("09", "Uttar Pradesh"),
            Map.entry("10", "Bihar"), Map.entry("11", "Sikkim"), Map.entry("12", "Arunachal Pradesh"),
            Map.entry("13", "Nagaland"), Map.entry("14", "Manipur"), Map.entry("15", "Mizoram"),
            Map.entry("16", "Tripura"), Map.entry("17", "Meghalaya"), Map.entry("18", "Assam"),
            Map.entry("19", "West Bengal"), Map.entry("20", "Jharkhand"), Map.entry("21", "Odisha"),
            Map.entry("22", "Chhattisgarh"), Map.entry("23", "Madhya Pradesh"), Map.entry("24", "Gujarat"),
            Map.entry("25", "Daman & Diu"), Map.entry("26", "Dadra & Nagar Haveli"), Map.entry("27", "Maharashtra"),
            Map.entry("29", "Karnataka"), Map.entry("30", "Goa"), Map.entry("31", "Lakshadweep"),
            Map.entry("32", "Kerala"), Map.entry("33", "Tamil Nadu"), Map.entry("34", "Puducherry"),
            Map.entry("35", "Andaman & Nicobar Islands"), Map.entry("36", "Telangana"),
            Map.entry("37", "Andhra Pradesh"), Map.entry("38", "Ladakh")
    );

    private final AssetVendorRepository vendorRepository;
    private final NumberSeriesService numberSeriesService;
    private final ApprovalEngineService approvalEngineService;
    private final ProcurementAuditService auditService;

    public SupplierV2Service(AssetVendorRepository vendorRepository,
                             NumberSeriesService numberSeriesService,
                             ApprovalEngineService approvalEngineService,
                             ProcurementAuditService auditService) {
        this.vendorRepository = vendorRepository;
        this.numberSeriesService = numberSeriesService;
        this.approvalEngineService = approvalEngineService;
        this.auditService = auditService;
    }

    public static void validateGstinOrThrow(String gstin) {
        if (!GSTIN_PATTERN.matcher(gstin).matches()) {
            throw new V2BadRequestException("Invalid Indian GSTIN format (expected 15 chars, e.g. 29AAACD1234E1Z5)");
        }
    }

    public static void validatePanOrThrow(String pan) {
        if (!PAN_PATTERN.matcher(pan).matches()) {
            throw new V2BadRequestException("Invalid Indian PAN format (expected 10 chars, e.g. AAACD1234E)");
        }
    }

    public static String resolveStateName(String stateCode) {
        return GST_STATE_CODES.getOrDefault(stateCode, null);
    }

    @Transactional(readOnly = true)
    public Page<Map<String, Object>> listSuppliers(String tenantId, String q, String status, String approvalStatus,
                                                   int page, int size) {
        PageRequest pageable = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)));
        return vendorRepository.searchSuppliersV2(tenantId, q, status, approvalStatus, pageable)
                .map(this::toSummaryDto);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listActiveApprovedForDropdown(String tenantId) {
        return vendorRepository.findByTenantIdOrderByVendorNameAsc(tenantId).stream()
                .filter(v -> "ACTIVE".equalsIgnoreCase(v.getStatus())
                        && ("APPROVED".equalsIgnoreCase(v.getApprovalStatus()) || v.getApprovalStatus() == null))
                .map(this::toSummaryDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSupplier(String tenantId, Long id) {
        AssetVendor v = vendorRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Supplier not found"));
        Map<String, Object> dto = toSummaryDto(v);
        dto.put("address", v.getAddress());
        dto.put("notes", v.getNotes());
        dto.put("contactsJson", v.getContactsJson());
        dto.put("documentsJson", v.getDocumentsJson());
        dto.put("bankAccountHolder", v.getBankAccountHolder());
        dto.put("bankName", v.getBankName());
        dto.put("bankIfsc", v.getBankIfsc());
        dto.put("bankAccountMasked", maskAccount(v.getBankAccountLast4()));
        dto.put("hasBankAccount", v.getBankAccountLast4() != null && !v.getBankAccountLast4().isBlank());
        approvalEngineService.findLatestDetailForDocument(tenantId, "SUPPLIER", v.getId())
                .ifPresent(approval -> dto.put("approval", approval));
        dto.put("auditTrail", auditService.getDocumentAuditTrail(tenantId, "SUPPLIER", v.getId()));
        return dto;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> checkDuplicates(String tenantId, Long excludeId, String vendorName, String gstin, String pan) {
        List<Map<String, Object>> matches = new ArrayList<>();
        Set<Long> seenIds = new HashSet<>();

        String cleanGstin = trimUpper(gstin);
        String cleanPan = trimUpper(pan);
        String cleanName = vendorName != null ? vendorName.trim() : null;

        if (cleanGstin != null) {
            for (AssetVendor v : vendorRepository.findByTenantIdAndGstinIgnoreCase(tenantId, cleanGstin)) {
                if (!v.getId().equals(excludeId) && seenIds.add(v.getId())) {
                    matches.add(duplicateItem(v, "GSTIN"));
                }
            }
        }
        if (cleanPan != null) {
            for (AssetVendor v : vendorRepository.findByTenantIdAndPanIgnoreCase(tenantId, cleanPan)) {
                if (!v.getId().equals(excludeId) && seenIds.add(v.getId())) {
                    matches.add(duplicateItem(v, "PAN"));
                }
            }
        }
        if (cleanName != null && !cleanName.isBlank()) {
            for (AssetVendor v : vendorRepository.findByTenantIdAndVendorNameIgnoreCase(tenantId, cleanName)) {
                if (!v.getId().equals(excludeId) && seenIds.add(v.getId())) {
                    matches.add(duplicateItem(v, "VENDOR_NAME"));
                }
            }
        }
        return Map.of("hasDuplicates", !matches.isEmpty(), "matches", matches);
    }

    @Transactional
    public Map<String, Object> createSupplier(String tenantId, Map<String, Object> body, String actorId) {
        AssetVendor v = new AssetVendor();
        v.setTenantId(tenantId);
        v.setVendorId(numberSeriesService.nextDocumentNumber(tenantId, NumberSeriesService.SERIES_SUPPLIER, LocalDate.now()));
        applySupplierFields(v, body, true);
        v.setCreatedBy(actorId);
        v.setApprovalStatus("PENDING_APPROVAL");
        v.setStatus("PENDING");

        AssetVendor saved = vendorRepository.save(v);
        auditService.recordEvent(tenantId, "SUPPLIER", saved.getId(), saved.getVendorId(),
                "SUPPLIER_CREATED", "approvalStatus", null, "PENDING_APPROVAL", "Onboarded via V2", actorId);

        FinApprovalRequest req = approvalEngineService.submit(
                tenantId, "SUPPLIER", saved.getId(), saved.getVendorId(),
                actorId, null, null, BigDecimal.ZERO);
        if ("APPROVED".equals(req.getStatus())) {
            saved.setApprovalStatus("APPROVED");
            saved.setStatus("ACTIVE");
            saved.setApprovedBy("AUTO");
            saved.setApprovedAt(LocalDateTime.now());
            saved = vendorRepository.save(saved);
        }
        return getSupplier(tenantId, saved.getId());
    }

    @Transactional
    public Map<String, Object> updateSupplier(String tenantId, Long id, Map<String, Object> body, String actorId) {
        AssetVendor v = vendorRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Supplier not found"));

        String prevBankLast4 = v.getBankAccountLast4();
        String prevIfsc = v.getBankIfsc();
        String prevGstin = v.getGstin();

        applySupplierFields(v, body, false);

        boolean bankOrTaxChanged = !Objects.equals(prevBankLast4, v.getBankAccountLast4())
                || !Objects.equals(prevIfsc, v.getBankIfsc())
                || !Objects.equals(prevGstin, v.getGstin());

        if (bankOrTaxChanged && "APPROVED".equals(v.getApprovalStatus())) {
            v.setApprovalStatus("PENDING_APPROVAL");
            v.setStatus("PENDING");
            approvalEngineService.submit(tenantId, "SUPPLIER", v.getId(), v.getVendorId(),
                    actorId, null, null, BigDecimal.ZERO);
        }

        AssetVendor saved = vendorRepository.save(v);
        auditService.recordEvent(tenantId, "SUPPLIER", saved.getId(), saved.getVendorId(),
                "SUPPLIER_UPDATED", bankOrTaxChanged ? "bankOrGstin" : "profile",
                prevGstin, saved.getGstin(),
                bankOrTaxChanged ? "Bank/GSTIN modified — re-submitted for approval" : "Profile updated", actorId);
        return getSupplier(tenantId, saved.getId());
    }

    @Transactional
    public Map<String, Object> approveSupplier(String tenantId, Long id, String actorId, String comments) {
        AssetVendor v = vendorRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Supplier not found"));

        if (v.getCreatedBy() != null && v.getCreatedBy().equalsIgnoreCase(actorId)) {
            throw new V2AccessDeniedException("Creator cannot approve their own supplier onboarding request");
        }

        Optional<Map<String, Object>> approvalOpt = approvalEngineService.findLatestDetailForDocument(tenantId, "SUPPLIER", id);
        if (approvalOpt.isPresent()) {
            FinApprovalRequest req = (FinApprovalRequest) approvalOpt.get().get("request");
            if ("PENDING".equals(req.getStatus())) {
                req = approvalEngineService.approve(tenantId, req.getId(), actorId, comments);
                if (!"APPROVED".equals(req.getStatus())) {
                    return getSupplier(tenantId, id);
                }
            }
        }

        String prevStatus = v.getApprovalStatus();
        v.setApprovalStatus("APPROVED");
        v.setStatus("ACTIVE");
        v.setApprovedBy(actorId);
        v.setApprovedAt(LocalDateTime.now());
        v.setRejectionReason(null);
        vendorRepository.save(v);

        auditService.recordEvent(tenantId, "SUPPLIER", v.getId(), v.getVendorId(),
                "SUPPLIER_APPROVED", "approvalStatus", prevStatus, "APPROVED", comments, actorId);
        return getSupplier(tenantId, id);
    }

    @Transactional
    public Map<String, Object> rejectSupplier(String tenantId, Long id, String actorId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new V2BadRequestException("Rejection reason is mandatory");
        }
        AssetVendor v = vendorRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new V2ResourceNotFoundException("Supplier not found"));

        Optional<Map<String, Object>> approvalOpt = approvalEngineService.findLatestDetailForDocument(tenantId, "SUPPLIER", id);
        if (approvalOpt.isPresent()) {
            FinApprovalRequest req = (FinApprovalRequest) approvalOpt.get().get("request");
            if ("PENDING".equals(req.getStatus())) {
                approvalEngineService.reject(tenantId, req.getId(), actorId, reason.trim());
            }
        }

        String prevStatus = v.getApprovalStatus();
        v.setApprovalStatus("REJECTED");
        v.setStatus("INACTIVE");
        v.setRejectionReason(reason.trim());
        vendorRepository.save(v);

        auditService.recordEvent(tenantId, "SUPPLIER", v.getId(), v.getVendorId(),
                "SUPPLIER_REJECTED", "approvalStatus", prevStatus, "REJECTED", reason.trim(), actorId);
        return getSupplier(tenantId, id);
    }

    private void applySupplierFields(AssetVendor v, Map<String, Object> body, boolean isCreate) {
        String name = str(body.get("vendorName"));
        if (isCreate && (name == null || name.isBlank())) {
            throw new V2BadRequestException("Supplier name is required");
        }
        if (name != null) {
            if (name.length() > 200) throw new V2BadRequestException("Supplier name too long");
            v.setVendorName(name);
        }
        if (body.containsKey("legalName")) v.setLegalName(str(body.get("legalName")));
        if (v.getLegalName() == null || v.getLegalName().isBlank()) v.setLegalName(v.getVendorName());

        if (body.containsKey("contactPerson")) v.setContactPerson(str(body.get("contactPerson")));
        if (body.containsKey("email")) v.setEmail(str(body.get("email")));
        if (body.containsKey("phone")) v.setPhone(str(body.get("phone")));
        if (body.containsKey("address")) v.setAddress(str(body.get("address")));
        if (body.containsKey("notes")) v.setNotes(str(body.get("notes")));

        if (body.containsKey("gstin")) {
            String gstin = trimUpper(str(body.get("gstin")));
            if (gstin != null) {
                validateGstinOrThrow(gstin);
                String derivedPan = gstin.substring(2, 12);
                String stateCode = gstin.substring(0, 2);
                v.setGstin(gstin);
                v.setTaxId(gstin);
                v.setStateCode(stateCode);
                v.setStateName(resolveStateName(stateCode));
                if (!body.containsKey("pan") || str(body.get("pan")) == null) {
                    v.setPan(derivedPan);
                }
            } else {
                v.setGstin(null);
            }
        }
        if (body.containsKey("pan")) {
            String pan = trimUpper(str(body.get("pan")));
            if (pan != null) {
                validatePanOrThrow(pan);
                if (v.getGstin() != null && !v.getGstin().substring(2, 12).equals(pan)) {
                    throw new V2BadRequestException("PAN does not match digits 3-12 of GSTIN");
                }
            }
            v.setPan(pan);
        }
        if (body.containsKey("stateCode") && str(body.get("stateCode")) != null) {
            String sc = str(body.get("stateCode"));
            v.setStateCode(sc);
            v.setStateName(resolveStateName(sc));
        }
        if (body.containsKey("stateName") && str(body.get("stateName")) != null) {
            v.setStateName(str(body.get("stateName")));
        }

        if (body.containsKey("paymentTermsDays") && body.get("paymentTermsDays") != null) {
            int days = Integer.parseInt(String.valueOf(body.get("paymentTermsDays")).trim());
            if (days < 0 || days > 365) throw new V2BadRequestException("paymentTermsDays must be between 0 and 365");
            v.setPaymentTermsDays(days);
            if (!body.containsKey("paymentTermsLabel") || str(body.get("paymentTermsLabel")) == null) {
                v.setPaymentTermsLabel(days == 0 ? "Immediate" : "Net " + days);
            }
        }
        if (body.containsKey("paymentTermsLabel") && str(body.get("paymentTermsLabel")) != null) {
            v.setPaymentTermsLabel(str(body.get("paymentTermsLabel")));
        }

        if (body.containsKey("bankAccountHolder")) v.setBankAccountHolder(str(body.get("bankAccountHolder")));
        if (body.containsKey("bankName")) v.setBankName(str(body.get("bankName")));
        if (body.containsKey("bankIfsc")) {
            String ifsc = trimUpper(str(body.get("bankIfsc")));
            if (ifsc != null && !IFSC_PATTERN.matcher(ifsc).matches()) {
                throw new V2BadRequestException("Invalid Indian IFSC code (expected 11 chars, e.g. HDFC0001234)");
            }
            v.setBankIfsc(ifsc);
        }
        if (body.containsKey("bankAccountNumber") && str(body.get("bankAccountNumber")) != null) {
            String acct = str(body.get("bankAccountNumber")).replaceAll("\\s+", "");
            if (acct.length() < 6 || acct.length() > 30 || !acct.matches("^[A-Za-z0-9]+$")) {
                throw new V2BadRequestException("Bank account number must be 6-30 alphanumeric characters");
            }
            v.setBankAccountLast4(acct.substring(acct.length() - 4));
            v.setBankAccountNumberEnc(Base64.getEncoder().encodeToString(("ENCv2:" + acct).getBytes(StandardCharsets.UTF_8)));
        }

        if (body.containsKey("contactsJson")) v.setContactsJson(str(body.get("contactsJson")));
        if (body.containsKey("documentsJson")) v.setDocumentsJson(str(body.get("documentsJson")));
    }

    private Map<String, Object> toSummaryDto(AssetVendor v) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", v.getId());
        m.put("vendorId", v.getVendorId());
        m.put("vendorName", v.getVendorName());
        m.put("legalName", v.getLegalName() != null ? v.getLegalName() : v.getVendorName());
        m.put("gstin", v.getGstin());
        m.put("pan", v.getPan());
        m.put("stateCode", v.getStateCode());
        m.put("stateName", v.getStateName());
        m.put("contactPerson", v.getContactPerson());
        m.put("email", v.getEmail());
        m.put("phone", v.getPhone());
        m.put("paymentTermsDays", v.getPaymentTermsDays());
        m.put("paymentTermsLabel", v.getPaymentTermsLabel());
        m.put("bankAccountMasked", maskAccount(v.getBankAccountLast4()));
        m.put("bankName", v.getBankName());
        m.put("bankIfsc", v.getBankIfsc());
        m.put("status", v.getStatus());
        m.put("approvalStatus", v.getApprovalStatus() != null ? v.getApprovalStatus() : "APPROVED");
        m.put("approvedBy", v.getApprovedBy());
        m.put("approvedAt", v.getApprovedAt());
        m.put("rejectionReason", v.getRejectionReason());
        m.put("createdBy", v.getCreatedBy());
        return m;
    }

    private Map<String, Object> duplicateItem(AssetVendor v, String matchedOn) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("id", v.getId());
        item.put("vendorId", v.getVendorId());
        item.put("vendorName", v.getVendorName());
        item.put("gstin", v.getGstin());
        item.put("pan", v.getPan());
        item.put("matchedOn", matchedOn);
        return item;
    }

    private String maskAccount(String last4) {
        if (last4 == null || last4.isBlank()) return null;
        return "XXXX" + last4;
    }

    private String str(Object o) {
        if (o == null) return null;
        String s = String.valueOf(o).trim();
        return s.isEmpty() ? null : s;
    }

    private String trimUpper(String s) {
        return (s == null || s.isBlank()) ? null : s.trim().toUpperCase(Locale.ROOT);
    }
}
