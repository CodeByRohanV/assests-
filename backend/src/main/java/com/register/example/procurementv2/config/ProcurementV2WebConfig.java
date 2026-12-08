package com.register.example.procurementv2.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class ProcurementV2WebConfig implements WebMvcConfigurer {

    private final ProcurementV2FlagInterceptor flagInterceptor;

    public ProcurementV2WebConfig(ProcurementV2FlagInterceptor flagInterceptor) {
        this.flagInterceptor = flagInterceptor;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(flagInterceptor)
                .addPathPatterns("/api/procurement-v2", "/api/procurement-v2/**");
    }
}
