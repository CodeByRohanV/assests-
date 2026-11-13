package com.register.example.entity;
 
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.util.Map;
 
@Entity
@Table(name = "asset_master", indexes = {
    @Index(name = "idx_asset_id", columnList = "asset_id"),
    @Index(name = "idx_asset_tenant_id", columnList = "tenant_id"),
    @Index(name = "idx_asset_status", columnList = "status"),
    @Index(name = "idx_asset_category_id", columnList = "category_id"),
    @Index(name = "idx_asset_assigned_to", columnList = "assigned_to_employee_id")
})
@Getter
@Setter
public class AssetMaster extends BaseEntity {
 
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
 
    @Column(nullable = false, unique = true, length = 50)
private String assetId; // Auto-generated ID
 
   @Column(length = 50)
private String assetTag;// Made nullable - now stored in dynamicValues
 
@Column(length = 50)
private String serialNumber; // Made nullable - now stored in dynamicValues
 
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id", nullable = false)
    @JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
    private AssetCategory category;
 
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sub_category_id")
    @JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
    private AssetCategory subCategory;
 
    @Column(name = "status", length = 50)
private String status; // Made nullable - now stored in dynamicValues
 
    @Column(name = "condition_at_stock", length = 50)
private String conditionAtStock; // Made nullable - now stored in dynamicValues
 
    private Double price;
 
 @Column(name = "location", length = 50)
private String location;
 
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assigned_to_employee_id")
    @JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
    private Employee assignedToEmployee;
 
    @Column(length = 1000)
    private String notes;
 
    @Column(nullable = false)
    private boolean active = true;
 
    @Enumerated(EnumType.STRING)
    @Column(name = "lifecycle_state", length = 50)
    private AssetLifecycleState lifecycleState = AssetLifecycleState.IN_INVENTORY;

    @Column(name = "reserved_for_request_id")
    private Long reservedForRequestId;
 
    // Depreciation Settings (Overrides category if set)
    @Column(name = "depreciation_method", length = 50)
    private String depreciationMethod;
 
    @Column(name = "useful_life_months")
    private Integer usefulLifeMonths;
 
    @Column(name = "salvage_value")
    private Double salvageValue;
 
    @Transient
    private Double currentBookValue;
 
 
 
    @Column(name = "created_by", length = 50)
private String createdBy;
 
    @Column(name = "tenant_id", length = 100)
    private String tenantId;
 
    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private CreationMode creationMode = CreationMode.MANUAL;
 
@Column(name = "source_system", length = 50)
private String sourceSystem;
 
   @Column(name = "external_asset_id", length = 50)
private String externalAssetId;
 
    @ElementCollection(fetch = jakarta.persistence.FetchType.EAGER)
    @CollectionTable(name = "asset_dynamic_values", joinColumns = @JoinColumn(name = "asset_id"))
    @MapKeyColumn(name = "field_name", length = 250)
    @Lob
    @Column(name = "field_value", columnDefinition = "LONGTEXT")
    @org.hibernate.annotations.BatchSize(size = 25)
    private Map<String, String> dynamicValues = new java.util.HashMap<>();
 
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "json")
    private Map<String, Object> technicalSpecs = new java.util.HashMap<>();
 
    public Map<String, String> getDynamicValues() {
        return dynamicValues;
    }
 
    public void setDynamicValues(Map<String, String> dynamicValues) {
        this.dynamicValues = dynamicValues;
    }
 
    public static class Constants {
        public static final String IN_STOCK = "IN_STOCK";
        public static final String ALLOCATED = "ALLOCATED";
        public static final String DAMAGED = "DAMAGED";
        public static final String LOST = "LOST";
        public static final String UNDER_REPAIR = "UNDER_REPAIR";
    }
 
    public enum CreationMode {
        MANUAL, EXTERNAL
    }
}