package com.register.example.config;

import net.javacrumbs.shedlock.core.LockProvider;
import net.javacrumbs.shedlock.provider.jdbctemplate.JdbcTemplateLockProvider;
import net.javacrumbs.shedlock.spring.annotation.EnableSchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;

import javax.sql.DataSource;

@Configuration
@EnableScheduling
@EnableSchedulerLock(defaultLockAtMostFor = "10m")
public class SchedulerConfig {

    private static final Logger log = LoggerFactory.getLogger(SchedulerConfig.class);

    @Bean
    public LockProvider lockProvider(DataSource dataSource, JdbcTemplate jdbcTemplate) {
        try {
            jdbcTemplate.execute(
                    "CREATE TABLE IF NOT EXISTS shedlock (" +
                    "  name VARCHAR(64) NOT NULL," +
                    "  lock_until TIMESTAMP(3) NOT NULL," +
                    "  locked_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)," +
                    "  locked_by VARCHAR(255) NOT NULL," +
                    "  PRIMARY KEY (name)" +
                    ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;"
            );
            log.info("[SHEDLOCK] ShedLock distributed lock table initialized successfully.");
        } catch (Exception e) {
            log.warn("[SHEDLOCK] Note on shedlock table check: {}", e.getMessage());
        }

        return new JdbcTemplateLockProvider(
                JdbcTemplateLockProvider.Configuration.builder()
                        .withJdbcTemplate(jdbcTemplate)
                        .usingDbTime()
                        .build()
        );
    }
}
