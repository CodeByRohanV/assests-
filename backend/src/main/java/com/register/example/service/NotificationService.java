package com.register.example.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    @Async
    public void sendWorkflowNotification(String employeeId, String message) {
        if (employeeId == null || employeeId.trim().isEmpty()) {
            log.warn("[NOTIFICATION] No employeeId specified for notification: {}", message);
            return;
        }
        log.info("[NOTIFICATION] Sent workflow notification to Employee: {} | Message: {}", employeeId, message);
    }
}
