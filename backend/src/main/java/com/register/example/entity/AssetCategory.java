package com.register.example.entity;
 
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.util.List;
 
@Entity
@Table(name = "asset_categories", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"name"})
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
}