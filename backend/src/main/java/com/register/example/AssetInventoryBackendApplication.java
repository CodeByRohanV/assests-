package com.register.example;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.context.annotation.Bean;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

import jakarta.annotation.PostConstruct;
import java.util.TimeZone;

@SpringBootApplication
@EnableScheduling
@EnableJpaAuditing(dateTimeProviderRef = "auditingDateTimeProvider")
@EnableAsync
@EntityScan(basePackages = "com.register.example.entity")
@EnableJpaRepositories(basePackages = "com.register.example.repository")
public class AssetInventoryBackendApplication {

    @PostConstruct
    public void init() {
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Kolkata"));
    }

    public static void main(String[] args) {
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Kolkata"));
        SpringApplication.run(AssetInventoryBackendApplication.class, args);
    }

    @Bean
    public CommandLineRunner fixAssetStatuses(com.register.example.service.AssetMasterService assetMasterService) {
        return args -> {
            try {
                assetMasterService.fixReturnedAssetStatuses();
            } catch (Exception ignored) {
            }
        };
    }
}
