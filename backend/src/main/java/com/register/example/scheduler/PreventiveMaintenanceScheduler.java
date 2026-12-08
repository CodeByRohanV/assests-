package com.register.example.scheduler;

import com.register.example.service.MaintenancePlanService;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class PreventiveMaintenanceScheduler {

    private static final Logger log = LoggerFactory.getLogger(PreventiveMaintenanceScheduler.class);

    @Autowired
    private MaintenancePlanService planService;

    /**
     * Daily preventive maintenance generation job.
     * Evaluates active plans due on or before today and auto-generates work orders safely.
     */
    @Scheduled(cron = "0 0 1 * * ?", zone = "Asia/Kolkata")
    @SchedulerLock(
            name = "PreventiveMaintenanceScheduler_generateDueWorkOrders",
            lockAtLeastFor = "1m",
            lockAtMostFor = "15m"
    )
    public void generateDuePreventiveWorkOrders() {
        log.info("[PM-SCHEDULER] Running scheduled preventive maintenance work order generation...");
        try {
            int created = planService.generateDuePreventiveWorkOrders();
            log.info("[PM-SCHEDULER] Generated {} preventive maintenance work orders successfully.", created);
        } catch (Exception e) {
            log.error("[PM-SCHEDULER] Error during preventive maintenance generation: {}", e.getMessage(), e);
        }
    }
}
