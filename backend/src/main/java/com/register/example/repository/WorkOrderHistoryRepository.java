package com.register.example.repository;

import com.register.example.entity.WorkOrderHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WorkOrderHistoryRepository extends JpaRepository<WorkOrderHistory, Long> {
    List<WorkOrderHistory> findByMaintenanceIdOrderByTimestampDesc(Long maintenanceId);
    void deleteByMaintenanceId(Long maintenanceId);
}
