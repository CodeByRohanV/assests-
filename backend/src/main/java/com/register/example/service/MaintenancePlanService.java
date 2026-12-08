package com.register.example.service;

import com.register.example.dto.MaintenancePlanDTO;
import com.register.example.entity.MaintenancePlan;
import java.util.List;

public interface MaintenancePlanService {
    List<MaintenancePlan> getAllPlans(String tenantId);
    MaintenancePlan getPlanById(Long id);
    MaintenancePlan createPlan(MaintenancePlanDTO dto, String tenantId, String userId);
    MaintenancePlan updatePlan(Long id, MaintenancePlanDTO dto, String userId);
    MaintenancePlan togglePlanActive(Long id, boolean active, String userId);
    void deletePlan(Long id, String userId);
    int generateDuePreventiveWorkOrders();
}
