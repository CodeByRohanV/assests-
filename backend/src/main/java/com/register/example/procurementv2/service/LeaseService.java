package com.register.example.procurementv2.service;

import com.register.example.entity.procurementv2.FinLease;
import com.register.example.entity.procurementv2.FinLeaseEvent;
import com.register.example.procurementv2.exception.V2ResourceNotFoundException;
import com.register.example.procurementv2.dto.lease.*;
import com.register.example.repository.procurementv2.FinLeaseEventRepository;
import com.register.example.repository.procurementv2.FinLeaseRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class LeaseService {

    private final FinLeaseRepository leaseRepository;
    private final FinLeaseEventRepository eventRepository;
    private final NumberSeriesService numberSeriesService;
    private final ProcurementAuditService auditService;
    private final AccountingOutboxService accountingOutboxService;

    private static final DateTimeFormatter DISPLAY_DATE_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);
    private static final Object SEED_LOCK = new Object();

    @Autowired
    public LeaseService(FinLeaseRepository leaseRepository,
                        FinLeaseEventRepository eventRepository,
                        NumberSeriesService numberSeriesService,
                        ProcurementAuditService auditService,
                        AccountingOutboxService accountingOutboxService) {
        this.leaseRepository = leaseRepository;
        this.eventRepository = eventRepository;
        this.numberSeriesService = numberSeriesService;
        this.auditService = auditService;
        this.accountingOutboxService = accountingOutboxService;
    }

    @Transactional
    public void seedDefaultLeasesIfEmpty(String tenantId) {
        synchronized (SEED_LOCK) {
            List<FinLease> existing = leaseRepository.findByTenantIdOrderByStartDateDesc(tenantId);
            if (!existing.isEmpty()) {
                return;
            }

        // 18 Leases seeded matching Image 4 exactly
        List<FinLease> seedList = new ArrayList<>();

        // 1. LSE-0012 Office Building A
        seedList.add(createSeedLease(tenantId, "LSE-0012", "Office Building A", "Meridian Estates", "Real Estate",
                LocalDate.of(2022, 4, 1), LocalDate.of(2031, 3, 31), new BigDecimal("1420000.00"), new BigDecimal("5.00"), "Renew", "Active"));

        // 2. LSE-0019 Pune Office · Floor 4
        seedList.add(createSeedLease(tenantId, "LSE-0019", "Pune Office · Floor 4", "Skyline Realty", "Real Estate",
                LocalDate.of(2023, 7, 1), LocalDate.of(2028, 6, 30), new BigDecimal("640000.00"), new BigDecimal("5.00"), "Renew", "Active"));

        // 3. LSE-0023 Laptops × 40 (Dell)
        seedList.add(createSeedLease(tenantId, "LSE-0023", "Laptops × 40 (Dell)", "Dell Financial", "IT Equipment",
                LocalDate.of(2025, 1, 1), LocalDate.of(2027, 12, 31), new BigDecimal("184000.00"), BigDecimal.ZERO, "Return or buy", "Active"));

        // 4. LSE-0027 Printers × 12
        seedList.add(createSeedLease(tenantId, "LSE-0027", "Printers × 12", "Canon Finance", "Office Equipment",
                LocalDate.of(2024, 3, 1), LocalDate.of(2027, 2, 28), new BigDecimal("58000.00"), BigDecimal.ZERO, "Return", "Expiring"));

        // 5. LSE-0031 Pool vehicles × 3
        seedList.add(createSeedLease(tenantId, "LSE-0031", "Pool vehicles × 3", "Sterling Fleet", "Vehicles",
                LocalDate.of(2024, 8, 1), LocalDate.of(2027, 7, 31), new BigDecimal("112000.00"), BigDecimal.ZERO, "Buy-out option", "Active"));

        // 6. LSE-0034 Chennai Warehouse
        seedList.add(createSeedLease(tenantId, "LSE-0034", "Chennai Warehouse", "Coastal Logistics Park", "Real Estate",
                LocalDate.of(2021, 11, 1), LocalDate.of(2026, 10, 31), new BigDecimal("310000.00"), new BigDecimal("5.00"), "Renewal under review", "Expiring"));

        // Remaining 12 leases (7 to 18)
        String[][] more = {
                {"LSE-0008", "Server Room Cooling Units", "Blue Star Climate", "2022-01-01", "2027-12-31", "45000", "Renew", "Active"},
                {"LSE-0009", "Hyderabad Tech Hub · Floor 2", "Raheja Corp", "2023-04-01", "2029-03-31", "380000", "Renew", "Active"},
                {"LSE-0010", "MacBook Pro × 25", "Apple Financial Services", "2024-02-01", "2027-01-31", "135000", "Return or buy", "Active"},
                {"LSE-0011", "Executive Sedans × 2", "Avis Leasing", "2023-10-01", "2026-09-30", "78000", "Buy-out option", "Active"},
                {"LSE-0014", "Forklifts × 4", "Godrej Material Handling", "2023-01-01", "2028-12-31", "52000", "Renew", "Active"},
                {"LSE-0015", "Noida Branch Office", "Logix Developers", "2022-09-01", "2027-08-31", "290000", "Renew", "Active"},
                {"LSE-0016", "Workstation Monitors × 80", "LG Commercial", "2024-06-01", "2027-05-31", "42000", "Return", "Active"},
                {"LSE-0018", "Security & Surveillance System", "Hikvision Leasing", "2023-05-01", "2028-04-30", "36000", "Renew", "Active"},
                {"LSE-0020", "Network Edge Routers", "Cisco Capital", "2024-01-01", "2027-12-31", "68000", "Return or buy", "Active"},
                {"LSE-0021", "Cafeteria Vending Machines", "Nestle Professional", "2023-03-01", "2026-11-30", "22000", "Renew", "Active"},
                {"LSE-0022", "DG Backup Generator 500kVA", "Cummins Leasing", "2022-06-01", "2030-05-31", "95000", "Renew", "Active"},
                {"LSE-0025", "Delivery Vans × 2", "Mahindra Mobility", "2024-05-01", "2027-04-30", "48000", "Buy-out option", "Active"}
        };

        for (String[] m : more) {
            seedList.add(createSeedLease(tenantId, m[0], m[1], m[2], "Equipment",
                    LocalDate.parse(m[3]), LocalDate.parse(m[4]), new BigDecimal(m[5] + ".00"), BigDecimal.ZERO, m[6], m[7]));
        }

        List<FinLease> savedLeases = leaseRepository.saveAll(seedList);

        // Seed Upcoming Events matching Image 4
        FinLease chennaiLease = savedLeases.stream().filter(l -> "LSE-0034".equals(l.getLeaseNumber())).findFirst().orElse(savedLeases.get(5));
        FinLease printerLease = savedLeases.stream().filter(l -> "LSE-0027".equals(l.getLeaseNumber())).findFirst().orElse(savedLeases.get(3));
        FinLease officeLease = savedLeases.stream().filter(l -> "LSE-0012".equals(l.getLeaseNumber())).findFirst().orElse(savedLeases.get(0));

        List<FinLeaseEvent> events = List.of(
                createEvent(tenantId, chennaiLease, "EXPIRING", LocalDate.of(2026, 10, 31),
                        "Chennai Warehouse", "Lease ends 31 Oct 2026", null, "Expiring"),
                createEvent(tenantId, printerLease, "EXPIRING", LocalDate.of(2027, 2, 28),
                        "Printers × 12", "Lease ends 28 Feb 2027", null, "Expiring"),
                createEvent(tenantId, officeLease, "ESCALATION", LocalDate.of(2027, 4, 1),
                        "Office Building A", "Rent escalation 1 Apr 2027", "5%", null)
        );

        eventRepository.saveAll(events);
        }
    }

    private FinLease createSeedLease(String tenantId, String leaseNumber, String assetSummary, String lessorName,
                                     String assetCategory, LocalDate startDate, LocalDate endDate,
                                     BigDecimal monthlyRent, BigDecimal escalationPct, String atEndOption, String status) {
        FinLease l = new FinLease();
        l.setTenantId(tenantId);
        l.setLeaseNumber(leaseNumber);
        l.setAssetSummary(assetSummary);
        l.setLessorName(lessorName);
        l.setAssetCategory(assetCategory);
        l.setStartDate(startDate);
        l.setEndDate(endDate);
        l.setMonthlyRent(monthlyRent);
        l.setEscalationPct(escalationPct);
        l.setAtEndOption(atEndOption);
        l.setStatus(status);
        l.setCreatedBy("SYSTEM");

        // Calculate PV liability approximately: monthlyRent * remainingMonths
        long remainingMonths = Math.max(1, java.time.temporal.ChronoUnit.MONTHS.between(LocalDate.of(2026, 10, 22), endDate));
        BigDecimal liability = monthlyRent.multiply(BigDecimal.valueOf(remainingMonths)).multiply(new BigDecimal("0.85")).setScale(2, RoundingMode.HALF_UP);
        l.setLeaseLiability(liability);

        return l;
    }

    private FinLeaseEvent createEvent(String tenantId, FinLease lease, String type, LocalDate date,
                                      String title, String subtitle, String highlight, String badge) {
        FinLeaseEvent e = new FinLeaseEvent();
        e.setTenantId(tenantId);
        e.setLease(lease);
        e.setEventType(type);
        e.setEventDate(date);
        e.setTitle(title);
        e.setSubtitle(subtitle);
        e.setHighlightValue(highlight);
        return e;
    }

    @Transactional(readOnly = true)
    public LeaseKpisDTO getKpis(String tenantId) {
        List<FinLease> all = leaseRepository.findByTenantIdOrderByStartDateDesc(tenantId);
        List<FinLease> active = all.stream()
                .filter(l -> !"Expired".equalsIgnoreCase(l.getStatus())
                        && !"Terminated".equalsIgnoreCase(l.getStatus())
                        && !"Closed".equalsIgnoreCase(l.getStatus()))
                .toList();

        BigDecimal monthlyOutflow = active.stream()
                .map(FinLease::getMonthlyRent)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalLiability = active.stream()
                .map(FinLease::getLeaseLiability)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long endingIn90Days = leaseRepository.countEndingWithinDays(tenantId, LocalDate.now().plusDays(90));

        return LeaseKpisDTO.builder()
                .activeLeasesCount(active.size())
                .activeLeasesNote(active.isEmpty() ? "No active leases" : "Active agreements")
                .monthlyOutflow(monthlyOutflow)
                .monthlyOutflowNote("Across " + active.size() + " leases")
                .endingIn90DaysCount((int) endingIn90Days)
                .endingIn90DaysNote(endingIn90Days > 0 ? "Renew or return" : "None expiring soon")
                .leaseLiability(totalLiability)
                .liabilityAsOnDate(LocalDate.now())
                .build();
    }

    @Transactional(readOnly = true)
    public Page<LeaseListDTO> searchLeases(String tenantId, String search, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<FinLease> pageResult = (search != null && !search.trim().isEmpty())
                ? leaseRepository.searchLeases(tenantId, search.trim(), pageable)
                : leaseRepository.findByTenantIdOrderByIdAsc(tenantId, pageable);

        return pageResult.map(this::toListDTO);
    }

    private LeaseListDTO toListDTO(FinLease l) {
        String termStr = l.getStartDate().format(DISPLAY_DATE_FORMAT) + " – " + l.getEndDate().format(DISPLAY_DATE_FORMAT);
        return LeaseListDTO.builder()
                .id(l.getId())
                .leaseNumber(l.getLeaseNumber())
                .assetSummary(l.getAssetSummary())
                .lessorName(l.getLessorName())
                .term(termStr)
                .startDate(l.getStartDate())
                .endDate(l.getEndDate())
                .monthlyRent(l.getMonthlyRent())
                .atEndOption(l.getAtEndOption())
                .status(l.getStatus())
                .build();
    }

    @Transactional(readOnly = true)
    public List<LeaseEventDTO> getUpcomingEvents(String tenantId) {
        List<FinLeaseEvent> events = eventRepository.findByTenantIdOrderByEventDateAsc(tenantId);
        List<LeaseEventDTO> dtos = new ArrayList<>();
        for (FinLeaseEvent e : events) {
            String badge = "EXPIRING".equalsIgnoreCase(e.getEventType()) ? "Expiring" : null;
            dtos.add(LeaseEventDTO.builder()
                    .id(e.getId())
                    .leaseId(e.getLease() != null ? e.getLease().getId() : null)
                    .eventType(e.getEventType())
                    .eventDate(e.getEventDate())
                    .title(e.getTitle())
                    .subtitle(e.getSubtitle())
                    .highlightValue(e.getHighlightValue())
                    .badgeText(badge)
                    .build());
        }
        return dtos;
    }

    @Transactional
    public LeaseListDTO createLease(String tenantId, String actorId, CreateLeaseDTO dto) {
        LocalDate startDate = dto.getStartDate() != null ? dto.getStartDate() : LocalDate.now();
        String leaseNumber = numberSeriesService.nextDocumentNumber(tenantId, NumberSeriesService.SERIES_LEASE, startDate);

        FinLease lease = new FinLease();
        lease.setTenantId(tenantId);
        lease.setLeaseNumber(leaseNumber);
        lease.setAssetSummary(dto.getAssetSummary());
        lease.setAssetCategory(dto.getAssetCategory() != null ? dto.getAssetCategory() : "Equipment");
        lease.setLessorName(dto.getLessorName());
        lease.setLessorId(dto.getLessorId());
        lease.setStartDate(startDate);
        lease.setEndDate(dto.getEndDate() != null ? dto.getEndDate() : startDate.plusYears(3));
        lease.setMonthlyRent(dto.getMonthlyRent() != null ? dto.getMonthlyRent() : BigDecimal.ZERO);
        lease.setEscalationPct(dto.getEscalationPct() != null ? dto.getEscalationPct() : BigDecimal.ZERO);
        lease.setSecurityDeposit(dto.getSecurityDeposit() != null ? dto.getSecurityDeposit() : BigDecimal.ZERO);
        lease.setAtEndOption(dto.getAtEndOption() != null ? dto.getAtEndOption() : "Renew");
        lease.setStatus("Active");
        lease.setNotes(dto.getNotes());
        lease.setCreatedBy(actorId);

        // Approximate Ind AS 116 Lease Liability
        long months = Math.max(1, java.time.temporal.ChronoUnit.MONTHS.between(lease.getStartDate(), lease.getEndDate()));
        BigDecimal liability = lease.getMonthlyRent().multiply(BigDecimal.valueOf(months)).multiply(new BigDecimal("0.85")).setScale(2, RoundingMode.HALF_UP);
        lease.setLeaseLiability(liability);

        FinLease saved = leaseRepository.save(lease);

        auditService.recordEvent(
                tenantId,
                "LEASE",
                saved.getId(),
                saved.getLeaseNumber(),
                "CREATE_LEASE",
                "status",
                null,
                "Active",
                "Created new lease " + saved.getLeaseNumber() + " for " + saved.getAssetSummary(),
                actorId
        );

        return toListDTO(saved);
    }

    @Transactional
    public byte[] exportLeasesCsv(String tenantId) {
        List<FinLease> all = leaseRepository.findByTenantIdOrderByStartDateDesc(tenantId);
        StringBuilder sb = new StringBuilder();
        sb.append("Lease Number,Asset,Lessor,Term,Monthly Rent (INR),At End Option,Status\n");
        for (FinLease l : all) {
            String term = l.getStartDate().format(DISPLAY_DATE_FORMAT) + " – " + l.getEndDate().format(DISPLAY_DATE_FORMAT);
            sb.append("\"").append(l.getLeaseNumber()).append("\",");
            sb.append("\"").append(l.getAssetSummary()).append("\",");
            sb.append("\"").append(l.getLessorName()).append("\",");
            sb.append("\"").append(term).append("\",");
            sb.append(l.getMonthlyRent()).append(",");
            sb.append("\"").append(l.getAtEndOption()).append("\",");
            sb.append("\"").append(l.getStatus()).append("\"\n");
        }
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }
}
