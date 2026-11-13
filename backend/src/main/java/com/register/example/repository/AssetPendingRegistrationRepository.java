package com.register.example.repository;

import com.register.example.entity.AssetPendingRegistration;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AssetPendingRegistrationRepository extends JpaRepository<AssetPendingRegistration, Long> {
    List<AssetPendingRegistration> findByStatus(String status);
}
