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

    // Existing live DB columns mapped additively (no behavior change when procurement_v2 is OFF)
    @Column(name = "is_consumable")
    private Boolean isConsumable = false;

    @Column(name = "next_service_date")
    private java.time.LocalDate nextServiceDate;

    @Column(name = "last_verified_date")
    private java.time.LocalDate lastVerifiedDate;

    @Column(name = "legal_entity", length = 100)
    private String legalEntity = "Orion Technologies Pvt Ltd";

    @Column(name = "cost_centre", length = 50)
    private String costCentre;

    @Column(name = "custodian_team", length = 100)
    private String custodianTeam;

    // Additive Procurement & Financials V2 columns
    @Column(name = "acquisition_cost", precision = 19, scale = 2)
    private java.math.BigDecimal acquisitionCost;

    @Column(name = "residual_value", precision = 19, scale = 2)
    private java.math.BigDecimal residualValue;

    @Column(name = "put_to_use_date")
    private java.time.LocalDate putToUseDate;

    @Column(name = "financial_status", length = 40)
    private String financialStatus;

    @Column(name = "source_purchase_line_id")
    private Long sourcePurchaseLineId;

    @Column(name = "legal_entity_id")
    private Long legalEntityId;

    @Column(name = "cost_centre_id")
    private Long costCentreId;

    // Disposal metadata
    @Column(name = "disposal_method", length = 50)
    private String disposalMethod;

    @Column(name = "disposal_reason", length = 255)
    private String disposalReason;

    @Column(name = "disposal_notes", columnDefinition = "TEXT")
    private String disposalNotes;

    @Column(name = "disposal_value", precision = 19, scale = 2)
    private java.math.BigDecimal disposalValue;

    @Column(name = "disposal_date")
    private java.time.LocalDate disposalDate;

    @Column(name = "disposed_at")
    private java.time.LocalDateTime disposedAt;

    @Column(name = "disposed_by", length = 120)
    private String disposedBy;

    @Column(name = "purchase_date")
    private java.time.LocalDate purchaseDate;

    @Column(name = "warranty_end_date")
    private java.time.LocalDate warrantyEndDate;
 
 
 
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
        MANUAL, EXTERNAL, IMPORT
    }
}