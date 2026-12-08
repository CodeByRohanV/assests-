package com.register.example.service;

import com.register.example.dto.*;
import com.register.example.entity.AssetMaintenance;
import com.register.example.entity.WorkOrderChecklistItem;
import java.util.List;

public interface AssetMaintenanceService {
    List<AssetMaintenance> getAllWorkOrders(String tenantId, String status, String type, String priority, String search);
    AssetMaintenance getWorkOrderById(Long id);
    AssetMaintenance createWorkOrder(WorkOrderRequestDTO dto, String tenantId, String userId);
    AssetMaintenance updateWorkOrder(Long id, WorkOrderRequestDTO dto, String userId);
    AssetMaintenance transitionStatus(Long id, StatusTransitionDTO transition, String userId);
    AssetMaintenance completeWorkOrder(Long id, WorkOrderCompletionDTO completion, String userId);
    AssetMaintenance verifyWorkOrder(Long id, WorkOrderVerificationDTO verification, String userId);
    WorkOrderChecklistItem toggleChecklistItem(Long workOrderId, Long itemId, boolean completed, String userId);
    void deleteWorkOrder(Long id, String userId);
    MaintenanceKPIDTO getKPIs(String tenantId);
}
