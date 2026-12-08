package com.register.example.procurementv2.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.io.IOException;

@Component
public class ProcurementV2FlagInterceptor implements HandlerInterceptor {

    private final ProcurementV2FeatureFlag featureFlag;

    public ProcurementV2FlagInterceptor(ProcurementV2FeatureFlag featureFlag) {
        this.featureFlag = featureFlag;
    }

    @Override
    public boolean preHandle(@NonNull HttpServletRequest request,
                             @NonNull HttpServletResponse response,
                             @NonNull Object handler) throws IOException {
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        if (!featureFlag.isEnabled()) {
            response.setStatus(HttpServletResponse.SC_NOT_FOUND);
            response.setContentType("application/json");
            response.getWriter().write("{\"error\":\"Procurement & Financials V2 module is disabled\"}");
            return false;
        }
        return true;
    }
}
