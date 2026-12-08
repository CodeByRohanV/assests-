package com.register.example.service;

import com.register.example.entity.AssetAuditLog;
import com.register.example.repository.AssetAuditLogRepository;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class AssetAuditService {

    @Autowired
    private AssetAuditLogRepository auditLogRepository;

    public void log(String actionType, Long assetId, String assetTag, String userId, String oldValue, String newValue) {
        AssetAuditLog log = new AssetAuditLog();
        log.setActionType(actionType);
        log.setAssetId(assetId);
        log.setAssetTag(assetTag);
        log.setUserId((userId != null && !userId.trim().isEmpty()) ? userId.trim() : "SYSTEM");
        log.setOldValue(oldValue);
        log.setNewValue(newValue);
        log.setTimestamp(LocalDateTime.now());
        // log.setIpAddress(...); // Could be set if available in context
        auditLogRepository.save(log);
    }

    public java.util.List<java.util.Map<String, Object>> getRecentLogs(int limit) {
        return auditLogRepository.findTop5ByOrderByTimestampDesc().stream().map(log -> {
            java.util.Map<String, Object> map = new java.util.HashMap<>();
            map.put("id", log.getId());
            map.put("actionDate", log.getTimestamp());
            map.put("assetTag", log.getAssetTag());
            map.put("action", log.getActionType());
            map.put("performedBy", log.getUserId());
            map.put("oldStatus", log.getOldValue());
            map.put("newStatus", log.getNewValue());
            return map;
        }).collect(java.util.stream.Collectors.toList());
    }

    @Transactional
    public void deleteAuditLog(Long logId, String userId) {
        AssetAuditLog log = auditLogRepository.findById(logId)
                .orElseThrow(() -> new RuntimeException("Audit log not found"));

        auditLogRepository.delete(log);
    }

    @Transactional
    public void deleteAllAuditLogs(String userId) {
        // Need to delete by tenant
        List<AssetAuditLog> logs = auditLogRepository.findAll();
        auditLogRepository.deleteAll(logs);
    }

    @Transactional
    public void deleteAuditLogsOlderThan(int days, String userId) {
        LocalDateTime cutoffDate = LocalDateTime.now().minusDays(days);
        List<AssetAuditLog> logsToDelete = auditLogRepository.findByTimestampBefore(cutoffDate);
        auditLogRepository.deleteAll(logsToDelete);
    }
}
