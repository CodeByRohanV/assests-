package com.register.example.procurementv2.service;

import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class AccountingRetryScheduler {

    private final AccountingOutboxService outboxService;

    public AccountingRetryScheduler(AccountingOutboxService outboxService) {
        this.outboxService = outboxService;
    }

    @Scheduled(cron = "0 */10 * * * *")
    @SchedulerLock(name = "procurementV2BooksRetry", lockAtLeastFor = "1m", lockAtMostFor = "5m")
    public void retryPendingAccountingEvents() {
        outboxService.retryDueEvents();
    }
}
