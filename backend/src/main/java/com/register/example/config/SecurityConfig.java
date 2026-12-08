package com.register.example.config;

import com.register.example.filter.ApiKeyFilter;
import com.register.example.security.JwtAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.Collections;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, 
                                           JwtAuthenticationFilter jwtAuthenticationFilter,
                                           ApiKeyFilter apiKeyFilter) throws Exception {

        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(authorize -> authorize
                // Allow OPTIONS for CORS pre-flight
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                // Health, error & monitoring
                .requestMatchers("/health", "/api/health/**", "/actuator/**", "/error", "/error/**").permitAll()
                // Public auth/branding endpoints
                .requestMatchers("/api/auth/**", "/auth/**").permitAll()
                .requestMatchers("/api/profile", "/api/task-counts", "/api/v1/**", "/api/policies").permitAll()
                // Asset inventory endpoints
                .requestMatchers(
                    "/api/assets", "/api/assets/**",
                    "/api/team/assets", "/api/team/assets/**",
                    "/api/asset-vendors", "/api/asset-vendors/**", 
                    "/api/asset-purchase-orders", "/api/asset-purchase-orders/**",
                    "/api/procurement", "/api/procurement/**", 
                    "/api/asset-contracts", "/api/asset-contracts/**",
                    "/api/asset-audit-campaigns", "/api/asset-audit-campaigns/**", 
                    "/api/employees", "/api/employees/**",
                    "/employees", "/employees/**"
                ).permitAll()
                // All other requests require authentication
                .anyRequest().authenticated()
            );

        http.addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);
        http.addFilterBefore(apiKeyFilter, JwtAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(Collections.singletonList("*"));
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"));
        configuration.setAllowedHeaders(Arrays.asList(
            "Authorization", 
            "Content-Type", 
            "X-Tenant-ID", 
            "tenant-id", 
            "tenant", 
            "X-Requested-With", 
            "Accept", 
            "Origin", 
            "Access-Control-Request-Method", 
            "Access-Control-Request-Headers"
        ));
        configuration.setExposedHeaders(Arrays.asList("Content-Disposition", "Authorization"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }
}
