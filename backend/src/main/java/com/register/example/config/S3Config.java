package com.register.example.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AnonymousCredentialsProvider;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3ClientBuilder;

import java.net.URI;

@Configuration
public class S3Config {

    private static final Logger log = LoggerFactory.getLogger(S3Config.class);

    @Value("${aws.s3.region:ap-south-1}")
    private String region;

    @Value("${aws.s3.endpoint:#{null}}")
    private String endpoint;

    @Bean
    public S3Client s3Client() {
        try {
            S3ClientBuilder builder = S3Client.builder()
                    .region(Region.of(region));

            if (endpoint != null && !endpoint.isBlank()) {
                builder.endpointOverride(URI.create(endpoint));
            }

            try {
                builder.credentialsProvider(DefaultCredentialsProvider.create());
                return builder.build();
            } catch (Exception e) {
                log.info("[S3] No standard AWS credentials found in environment. Using fallback provider for local/dev.");
                builder.credentialsProvider(AnonymousCredentialsProvider.create());
                return builder.build();
            }
        } catch (Exception e) {
            log.warn("[S3] Warning initializing S3Client: {}. S3 exports will be disabled in dev mode.", e.getMessage());
            return null;
        }
    }
}
