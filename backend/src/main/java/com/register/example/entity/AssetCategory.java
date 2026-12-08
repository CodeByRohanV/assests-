package com.register.example.entity;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.util.List;
import java.util.Map;

@Entity
@Table(name = "asset_categories", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"tenant_id", "name"})
})
@Getter
@Setter
@JsonIgnoreProperties({ "hibernateLazyInitializer", "handler" })
public class AssetCategory extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(length = 50)
    private String code;

    @Column(name = "sort_order")
    private Integer sortOrder = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_category_id")
    @JsonIgnoreProperties({ "subCategories", "fieldConfigs", "parentCategory", "hibernateLazyInitializer", "handler" })
    private AssetCategory parentCategory;

    @OneToMany(mappedBy = "parentCategory", cascade = CascadeType.ALL, fetch = FetchType.EAGER)
    @JsonIgnoreProperties({ "parentCategory", "hibernateLazyInitializer", "handler" })
    private List<AssetCategory> subCategories;

    @Column(nullable = false)
    private boolean active = true;

    @OneToMany(mappedBy = "category", cascade = CascadeType.ALL, orphanRemoval = true)
    @com.fasterxml.jackson.annotation.JsonIgnore
    private List<AssetFieldConfig> fieldConfigs;

    // Depreciation Settings
    @Column(name = "depreciation_method", length = 50)
    private String depreciationMethod = "NONE"; // STRAIGHT_LINE, DECLINING_BALANCE, NONE

    @Column(name = "useful_life_months")
    private Integer usefulLifeMonths = 0;

    @Column(name = "salvage_value")
    private Double salvageValue = 0.0;

    @Column(name = "deleted_at")
    private java.time.LocalDateTime deletedAt;

    @Column(name = "tenant_id", length = 100)
    private String tenantId;

    @Column(name = "source", length = 20)
    private String source = "custom"; // "template" or "custom"

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "json")
    private Map<String, Object> metadata;
}