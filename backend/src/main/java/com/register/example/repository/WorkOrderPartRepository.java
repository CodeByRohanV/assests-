package com.register.example.repository;

import com.register.example.entity.WorkOrderPart;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WorkOrderPartRepository extends JpaRepository<WorkOrderPart, Long> {
    List<WorkOrderPart> findByMaintenanceId(Long maintenanceId);
    void deleteByMaintenanceId(Long maintenanceId);
}
