package com.register.example.repository;

import com.register.example.entity.WorkOrderChecklistItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WorkOrderChecklistItemRepository extends JpaRepository<WorkOrderChecklistItem, Long> {
    List<WorkOrderChecklistItem> findByMaintenanceIdOrderByDisplayOrderAsc(Long maintenanceId);
    void deleteByMaintenanceId(Long maintenanceId);
}
