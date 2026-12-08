package com.register.example.service;

import com.register.example.entity.AssetLifecycleState;
import com.register.example.entity.AssetMaster;
import com.register.example.repository.AssetMasterRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AssetStateMachineService {

    private final AssetMasterRepository assetMasterRepository;

    public AssetStateMachineService(AssetMasterRepository assetMasterRepository) {
        this.assetMasterRepository = assetMasterRepository;
    }

    /**
     * Attempts to transition the asset to a new state.
     * Validates business rules before allowing the transition.
     */
    @Transactional
    public AssetMaster transitionState(Long assetId, AssetLifecycleState targetState) {
        AssetMaster asset = assetMasterRepository.findById(assetId)
                .orElseThrow(() -> new IllegalArgumentException("Asset not found"));

        AssetLifecycleState currentState = asset.getLifecycleState();
        if (currentState == null) {
            currentState = AssetLifecycleState.IN_INVENTORY;
        }

        if (currentState == targetState) {
            return asset; // No change
        }

        validateTransition(currentState, targetState);

        asset.setLifecycleState(targetState);
        
        // Ensure active flag syncs with end-of-life states
        if (targetState == AssetLifecycleState.DISPOSED || targetState == AssetLifecycleState.ARCHIVED) {
            asset.setActive(false);
        } else {
            asset.setActive(true);
        }
        
        // Prevent validation errors on legacy assets with missing tags
        if (asset.getAssetTag() == null || asset.getAssetTag().trim().isEmpty()) {
            asset.setAssetTag("AST-AUTO-" + asset.getId());
        }

        syncStatusString(asset, targetState);

        return assetMasterRepository.save(asset);
    }

    /**
     * Disposes an asset with full audit metadata, validating that it is not already disposed or currently assigned.
     */
    @Transactional
    public AssetMaster disposeAsset(
            Long assetId,
            String method,
            String reason,
            String notes,
            java.math.BigDecimal disposalValue,
            java.time.LocalDate disposalDate,
            String disposedBy) {
        AssetMaster existing = assetMasterRepository.findById(assetId)
                .orElseThrow(() -> new IllegalArgumentException("Asset not found"));

        if (existing.getLifecycleState() == AssetLifecycleState.DISPOSED
                || "DISPOSED".equalsIgnoreCase(existing.getStatus())) {
            throw new IllegalStateException("Asset is already disposed");
        }
        if (existing.getAssignedToEmployee() != null) {
            throw new IllegalStateException("Cannot dispose an asset that is currently assigned to an employee. Please return/unassign it first.");
        }

        AssetMaster asset = transitionState(assetId, AssetLifecycleState.DISPOSED);
        asset.setFinancialStatus("DISPOSED");
        asset.setDisposalMethod(method);
        asset.setDisposalReason(reason);
        asset.setDisposalNotes(notes);
        asset.setDisposalValue(disposalValue);
        asset.setDisposalDate(disposalDate != null ? disposalDate : java.time.LocalDate.now());
        asset.setDisposedAt(java.time.LocalDateTime.now());
        asset.setDisposedBy(disposedBy);

        return assetMasterRepository.save(asset);
    }

    /**
     * Resolves the correct state when returning from maintenance
     */
    @Transactional
    public AssetMaster returnFromMaintenance(Long assetId) {
        AssetMaster asset = assetMasterRepository.findById(assetId)
                .orElseThrow(() -> new IllegalArgumentException("Asset not found"));
        
        if (asset.getLifecycleState() != AssetLifecycleState.IN_MAINTENANCE) {
            return asset;
        }

        if (asset.getAssignedToEmployee() != null || (asset.getDynamicValues() != null && asset.getDynamicValues().containsKey("Assigned To"))) {
            return transitionState(assetId, AssetLifecycleState.ALLOCATED);
        } else {
            return transitionState(assetId, AssetLifecycleState.IN_INVENTORY);
        }
    }

    private void syncStatusString(AssetMaster asset, AssetLifecycleState state) {
        String statusStr;
        switch (state) {
            case IN_INVENTORY:
            case RETURNED:
                statusStr = "IN_STOCK";
                break;
            case IN_MAINTENANCE:
                statusStr = "MAINTENANCE";
                break;
            case ALLOCATED:
            case ACCEPTED:
                statusStr = "ALLOCATED";
                break;
            case DISPOSED:
                statusStr = "DISPOSED";
                break;
            case ASSET_RESERVED:
            case RESERVED:
                statusStr = "RESERVED";
                break;
            default:
                statusStr = state.name();
        }
        
        asset.setStatus(statusStr);
        
        java.util.Map<String, String> dynamicValues = asset.getDynamicValues();
        if (dynamicValues == null) {
            dynamicValues = new java.util.HashMap<>();
        }
        
        putDynamicValueCaseInsensitive(dynamicValues, "Status", statusStr);
        putDynamicValueCaseInsensitive(dynamicValues, "Asset Status", statusStr);
        
        if (state == AssetLifecycleState.IN_INVENTORY || state == AssetLifecycleState.RETURNED || state == AssetLifecycleState.DISPOSED) {
            dynamicValues.remove("Assigned To");
            dynamicValues.remove("Assign to Employee");
            dynamicValues.keySet().removeIf(k -> k.equalsIgnoreCase("Assigned To") || k.equalsIgnoreCase("Assign to Employee"));
        }
        
        asset.setDynamicValues(dynamicValues);
    }
    
    private void putDynamicValueCaseInsensitive(java.util.Map<String, String> map, String key, String value) {
        if (map == null) return;
        String finalKey = key;
        for (String existingKey : new java.util.ArrayList<>(map.keySet())) {
            if (existingKey.equalsIgnoreCase(key)) {
                finalKey = existingKey;
                map.remove(existingKey);
            }
        }
        map.put(finalKey, value);
    }

    private void validateTransition(AssetLifecycleState current, AssetLifecycleState target) {
        // Enforce state machine rules
        switch (target) {
            case ASSET_RESERVED:
                if (current != AssetLifecycleState.IN_INVENTORY && current != AssetLifecycleState.IN_STOCK && current != AssetLifecycleState.INSTOCK && current != AssetLifecycleState.AVAILABLE && current != AssetLifecycleState.RETURNED) {
                    throw new IllegalStateException("Cannot reserve asset from state: " + current);
                }
                break;

            case PENDING_ACCEPTANCE:
                if (current != AssetLifecycleState.IN_INVENTORY && current != AssetLifecycleState.RETURNED && current != AssetLifecycleState.IN_TRANSFER && current != AssetLifecycleState.IN_STOCK && current != AssetLifecycleState.INSTOCK && current != AssetLifecycleState.AVAILABLE && current != AssetLifecycleState.ASSET_RESERVED && current != AssetLifecycleState.RESERVED) {
                    throw new IllegalStateException("Cannot allocate asset from state: " + current);
                }
                break;

            case ACCEPTED:
                if (current != AssetLifecycleState.PENDING_ACCEPTANCE && current != AssetLifecycleState.ALLOCATED && current != AssetLifecycleState.IN_INVENTORY && current != AssetLifecycleState.IN_STOCK && current != AssetLifecycleState.INSTOCK) {
                    throw new IllegalStateException("Can only accept an asset that is pending acceptance or allocated. Current: " + current);
                }
                break;

            case RETURNED:
                if (current != AssetLifecycleState.ALLOCATED && current != AssetLifecycleState.ACCEPTED && current != AssetLifecycleState.PENDING_ACCEPTANCE && current != AssetLifecycleState.IN_TRANSFER) {
                    throw new IllegalStateException("Only assigned or in-transfer assets can be returned");
                }
                break;

            case IN_MAINTENANCE:
                if (current == AssetLifecycleState.DISPOSED || current == AssetLifecycleState.ARCHIVED) {
                    throw new IllegalStateException("Cannot perform maintenance on disposed or archived assets");
                }
                break;

            case DISPOSED:
                if (current == AssetLifecycleState.ALLOCATED || current == AssetLifecycleState.ACCEPTED || current == AssetLifecycleState.PENDING_ACCEPTANCE || current == AssetLifecycleState.IN_TRANSFER) {
                    throw new IllegalStateException("Cannot dispose an asset that is currently assigned to an employee");
                }
                break;
                
            case IN_INVENTORY:
                if (current == AssetLifecycleState.DISPOSED || current == AssetLifecycleState.ARCHIVED) {
                    throw new IllegalStateException("Cannot move a disposed/archived asset back to inventory");
                }
                break;

            case IN_TRANSFER:
                if (current != AssetLifecycleState.ACCEPTED && current != AssetLifecycleState.ALLOCATED && current != AssetLifecycleState.ASSIGNED) {
                    throw new IllegalStateException("Only an assigned/accepted asset can be transferred");
                }
                break;

            case ARCHIVED:
                if (current != AssetLifecycleState.DISPOSED && current != AssetLifecycleState.RETURNED) {
                    throw new IllegalStateException("Only disposed or returned assets can be archived");
                }
                break;

            default:
                // Other transitions are loosely allowed for now, but can be locked down
                break;
        }
    }
}

