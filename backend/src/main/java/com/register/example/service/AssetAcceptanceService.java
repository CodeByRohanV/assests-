package com.register.example.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.register.example.entity.AssetAcceptanceRecord;
import com.register.example.entity.AssetAcceptanceTermsTemplate;
import com.register.example.entity.AssetAllocation;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.Employee;
import com.register.example.repository.AssetAcceptanceRecordRepository;
import com.register.example.repository.AssetAcceptanceTermsTemplateRepository;
import com.register.example.repository.AssetAllocationRepository;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.repository.EmployeeRepository;
import com.register.example.util.EmployeeIdMatcher;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class AssetAcceptanceService {

    public static final String DEFAULT_TENANT = "DEFAULT";

    private final AssetAcceptanceTermsTemplateRepository templateRepository;
    private final AssetAcceptanceRecordRepository recordRepository;
    private final AssetAllocationRepository allocationRepository;
    private final AssetMasterRepository assetMasterRepository;
    private final EmployeeRepository employeeRepository;
    private final TeamSecurityHelper teamSecurityHelper;
    private final ObjectMapper objectMapper;

    public AssetAcceptanceService(AssetAcceptanceTermsTemplateRepository templateRepository,
                                  AssetAcceptanceRecordRepository recordRepository,
                                  AssetAllocationRepository allocationRepository,
                                  AssetMasterRepository assetMasterRepository,
                                  EmployeeRepository employeeRepository,
                                  TeamSecurityHelper teamSecurityHelper,
                                  ObjectMapper objectMapper) {
        this.templateRepository = templateRepository;
        this.recordRepository = recordRepository;
        this.allocationRepository = allocationRepository;
        this.assetMasterRepository = assetMasterRepository;
        this.employeeRepository = employeeRepository;
        this.teamSecurityHelper = teamSecurityHelper;
        this.objectMapper = objectMapper;
    }

    public record AuthoritativeEmployeeName(String fullName, String source) {}

    public AssetAcceptanceTermsTemplate resolveActiveTemplate(String tenantId) {
        if (tenantId != null && !tenantId.isBlank()) {
            Optional<AssetAcceptanceTermsTemplate> tenantTpl =
                    templateRepository.findFirstByTenantIdIgnoreCaseAndIsActiveTrueOrderByVersionDesc(tenantId.trim());
            if (tenantTpl.isPresent()) {
                return tenantTpl.get();
            }
        }
        return templateRepository.findFirstByTenantIdIgnoreCaseAndIsActiveTrueOrderByVersionDesc(DEFAULT_TENANT)
                .orElseThrow(() -> new IllegalStateException(
                        "No active asset acceptance terms template found for tenant or DEFAULT"));
    }

    public AssetAllocation resolveCallerActiveAllocation(Long assetId, String callerId, String tenantId) {
        AssetMaster asset = assetMasterRepository.findById(assetId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Asset not found"));

        List<AssetAllocation> activeAllocations = allocationRepository.findByAssetAndActiveTrue(asset);
        if (activeAllocations == null || activeAllocations.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No active allocation found for this asset");
        }

        List<AssetAllocation> sameTenantAllocations = new ArrayList<>();
        for (AssetAllocation a : activeAllocations) {
            if (teamSecurityHelper.isSameTenant(a.getTenantId(), tenantId)) {
                sameTenantAllocations.add(a);
            }
        }

        if (sameTenantAllocations.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Access denied: allocation does not belong to your organization");
        }

        for (AssetAllocation a : sameTenantAllocations) {
            String rawEmpId = a.getRawEmployeeId();
            if (EmployeeIdMatcher.matches(rawEmpId, callerId, tenantId)) {
                return a;
            }
        }

        throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "Access denied: only the assigned employee may access or acknowledge this asset");
    }

    public AuthoritativeEmployeeName resolveAuthoritativeName(String rawAllocationEmployeeId,
                                                              String callerId,
                                                              String tenantId,
                                                              HttpServletRequest request) {
        // 1. Linked / same-tenant Employee in scaloz_assets.employee_portal (safe lookup, never throws if missing)
        Employee emp = findEmployeeSafely(rawAllocationEmployeeId, callerId, tenantId);
        if (emp != null) {
            String fn = emp.getFirstName() != null ? emp.getFirstName().trim() : "";
            String ln = emp.getLastName() != null ? emp.getLastName().trim() : "";
            String full = (fn + " " + ln).trim();
            if (!full.isEmpty()) {
                return new AuthoritativeEmployeeName(full, "EMPLOYEE_PORTAL");
            }
        }

        // 2. Verified JWT name claims (set only by JwtAuthenticationFilter after token signature validation)
        if (request != null) {
            Object jwtNameAttr = request.getAttribute("X-JWT-Employee-Name");
            if (jwtNameAttr != null) {
                String jwtName = normalizeWhitespace(jwtNameAttr.toString());
                if (!jwtName.isEmpty()) {
                    return new AuthoritativeEmployeeName(jwtName, "JWT_CLAIMS");
                }
            }
        }

        // 3. No authoritative name available
        return new AuthoritativeEmployeeName(null, "UNVERIFIED");
    }

    private Employee findEmployeeSafely(String rawAllocationEmployeeId, String callerId, String tenantId) {
        if (tenantId == null || tenantId.isBlank()) {
            return null;
        }
        try {
            if (rawAllocationEmployeeId != null && !rawAllocationEmployeeId.isBlank()) {
                Optional<Employee> direct = employeeRepository.findByTenantIdAndEmployeeId(
                        tenantId, rawAllocationEmployeeId.trim());
                if (direct.isPresent()) {
                    return direct.get();
                }
            }
            if (callerId != null && !callerId.isBlank()) {
                Optional<Employee> callerDirect = employeeRepository.findByTenantIdAndEmployeeId(
                        tenantId, callerId.trim());
                if (callerDirect.isPresent()) {
                    return callerDirect.get();
                }
            }
            List<Employee> tenantEmployees = employeeRepository.findByTenantId(tenantId);
            if (tenantEmployees != null) {
                for (Employee candidate : tenantEmployees) {
                    if (candidate == null || candidate.getEmployeeId() == null) continue;
                    if (EmployeeIdMatcher.matches(candidate.getEmployeeId(), rawAllocationEmployeeId, tenantId)
                            || EmployeeIdMatcher.matches(candidate.getEmployeeId(), callerId, tenantId)) {
                        return candidate;
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    public static String normalizeWhitespace(String input) {
        if (input == null) return "";
        return input.trim().replaceAll("\\s+", " ");
    }

    public Map<String, Object> parseTermsJson(AssetAcceptanceTermsTemplate tpl) {
        try {
            Map<String, Object> parsed = objectMapper.readValue(
                    tpl.getTermsJson(), new TypeReference<Map<String, Object>>() {});
            String companyName = tpl.getCompanyLegalName() != null ? tpl.getCompanyLegalName() : "Company";
            Object closingObj = parsed.get("closing");
            if (closingObj != null) {
                parsed.put("closing", closingObj.toString().replace("{{COMPANY_LEGAL_NAME}}", companyName));
            }
            return parsed;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to parse acceptance terms template", e);
        }
    }

    public String renderTermsSnapshot(AssetAcceptanceTermsTemplate tpl) {
        Map<String, Object> parsed = parseTermsJson(tpl);
        StringBuilder sb = new StringBuilder();
        sb.append(tpl.getTitle()).append("\n\n");
        if (parsed.get("intro") != null) {
            sb.append(parsed.get("intro")).append("\n\n");
        }
        Object termsObj = parsed.get("terms");
        if (termsObj instanceof List<?> list) {
            for (int i = 0; i < list.size(); i++) {
                sb.append(i + 1).append(". ").append(list.get(i)).append("\n");
            }
            sb.append("\n");
        }
        if (parsed.get("closing") != null) {
            sb.append(parsed.get("closing"));
        }
        return sb.toString().trim();
    }

    public Map<String, Object> buildSanitizedAssetDetails(AssetAllocation allocation, String tenantId) {
        AssetMaster asset = allocation.getAsset();
        Map<String, Object> details = new LinkedHashMap<>();

        Map<String, String> dv = asset != null ? asset.getDynamicValues() : null;
        String assetName = null;
        if (dv != null) {
            for (String k : new String[]{"Asset Model Name", "Asset Model", "Model Name", "Model", "Asset Name", "Item Name"}) {
                String v = dv.get(k);
                if (v != null && !v.isBlank()) {
                    assetName = v.trim();
                    break;
                }
            }
        }
        if ((assetName == null || assetName.isBlank()) && asset != null) {
            if (asset.getNotes() != null && !asset.getNotes().isBlank()) {
                assetName = asset.getNotes().trim();
            } else if (asset.getSubCategory() != null) {
                assetName = asset.getSubCategory().getName();
            } else if (asset.getCategory() != null) {
                assetName = asset.getCategory().getName();
            }
        }

        String categoryName = null;
        if (asset != null) {
            if (asset.getCategory() != null && asset.getCategory().getName() != null) {
                categoryName = asset.getCategory().getName();
            } else if (asset.getSubCategory() != null && asset.getSubCategory().getName() != null) {
                categoryName = asset.getSubCategory().getName();
            } else if (dv != null) {
                categoryName = dv.get("Asset Category");
                if (categoryName == null || categoryName.isBlank()) {
                    categoryName = dv.get("Category");
                }
            }
        }

        String configuration = null;
        if (asset != null && asset.getTechnicalSpecs() != null && !asset.getTechnicalSpecs().isEmpty()) {
            Map<String, Object> sanitizedSpecs = teamSecurityHelper.sanitizeTechnicalSpecs(asset.getTechnicalSpecs());
            if (sanitizedSpecs != null && !sanitizedSpecs.isEmpty()) {
                details.put("technicalSpecs", sanitizedSpecs);
            }
        }
        if (dv != null) {
            for (String k : new String[]{"Configurations", "Configuration", "Config"}) {
                if (dv.get(k) != null && !dv.get(k).isBlank()) {
                    configuration = dv.get(k).trim();
                    break;
                }
            }
        }

        List<String> accessories = null;
        if (allocation.getAccessoriesIssued() != null && !allocation.getAccessoriesIssued().isBlank()) {
            List<String> list = Arrays.stream(allocation.getAccessoriesIssued().split(","))
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .toList();
            if (!list.isEmpty()) {
                accessories = list;
            }
        }

        String assignedBy = null;
        if (allocation.getApprovedBy() != null && !allocation.getApprovedBy().isBlank()) {
            String rawApprover = allocation.getApprovedBy().trim();
            if ("ADMIN".equalsIgnoreCase(rawApprover)) {
                assignedBy = "Admin";
            } else {
                Employee approver = findEmployeeSafely(rawApprover, null, tenantId);
                if (approver != null) {
                    String fn = approver.getFirstName() != null ? approver.getFirstName().trim() : "";
                    String ln = approver.getLastName() != null ? approver.getLastName().trim() : "";
                    String full = (fn + " " + ln).trim();
                    assignedBy = full.isEmpty() ? rawApprover : full;
                } else {
                    assignedBy = rawApprover;
                }
            }
        }

        details.put("assetId", asset != null ? asset.getId() : null);
        details.put("allocationId", allocation.getId());
        details.put("allocationCode", allocation.getAllocationId());
        details.put("assetName", assetName);
        details.put("categoryName", categoryName);
        details.put("assetTag", asset != null ? asset.getAssetTag() : null);
        details.put("serialNumber", asset != null ? asset.getSerialNumber() : null);
        details.put("configuration", configuration);
        details.put("accessoriesIssued", accessories);
        details.put("assignedDate", allocation.getAllocationDate() != null ? allocation.getAllocationDate().toString() : null);
        details.put("assignedBy", assignedBy);

        teamSecurityHelper.stripFinancialKeysInPlace(details);
        return details;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getAcceptancePreview(Long assetId, HttpServletRequest request) {
        String callerId = requireCallerId();
        String tenantId = requireVerifiedTenantId(request);

        AssetAllocation allocation = resolveCallerActiveAllocation(assetId, callerId, tenantId);
        AssetAcceptanceTermsTemplate tpl = resolveActiveTemplate(tenantId);
        Map<String, Object> parsedTerms = parseTermsJson(tpl);
        Map<String, Object> assetDetails = buildSanitizedAssetDetails(allocation, tenantId);

        Map<String, Object> preview = new LinkedHashMap<>();
        preview.put("templateId", tpl.getId());
        preview.put("version", tpl.getVersion());
        preview.put("title", tpl.getTitle());
        preview.put("intro", parsedTerms.get("intro"));
        preview.put("terms", parsedTerms.get("terms"));
        preview.put("closing", parsedTerms.get("closing"));
        preview.put("companyLegalName", tpl.getCompanyLegalName());
        preview.put("companyAddress", tpl.getCompanyAddress());
        preview.put("companyEmail", tpl.getCompanyEmail());
        preview.put("logoUrl", resolveBrowserLogoUrl(tpl.getLogoUrl()));
        preview.put("asset", assetDetails);

        teamSecurityHelper.stripFinancialKeysInPlace(preview);
        return preview;
    }

    @Transactional(readOnly = true)
    public AssetAcceptanceRecord getAcceptanceRecordForAsset(Long assetId, HttpServletRequest request) {
        String callerId = requireCallerId();
        String tenantId = requireVerifiedTenantId(request);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Employee callerEmp = findEmployeeSafely(null, callerId, tenantId);
        boolean isAdminOrHr = isExactAdminOrHr(callerEmp, auth);

        AssetMaster asset = assetMasterRepository.findById(assetId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Asset not found"));

        List<AssetAllocation> activeAllocations = allocationRepository.findByAssetAndActiveTrue(asset);
        if (activeAllocations == null || activeAllocations.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No active allocation found for this asset");
        }

        List<AssetAllocation> sameTenant = activeAllocations.stream()
                .filter(a -> teamSecurityHelper.isSameTenant(a.getTenantId(), tenantId))
                .toList();
        if (sameTenant.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Access denied: allocation does not belong to your organization");
        }

        AssetAllocation target = null;
        for (AssetAllocation a : sameTenant) {
            if (EmployeeIdMatcher.matches(a.getRawEmployeeId(), callerId, tenantId)) {
                target = a;
                break;
            }
        }
        if (target == null) {
            if (!isAdminOrHr) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Access denied: only the assignee or same-tenant Admin/HR may view this record");
            }
            target = sameTenant.get(0);
        }

        return recordRepository.findByAllocationId(target.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "No acceptance record found for this allocation"));
    }

    public record PdfRecordContext(AssetAcceptanceRecord record, AssetAcceptanceTermsTemplate template) {}

    @Transactional(readOnly = true)
    public PdfRecordContext getAcceptanceRecordAndTemplateForPdf(Long assetId, HttpServletRequest request) {
        AssetAcceptanceRecord record = getAcceptanceRecordForAsset(assetId, request);
        AssetAcceptanceTermsTemplate template = templateRepository.findById(record.getTemplateId()).orElse(null);
        return new PdfRecordContext(record, template);
    }

    public byte[] loadLogoBytes(String logoUrl) {
        if (logoUrl == null || logoUrl.isBlank()) {
            return null;
        }
        String trimmed = logoUrl.trim();
        if (trimmed.startsWith("/logos/") || trimmed.startsWith("classpath:")) {
            String cpPath = trimmed.startsWith("classpath:")
                    ? trimmed.substring("classpath:".length()).replaceFirst("^/+", "")
                    : "static" + trimmed;
            try {
                org.springframework.core.io.ClassPathResource res = new org.springframework.core.io.ClassPathResource(cpPath);
                if (res.exists()) {
                    try (java.io.InputStream is = res.getInputStream()) {
                        return is.readAllBytes();
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return null;
    }

    private String resolveBrowserLogoUrl(String logoUrl) {
        if (logoUrl == null || logoUrl.isBlank()) {
            return null;
        }
        String trimmed = logoUrl.trim();
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:")) {
            return trimmed;
        }
        byte[] bytes = loadLogoBytes(trimmed);
        if (bytes != null && bytes.length > 0) {
            String mime = trimmed.toLowerCase().endsWith(".jpg") || trimmed.toLowerCase().endsWith(".jpeg")
                    ? "image/jpeg"
                    : "image/png";
            return "data:" + mime + ";base64," + java.util.Base64.getEncoder().encodeToString(bytes);
        }
        return null;
    }

    @Transactional(readOnly = true)
    public Page<AssetAcceptanceRecord> listAcceptanceRecordsForAdmin(int page, int size, HttpServletRequest request) {
        String callerId = requireCallerId();
        String tenantId = requireVerifiedTenantId(request);

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        Employee callerEmp = findEmployeeSafely(null, callerId, tenantId);
        if (!isExactAdminOrHr(callerEmp, auth)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Access denied: Admin or HR role required");
        }

        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        return recordRepository.findByTenantIdIgnoreCaseOrderByAcceptedAtDesc(tenantId, pageable);
    }

    public AssetAcceptanceRecord createAndPersistRecord(AssetAllocation allocation,
                                                      String callerId,
                                                      String tenantId,
                                                      Boolean accepted,
                                                      Integer termsVersion,
                                                      HttpServletRequest request) {
        if (!Boolean.TRUE.equals(accepted)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Acceptance checkbox must be ticked");
        }

        AssetAcceptanceTermsTemplate tpl;
        try {
            tpl = resolveActiveTemplate(tenantId);
        } catch (IllegalStateException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }

        if (termsVersion == null || !termsVersion.equals(tpl.getVersion())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Terms version mismatch. Expected active version " + tpl.getVersion());
        }

        AuthoritativeEmployeeName authName = resolveAuthoritativeName(
                allocation.getRawEmployeeId(), callerId, tenantId, request);

        String resolvedFullName = authName.fullName() != null ? normalizeWhitespace(authName.fullName()) : null;
        if (resolvedFullName != null && resolvedFullName.isEmpty()) {
            resolvedFullName = null;
        }
        boolean nameVerified = resolvedFullName != null;

        Map<String, Object> assetSnapshot = buildSanitizedAssetDetails(allocation, tenantId);
        String assetSnapshotJson;
        try {
            assetSnapshotJson = objectMapper.writeValueAsString(assetSnapshot);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to serialize asset snapshot", e);
        }

        AssetAcceptanceRecord record = new AssetAcceptanceRecord();
        record.setTenantId(tenantId);
        record.setAllocationId(allocation.getId());
        record.setAssetId(allocation.getAsset().getId());
        record.setEmployeeId(allocation.getRawEmployeeId());
        record.setEmployeeName(resolvedFullName);
        record.setTemplateId(tpl.getId());
        record.setTermsVersion(tpl.getVersion());
        record.setTermsTextSnapshot(renderTermsSnapshot(tpl));
        record.setCompanyLegalNameSnapshot(tpl.getCompanyLegalName());
        record.setAssetSnapshotJson(assetSnapshotJson);
        record.setAcceptanceMethod("CHECKBOX");
        record.setTypedSignature(resolvedFullName != null ? resolvedFullName : "ELECTRONIC ACCEPTANCE");
        record.setSignatureNameVerified(nameVerified);
        record.setAcceptedCheckbox(true);
        record.setAcceptedAt(LocalDateTime.now());
        record.setIpAddress(extractClientIp(request));
        record.setUserAgent(extractUserAgent(request));

        return recordRepository.saveAndFlush(record);
    }

    private String requireCallerId() {
        String callerId = teamSecurityHelper.getAuthenticatedEmployeeId();
        if (callerId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unauthorized");
        }
        return callerId;
    }

    private String requireVerifiedTenantId(HttpServletRequest request) {
        String tenantId = teamSecurityHelper.getVerifiedTenantId(request);
        if (tenantId == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tenant context is required");
        }
        return tenantId;
    }

    private boolean isExactAdminOrHr(Employee emp, Authentication auth) {
        if (emp != null && emp.getRole() != null) {
            String role = emp.getRole().trim().toUpperCase();
            if ("ADMIN".equals(role) || "HR".equals(role) || "SUB_ADMIN".equals(role)
                    || "HR_ADMIN".equals(role) || "IT_ADMIN".equals(role) || "SUPER_ADMIN".equals(role)) {
                return true;
            }
        }
        if (auth != null && auth.getAuthorities() != null) {
            return auth.getAuthorities().stream().anyMatch(a -> {
                String s = a.getAuthority().trim().toUpperCase();
                return "ROLE_ADMIN".equals(s) || "ROLE_HR".equals(s) || "ROLE_SUB_ADMIN".equals(s)
                        || "ROLE_HR_ADMIN".equals(s) || "ROLE_IT_ADMIN".equals(s) || "ROLE_SUPER_ADMIN".equals(s);
            });
        }
        return false;
    }

    private String extractClientIp(HttpServletRequest request) {
        if (request == null) return null;
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            String first = xff.split(",")[0].trim();
            if (!first.isEmpty()) {
                return first.length() > 100 ? first.substring(0, 100) : first;
            }
        }
        String remote = request.getRemoteAddr();
        if (remote == null) return null;
        return remote.length() > 100 ? remote.substring(0, 100) : remote;
    }

    private String extractUserAgent(HttpServletRequest request) {
        if (request == null) return null;
        String ua = request.getHeader("User-Agent");
        if (ua == null || ua.isBlank()) return null;
        return ua.length() > 500 ? ua.substring(0, 500) : ua;
    }
}
