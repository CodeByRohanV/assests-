package com.register.example.service;

import com.register.example.entity.AssetTransfer;
import com.register.example.entity.AssetMaster;
import com.register.example.entity.Employee;
import com.register.example.repository.AssetTransferRepository;
import com.register.example.repository.AssetMasterRepository;
import com.register.example.repository.EmployeeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class AssetTransferService {

    private final AssetTransferRepository transferRepository;
    private final AssetMasterRepository assetMasterRepository;
    private final EmployeeRepository employeeRepository;
    private final AssetStateMachineService stateMachineService;
    private final AssetAllocationService allocationService;

    public AssetTransferService(AssetTransferRepository transferRepository,
                                AssetMasterRepository assetMasterRepository,
                                EmployeeRepository employeeRepository,
                                AssetStateMachineService stateMachineService,
                                AssetAllocationService allocationService) {
        this.transferRepository = transferRepository;
        this.assetMasterRepository = assetMasterRepository;
        this.employeeRepository = employeeRepository;
        this.stateMachineService = stateMachineService;
        this.allocationService = allocationService;
    }

    @Transactional
    public AssetTransfer initiateTransfer(Long assetId, String fromEmployeeId, String toEmployeeId, String notes) {
        AssetMaster asset = assetMasterRepository.findById(assetId)
                .orElseThrow(() -> new IllegalArgumentException("Asset not found"));
        Employee fromEmployee = employeeRepository.findById(fromEmployeeId)
                .orElseThrow(() -> new IllegalArgumentException("From Employee not found"));
        Employee toEmployee = employeeRepository.findById(toEmployeeId)
                .orElseThrow(() -> new IllegalArgumentException("To Employee not found"));

        if (!asset.getAssignedToEmployee().getEmployeeId().equals(fromEmployeeId)) {
            throw new IllegalArgumentException("Asset is not assigned to the specified From Employee");
        }

        // Transition asset state to IN_TRANSFER
        stateMachineService.transitionState(assetId, com.register.example.entity.AssetLifecycleState.IN_TRANSFER);

        AssetTransfer transfer = new AssetTransfer();
        transfer.setAsset(asset);
        transfer.setFromEmployee(fromEmployee);
        transfer.setToEmployee(toEmployee);
        transfer.setTransferDate(LocalDate.now());
        transfer.setStatus("PENDING");
        transfer.setNotes(notes);

        return transferRepository.save(transfer);
    }

    @Transactional
    public AssetTransfer completeTransfer(Long transferId) {
        AssetTransfer transfer = transferRepository.findById(transferId)
                .orElseThrow(() -> new IllegalArgumentException("Transfer not found"));

        if (!"PENDING".equals(transfer.getStatus())) {
            throw new IllegalStateException("Transfer is not in PENDING state");
        }

        // Update asset assignment
        AssetMaster asset = transfer.getAsset();
        asset.setAssignedToEmployee(transfer.getToEmployee());
        assetMasterRepository.save(asset);

        // Transition asset state to PENDING_ACCEPTANCE for the new employee
        stateMachineService.transitionState(asset.getId(), com.register.example.entity.AssetLifecycleState.PENDING_ACCEPTANCE);

        transfer.setStatus("COMPLETED");
        return transferRepository.save(transfer);
    }

    public List<AssetTransfer> getAllTransfers() {
        return transferRepository.findAll();
    }
}
