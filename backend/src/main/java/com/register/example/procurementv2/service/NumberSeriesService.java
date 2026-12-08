package com.register.example.procurementv2.service;

import com.register.example.entity.procurementv2.FinNumberSeries;
import com.register.example.entity.procurementv2.FinProcurementSettings;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.repository.AssetVendorRepository;
import com.register.example.repository.procurementv2.FinNumberSeriesRepository;
import com.register.example.repository.procurementv2.FinProcurementSettingsRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

@Service
public class NumberSeriesService {

    public static final String SERIES_PO = "PO";
    public static final String SERIES_DISPOSAL = "DISPOSAL";
    public static final String SERIES_LEASE = "LEASE";
    public static final String SERIES_SUPPLIER = "SUPPLIER";
    public static final String SERIES_ASSET_ID = "ASSET_ID";
    public static final String SERIES_RECEIPT = "GRN";
    public static final String SERIES_INVOICE = "INV";

    private final FinNumberSeriesRepository numberSeriesRepository;
    private final FinProcurementSettingsRepository settingsRepository;
    private final AssetVendorRepository vendorRepository;
    private final ConcurrentHashMap<String, ReentrantLock> localLocks = new ConcurrentHashMap<>();
    private final TransactionTemplate requiresNewTx;

    @Autowired
    public NumberSeriesService(FinNumberSeriesRepository numberSeriesRepository,
                               FinProcurementSettingsRepository settingsRepository,
                               AssetVendorRepository vendorRepository,
                               @Autowired(required = false) PlatformTransactionManager transactionManager) {
        this.numberSeriesRepository = numberSeriesRepository;
        this.settingsRepository = settingsRepository;
        this.vendorRepository = vendorRepository;
        if (transactionManager != null) {
            TransactionTemplate tpl = new TransactionTemplate(transactionManager);
            tpl.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            this.requiresNewTx = tpl;
        } else {
            this.requiresNewTx = null;
        }
    }

    public static String resolveFinancialYear(LocalDate date) {
        LocalDate d = date != null ? date : LocalDate.now();
        int startYear = d.getMonthValue() >= 4 ? d.getYear() : d.getYear() - 1;
        int endYearShort = (startYear + 1) % 100;
        return String.format("%d-%02d", startYear, endYearShort);
    }

    public static String resolveFyYearCode(LocalDate date) {
        LocalDate d = date != null ? date : LocalDate.now();
        int startYear = d.getMonthValue() >= 4 ? d.getYear() : d.getYear() - 1;
        return String.valueOf(startYear);
    }

    public String nextDocumentNumber(String tenantId, String seriesType, LocalDate date) {
        boolean annualFy = SERIES_PO.equals(seriesType)
                || SERIES_DISPOSAL.equals(seriesType)
                || SERIES_RECEIPT.equals(seriesType)
                || SERIES_INVOICE.equals(seriesType);
        String fy = annualFy ? resolveFinancialYear(date) : "ALL";
        String yearCode = annualFy ? resolveFyYearCode(date) : "";
        String prefix = resolveDefaultPrefix(tenantId, seriesType);

        String formatted = allocateNextFormatted(tenantId, seriesType, fy, prefix, yearCode, 4, 1L);
        if (SERIES_SUPPLIER.equals(seriesType)) {
            ReentrantLock globalSupplierLock = localLocks.computeIfAbsent("GLOBAL|SUPPLIER_ID", k -> new ReentrantLock());
            globalSupplierLock.lock();
            try {
                while (vendorRepository.existsByVendorId(formatted)) {
                    formatted = allocateNextFormatted(tenantId, seriesType, fy, prefix, yearCode, 4, 1L);
                }
            } finally {
                globalSupplierLock.unlock();
            }
        }
        return formatted;
    }

    public String nextAssetId(AssetMasterRepository assetMasterRepository) {
        String lockKey = "GLOBAL|ASSET_ID|GLOBAL";
        ReentrantLock lock = localLocks.computeIfAbsent(lockKey, k -> new ReentrantLock());
        lock.lock();
        try {
            long initialSeed = computeMaxAssetNumericId(assetMasterRepository) + 1L;
            String candidate = executeSequenceStep("GLOBAL", SERIES_ASSET_ID, "GLOBAL", "AST", "", 4, initialSeed);
            while (assetMasterRepository.findByAssetId(candidate).isPresent()) {
                long bump = computeMaxAssetNumericId(assetMasterRepository) + 1L;
                candidate = executeSequenceStep("GLOBAL", SERIES_ASSET_ID, "GLOBAL", "AST", "", 4, bump);
            }
            return candidate;
        } finally {
            lock.unlock();
        }
    }

    public List<FinNumberSeries> listSeries(String tenantId) {
        return numberSeriesRepository.findByTenantIdOrderBySeriesTypeAscFinancialYearDesc(tenantId);
    }

    public FinNumberSeries updateSeries(String tenantId, Long id, String prefix, Long nextSeq, Integer padLength) {
        FinNumberSeries series = numberSeriesRepository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new com.register.example.procurementv2.exception.V2ResourceNotFoundException("Number series not found"));
        if (prefix != null && !prefix.isBlank()) {
            series.setPrefix(prefix.trim().toUpperCase());
        }
        if (nextSeq != null && nextSeq >= 1) {
            series.setNextSeq(nextSeq);
        }
        if (padLength != null && padLength >= 3 && padLength <= 8) {
            series.setPadLength(padLength);
        }
        return numberSeriesRepository.save(series);
    }

    private String allocateNextFormatted(String tenantId, String seriesType, String fy, String defaultPrefix,
                                         String yearCode, int defaultPad, long minInitialSeq) {
        String lockKey = tenantId + "|" + seriesType + "|" + fy;
        ReentrantLock lock = localLocks.computeIfAbsent(lockKey, k -> new ReentrantLock());
        lock.lock();
        try {
            return executeSequenceStep(tenantId, seriesType, fy, defaultPrefix, yearCode, defaultPad, minInitialSeq);
        } finally {
            lock.unlock();
        }
    }

    private String executeSequenceStep(String tenantId, String seriesType, String fy, String defaultPrefix,
                                       String yearCode, int defaultPad, long minInitialSeq) {
        for (int attempt = 0; attempt < 3; attempt++) {
            try {
                if (requiresNewTx != null) {
                    return requiresNewTx.execute(status -> doIncrement(tenantId, seriesType, fy, defaultPrefix, yearCode, defaultPad, minInitialSeq));
                }
                return doIncrement(tenantId, seriesType, fy, defaultPrefix, yearCode, defaultPad, minInitialSeq);
            } catch (DataIntegrityViolationException race) {
                if (attempt == 2) throw race;
            }
        }
        throw new IllegalStateException("Failed to allocate sequence for " + seriesType);
    }

    private String doIncrement(String tenantId, String seriesType, String fy, String defaultPrefix,
                               String yearCode, int defaultPad, long minInitialSeq) {
        Optional<FinNumberSeries> existing = numberSeriesRepository.findForUpdate(tenantId, seriesType, fy);
        FinNumberSeries series;
        if (existing.isPresent()) {
            series = existing.get();
            if (series.getNextSeq() < minInitialSeq) {
                series.setNextSeq(minInitialSeq);
            }
        } else {
            series = new FinNumberSeries();
            series.setTenantId(tenantId);
            series.setSeriesType(seriesType);
            series.setFinancialYear(fy);
            series.setPrefix(defaultPrefix);
            series.setYearCode(yearCode);
            series.setPadLength(defaultPad);
            series.setNextSeq(minInitialSeq);
            series = numberSeriesRepository.saveAndFlush(series);
        }

        long allocated = series.getNextSeq();
        series.setNextSeq(allocated + 1);
        numberSeriesRepository.saveAndFlush(series);

        String numFormat = "%0" + series.getPadLength() + "d";
        String seqPart = String.format(numFormat, allocated);
        if (series.getYearCode() != null && !series.getYearCode().isBlank()) {
            return series.getPrefix() + "-" + series.getYearCode() + "-" + seqPart;
        }
        return series.getPrefix() + "-" + seqPart;
    }

    private long computeMaxAssetNumericId(AssetMasterRepository repo) {
        List<String> assetIds = repo.findAllAssetIdsStartingWithAST();
        long maxNum = 0;
        if (assetIds != null) {
            for (String id : assetIds) {
                if (id != null && id.startsWith("AST-")) {
                    try {
                        long num = Long.parseLong(id.substring(4));
                        if (num > maxNum) {
                            maxNum = num;
                        }
                    } catch (NumberFormatException ignored) {
                    }
                }
            }
        }
        return maxNum;
    }

    private String resolveDefaultPrefix(String tenantId, String seriesType) {
        Optional<FinProcurementSettings> settings = settingsRepository.findByTenantId(tenantId);
        return switch (seriesType) {
            case SERIES_PO -> settings.map(FinProcurementSettings::getPoPrefix).orElse("PO");
            case SERIES_DISPOSAL -> settings.map(FinProcurementSettings::getDisposalPrefix).orElse("DSP");
            case SERIES_LEASE -> settings.map(FinProcurementSettings::getLeasePrefix).orElse("LSE");
            case SERIES_SUPPLIER -> settings.map(FinProcurementSettings::getSupplierPrefix).orElse("SUP");
            default -> seriesType;
        };
    }
}
