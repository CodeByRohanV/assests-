import { showToast } from '../../utils/toastHelper';
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from "../../api";
import { useVendors } from '../../hooks/useVendors';
import UniversalSmartDatePicker from "../../components/SmartDatePicker";
import MaterialDatePicker from "../../components/MaterialDatePicker";
import "../OnBoardingPage.css";
import ToastNotification from "../../components/ToastNotification";
import SuccessModal from "../../components/SuccessModal";
import Select from "react-select";
import CreatableSelect from "react-select/creatable";
import { Dropdown } from "react-bootstrap";
import AssetCategoryManagement from "./AssetCategoryManagement";



const mockContracts = [
    { id: 'c1', vendorId: 'v1', name: 'DELL-RENTAL-2026', renewalDate: '2027-01-15', monthlyCost: 1500, deposit: 0, buyoutOption: 'No', billingFrequency: 'Monthly' },
    { id: 'c2', vendorId: 'v1', name: 'DELL-LEASE-2026', renewalDate: '2029-01-15', monthlyCost: 1200, deposit: 5000, buyoutOption: 'Yes', billingFrequency: 'Annual' },
    { id: 'c3', vendorId: 'v2', name: 'APPLE-LEASE-MAC', renewalDate: '2028-06-30', monthlyCost: 3500, deposit: 10000, buyoutOption: 'Yes', billingFrequency: 'Quarterly' },
    { id: 'c4', vendorId: 'v3', name: 'LENOVO-RENTAL-2026', renewalDate: '2027-04-01', monthlyCost: 800, deposit: 0, buyoutOption: 'No', billingFrequency: 'Monthly' }
];


const getDisplayEmployeeId = (id) => {
    if (!id) return "";
    if (id.includes('_')) return id.split('_').pop();
    if (id.includes('-')) return id.split('-').pop();
    return id;
};

const SmartDatePicker = ({ value, onChange, disabled, placeholder, minDate, maxDate }) => {
    const formatLocalDate = (date) => {
        if (!date) return "";
        const pad = (n) => n.toString().padStart(2, "0");
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    };

    return (
        <div className="premium-datepicker-container" style={{ width: '100%', position: 'relative' }}>
            <UniversalSmartDatePicker
                value={value}
                disabled={disabled}
                minDate={minDate}
                maxDate={maxDate}
                onChange={(date) => {
                    onChange(formatLocalDate(date));
                }}
                placeholderText={placeholder}
                dateFormat="dd-MM-yyyy"
                className="form-control"
            />
        </div>
    );
};

// Custom toggle for the actions dropdown to remove default caret and match styling
const CustomActionsToggle = React.forwardRef(({ children, onClick }, ref) => (
    <button
        ref={ref}
        onClick={(e) => { e.preventDefault(); onClick(e); }}
        className="icon-btn-edit shadow-sm"
        style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '26px',
            height: '26px',
            padding: 0,
            borderRadius: '5px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            color: '#64748b'
        }}
    >
        {children}
    </button>
));

const MANDATORY_COLUMNS = ['Sl No', 'Asset Category', 'Asset Model', 'Configuration', 'Serial No', 'Ownership', 'Location', 'Status', 'EMP ID', 'EMP Name', 'Allocated Date'];
const DEFAULT_VISIBLE_COLUMNS = ['Sl No', 'Asset Category', 'Asset Model', 'Configuration', 'Serial No', 'Ownership', 'Location', 'Status', 'EMP ID', 'EMP Name', 'Allocated Date', 'Actions'];

// Canonical keys resolver to decouple admin display labels / reordering from cell rendering
const CANONICAL_FIELD_MAP = {
    'si no': 'SI_NO',
    'sino': 'SI_NO',
    'sl no': 'SI_NO',
    'serial no': 'SERIAL_NO',
    'serial number': 'SERIAL_NO',
    'serialno': 'SERIAL_NO',
    'serialnumber': 'SERIAL_NO',
    'serial_number': 'SERIAL_NO',
    'serial': 'SERIAL_NO',
    'asset category': 'CATEGORY',
    'category': 'CATEGORY',
    'asset model': 'MODEL',
    'asset model name': 'MODEL',
    'model': 'MODEL',
    'model name': 'MODEL',
    'configuration': 'CONFIGURATION',
    'configurations': 'CONFIGURATION',
    'config': 'CONFIGURATION',
    'specifications': 'CONFIGURATION',
    'specification': 'CONFIGURATION',
    'status': 'STATUS',
    'asset status': 'STATUS',
    'ownership': 'OWNERSHIP',
    'ownership model': 'OWNERSHIP',
    'ownershipmodel': 'OWNERSHIP',
    'owner': 'OWNERSHIP',
    'location': 'LOCATION',
    'asset location': 'LOCATION',
    'work location': 'LOCATION',
    'site': 'LOCATION',
    'vendor': 'VENDOR',
    'vendor name': 'VENDOR',
    'vendorname': 'VENDOR',
    'asset tag': 'ASSET_TAG',
    'assettag': 'ASSET_TAG',
    'tag': 'ASSET_TAG',
    'emp id': 'EMP_ID',
    'employee id': 'EMP_ID',
    'employeeid': 'EMP_ID',
    'empid': 'EMP_ID',
    'emp name': 'EMP_NAME',
    'employee name': 'EMP_NAME',
    'employeename': 'EMP_NAME',
    'allocated date': 'ALLOCATED_DATE',
    'allocation date': 'ALLOCATED_DATE',
    'assigned date': 'ALLOCATED_DATE',
    'issue date': 'ALLOCATED_DATE',
    'sub-category': 'SUB_CATEGORY',
    'sub category': 'SUB_CATEGORY',
    'subcategory': 'SUB_CATEGORY',
    'asset sub-category': 'SUB_CATEGORY',
    'asset sub category': 'SUB_CATEGORY',
    'asset subcategory': 'SUB_CATEGORY',
    'price': 'PRICE',
    'cost': 'PRICE',
    'condition': 'CONDITION',
    'asset condition': 'CONDITION',
    'actions': 'ACTIONS'
};

const getCanonicalColKey = (colName, templateCols = []) => {
    if (!colName) return '';
    const norm = colName.toString().trim().toLowerCase();
    if (Array.isArray(templateCols) && templateCols.length > 0) {
        const matchedCol = templateCols.find(tc => tc?.value && tc.value.trim().toLowerCase() === norm);
        if (matchedCol?.fieldKey) return matchedCol.fieldKey;
    }
    if (CANONICAL_FIELD_MAP[norm]) return CANONICAL_FIELD_MAP[norm];
    const stripped = norm.replace(/[\s_\-]/g, '');
    for (const [key, val] of Object.entries(CANONICAL_FIELD_MAP)) {
        if (key.replace(/[\s_\-]/g, '') === stripped) return val;
    }
    return '';
};

const DEFAULT_CORE_FIELDS = [
    { key: 'CATEGORY', defaultLabel: 'Asset Category' },
    { key: 'MODEL', defaultLabel: 'Asset Model' },
    { key: 'CONFIGURATION', defaultLabel: 'Configuration' },
    { key: 'SERIAL_NO', defaultLabel: 'Serial No' },
    { key: 'OWNERSHIP', defaultLabel: 'Ownership' },
    { key: 'LOCATION', defaultLabel: 'Location' },
    { key: 'STATUS', defaultLabel: 'Status' },
    { key: 'EMP_ID', defaultLabel: 'EMP ID' },
    { key: 'EMP_NAME', defaultLabel: 'EMP Name' },
    { key: 'ALLOCATED_DATE', defaultLabel: 'Allocated Date' }
];

const isExcludedFromTable = (colName) => {
    if (!colName) return true;
    const norm = colName.toString().toLowerCase().trim();
    return norm === 'assign to employee' ||
        norm === 'assigned to employee' ||
        norm === 'asset tag' ||
        norm === 'tag' ||
        norm === 'actions';
};

const buildOrderedVisibleColumns = (templateCols = []) => {
    // 1. Filter template columns to only valid table columns (admin configured)
    const validTemplateCols = (templateCols || []).filter(tc => {
        const val = tc?.value ? tc.value.trim() : '';
        return val && !isExcludedFromTable(val);
    });

    // 2. Explicitly sort by sortOrder ascending to guarantee column sequence matches template
    const sortedTemplateCols = [...validTemplateCols].sort((a, b) => {
        const orderA = (a.sortOrder !== undefined && a.sortOrder !== null) ? Number(a.sortOrder) : 999;
        const orderB = (b.sortOrder !== undefined && b.sortOrder !== null) ? Number(b.sortOrder) : 999;
        return orderA - orderB;
    });

    const result = [];
    const seenKeys = new Set();

    // 3. Strictly include ONLY template columns from Template Columns Configuration
    sortedTemplateCols.forEach(tc => {
        const colName = tc.value.trim();
        const normKey = colName.toLowerCase();
        if (!seenKeys.has(normKey)) {
            seenKeys.add(normKey);
            result.push(colName);
        }
    });

    // If templateCols is empty or not yet loaded, fallback to default columns
    if (result.length === 0) {
        return DEFAULT_VISIBLE_COLUMNS;
    }

    // 4. Warranty / Expiry & Actions pinned to the end
    if (!result.some(c => c.toLowerCase().includes('warranty'))) {
        result.push('Warranty End Date');
    }
    if (!result.includes('Actions')) {
        result.push('Actions');
    }

    return result;
};

const AssetMaster = ({ onAssetChange, viewContext }) => {
    const navigate = useNavigate();
    const { vendors } = useVendors();
    const [assets, setAssets] = useState([]);
    const [categories, setCategories] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [loading, setLoading] = useState(false);
    const [totalAssetsCount, setTotalAssetsCount] = useState(0);
    const token = sessionStorage.getItem("token");
    const employeeId = sessionStorage.getItem("employeeId");
    const employeeName = sessionStorage.getItem("employeeName");

    // Determine roles from session for RBAC
    const [roles, setRoles] = useState(() => {
        try {
            return JSON.parse(sessionStorage.getItem('sidebar_roles') || '{}');
        } catch {
            return {};
        }
    });
    const userRole = sessionStorage.getItem('role') || '';
    const isITAdmin = roles.admin || userRole.toUpperCase() === 'ADMIN' || userRole.toUpperCase() === 'IT_ADMIN' || userRole.toUpperCase() === 'HR' || roles.manager || userRole.toUpperCase() === 'MANAGER' || !userRole;

    const [newAsset, setNewAsset] = useState({
        assetTag: '',
        serialNumber: '',
        category: { id: '' },
        subCategory: { id: '' },
        dynamicValues: {},
        technicalSpecs: {},
        conditionAtStock: '',
        location: '',
        status: '',
        price: '',
        assignedToEmployee: null
    });
    const [categorySchema, setCategorySchema] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [activeAllocationsMap, setActiveAllocationsMap] = useState({});

    // Allocation Modal State
    const [showAllocateModal, setShowAllocateModal] = useState(false);
    const [allocateAsset, setAllocateAsset] = useState(null);
    const [allocateForm, setAllocateForm] = useState({
        employeeId: '',
        conditionAtIssue: 'Good',
        expectedReturnDate: ''
    });

    const location = useLocation();

    // Search and Filter state (URL query params take precedence when navigating from Categories)
    const [searchTerm, setSearchTerm] = useState(() => sessionStorage.getItem('ealmAssetSearchTerm') || '');
    const [categoryFilter, setCategoryFilter] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        return params.get('subCategory') || params.get('category') || sessionStorage.getItem('ealmAssetCategory') || 'ALL';
    });
    const [statusFilter, setStatusFilter] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        return params.get('status') || 'ALL';
    });
    const [warrantyFilter, setWarrantyFilter] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        const w = (params.get('warranty') || '').toLowerCase();
        return ['expired', '0-30', '31-60', '61-90'].includes(w) ? w : 'ALL';
    });
    const [idleFilter, setIdleFilter] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        const idle = (params.get('idle') || '').toLowerCase();
        return ['0-30', '31-90', '91-180', '180plus', '180+'].includes(idle) ? (idle === '180+' ? '180plus' : idle) : 'ALL';
    });
    const [openDropdownId, setOpenDropdownId] = useState(null);

    // Apply URL query parameters if navigated with ?category= / ?subCategory= / ?status= / ?warranty= / ?idle=
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const qCat = params.get('subCategory') || params.get('category');
        const qStatus = params.get('status');
        const qWarranty = (params.get('warranty') || '').toLowerCase();
        const qIdle = (params.get('idle') || '').toLowerCase();
        if (qCat) {
            setCategoryFilter(qCat);
            setStatusFilter(qStatus || 'ALL');
            setSearchTerm('');
        } else {
            setStatusFilter(qStatus || 'ALL');
        }
        if (['0-30', '31-90', '91-180', '180plus', '180+'].includes(qIdle)) {
            setIdleFilter(qIdle === '180+' ? '180plus' : qIdle);
            setAllocationFilter('ALL');
            setCategoryFilter('ALL');
            setNoWarrantyFilter(false);
            setWarrantyFilter('ALL');
            setSearchTerm('');
        } else {
            setIdleFilter('ALL');
        }
        if (qWarranty === 'none') {
            setNoWarrantyFilter(true);
            setWarrantyFilter('ALL');
            setAllocationFilter('ALL');
            setCategoryFilter('ALL');
            setSearchTerm('');
        } else if (['expired', '0-30', '31-60', '61-90'].includes(qWarranty)) {
            setWarrantyFilter(qWarranty);
            setNoWarrantyFilter(false);
            setAllocationFilter('ALL');
            setCategoryFilter('ALL');
            setSearchTerm('');
        } else {
            setWarrantyFilter('ALL');
            if (qStatus && ['in_repair', 'available'].includes(qStatus.toLowerCase())) {
                setNoWarrantyFilter(false);
                setAllocationFilter('ALL');
                setCategoryFilter('ALL');
                setSearchTerm('');
            }
        }
    }, [location.search]);

    // Sync filters to session storage (do not persist hidden statusFilter)
    useEffect(() => {
        sessionStorage.setItem('ealmAssetSearchTerm', searchTerm);
        sessionStorage.setItem('ealmAssetCategory', categoryFilter);
        sessionStorage.removeItem('ealmAssetStatus');
    }, [searchTerm, categoryFilter]);

    // Helper Functions (Relocated to top for ESLint resolution)
    const filteredSubCategories = categories.filter(c => {
        const hasParent = c.parentCategory !== null && c.parentCategory !== undefined &&
            (typeof c.parentCategory !== 'object' || Object.keys(c.parentCategory).length > 0);
        if (!hasParent) return false;
        const parentId = String(c.parentCategory.id !== undefined ? c.parentCategory.id : c.parentCategory);
        const parentName = c.parentCategory.name ? String(c.parentCategory.name).toLowerCase().trim() : '';
        const selectedId = String(newAsset.category?.id || '');
        const selectedCat = categories.find(cat => String(cat.id) === selectedId);
        const selectedName = selectedCat ? selectedCat.name.toLowerCase().trim() : '';

        const idMatches = selectedId !== '' && selectedId !== 'undefined' && parentId === selectedId;
        const nameMatches = selectedName !== '' && parentName === selectedName;
        return idMatches || nameMatches;
    });

    const handleFieldChange = (name, value) => {
        console.log("DEBUG: Field change - Name:", name, "Value:", value);
        setNewAsset(prev => {
            const updatedDynamicValues = {
                ...prev.dynamicValues,
                [name]: value
            };

            // Also update the corresponding top-level state fields for consistency
            const updatedState = { ...prev, dynamicValues: updatedDynamicValues };
            const lowerName = name.toLowerCase().trim();
            const canonKey = getCanonicalColKey(name, templateColumns);

            if (canonKey === 'STATUS' || lowerName === 'asset status' || lowerName === 'status') {
                updatedState.status = value;
                // Ensure both 'Status' and 'Asset Status' keys are updated in dynamic values for consistency
                updatedDynamicValues['Status'] = value;
                updatedDynamicValues['Asset Status'] = value;
            }
            if (canonKey === 'CONDITION' || lowerName === 'condition at stock' || lowerName === 'condition' || lowerName === 'asset condition') {
                updatedState.conditionAtStock = value;
                // Ensure both 'Condition' and 'Condition At Stock' keys are updated
                updatedDynamicValues['Condition'] = value;
                updatedDynamicValues['Condition At Stock'] = value;
            }
            if (canonKey === 'LOCATION' || lowerName === 'location' || lowerName === 'asset location') {
                updatedState.location = value;
                updatedDynamicValues['Location'] = value;
                updatedDynamicValues['Asset Location'] = value;
            }
            if (canonKey === 'PRICE' || lowerName === 'price') {
                updatedState.price = value;
                updatedDynamicValues['Price'] = value;
            }
            if (lowerName === 'asset tag' || lowerName === 'tag') {
                updatedState.assetTag = value;
                // Ensure both 'Asset Tag' and 'AssetTag' keys are updated
                updatedDynamicValues['Asset Tag'] = value;
                updatedDynamicValues['AssetTag'] = value;
            }
            if (canonKey === 'SERIAL_NO' || lowerName === 'serial number' || lowerName === 'serial no' || lowerName === 'serial') {
                updatedState.serialNumber = value;
                // Ensure both 'Serial Number' and 'Serial No' keys are updated
                updatedDynamicValues['Serial Number'] = value;
                updatedDynamicValues['Serial No'] = value;
                updatedDynamicValues['SerialNumber'] = value;
            }
            if (canonKey === 'MODEL' || lowerName === 'asset model name' || lowerName === 'asset model' || lowerName === 'model') {
                updatedState.assetModelName = value;
                updatedDynamicValues['Asset Model Name'] = value;
                updatedDynamicValues['Asset Model'] = value;
                updatedDynamicValues['Model'] = value;
            }
            if (canonKey === 'CONFIGURATION' || lowerName === 'configurations' || lowerName === 'configuration' || lowerName === 'config') {
                updatedDynamicValues['Configurations'] = value;
                updatedDynamicValues['Configuration'] = value;
            }
            if (canonKey === 'OWNERSHIP' || lowerName === 'ownership model' || lowerName === 'ownership' || lowerName === 'owner') {
                updatedState.ownershipModel = value;
                updatedDynamicValues['Ownership Model'] = value;
                updatedDynamicValues['Ownership'] = value;
            }
            if (lowerName === 'vendor') {
                updatedDynamicValues['Vendor'] = value;
            }

            console.log("DEBUG: Updated state:", updatedState);
            return updatedState;
        });
    };

    const handleCategoryChange = async (categoryId) => {
        const selectedId = String(categoryId || '');
        const selectedCatName = categories.find(c => String(c.id) === selectedId)?.name || '';
        setNewAsset(prev => ({
            ...prev,
            category: { id: selectedId },
            subCategory: { id: '' }, // Reset sub-category ID
            dynamicValues: {
                ...prev.dynamicValues,
                'Category': selectedCatName,
                'Asset Category': selectedCatName,
                'Sub-category': '' // Reset sub-category name as well
            },
            technicalSpecs: {} // Reset tech specs
        }));
        setCategorySchema([]);

        if (selectedCatName) {
            try {
                const tokenHeader = token ? { Authorization: `Bearer ${token}` } : {};
                const res = await api.get(`/v1/schemas/category/${encodeURIComponent(selectedCatName)}`, { headers: tokenHeader });
                if (res.data?.schemaDefinition && res.data.schemaDefinition.length > 0) {
                    setCategorySchema(res.data.schemaDefinition);
                }
            } catch (err) {
                // Category-level schema optional
            }
        }
    };

    const handleTechSpecChange = (name, value) => {
        setNewAsset(prev => ({
            ...prev,
            technicalSpecs: {
                ...prev.technicalSpecs,
                [name]: value
            }
        }));
    };

    const handleSubCategoryChange = async (subCategoryId) => {
        const selectedId = String(subCategoryId || '');
        const selectedSubName = categories.find(c => String(c.id) === selectedId)?.name || '';
        setNewAsset(prev => ({
            ...prev,
            subCategory: { id: selectedId },
            dynamicValues: {
                ...prev.dynamicValues,
                'Sub-category': selectedSubName,
                'Sub Category': selectedSubName,
                'Subcategory': selectedSubName
            },
            technicalSpecs: {} // Reset tech specs on sub-category change
        }));

        // Fetch schema based on Sub-Category name
        if (selectedSubName) {
            try {
                const tokenHeader = token ? { Authorization: `Bearer ${token}` } : {};
                const res = await api.get(`/v1/schemas/category/${encodeURIComponent(selectedSubName)}`, { headers: tokenHeader });
                if (res.data?.schemaDefinition && res.data.schemaDefinition.length > 0) {
                    setCategorySchema(res.data.schemaDefinition);
                    return;
                }
            } catch (err) {
                console.log("No schema found for subcategory:", err);
            }
        }

        // Fallback: check if parent category has a schema
        const currentCatId = String(newAsset.category?.id || '');
        const parentCatName = categories.find(c => String(c.id) === currentCatId)?.name || '';
        if (parentCatName) {
            try {
                const tokenHeader = token ? { Authorization: `Bearer ${token}` } : {};
                const res = await api.get(`/v1/schemas/category/${encodeURIComponent(parentCatName)}`, { headers: tokenHeader });
                if (res.data?.schemaDefinition && res.data.schemaDefinition.length > 0) {
                    setCategorySchema(res.data.schemaDefinition);
                    return;
                }
            } catch (e) {
                // Ignore
            }
        }

        setCategorySchema([]);
    };

    const [validationErrors, setValidationErrors] = useState({});

    const [isEditMode, setIsEditMode] = useState(false);
    const [quickCategory, setQuickCategory] = useState({ name: '', active: true, fieldConfigs: [], subCategories: [] });

    // States for inline additions to existing category
    const [newSubCategories, setNewSubCategories] = useState([]);
    const [newFieldConfigs, setNewFieldConfigs] = useState([]);
    const [isSavingSchema, setIsSavingSchema] = useState(false);

    // State for managing field selection (keep/remove)
    const [selectedFields, setSelectedFields] = useState({});
    const [allocationFilter, setAllocationFilter] = useState(() => sessionStorage.getItem('ealmAssetAllocation') || 'ALL');
    const [noWarrantyFilter, setNoWarrantyFilter] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        return (params.get('warranty') || '').toLowerCase() === 'none';
    });

    // Add allocationFilter to the existing useEffect that saves filters, or create a new one just for this.
    useEffect(() => {
        sessionStorage.setItem('ealmAssetAllocation', allocationFilter);
    }, [allocationFilter]);

    // Pagination states
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    // Custom Input states
    const [customConditions, setCustomConditions] = useState([]);
    const [customStatuses, setCustomStatuses] = useState([]);
    const [templateColumns, setTemplateColumns] = useState([]);
    const [visibleColumns, setVisibleColumns] = useState(DEFAULT_VISIBLE_COLUMNS);


    // Generic dynamic options and custom input states
    const [dynamicOptions, setDynamicOptions] = useState({}); // { TYPE: [options] }
    const [locations, setLocations] = useState([]);
    const [activeCustomInputs, setActiveCustomInputs] = useState({}); // { fieldName: boolean }

    // Bulk Import states
    const [showImportModal, setShowImportModal] = useState(false);
    const [importFile, setImportFile] = useState(null);
    const [importing, setImporting] = useState(false);
    const [importResults, setImportResults] = useState(null);

    const customSelectStyles = {
        container: (provided) => ({
            ...provided,
            width: '100%',
            minWidth: 0,
            maxWidth: '100%',
            boxSizing: 'border-box'
        }),
        control: (provided, state) => ({
            ...provided,
            borderRadius: '8px',
            border: state.isFocused ? '1px solid var(--color-cta, #00B3A4)' : '1px solid #cbd5e1',
            fontSize: '0.84rem',
            color: '#1e293b',
            background: '#ffffff',
            minHeight: '38px',
            height: '38px',
            minWidth: 0,
            width: '100%',
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'center',
            boxShadow: state.isFocused
                ? '0 0 0 3px rgba(0, 179, 164, 0.15)'
                : 'none',
            '&:hover': {
                borderColor: '#94a3b8'
            }
        }),

        valueContainer: (provided) => ({
            ...provided,
            padding: '0 12px',
            height: '36px',
            minHeight: '36px',
            display: 'grid',
            alignItems: 'center',
            flex: '1 1 auto',
            minWidth: 0,
            overflow: 'hidden',
            boxSizing: 'border-box'
        }),

        indicatorSeparator: () => ({
            display: 'none'
        }),

        menuPortal: (base) => ({
            ...base,
            zIndex: 99999
        }),

        input: (provided) => ({
            ...provided,
            margin: 0,
            padding: 0,
            color: '#1e293b',
            fontSize: '0.84rem',
            lineHeight: 'normal',
            background: 'transparent',
            border: 'none',
            boxShadow: 'none',
            outline: 'none',
            minWidth: 0
        }),

        indicatorsContainer: (provided) => ({
            ...provided,
            height: '36px',
            display: 'flex',
            alignItems: 'center',
            flexShrink: 0,
            paddingRight: '4px'
        }),

        dropdownIndicator: (provided) => ({
            ...provided,
            padding: '0 6px',
            color: '#64748b',
            cursor: 'pointer',
            '&:hover': {
                color: '#1e293b'
            }
        }),

        clearIndicator: (provided) => ({
            ...provided,
            padding: '0 4px',
            color: '#94a3b8',
            cursor: 'pointer'
        }),

        menuPortal: (base) => ({
            ...base,
            zIndex: 99999
        }),

        menu: (provided) => ({
            ...provided,
            zIndex: 99999,
            minWidth: '100%',
            width: '100%',
            position: 'absolute',
            background: 'white',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
            borderRadius: '8px',
            border: '1px solid #e2e8f0'
        }),

        menuList: (provided) => ({
            ...provided,
            padding: '4px',
            overflowY: 'auto',
            borderRadius: '8px',
            zIndex: 99999
        }),

        option: (provided, state) => ({
            ...provided,
            width: '100%',
            minWidth: 0,
            whiteSpace: 'normal',
            padding: '6px 10px',
            fontSize: '0.82rem',
            borderRadius: '4px',
            backgroundColor: state.isSelected ? 'var(--color-cta, #00B3A4)' : (state.isFocused ? '#f0fdfa' : 'white'),
            color: state.isSelected ? '#ffffff' : '#334155',
            cursor: 'pointer',
            '&:active': {
                backgroundColor: '#ccfbf1'
            }
        }),

        singleValue: (provided) => ({
            ...provided,
            color: '#1e293b',
            fontSize: '0.84rem',
            lineHeight: '1.2',
            margin: 0,
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
        }),

        placeholder: (provided) => ({
            ...provided,
            color: '#94a3b8',
            fontSize: '0.84rem',
            lineHeight: '1.2',
            margin: 0,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
        })
    };

    const getCustomSelectStyles = (maxItems = 10) => {
        const itemHeight = 35;
        const totalHeight = maxItems * itemHeight;
        return {
            ...customSelectStyles,
            menuPortal: (base) => ({
                ...base,
                zIndex: 99999
            }),

            menu: (provided) => ({
                ...customSelectStyles.menu(provided),
                maxHeight: `${totalHeight}px`
            }),
            menuList: (provided) => ({
                ...customSelectStyles.menuList(provided),
                maxHeight: `${totalHeight}px`,
            })
        };
    };

    // State for import confirmation dialog
    const [showImportConfirm, setShowImportConfirm] = useState(false);
    const [pendingImport, setPendingImport] = useState(false);
    const [showViewModal, setShowViewModal] = useState(false);
    const [selectedAsset, setSelectedAsset] = useState(null);
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });

    // Dispose Modal States
    const [disposedAssets, setDisposedAssets] = useState([]);
    const [showDisposeModal, setShowDisposeModal] = useState(false);
    const [assetToDispose, setAssetToDispose] = useState(null);
    const [isDisposing, setIsDisposing] = useState(false);
    const [disposeForm, setDisposeForm] = useState({
        reason: '',
        method: '',
        disposalDate: new Date().toISOString().split('T')[0],
        disposalValue: '',
        notes: ''
    });

    const showToast = (message, type = 'success') => {
        const msgStr = message?.message || (typeof message === 'object' ? JSON.stringify(message) : String(message));
        setToast({ isOpen: true, message: msgStr, type });
    };

    const closeToast = () => {
        setToast(prev => ({ ...prev, isOpen: false }));
    };

    useEffect(() => {
        fetchCategories();
        fetchOptions();
        fetchEmployees();
        fetchAllocationsMap();
    }, []);

    useEffect(() => {
        fetchAssets();
    }, [idleFilter]);

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const qAssetId = params.get('assetId');
        if (qAssetId && Array.isArray(assets) && assets.length > 0) {
            const match = assets.find(a => String(a.id) === String(qAssetId));
            if (match) {
                setSelectedAsset(match);
                setShowViewModal(true);
            }
        }
    }, [location.search, assets]);

    // Reset pagination to first page when filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, categoryFilter, allocationFilter, statusFilter, warrantyFilter, noWarrantyFilter, idleFilter]);

    const isRetiredOrDisposedAsset = (a) => {
        const life = String(a?.lifecycleState || '').toUpperCase();
        if (life === 'DISPOSED' || life === 'ARCHIVED') return true;
        const st = String(a?.status || '').trim().toUpperCase();
        return st === 'DISPOSED' || st === 'RETIRED' || st === 'ARCHIVED';
    };

    const classifyAssetStatusCategory = (a) => {
        const raw = a?.status || a?.dynamicValues?.['Status'] || a?.dynamicValues?.['Asset Status'] || '';
        const effUpper = String(raw).trim().toUpperCase().replace(/\s+/g, '_');
        const life = String(a?.lifecycleState || '').toUpperCase();

        if (effUpper.includes('REPAIR') || effUpper.includes('MAINTENANCE') || life.includes('MAINTENANCE')) {
            return 'UNDER_REPAIR';
        }
        if (effUpper.includes('ALLOCAT') || effUpper.includes('ASSIGN') || effUpper === 'IN_USE'
            || effUpper === 'INUSE' || life.includes('ALLOCAT') || !!a?.assignedToEmployee) {
            return 'ALLOCATED';
        }
        if (effUpper.includes('DAMAG')) return 'DAMAGED';
        if (effUpper.includes('LOST')) return 'LOST';
        return 'IN_STOCK';
    };

    const getIstTodayStr = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

    const addDaysToDateStr = (ymd, days) => {
        const [y, m, d] = ymd.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d + days));
        return dt.toISOString().slice(0, 10);
    };

    // Memoized filtered assets for better performance
    const filteredAssets = useMemo(() => {
        let safeAssets = allocationFilter === 'DISPOSED'
            ? (Array.isArray(disposedAssets) ? disposedAssets : [])
            : (Array.isArray(assets) ? assets : []);
        if (allocationFilter === 'ASSIGNED') safeAssets = safeAssets.filter(a => !!a.assignedToEmployee || !!a.dynamicValues?.['Assigned To']);
        if (allocationFilter === 'UNASSIGNED') safeAssets = safeAssets.filter(a => !a.assignedToEmployee && !a.dynamicValues?.['Assigned To']);
        if (noWarrantyFilter) safeAssets = safeAssets.filter(a => !isRetiredOrDisposedAsset(a) && !a.warrantyEndDate);
        if (warrantyFilter && warrantyFilter !== 'ALL') {
            const today = getIstTodayStr();
            const plus30 = addDaysToDateStr(today, 30);
            const plus31 = addDaysToDateStr(today, 31);
            const plus60 = addDaysToDateStr(today, 60);
            const plus61 = addDaysToDateStr(today, 61);
            const plus90 = addDaysToDateStr(today, 90);
            safeAssets = safeAssets.filter(a => {
                if (isRetiredOrDisposedAsset(a) || !a.warrantyEndDate) return false;
                const wDate = String(a.warrantyEndDate).slice(0, 10);
                if (warrantyFilter === 'expired') return wDate < today;
                if (warrantyFilter === '0-30') return wDate >= today && wDate <= plus30;
                if (warrantyFilter === '31-60') return wDate >= plus31 && wDate <= plus60;
                if (warrantyFilter === '61-90') return wDate >= plus61 && wDate <= plus90;
                return true;
            });
        }
        if (categoryFilter !== 'ALL') {
            safeAssets = safeAssets.filter(a => {
                const catId = a.category?.id?.toString();
                const catName = a.category?.name;
                const parentCatId = a.category?.parentCategory?.id?.toString();
                const parentCatName = a.category?.parentCategory?.name;
                const subCatId = a.subCategory?.id?.toString();
                const subCatName = a.subCategory?.name;
                return catId === categoryFilter.toString() || catName === categoryFilter ||
                    parentCatId === categoryFilter.toString() || parentCatName === categoryFilter ||
                    subCatId === categoryFilter.toString() || subCatName === categoryFilter;
            });
        }
        if (statusFilter && statusFilter !== 'ALL') {
            safeAssets = safeAssets.filter(a => {
                const statusLower = statusFilter.toLowerCase();
                if (statusLower === 'in_repair') {
                    return !isRetiredOrDisposedAsset(a) && classifyAssetStatusCategory(a) === 'UNDER_REPAIR';
                }
                if (statusLower === 'available') {
                    return !isRetiredOrDisposedAsset(a) && classifyAssetStatusCategory(a) === 'IN_STOCK';
                }
                const raw = (a.status || a.dynamicValues?.['Status'] || a.dynamicValues?.['Asset Status'] || '').toUpperCase();
                const life = (a.lifecycleState || '').toUpperCase();
                if (statusFilter === 'IN_STOCK') {
                    const isRepair = raw.includes('REPAIR') || raw.includes('MAINTENANCE') || life.includes('MAINTENANCE');
                    const isAlloc = raw.includes('ALLOCAT') || raw.includes('ASSIGN') || raw === 'IN_USE' || life.includes('ALLOCAT') || !!a.assignedToEmployee;
                    const isDamagedOrLost = raw.includes('DAMAG') || raw.includes('LOST');
                    return !isRepair && !isAlloc && !isDamagedOrLost;
                }
                if (statusFilter === 'MAINTENANCE') {
                    return raw.includes('REPAIR') || raw.includes('MAINTENANCE') || raw.includes('DAMAG') || raw.includes('LOST') || life.includes('MAINTENANCE');
                }
                return raw === statusFilter.toUpperCase();
            });
        }

        const searchTerms = searchTerm.toLowerCase().trim().split(/\s+/).filter(Boolean);

        // Full phrase (unsplit) for exact category/subcategory matching
        const fullPhrase = searchTerm.toLowerCase().trim();
        // Multi-word search (e.g. "Mobile Phones") — require full phrase match on category
        const isMultiWordSearch = searchTerms.length > 1;

        if (searchTerms.length === 0) return safeAssets.sort((a, b) => {
            if (a.createdAt && b.createdAt) {
                return new Date(b.createdAt) - new Date(a.createdAt);
            }
            return b.id - a.id;
        });

        const isMatch = (val, searchStr) => {
            if (val === null || val === undefined || val === '') return false;
            const strVal = String(val).toLowerCase();
            if (strVal.includes(searchStr)) return true;

            // Date-specific matching
            if (typeof val === 'string' && val.length >= 10 && !isNaN(Date.parse(val))) {
                const d = new Date(val);
                const day = String(d.getDate()).padStart(2, '0');
                const month = String(d.getMonth() + 1).padStart(2, '0');
                const formatted = `${day}-${month}-${d.getFullYear()}`;
                if (formatted.includes(searchStr)) return true;
                const formatted2 = `${day}/${month}/${d.getFullYear()}`;
                if (formatted2.includes(searchStr)) return true;
            }
            return false;
        };

        return safeAssets.filter(asset => {
            // For multi-word searches, check category/subcategory against the FULL phrase
            // This prevents "Mobile Phones" from incorrectly matching "Mobile Devices"
            const catName = (asset.category?.name || '').toLowerCase();
            const subCatName = (asset.subCategory?.name || '').toLowerCase();
            const dynCatName = (asset.dynamicValues?.['Category'] || '').toLowerCase();
            const dynSubCatName = (asset.dynamicValues?.['Sub-category'] || '').toLowerCase();
            const categoryMatchesFull =
                catName.includes(fullPhrase) ||
                subCatName.includes(fullPhrase) ||
                dynCatName.includes(fullPhrase) ||
                dynSubCatName.includes(fullPhrase);

            return searchTerms.every(term => {
                // Get the asset status from multiple possible locations
                const statusText = String(
                    asset.dynamicValues?.['Status'] ||
                    asset.dynamicValues?.['Asset Status'] ||
                    asset.status ||
                    ''
                ).toLowerCase();

                const lifecycleText = String(asset.lifecycleState || '').toLowerCase().replace(/_/g, ' ');

                // Priority 1: Check if search matches status exactly or a significant partial match
                if (statusText.includes(term) || lifecycleText.includes(term)) return true;

                // Priority 2: Search in specific core asset fields
                const coreFieldsSearch = [
                    asset.assetTag,
                    asset.assetModelName,
                    asset.serialNumber,
                    asset.configuration,
                    asset.location,
                    asset.price,
                    asset.description,
                    asset.conditionAtStock
                ].some(val => isMatch(val, term));

                // Priority 3: Search in employee details
                const employeeSearch = [
                    asset.assignedToEmployee?.firstName,
                    asset.assignedToEmployee?.lastName,
                    asset.assignedToEmployee?.employeeId,
                    (asset.assignedToEmployee?.firstName && asset.assignedToEmployee?.lastName ? `${asset.assignedToEmployee.firstName} ${asset.assignedToEmployee.lastName}` : '')
                ].some(e => isMatch(e, term));

                // Priority 4: Search in dynamic values (excluding Category/Sub-category as they have dedicated filters)
                const dynamicSearch = Object.entries(asset.dynamicValues || {}).some(([key, v]) => {
                    const keyLower = key.toLowerCase();
                    if (keyLower === 'status' || keyLower === 'asset status') return false;
                    if (keyLower === 'category' || keyLower === 'sub-category') return false;
                    return isMatch(v, term);
                });

                return categoryMatchesFull || statusText.includes(term) || lifecycleText.includes(term) || coreFieldsSearch || employeeSearch || dynamicSearch;
            });
        }).sort((a, b) => {
            if (a.createdAt && b.createdAt) {
                return new Date(b.createdAt) - new Date(a.createdAt);
            }
            return b.id - a.id;
        });
    }, [assets, disposedAssets, searchTerm, allocationFilter, categoryFilter, statusFilter, warrantyFilter, noWarrantyFilter]);

    // Dynamic counts for Header display & Status filter pills
    const assetCounts = useMemo(() => {
        const safeAssets = Array.isArray(assets) ? assets : [];
        const total = safeAssets.length;
        const assigned = safeAssets.filter(a => !!a.assignedToEmployee || !!a.dynamicValues?.['Assigned To']).length;
        const unassigned = Math.max(0, total - assigned);
        const disposed = Array.isArray(disposedAssets) ? disposedAssets.length : 0;
        const uniqueCategories = new Set(
            safeAssets
                .map(a => a.category?.id || a.category?.name)
                .filter(Boolean)
        ).size;
        return {
            total,
            assigned,
            unassigned,
            disposed,
            categoriesCount: uniqueCategories
        };
    }, [assets, disposedAssets]);

    // Calculate pagination slices
    const indexOfLastAsset = currentPage * itemsPerPage;
    const indexOfFirstAsset = indexOfLastAsset - itemsPerPage;
    const currentAssets = filteredAssets.slice(indexOfFirstAsset, indexOfLastAsset);
    const totalPages = Math.ceil(filteredAssets.length / itemsPerPage);

    // Persist visible columns to localStorage whenever they change
    useEffect(() => {
        if (visibleColumns && visibleColumns.length > 0) {
            localStorage.setItem('assetInventoryVisibleColumns_v8', JSON.stringify(visibleColumns.filter(c => !isExcludedFromTable(c))));
        }
    }, [visibleColumns]);

    const fetchEmployees = async () => {
        if (!token) return;
        // Optimization: Use session cache if available
        if (window._employees_cache) {
            setEmployees(window._employees_cache);
            return;
        }
        try {
            const res = await api.get('/employees', { headers: { Authorization: `Bearer ${token}` } });
            const data = Array.isArray(res.data) ? res.data : (res.data?.content || []);
            window._employees_cache = data;
            setEmployees(data);
        } catch (error) {
            console.error("Error fetching employees", error);
        }
    };

    const fetchAllocationsMap = async () => {
        if (!token) return;
        try {
            const res = await api.get('/assets/allocations?size=500', { headers: { Authorization: `Bearer ${token}` } });
            const allocs = Array.isArray(res.data) ? res.data : (res.data?.content || []);
            const map = {};
            allocs.forEach(alloc => {
                // Only keep active allocations (no returnDate)
                const isReturned = alloc.returnDate || (alloc.conditionAtReturn && !alloc.active);
                if (!isReturned) {
                    if (alloc.asset?.id) {
                        map[alloc.asset.id] = alloc;
                    }
                    if (alloc.asset?.assetTag) {
                        map[alloc.asset.assetTag] = alloc;
                    }
                }
            });
            setActiveAllocationsMap(map);
        } catch (error) {
            console.error('Error fetching allocations map', error);
        }
    };

    const fetchOptions = async () => {
        if (!token) return;
        try {
            const batchRes = await api.get(`/assets/options/batch?types=STATUS&types=CONDITION&types=TEMPLATE_COLUMN&types=LOCATION&t=${new Date().getTime()}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = batchRes.data || {};

            setCustomStatuses((data.STATUS || []).map(opt => opt.value).filter(val => val.toUpperCase().replace(/_/g, '') !== 'ININVENTORY'));
            setCustomConditions((data.CONDITION || []).map(opt => opt.value));
            setLocations((data.LOCATION || []).map(opt => opt.value));
            const templateData = data.TEMPLATE_COLUMN || [];
            // Preserve all columns returned from the API as they carry the user's sort order
            const filteredTemplateData = templateData;
            setTemplateColumns(filteredTemplateData);
            const templateNames = filteredTemplateData.map(c => c.value);
            const coreDefaults = ['Asset', 'Ownership Model', 'Assigned To', 'Status', 'Location', 'Price', 'Category', 'Sub-category', 'Serial Number', 'Condition'];

            setVisibleColumns(buildOrderedVisibleColumns(filteredTemplateData));

            console.log('Template columns loaded and synced:', filteredTemplateData);
            console.log('Mandatory template columns:', filteredTemplateData.filter(col => col.mandatory === true));
        } catch (error) {
            console.error("Error fetching options", error);
        }
    };

    const fetchDynamicOptions = async (type) => {
        if (!token || !type || ['TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'FILE_UPLOAD'].includes(type) || type === 'DROPDOWN') return;
        if (dynamicOptions[type]) return; // Already fetched or fetching

        // Mark as fetching with empty array to avoid duplicate calls
        setDynamicOptions(prev => ({ ...prev, [type]: [] }));

        try {
            const res = await api.get(`/assets/options/${type}`, { headers: { Authorization: `Bearer ${token}` } });
            setDynamicOptions(prev => ({ ...prev, [type]: res.data.map(opt => opt.value) }));
        } catch (error) {
            console.error(`Error fetching options for ${type}`, error);
        }
    };

    const handleViewClick = (asset) => {
        setSelectedAsset(asset);
        setShowViewModal(true);
    };

    const fetchAssets = async () => {
        if (!token) return;
        setLoading(true);
        try {
            const params = { userId: employeeId };
            if (viewContext) {
                params.viewContext = viewContext;
            }
            if (idleFilter && idleFilter !== 'ALL') {
                params.idle = idleFilter;
                params.status = 'available';
            }

            const [response, disposedResponse] = await Promise.all([
                api.get(`/assets`, {
                    headers: { Authorization: `Bearer ${token}` },
                    params
                }),
                viewContext !== 'TEAM'
                    ? api.get(`/assets/disposed`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] }))
                    : Promise.resolve({ data: [] })
            ]);
            setDisposedAssets(Array.isArray(disposedResponse?.data) ? disposedResponse.data : []);
            console.log("Assets fetched successfully:", response.data);

            // Debug: Log each asset's status to identify discrepancies
            (response.data || []).forEach((asset, index) => {
                console.log(`DEBUG Asset ${index + 1}:`, {
                    id: asset.id,
                    assetTag: asset.assetTag,
                    dynamicStatus: asset.dynamicValues?.['Status'],
                    dynamicAssetStatus: asset.dynamicValues?.['Asset Status'],
                    entityStatus: asset.status,
                    finalDisplayStatus: asset.dynamicValues?.['Status'] || asset.dynamicValues?.['Asset Status'] || asset.status || 'IN_STOCK'
                });
            });

            // Sort assets by creation date (newest first) - fallback sorting
            const sortedAssets = (response.data || []).sort((a, b) => {
                // Sort by creation date (newest first) - fallback sorting
                if (a.createdAt && b.createdAt) {
                    return new Date(b.createdAt) - new Date(a.createdAt);
                }
                // Fallback to id sorting (higher id = newer)
                return b.id - a.id;
            });
            setAssets(sortedAssets);
            setTotalAssetsCount(sortedAssets.length);
        } catch (error) {
            console.error("Error fetching assets:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleFieldSelection = (fieldName, isSelected) => {
        setSelectedFields(prev => ({
            ...prev,
            [fieldName]: isSelected
        }));
    };

    const fetchCategories = async () => {
        try {
            const tokenHeader = token ? { Authorization: `Bearer ${token}` } : {};
            const response = await api.get(`/assets/categories?t=${new Date().getTime()}`, {
                headers: tokenHeader
            });
            let data = response.data || [];

            // Retain all active categories from backend database
            data = data.filter(c => c.active !== false);

            window._categories_cache = data;
            setCategories(data);
        } catch (error) {
            console.error("Error fetching categories", error);
        }
    };

    const handleQuickAddCategory = async () => {
        if (!quickCategory.name.trim()) {
            showToast("Category name is required");
            return;
        }
        setLoading(true);
        try {
            const response = await api.post('/assets/categories', {
                name: quickCategory.name,
                active: quickCategory.active,
                fieldConfigs: quickCategory.fieldConfigs
            }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            const mainId = response.data.id;

            for (const subName of quickCategory.subCategories) {
                if (!subName.trim()) continue;
                await api.post('/assets/categories', {
                    name: subName,
                    active: true,
                    fieldConfigs: [],
                    parentCategory: { id: mainId }
                }, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            }

            await fetchCategories();
            handleCategoryChange(mainId);
            setQuickCategory({ name: '', active: true, fieldConfigs: [], subCategories: [] });
        } catch (error) {
            showToast(error.response?.data?.message || "Error adding category");
        } finally {
            setLoading(false);
        }
    };

    const handleSaveSchemaUpdates = async () => {
        if (!newAsset.category.id) return;
        setIsSavingSchema(true);
        try {
            for (const subName of newSubCategories) {
                if (!subName.trim()) continue;
                await api.post('/assets/categories', {
                    name: subName,
                    active: true,
                    fieldConfigs: [],
                    parentCategory: { id: newAsset.category.id }
                }, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            }

            if (newFieldConfigs.length > 0) {
                const currentCat = categories.find(c => String(c.id) === String(newAsset.category.id));
                const updatedFields = [...(currentCat.fieldConfigs || []), ...newFieldConfigs];
                await api.put(`/assets/categories/${newAsset.category.id}`, {
                    ...currentCat,
                    fieldConfigs: updatedFields
                }, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            }

            await fetchCategories();
            setNewSubCategories([]);
            setNewFieldConfigs([]);
            showToast("Category updated successfully");
        } catch (error) {
            showToast("Error updating category schema");
        } finally {
            setIsSavingSchema(false);
        }
    };

    const getStatusClass = (status) => {
        switch (status) {
            case 'IN_STOCK':
                return 'badge-success';
            case 'ALLOCATED':
                return 'badge-warning';
            case 'MAINTENANCE':
                return 'badge-danger';
            case 'DISPOSED':
                return 'badge-secondary';
            default:
                return 'badge-info';
        }
    };

    const handleSave = async () => {
        // Helper to find the EXACT casing from templateColumns for core fields
        const getTemplateKey = (standardName, variants = []) => {
            const allVariants = [standardName, ...variants];
            const match = templateColumns.find(col =>
                allVariants.some(v => v.toLowerCase().trim() === col.value.toLowerCase().trim())
            );
            return match ? match.value : standardName;
        };

        const categoryKey = getTemplateKey('Category');
        const subCategoryKey = getTemplateKey('Sub-category', ['Sub-Category', 'subcategory']);
        const statusKey = getTemplateKey('Status', ['Asset Status', 'AssetStatus']);
        const conditionKey = getTemplateKey('Condition', ['Condition At Stock', 'Asset Condition']);
        const tagKey = getTemplateKey('Asset Tag', ['AssetTag']);
        const serialKey = getTemplateKey('Serial Number', ['SerialNumber']);
        const locationKey = getTemplateKey('Location');
        const priceKey = getTemplateKey('Price');

        // Prepare all dynamic values - start with current state
        const allDynamicValues = { ...newAsset.dynamicValues };

        // Helper to set values while avoiding duplicate case-insensitive keys
        const setVal = (key, val) => {
            if (val === null || val === undefined || (typeof val === 'string' && val.trim() === '')) {
                // If value is empty, remove any existing case-insensitive matches
                Object.keys(allDynamicValues).forEach(k => {
                    if (k.toLowerCase().trim() === key.toLowerCase().trim()) {
                        delete allDynamicValues[k];
                    }
                });
                return;
            }

            // Find any existing case-insensitive match
            const existingKey = Object.keys(allDynamicValues).find(k => k.toLowerCase().trim() === key.toLowerCase().trim());

            // If the existing key is DIFFERENT from the one we want to set (case-wise), remove it to avoid DB constraint issues
            if (existingKey && existingKey !== key) {
                delete allDynamicValues[existingKey];
            }

            allDynamicValues[key] = val;
        };

        // Finalize values for core fields from their primary state
        // Use ?? (nullish coalescing) so an intentionally blank value from state is respected
        // rather than falling back to stale dynamicValues entries
        const finalStatus = newAsset.status ?? newAsset.dynamicValues?.[statusKey] ?? newAsset.dynamicValues?.[
            'Status'] ?? newAsset.dynamicValues?.[
            'Asset Status'] ?? '';
        const finalCondition = newAsset.conditionAtStock ?? newAsset.dynamicValues?.[conditionKey] ?? newAsset.dynamicValues?.[
            'Condition'] ?? newAsset.dynamicValues?.[
            'Condition At Stock'] ?? '';
        const finalTag = newAsset.assetTag ?? newAsset.dynamicValues?.[tagKey] ?? newAsset.dynamicValues?.[
            'Asset Tag'] ?? '';
        const finalSerial = (newAsset.serialNumber !== undefined && newAsset.serialNumber !== null)
            ? newAsset.serialNumber
            : (newAsset.dynamicValues?.[serialKey] ?? newAsset.dynamicValues?.[
                'Serial Number'] ?? '');
        const finalLocation = newAsset.location ?? newAsset.dynamicValues?.[locationKey] ?? newAsset.dynamicValues?.[
            'Location'] ?? '';
        const finalPrice = newAsset.price ?? newAsset.dynamicValues?.[priceKey] ?? newAsset.dynamicValues?.[
            'Price'] ?? '';

        // Category & Sub-category (Only overwrite if we have actual new values in state)
        if (newAsset.category?.id) {
            const catName = categories.find(c => String(c.id) === String(newAsset.category.id))?.name;
            if (catName) {
                setVal('Category', catName);
                setVal('Asset Category', catName);
                if (categoryKey) setVal(categoryKey, catName);
            }
        }
        if (newAsset.subCategory?.id) {
            const subName = categories.find(c => String(c.id) === String(newAsset.subCategory.id))?.name;
            if (subName) {
                setVal('Sub-category', subName);
                setVal('Sub Category', subName);
                setVal('Subcategory', subName);
                if (subCategoryKey) setVal(subCategoryKey, subName);
            }
        }

        const modelVal = allDynamicValues['Asset Model Name'] || allDynamicValues['Asset Model'] || allDynamicValues['Model Name'] || allDynamicValues['Model'] || newAsset.assetModelName || newAsset.name;
        if (modelVal) {
            setVal('Asset Model Name', modelVal);
            setVal('Asset Model', modelVal);
            setVal('Model', modelVal);
        }

        const configVal = allDynamicValues['Configurations'] || allDynamicValues['Configuration'] || (newAsset.technicalSpecs && Object.keys(newAsset.technicalSpecs).length > 0 && Object.values(newAsset.technicalSpecs).some(v => v && String(v).trim() !== ''));
        if (configVal && typeof configVal === 'string') {
            setVal('Configurations', configVal);
            setVal('Configuration', configVal);
        }

        const ownerVal = allDynamicValues['Ownership Model'] || allDynamicValues['Ownership'] || allDynamicValues['Owner'] || newAsset.ownershipModel;
        if (ownerVal) {
            setVal('Ownership Model', ownerVal);
            setVal('Ownership', ownerVal);
        }

        // Always call setVal for all core fields — setVal handles deletion of empty values internally.
        // This ensures that if the user clears a field, it is properly removed from dynamicValues.
        setVal('Status', finalStatus);
        setVal('Asset Status', finalStatus);
        if (statusKey) setVal(statusKey, finalStatus);

        setVal('Condition', finalCondition);
        setVal('Condition At Stock', finalCondition);
        if (conditionKey) setVal(conditionKey, finalCondition);

        setVal('Asset Tag', finalTag);
        if (tagKey) setVal(tagKey, finalTag);

        // Serial Number: always write — empty value will delete old entry via setVal
        setVal('Serial Number', finalSerial);
        setVal('Serial No', finalSerial);
        if (serialKey) setVal(serialKey, finalSerial);

        setVal('Location', finalLocation);
        setVal('Asset Location', finalLocation);
        if (locationKey) setVal(locationKey, finalLocation);

        setVal('Price', finalPrice);
        if (priceKey) setVal(priceKey, finalPrice);


        // Clean up empty values ONLY (but keep 0 or other falsy values that are valid data)
        Object.keys(allDynamicValues).forEach(key => {
            const v = allDynamicValues[key];
            if (v === null || v === undefined || (typeof v === 'string' && v.trim() === '')) {
                delete allDynamicValues[key];
            }
        });

        console.log("Final compiled dynamic values for validation:", allDynamicValues);

        // 1. Structural Validation (Strict)
        const errors = {};
        const missingFieldNames = [];

        if (!newAsset.category?.id) {
            errors['Category'] = true;
            missingFieldNames.push('Category');
        }

        const modelValCheck = allDynamicValues['Asset Model Name'] || allDynamicValues['Asset Model'] || allDynamicValues['Model Name'] || allDynamicValues['Model'] || newAsset.assetModelName || newAsset.name;
        if (!modelValCheck || String(modelValCheck).trim() === '') {
            errors['Asset Model Name'] = true;
            errors['Asset Model'] = true;
            missingFieldNames.push('Asset Model');
        }

        if (!finalSerial || String(finalSerial).trim() === '') {
            errors['Serial Number'] = true;
            missingFieldNames.push('Serial Number');
        }

        const ownerValCheck = allDynamicValues['Ownership Model'] || allDynamicValues['Ownership'] || allDynamicValues['Owner'] || newAsset.ownershipModel;
        if (!ownerValCheck || String(ownerValCheck).trim() === '') {
            errors['Ownership Model'] = true;
            errors['Owner'] = true;
            missingFieldNames.push('Owner');
        }

        if (!finalLocation || String(finalLocation).trim() === '') {
            errors['Location'] = true;
            missingFieldNames.push('Location');
        }

        if (!finalStatus || String(finalStatus).trim() === '') {
            errors['Asset Status'] = true;
            errors['Status'] = true;
            missingFieldNames.push('Status');
        }

        const configValCheck = allDynamicValues['Configurations'] || allDynamicValues['Configuration'] || (newAsset.technicalSpecs && Object.keys(newAsset.technicalSpecs).length > 0 && Object.values(newAsset.technicalSpecs).some(v => v && String(v).trim() !== ''));
        if (!configValCheck || String(configValCheck).trim() === '') {
            errors['Configurations'] = true;
            missingFieldNames.push('Configurations');
        }

        // 2. Template Mandatory Validation
        const mandatoryColumns = templateColumns.filter(col => col.mandatory === true);
        const EXCLUDED_FROM_MANDATORY_CHECK = new Set(['SI_NO', 'ACTIONS', 'ASSET_TAG', 'EMP_ID', 'EMP_NAME', 'ALLOCATED_DATE', 'ASSIGNED_TO']);

        mandatoryColumns.forEach(col => {
            const cKey = col.fieldKey || getCanonicalColKey(col.value, templateColumns);
            if (EXCLUDED_FROM_MANDATORY_CHECK.has(cKey)) {
                return; // SI No, EMP ID, etc. are not form fields when registering an asset
            }
            if (cKey === 'CATEGORY' && newAsset.category?.id) return;
            if (cKey === 'SUB_CATEGORY' && newAsset.subCategory?.id) return;
            if (cKey === 'LOCATION' && finalLocation && String(finalLocation).trim() !== '') return;
            if (cKey === 'STATUS' && finalStatus && String(finalStatus).trim() !== '') return;
            if (cKey === 'OWNERSHIP' && ownerValCheck && String(ownerValCheck).trim() !== '') return;
            if (cKey === 'CONFIGURATION' && configValCheck && String(configValCheck).trim() !== '') return;

            // Check lookup case-insensitively or via canonical key
            const matchKey = Object.keys(allDynamicValues).find(k => {
                if (k.toLowerCase().trim() === col.value.toLowerCase().trim()) return true;
                if (cKey && getCanonicalColKey(k, templateColumns) === cKey) return true;
                return false;
            });
            const val = matchKey ? allDynamicValues[matchKey] : null;

            if (!val || String(val).trim() === '') {
                errors[col.value] = true;
                missingFieldNames.push(col.value);
            }
        });

        // Update UI state with errors
        setValidationErrors(errors);

        if (missingFieldNames.length > 0) {
            const uniqueMissingFields = [...new Set(missingFieldNames)];
            showToast(`Please fill in the following required fields: ${uniqueMissingFields.join(', ')}`);
            return;
        }

        if (newAsset.purchaseDate && newAsset.warrantyEndDate && newAsset.warrantyEndDate < newAsset.purchaseDate) {
            showToast("Warranty End Date must be on or after Purchase Date");
            return;
        }

        try {
            // Send only dynamic values and technicalSpecs
            const assetToSave = {
                id: newAsset.id, // Include ID for edit mode
                category: { id: newAsset.category.id },
                subCategory: newAsset.subCategory.id ? { id: newAsset.subCategory.id } : null,
                purchaseDate: newAsset.purchaseDate || null,
                warrantyEndDate: newAsset.warrantyEndDate || null,
                dynamicValues: allDynamicValues,
                technicalSpecs: newAsset.technicalSpecs || null,
                assignedToEmployee: newAsset.assignedToEmployee,
                notes: newAsset.notes
            };

            console.log("Saving asset. isEditMode:", isEditMode, "Payload:", assetToSave);
            console.log("allDynamicValues:", allDynamicValues);
            console.log("newAsset.dynamicValues:", newAsset.dynamicValues);
            console.log("templateColumns:", templateColumns);

            const currentCreator = sessionStorage.getItem("employeeId") && sessionStorage.getItem("employeeName")
                ? `${sessionStorage.getItem("employeeId")} - ${sessionStorage.getItem("employeeName")}`
                : (sessionStorage.getItem("employeeName") || 'ADMIN');

            console.log("Saving asset with creator:", currentCreator);

            if (isEditMode) {
                console.log("Updating asset payload:", assetToSave);
                await api.put(`/assets/${assetToSave.id}?userId=${currentCreator}`, assetToSave, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                showToast("Asset updated successfully");
            } else {
                console.log("Creating new asset:", assetToSave);
                await api.post(`/assets?userId=${currentCreator}`, assetToSave, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                showToast("Asset registered successfully");
            }
            // Parallel execution for better performance
            await Promise.all([fetchAssets(), onAssetChange?.()]);
            console.log("Assets refreshed. Closing modal.");
            setShowModal(false);
            setNewAsset({ assetTag: '', serialNumber: '', category: { id: '' }, subCategory: { id: '' }, dynamicValues: {}, conditionAtStock: '', location: '', status: '', price: '' });
            setIsEditMode(false);
            setSelectedFields({});
            setValidationErrors({});
        } catch (error) {
            console.error("DEBUG: Save error details:", error);
            if (error.response) {
                console.error("DEBUG: Server response data:", error.response.data);
                console.error("DEBUG: Server response status:", error.response.status);
            }
            showToast(error.response?.data || "Error saving asset", 'error');
        }
    };

    const handleEditClick = (asset) => {
        console.log("DEBUG: Editing asset:", asset);
        setIsEditMode(true);

        const dynamicValues = asset.dynamicValues || {};

        // Helper for case-insensitive lookup
        const getVal = (variants) => {
            const matchKey = Object.keys(dynamicValues).find(k =>
                variants.some(v => v.toLowerCase().trim() === k.toLowerCase().trim())
            );
            return matchKey ? dynamicValues[matchKey] : null;
        };

        // Extract values from database (checking dynamic map first, then top-level fields)
        const actualStatus = getVal(['Status', 'Asset Status', 'AssetStatus']) || asset.status || '';
        const actualCondition = getVal(['Condition', 'Condition At Stock', 'Asset Condition']) || asset.conditionAtStock || '';
        const actualTag = getVal(['Asset Tag', 'AssetTag', 'Tag']) || asset.assetTag || '';
        const actualSerial = getVal(['Serial Number', 'SerialNumber', 'Serial']) || asset.serialNumber || '';
        const actualLocation = getVal(['Location', 'Asset Location']) || asset.location || '';
        const actualPrice = getVal(['Price', 'Asset Price']) || asset.price || '';

        const mappedAsset = {
            id: asset.id,
            category: { id: asset.category?.id || '' },
            subCategory: { id: asset.subCategory?.id || '' },
            dynamicValues: { ...dynamicValues },
            technicalSpecs: asset.technicalSpecs ? { ...asset.technicalSpecs } : {},
            assignedToEmployee: asset.assignedToEmployee || null,
            notes: asset.notes || '',
            // Populate structural fields
            assetTag: actualTag,
            serialNumber: actualSerial,
            status: actualStatus,
            conditionAtStock: actualCondition,
            location: actualLocation,
            price: actualPrice
        };

        // CRITICAL: Normalize ALL fields from the template to use the EXACT casing from the currently loaded configuration
        // This handles core fields AND any custom dynamic fields added via Admin
        templateColumns.forEach(col => {
            const templateKey = col.value;
            const lowerTemplateKey = templateKey.toLowerCase().trim();

            // Core field mapping variants
            let variants = [templateKey];
            let actualValueForCoreField = null;

            if (lowerTemplateKey === 'status' || lowerTemplateKey === 'asset status') {
                variants = ['Status', 'Asset Status', 'AssetStatus'];
                actualValueForCoreField = actualStatus;
            } else if (lowerTemplateKey === 'condition' || lowerTemplateKey === 'condition at stock' || lowerTemplateKey === 'asset condition') {
                variants = ['Condition', 'Condition At Stock', 'Asset Condition'];
                actualValueForCoreField = actualCondition;
            } else if (lowerTemplateKey === 'asset tag' || lowerTemplateKey === 'tag') {
                variants = ['Asset Tag', 'AssetTag', 'Tag'];
                actualValueForCoreField = actualTag;
            } else if (lowerTemplateKey === 'serial number' || lowerTemplateKey === 'serial') {
                variants = ['Serial Number', 'SerialNumber', 'Serial'];
                actualValueForCoreField = actualSerial;
            } else if (lowerTemplateKey === 'location') {
                variants = ['Location', 'Asset Location'];
                actualValueForCoreField = actualLocation;
            } else if (lowerTemplateKey === 'price') {
                variants = ['Price', 'Asset Price'];
                actualValueForCoreField = actualPrice;
            }

            // Find the best matching value from current asset data (dynamic map or top-level field)
            // Prioritize the already calculated 'actual' values for core fields to ensure entity data is captured
            const matchedValue = actualValueForCoreField || getVal(variants) || asset[templateKey] || asset[templateKey.charAt(0).toLowerCase() + templateKey.slice(1).replace(/ /g, '')] || '';

            // Set the value using the exact template key
            mappedAsset.dynamicValues[templateKey] = matchedValue;

            // Also ensure the primary state is updated for core fields
            if (lowerTemplateKey === 'status' || lowerTemplateKey === 'asset status') mappedAsset.status = matchedValue;
            if (lowerTemplateKey === 'condition' || lowerTemplateKey === 'condition at stock' || lowerTemplateKey === 'asset condition') mappedAsset.conditionAtStock = matchedValue;
            if (lowerTemplateKey === 'asset tag' || lowerTemplateKey === 'tag') mappedAsset.assetTag = matchedValue;
            if (lowerTemplateKey === 'serial number' || lowerTemplateKey === 'serial') mappedAsset.serialNumber = matchedValue;
            if (lowerTemplateKey === 'location') mappedAsset.location = matchedValue;
            if (lowerTemplateKey === 'price') mappedAsset.price = matchedValue;
        });

        // Ensure canonical fallbacks for common keys used in form logic and backend sync
        if (actualStatus) {
            mappedAsset.dynamicValues['Status'] = actualStatus;
            mappedAsset.dynamicValues['Asset Status'] = actualStatus;
        }
        if (actualCondition) {
            mappedAsset.dynamicValues['Condition'] = actualCondition;
            mappedAsset.dynamicValues['Condition At Stock'] = actualCondition;
        }
        if (actualTag) {
            mappedAsset.dynamicValues['Asset Tag'] = actualTag;
            mappedAsset.dynamicValues['AssetTag'] = actualTag;
        }
        if (actualSerial) {
            mappedAsset.dynamicValues['Serial Number'] = actualSerial;
            mappedAsset.dynamicValues['Serial No'] = actualSerial;
            mappedAsset.dynamicValues['SerialNumber'] = actualSerial;
        }
        const actualModel = getVal(['Asset Model Name', 'Asset Model', 'Model Name', 'Model']) || asset.assetModelName || asset.name || '';
        if (actualModel) {
            mappedAsset.dynamicValues['Asset Model Name'] = actualModel;
            mappedAsset.dynamicValues['Asset Model'] = actualModel;
            mappedAsset.dynamicValues['Model'] = actualModel;
        }
        const actualConfig = getVal(['Configurations', 'Configuration', 'Config', 'Specifications']) || asset.configuration || asset.configurations || '';
        mappedAsset.purchaseDate = asset.purchaseDate || '';
        mappedAsset.warrantyEndDate = asset.warrantyEndDate || '';
        if (actualConfig) {
            mappedAsset.dynamicValues['Configurations'] = actualConfig;
            mappedAsset.dynamicValues['Configuration'] = actualConfig;
        }
        const actualOwnership = getVal(['Ownership Model', 'Ownership', 'Owner']) || asset.ownershipModel || '';
        if (actualOwnership) {
            mappedAsset.dynamicValues['Ownership Model'] = actualOwnership;
            mappedAsset.dynamicValues['Ownership'] = actualOwnership;
        }
        const actualCategory = asset.category?.name || getVal(['Category', 'Asset Category']) || '';
        if (actualCategory) {
            mappedAsset.dynamicValues['Category'] = actualCategory;
            mappedAsset.dynamicValues['Asset Category'] = actualCategory;
        }
        const actualSubCategory = asset.subCategory?.name || getVal(['Sub-category', 'Sub Category', 'Subcategory']) || '';
        if (actualSubCategory) {
            mappedAsset.dynamicValues['Sub-category'] = actualSubCategory;
        }

        console.log("DEBUG: Final mapped asset for edit:", mappedAsset);
        setNewAsset(mappedAsset);
        setValidationErrors({}); // Clear old errors

        // Populate visibility selections based on ALL fields present in the template or dynamic values
        const selections = {};
        templateColumns.forEach(col => { selections[col.value] = true; });
        Object.keys(mappedAsset.dynamicValues).forEach(key => { selections[key] = true; });
        setSelectedFields(selections);

        setShowModal(true);
    };

    const handleDelete = async (assetId, assetTag) => {
        if (!window.confirm(`Are you sure you want to delete asset ${assetTag}? This action cannot be undone.`)) {
            return;
        }
        try {
            const currentCreator = sessionStorage.getItem("employeeId") && sessionStorage.getItem("employeeName")
                ? `${sessionStorage.getItem("employeeId")} - ${sessionStorage.getItem("employeeName")}`
                : (sessionStorage.getItem("employeeName") || 'ADMIN');

            await api.delete(`/assets/${assetId}?userId=${currentCreator}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            await Promise.all([fetchAssets(), onAssetChange?.()]);
            showToast("Asset deleted successfully");
        } catch (error) {
            showToast(error.response?.data || "Error deleting asset", 'error');
        }
    };

    const submitDispose = async (e) => {
        e.preventDefault();
        if (!assetToDispose || isDisposing) return;

        if (!disposeForm.method) {
            showToast("Please select a disposal method", 'error');
            return;
        }
        if (!disposeForm.reason || !disposeForm.reason.trim()) {
            showToast("Please enter a disposal reason", 'error');
            return;
        }
        if (disposeForm.method === 'SOLD' && (!disposeForm.disposalValue || Number(disposeForm.disposalValue) <= 0)) {
            showToast("Please enter a valid sale value when disposal method is Sold", 'error');
            return;
        }

        setIsDisposing(true);
        try {
            const currentCreator = sessionStorage.getItem("employeeId") && sessionStorage.getItem("employeeName")
                ? `${sessionStorage.getItem("employeeId")} - ${sessionStorage.getItem("employeeName")}`
                : (sessionStorage.getItem("employeeName") || 'ADMIN');

            const payload = {
                method: disposeForm.method,
                reason: disposeForm.reason.trim(),
                notes: disposeForm.notes?.trim() || '',
                disposalDate: disposeForm.disposalDate || new Date().toISOString().split('T')[0],
                disposalValue: disposeForm.disposalValue !== '' ? disposeForm.disposalValue : null
            };

            await api.post(`/assets/${assetToDispose.id}/dispose?userId=${encodeURIComponent(currentCreator)}`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });

            await Promise.all([fetchAssets(), onAssetChange?.()]);
            showToast("Asset successfully disposed", 'success');
            setShowDisposeModal(false);
            setAssetToDispose(null);
            setDisposeForm({
                reason: '',
                method: '',
                disposalDate: new Date().toISOString().split('T')[0],
                disposalValue: '',
                notes: ''
            });
        } catch (error) {
            console.error("Error disposing asset", error);
            showToast(error.response?.data?.message || "Error disposing asset", 'error');
        } finally {
            setIsDisposing(false);
        }
    };

    const handleAllocateSubmit = async (e) => {
        e.preventDefault();
        if (!allocateAsset) return;
        if (!allocateForm.employeeId) {
            showToast("Please select an employee");
            return;
        }

        if (allocateForm.expectedReturnDate) {
            const selectedDate = new Date(allocateForm.expectedReturnDate);
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            if (selectedDate < today) {
                showToast("Expected Return Date cannot be in the past", 'error');
                return;
            }
        }

        try {
            const targetEmployee = employees.find(emp => emp.employeeId === allocateForm.employeeId);
            const payload = {
                asset: { id: allocateAsset.id },
                employee: targetEmployee,
                conditionAtIssue: allocateForm.conditionAtIssue,
                expectedReturnDate: allocateForm.expectedReturnDate || null,
                dynamicValues: {} // Pass empty or current if needed
            };

            await api.post('/assets/allocations?userId=ADMIN', payload, {
                headers: { Authorization: `Bearer ${token}` }
            });

            await Promise.all([fetchAssets(), fetchAllocationsMap(), onAssetChange?.()]);
            showToast("Asset allocated successfully", 'success');
            setShowAllocateModal(false);
            setAllocateAsset(null);
            setAllocateForm({ employeeId: '', conditionAtIssue: 'Good', expectedReturnDate: '' });
        } catch (error) {
            showToast(error.response?.data || "Error allocating asset", 'error');
        }
    };

    const handleDownloadTemplate = async () => {
        try {
            const seen = new Set();
            const orderedCols = [];

            // 1. Strictly follow configured template columns only in configured sort order!
            if (templateColumns && templateColumns.length > 0) {
                const sorted = [...templateColumns].sort((a, b) => {
                    const orderA = (a.sortOrder !== undefined && a.sortOrder !== null) ? Number(a.sortOrder) : 999;
                    const orderB = (b.sortOrder !== undefined && b.sortOrder !== null) ? Number(b.sortOrder) : 999;
                    return orderA - orderB;
                });

                sorted.forEach(t => {
                    const colName = t.value ? t.value.trim() : '';
                    if (!colName || colName.toLowerCase() === 'actions') return;
                    const norm = colName.toLowerCase();
                    if (!seen.has(norm)) {
                        seen.add(norm);
                        orderedCols.push(colName);
                    }
                });
            }

            // Fallback only if no template columns configured
            if (orderedCols.length === 0) {
                MANDATORY_COLUMNS.forEach(col => orderedCols.push(col));
            }

            const allCols = orderedCols.join(',');
            const response = await api.get('/assets/template', {
                params: { columns: allCols, t: new Date().getTime() },
                responseType: 'blob',
                headers: { Authorization: `Bearer ${token}` }
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'asset_template.xlsx');
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (error) {
            console.error("Error downloading template", error);
            showToast("Error downloading template");
        }
    };

    const validateImportFile = (file) => {
        if (!file) return false;

        const allowedExtensions = ['.xlsx', '.xls', '.csv'];
        const fileName = (file.name || '').toLowerCase();
        const hasValidExtension = allowedExtensions.some(ext => fileName.endsWith(ext));

        if (!hasValidExtension) {
            showToast('Invalid file format. Please upload only .xlsx, .xls, or .csv files.');
            return false;
        }

        return true;
    };

    const handleImport = async () => {
        if (!importFile) {
            showToast('Please select a file to import.');
            return;
        }

        if (!validateImportFile(importFile)) {
            return;
        }

        // Validate mandatory template columns before importing
        const mandatoryColumns = templateColumns.filter(col => col.mandatory === true);

        // Validation is driven primarily by template mandatory settings
        const allMandatoryFields = [...mandatoryColumns.map(col => col.value)];
        if (!allMandatoryFields.includes('Category')) allMandatoryFields.push('Category');

        console.log('Bulk Import Validation:');
        console.log('- Template columns:', templateColumns);
        console.log('- Mandatory template columns:', mandatoryColumns);
        console.log('- All mandatory fields:', allMandatoryFields);

        // Skip confirmation and proceed directly with import
        executeImport();
    };

    const executeImport = async () => {
        setImporting(true);
        setImportResults(null);
        setShowImportConfirm(false);
        const formData = new FormData();
        formData.append('file', importFile);

        const currentCreator = sessionStorage.getItem("employeeId") && sessionStorage.getItem("employeeName")
            ? `${sessionStorage.getItem("employeeId")} - ${sessionStorage.getItem("employeeName")}`
            : (sessionStorage.getItem("employeeName") || 'ADMIN');

        try {
            const res = await api.post(`/assets/import?userId=${encodeURIComponent(currentCreator)}&t=${new Date().getTime()}`, formData, {
                headers: {
                    ...(token ? { Authorization: `Bearer ${token}` } : {})
                }
            });
            const data = res.data;
            if (Array.isArray(data)) {
                const successes = [];
                const errors = [];
                data.forEach(msg => {
                    if (String(msg).toLowerCase().includes('error')) {
                        errors.push(msg);
                    } else {
                        successes.push(msg);
                    }
                });

                if (errors.length === 0) {
                    showToast(`Import completed successfully! All ${successes.length} row(s) imported.`);
                } else {
                    const errorSummary = errors.join('\n');
                    const successSummary = successes.length > 0 ? `${successes.length} row(s) imported successfully.\n\n` : '';
                    showToast(`Import completed with errors:\n\n${successSummary}Errors:\n${errorSummary}`);
                }
                setImportResults(data);
            } else if (data && data.rowErrors && Array.isArray(data.rowErrors)) {
                const msgs = data.rowErrors.map(err => `Row ${err.row}: ${err.field} - ${err.error}`);
                showToast(`Import failed with validation errors:\n\n${msgs.join('\n')}`);
                setImportResults(msgs);
            } else if (data && typeof data === 'object') {
                const message = data.message || JSON.stringify(data);
                showToast(message);
                setImportResults([message]);
            } else {
                showToast(String(data));
                setImportResults([String(data)]);
            }
            await fetchAssets();
            if (onAssetChange) onAssetChange();
        } catch (error) {
            console.error('Import error details:', error);
            if (error.response?.data && typeof error.response.data === 'object') {
                const errorData = error.response.data;

                // Handle different types of errors with user-friendly messages
                if (errorData.rowErrors && Array.isArray(errorData.rowErrors)) {
                    // Row-specific validation errors
                    const errorMessages = errorData.rowErrors.map(err => {
                        if (err.row && err.field) {
                            return `Row ${err.row}: ${err.field} - ${err.error || 'is missing or invalid'}`;
                        }
                        return err.error || 'Unknown error';
                    });

                    const errorMessage = errorMessages.join('\n');
                    const alertTitle = 'Import Validation Failed';

                    showToast(`${alertTitle}\n\n${errorMessage}`);

                } else if (errorData.missingFields && Array.isArray(errorData.missingFields)) {
                    // Missing columns error
                    const missingFieldsList = errorData.missingFields.join(', ');
                    showToast(`Missing Required Columns\n\nThe following required columns are missing from your Excel file:\n\n${missingFieldsList}\n\nPlease add them and try again.`);

                } else if (errorData.message) {
                    // General error with custom message
                    showToast(`Import Notice\n\n${errorData.message}`);

                } else {
                    // Unknown error format
                    showToast(`Unexpected Import Error\n\nAn unexpected error occurred during import.\n\nError details: ${JSON.stringify(errorData)}`);
                }
            } else {
                const errorMsg = error.response?.data || "External server connection failed or interrupted.";
                const isFormatError = String(errorMsg).includes("Invalid file format") || String(errorMsg).includes("upload only .xlsx");

                if (isFormatError) {
                    showToast(errorMsg);
                } else {
                    showToast(errorMsg);
                }
            }
        } finally {
            setImporting(false);
        }
    };

    const toTitleCase = (str) => {
        if (!str) return '';
        const lower = str.toLowerCase().trim();
        if (lower === 'category') return 'Category';
        if (lower === 'sub-category' || lower === 'subcategory') return 'Sub-Category';
        if (lower === 'status' || lower === 'asset status') return 'Asset Status';

        return str
            .toLowerCase()
            .replace(/_/g, ' ')
            .split(' ')
            .map(word => {
                if (word.includes('-')) {
                    return word.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-');
                }
                return word.charAt(0).toUpperCase() + word.slice(1);
            })
            .join(' ');
    };

    return (
        <div className="asset-master" style={{ color: '#0f172a' }}>
            <style>{`
                input.asset-search-input {
                    border-radius: 6px !important;
                }
                
                .section-title {
                    font-weight: 800;
                    letter-spacing: -0.02em;
                    color: #0f172a;
                    font-size: 1.4rem;
                }

                .modal-content::-webkit-scrollbar {
                    width: 10px !important;
                }
                .modal-content::-webkit-scrollbar-track {
                    background: #f8fafc !important;
                    border-radius: 10px;
                }
                .modal-content::-webkit-scrollbar-thumb {
                    background: #cbd5e1 !important;
                    border-radius: 10px;
                    border: 3px solid #f8fafc;
                }
                .modal-content::-webkit-scrollbar-thumb:hover {
                    background: #94a3b8 !important;
                }
                
                /* Custom scrollbar for the modal body */
                .modal-body-scroll::-webkit-scrollbar {
                    width: 8px;
                }
                .modal-body-scroll::-webkit-scrollbar-track {
                    background: #f1f5f9;
                    border-radius:4px;
                }
                .modal-body-scroll::-webkit-scrollbar-thumb {
                    background: #cbd5e1;
                    border-radius: 4px;
                }
                .modal-body-scroll::-webkit-scrollbar-thumb:hover {
                    background: #94a3b8;
                }
                
                /* Professional Button Effects */
                .btn-professional {
                    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
                    font-weight: 600;
                    letter-spacing: -0.01em;
                }
                .btn-professional:hover {
                    transform: translateY(-1px);
                    box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
                }

                /* Force perfect 8px border-radius on all form controls, selects, textareas, and date pickers */
                .form-control,
                .modal-content input,
                .modal-content select,
                .modal-content textarea,
                .premium-form .form-control,
                .premium-form input,
                .premium-form select,
                .premium-form textarea,
                .premium-datepicker-container input,
                .full-width-picker input {
                    border-radius: 8px !important;
                }

                /* Ultimate high-specificity selectors to crush any SPA global CSS overrides and force exactly 8px border-radius */
                div.asset-master div.modal-overlay div.modal-content.premium-form .form-group input.form-control,
                div.asset-master div.modal-overlay div.modal-content.premium-form .form-group input[type="text"],
                div.asset-master div.modal-overlay div.modal-content.premium-form .form-group select,
                div.asset-master div.modal-overlay div.modal-content.premium-form .form-group textarea,
                div.asset-master div.modal-overlay div.modal-content.premium-form .form-group .react-select__control,
                div.asset-master div.modal-overlay div.modal-content.premium-form .form-group .react-select__value-container,
                div.asset-master div.modal-overlay div.modal-content.premium-form .form-group .premium-datepicker-container input,
                div.asset-master div.modal-overlay div.modal-content.premium-form .form-group .full-width-picker input {
                    border-radius: 8px !important;
                }

                .btn-professional:active {
                    transform: translateY(0);
                }

                /* Table Refinements */
                .asset-table {
                    border-collapse: separate;
                    border-spacing: 0;
                    width: 100%;
                }
                .asset-table th {
                    background: #f8fafc !important;
                    color: #475569 !important;
                    font-weight: 600 !important;
                    text-transform: uppercase !important;
                    letter-spacing: 0.05em !important;
                    font-size: 12px !important;
                    padding: 8px 12px !important;
                    border-bottom: 2px solid #e2e8f0 !important;
                    position: sticky;
                    top: 0;
                    z-index: 10;
                    white-space: normal !important;
                }
                .asset-table td,
                .enterprise-table td {
                    padding: 5px 8px !important;
                    font-size: 12px !important;
                    color: #1e293b !important;
                    border-bottom: 1px solid #f1f5f9 !important;
                    white-space: normal !important;
                    vertical-align: middle !important;
                    line-height: 1.3 !important;
                }

                .enterprise-table th {
                    padding: 6px 8px !important;
                    font-size: 0.76rem !important;
                }

                /* Pagination Buttons */
                .pagination-btn {
                    padding: 3px 9px;
                    border-radius: 5px;
                    border: 1px solid #e2e8f0;
                    background: #fff;
                    color: #475569;
                    cursor: pointer;
                    font-size: 0.78rem;
                    height: 26px;
                    transition: all 0.2s;
                }
                .pagination-btn:hover:not(:disabled) {
                    color: var(--color-cta);
                    border-color: var(--color-cta);
                    background: #eff6ff;
                }
                .pagination-btn:disabled {
                    background: #f8fafc;
                    color: #cbd5e1;
                    cursor: not-allowed;
                }
            `}</style>
            <div className="section-header" style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '14px', width: '100%' }}>

                {/* Top Row: Title + Asset Count Subtitle on Left, Action Buttons on Right */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', width: '100%' }}>
                    {/* Left: Title & Subtitle */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <h2 style={{ fontSize: '1.45rem', fontWeight: 700, color: '#0f172a', margin: 0, lineHeight: 1.2, letterSpacing: '-0.02em' }}>
                            Assets
                        </h2>
                        <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 400, lineHeight: 1.2 }}>
                            {assetCounts.total} assets across {assetCounts.categoriesCount} categories
                        </div>
                    </div>

                    {/* Right: Bulk Import & Add Asset Buttons */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {/* Bulk Import Button */}
                        {viewContext !== 'TEAM' && isITAdmin && (
                            <button
                                className="ealm-btn ealm-btn-outline"
                                onClick={() => navigate('/assets/import')}
                                style={{
                                    height: '34px',
                                    boxSizing: 'border-box',
                                    padding: '0 14px',
                                    fontSize: '13px',
                                    fontWeight: 600,
                                    borderRadius: '6px',
                                    background: '#fff',
                                    border: '1px solid #cbd5e1',
                                    color: '#334155',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '6px',
                                    flexShrink: 0,
                                    whiteSpace: 'nowrap',
                                    lineHeight: 1
                                }}
                            >
                                <i className="bi bi-upload" style={{ fontSize: '0.78rem', color: '#475569' }}></i> Bulk Import
                            </button>
                        )}

                        {/* Add Asset Button */}
                        {viewContext !== 'TEAM' && isITAdmin && (
                            <button
                                className="ealm-btn ealm-btn-primary"
                                onClick={() => {
                                    setNewAsset({ assetTag: '', serialNumber: '', category: { id: '' }, subCategory: { id: '' }, dynamicValues: {}, conditionAtStock: '', location: '', status: '', price: '' });
                                    setIsEditMode(false);
                                    setSelectedFields({});
                                    setValidationErrors({});
                                    setShowModal(true);
                                }}
                                style={{
                                    height: '34px',
                                    boxSizing: 'border-box',
                                    padding: '0 14px',
                                    fontSize: '13px',
                                    fontWeight: 600,
                                    borderRadius: '6px',
                                    background: '#1d6774',
                                    borderColor: '#1d6774',
                                    color: '#ffffff',
                                    border: '1px solid #1d6774',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '6px',
                                    flexShrink: 0,
                                    whiteSpace: 'nowrap',
                                    lineHeight: 1
                                }}
                            >
                                <i className="bi bi-plus-lg" style={{ fontSize: '0.78rem' }}></i> Add Asset
                            </button>
                        )}
                    </div>
                </div>

                {/* Bottom Row: Search Box & Category Dropdown on Left, Filter Pills with Counts on Right */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap', width: '100%' }}>
                    {/* Left: Search Box + Category Dropdown */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: '1 1 auto', minWidth: '260px' }}>
                        {/* Search Box */}
                        <div style={{ position: 'relative', width: '280px', minWidth: '200px', height: '32px', display: 'flex', alignItems: 'center', boxSizing: 'border-box' }}>
                            <i className="bi bi-search" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontSize: '0.74rem', pointerEvents: 'none' }}></i>
                            <input
                                className="asset-search-input"
                                type="text"
                                placeholder="Search assets, ID..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                style={{
                                    height: '32px',
                                    boxSizing: 'border-box',
                                    borderRadius: '6px',
                                    padding: '0 24px 0 28px',
                                    fontSize: '0.78rem',
                                    border: '1.5px solid #e2e8f0',
                                    background: '#fff',
                                    color: '#1e293b',
                                    width: '100%',
                                    outline: 'none',
                                    display: 'flex',
                                    alignItems: 'center',
                                    transition: 'border-color 0.15s, box-shadow 0.15s'
                                }}
                                onFocus={(e) => { e.target.style.borderColor = 'var(--color-cta, #0ea5e9)'; e.target.style.boxShadow = '0 0 0 2px rgba(14, 165, 233, 0.12)'; }}
                                onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; e.target.style.boxShadow = 'none'; }}
                            />
                            {searchTerm && (
                                <i
                                    className="bi bi-x-circle-fill"
                                    onClick={() => setSearchTerm('')}
                                    style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', cursor: 'pointer', fontSize: '0.78rem' }}
                                ></i>
                            )}
                        </div>

                        {/* Category Dropdown */}
                        <select
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                            style={{
                                height: '32px',
                                boxSizing: 'border-box',
                                padding: '0 22px 0 10px',
                                borderRadius: '6px',
                                border: '1.5px solid #e2e8f0',
                                background: '#fff',
                                color: '#475569',
                                fontSize: '0.78rem',
                                fontWeight: '500',
                                outline: 'none',
                                cursor: 'pointer',
                                appearance: 'none',
                                backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%23475569%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.4-12.8z%22%2F%3E%3C%2Fsvg%3E")',
                                backgroundRepeat: 'no-repeat',
                                backgroundPosition: 'right 8px center',
                                backgroundSize: '8px auto',
                                minWidth: '130px',
                                maxWidth: '180px',
                                width: 'auto',
                                flexShrink: 0,
                                display: 'inline-flex',
                                alignItems: 'center',
                                transition: 'border-color 0.15s'
                            }}
                            onFocus={(e) => e.target.style.borderColor = 'var(--color-cta, #0ea5e9)'}
                            onBlur={(e) => e.target.style.borderColor = '#e2e8f0'}
                        >
                            <option value="ALL">All Categories</option>
                            {categories.filter(c => !c.parentCategory || (typeof c.parentCategory === 'object' && Object.keys(c.parentCategory).length === 0)).map(cat => (
                                <option key={cat.id} value={cat.id}>{cat.name}</option>
                            ))}
                        </select>
                    </div>

                    {/* Right: Status Filter Pills with Count Badges */}
                    <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        background: '#f1f5f9',
                        padding: '3px',
                        borderRadius: '6px',
                        gap: '3px',
                        border: '1.5px solid #e2e8f0',
                        height: '32px',
                        boxSizing: 'border-box',
                        flexShrink: 0
                    }}>
                        <button
                            onClick={() => setAllocationFilter('ALL')}
                            style={{
                                padding: '0 10px',
                                height: '24px',
                                border: 'none',
                                background: allocationFilter === 'ALL' ? '#fff' : 'transparent',
                                borderRadius: '4px',
                                fontSize: '0.76rem',
                                fontWeight: 600,
                                color: allocationFilter === 'ALL' ? '#0f172a' : '#64748b',
                                cursor: 'pointer',
                                boxShadow: allocationFilter === 'ALL' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                                transition: 'all 0.15s ease',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '5px',
                                lineHeight: 1
                            }}
                        >
                            <span>All</span>
                            <span style={{ fontSize: '0.72rem', fontWeight: 500, color: allocationFilter === 'ALL' ? '#64748b' : '#94a3b8' }}>
                                {assetCounts.total}
                            </span>
                        </button>
                        <button
                            onClick={() => setAllocationFilter('ASSIGNED')}
                            style={{
                                padding: '0 10px',
                                height: '24px',
                                border: 'none',
                                background: allocationFilter === 'ASSIGNED' ? '#fff' : 'transparent',
                                borderRadius: '4px',
                                fontSize: '0.76rem',
                                fontWeight: 600,
                                color: allocationFilter === 'ASSIGNED' ? '#059669' : '#64748b',
                                cursor: 'pointer',
                                boxShadow: allocationFilter === 'ASSIGNED' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                                transition: 'all 0.15s ease',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '5px',
                                lineHeight: 1
                            }}
                        >
                            <span>Assigned</span>
                            <span style={{ fontSize: '0.72rem', fontWeight: 500, color: allocationFilter === 'ASSIGNED' ? '#059669' : '#94a3b8' }}>
                                {assetCounts.assigned}
                            </span>
                        </button>
                        <button
                            onClick={() => setAllocationFilter('UNASSIGNED')}
                            style={{
                                padding: '0 10px',
                                height: '24px',
                                border: 'none',
                                background: allocationFilter === 'UNASSIGNED' ? '#fff' : 'transparent',
                                borderRadius: '4px',
                                fontSize: '0.76rem',
                                fontWeight: 600,
                                color: allocationFilter === 'UNASSIGNED' ? '#dc2626' : '#64748b',
                                cursor: 'pointer',
                                boxShadow: allocationFilter === 'UNASSIGNED' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                                transition: 'all 0.15s ease',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '5px',
                                lineHeight: 1
                            }}
                        >
                            <span>Unassigned</span>
                            <span style={{ fontSize: '0.72rem', fontWeight: 500, color: allocationFilter === 'UNASSIGNED' ? '#dc2626' : '#94a3b8' }}>
                                {assetCounts.unassigned}
                            </span>
                        </button>
                        {viewContext !== 'TEAM' && (
                            <button
                                onClick={() => setAllocationFilter('DISPOSED')}
                                style={{
                                    padding: '0 10px',
                                    height: '24px',
                                    border: 'none',
                                    background: allocationFilter === 'DISPOSED' ? '#fff' : 'transparent',
                                    borderRadius: '4px',
                                    fontSize: '0.76rem',
                                    fontWeight: 600,
                                    color: allocationFilter === 'DISPOSED' ? '#b91c1c' : '#64748b',
                                    cursor: 'pointer',
                                    boxShadow: allocationFilter === 'DISPOSED' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                                    transition: 'all 0.15s ease',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '5px',
                                    lineHeight: 1
                                }}
                            >
                                <span>Disposed</span>
                                <span style={{ fontSize: '0.72rem', fontWeight: 500, color: allocationFilter === 'DISPOSED' ? '#b91c1c' : '#94a3b8' }}>
                                    {assetCounts.disposed}
                                </span>
                            </button>
                        )}
                    </div>
                </div>
                {(warrantyFilter !== 'ALL' || noWarrantyFilter || idleFilter !== 'ALL' || ['in_repair', 'available'].includes((statusFilter || '').toLowerCase())) && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '8px' }}>
                        {idleFilter !== 'ALL' && (
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '4px 10px',
                                    borderRadius: '999px',
                                    background: '#f0fdfa',
                                    border: '1px solid #99f6e4',
                                    color: '#0f766e',
                                    fontSize: '0.76rem',
                                    fontWeight: 600,
                                }}
                            >
                                {idleFilter === '0-30' && 'Idle: 0–30 days'}
                                {idleFilter === '31-90' && 'Idle: 31–90 days'}
                                {idleFilter === '91-180' && 'Idle: 91–180 days'}
                                {idleFilter === '180plus' && 'Idle: 180+ days'}
                                <button
                                    type="button"
                                    aria-label="Remove idle filter"
                                    onClick={() => {
                                        setIdleFilter('ALL');
                                        setStatusFilter('ALL');
                                        const params = new URLSearchParams(location.search);
                                        params.delete('idle');
                                        params.delete('status');
                                        const qs = params.toString();
                                        navigate(qs ? `${location.pathname}?${qs}` : location.pathname, { replace: true });
                                    }}
                                    style={{
                                        border: 'none',
                                        background: 'transparent',
                                        color: '#0f766e',
                                        cursor: 'pointer',
                                        padding: 0,
                                        lineHeight: 1,
                                        fontWeight: 700,
                                        fontSize: '0.85rem',
                                    }}
                                >
                                    ×
                                </button>
                            </span>
                        )}
                        {warrantyFilter !== 'ALL' && (
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '4px 10px',
                                    borderRadius: '999px',
                                    background: '#f0fdfa',
                                    border: '1px solid #99f6e4',
                                    color: '#0f766e',
                                    fontSize: '0.76rem',
                                    fontWeight: 600,
                                }}
                            >
                                {warrantyFilter === 'expired' && 'Warranty: expired'}
                                {warrantyFilter === '0-30' && 'Warranty: expiring in 30 days'}
                                {warrantyFilter === '31-60' && 'Warranty: expiring in 31-60 days'}
                                {warrantyFilter === '61-90' && 'Warranty: expiring in 61-90 days'}
                                <button
                                    type="button"
                                    aria-label="Remove warranty filter"
                                    onClick={() => {
                                        setWarrantyFilter('ALL');
                                        const params = new URLSearchParams(location.search);
                                        params.delete('warranty');
                                        const qs = params.toString();
                                        navigate(qs ? `${location.pathname}?${qs}` : location.pathname, { replace: true });
                                    }}
                                    style={{
                                        border: 'none',
                                        background: 'transparent',
                                        color: '#0f766e',
                                        cursor: 'pointer',
                                        padding: 0,
                                        lineHeight: 1,
                                        fontWeight: 700,
                                        fontSize: '0.85rem',
                                    }}
                                >
                                    ×
                                </button>
                            </span>
                        )}
                        {noWarrantyFilter && (
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '4px 10px',
                                    borderRadius: '999px',
                                    background: '#f0fdfa',
                                    border: '1px solid #99f6e4',
                                    color: '#0f766e',
                                    fontSize: '0.76rem',
                                    fontWeight: 600,
                                }}
                            >
                                Warranty: no warranty date
                                <button
                                    type="button"
                                    aria-label="Remove no warranty date filter"
                                    onClick={() => {
                                        setNoWarrantyFilter(false);
                                        const params = new URLSearchParams(location.search);
                                        if ((params.get('warranty') || '').toLowerCase() === 'none') {
                                            params.delete('warranty');
                                            const qs = params.toString();
                                            navigate(qs ? `${location.pathname}?${qs}` : location.pathname, { replace: true });
                                        }
                                    }}
                                    style={{
                                        border: 'none',
                                        background: 'transparent',
                                        color: '#0f766e',
                                        cursor: 'pointer',
                                        padding: 0,
                                        lineHeight: 1,
                                        fontWeight: 700,
                                        fontSize: '0.85rem',
                                    }}
                                >
                                    ×
                                </button>
                            </span>
                        )}
                        {['in_repair', 'available'].includes((statusFilter || '').toLowerCase()) && (
                            <span
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px',
                                    padding: '4px 10px',
                                    borderRadius: '999px',
                                    background: '#f0fdfa',
                                    border: '1px solid #99f6e4',
                                    color: '#0f766e',
                                    fontSize: '0.76rem',
                                    fontWeight: 600,
                                }}
                            >
                                {statusFilter.toLowerCase() === 'in_repair' ? 'Status: in repair' : 'Status: available, not assigned'}
                                <button
                                    type="button"
                                    aria-label="Remove status filter"
                                    onClick={() => {
                                        setStatusFilter('ALL');
                                        const params = new URLSearchParams(location.search);
                                        params.delete('status');
                                        const qs = params.toString();
                                        navigate(qs ? `${location.pathname}?${qs}` : location.pathname, { replace: true });
                                    }}
                                    style={{
                                        border: 'none',
                                        background: 'transparent',
                                        color: '#0f766e',
                                        cursor: 'pointer',
                                        padding: 0,
                                        lineHeight: 1,
                                        fontWeight: 700,
                                        fontSize: '0.85rem',
                                    }}
                                >
                                    ×
                                </button>
                            </span>
                        )}
                    </div>
                )}
            </div>

            {/* Category Customizer Modal */}
            {showCategoryModal && (
                <div className="ealm-modal-overlay" style={{ zIndex: 1100 }}>
                    <div className="ealm-modal" style={{ maxWidth: '1050px', width: '92vw', height: '88vh', maxHeight: '850px', display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
                        <div className="ealm-modal-header" style={{ padding: '14px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <i className="bi bi-tags" style={{ fontSize: '1.15rem', color: 'var(--color-cta, #00B3A4)' }}></i>
                                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>Customize Categories & Sub-Categories</h3>
                            </div>
                            <button className="ealm-modal-close" onClick={() => { setShowCategoryModal(false); fetchCategories(); }}>&times;</button>
                        </div>
                        <div className="ealm-modal-body" style={{ flex: 1, padding: '20px', overflowY: 'auto' }}>
                            <AssetCategoryManagement
                                isModalView={true}
                                onCategoryUpdated={() => {
                                    fetchCategories();
                                }}
                                onClose={() => {
                                    setShowCategoryModal(false);
                                    fetchCategories();
                                }}
                            />
                        </div>
                    </div>
                </div>
            )}


            <div className="asset-table-container" style={{ background: 'white', borderRadius: '8px', border: '1px solid #e2e8f0', maxHeight: 'none', overflow: 'visible' }}>
                <div style={{ overflowX: 'auto', position: 'relative' }}>
                    <table className="enterprise-table" style={{ width: '100%', minWidth: '100%' }}>
                        <thead>
                            <tr>
                                {[...visibleColumns].map(col => (
                                    <th key={`header-${col}`} style={{
                                        whiteSpace: 'nowrap',
                                        padding: '6px 8px',
                                        fontWeight: '600',
                                        fontSize: '0.76rem',
                                        color: '#546E7A',
                                        background: '#F7FBFA',
                                        borderBottom: '1px solid #E5EEF0',
                                        textAlign: (col === 'Actions') ? 'center' : 'left',
                                        ...((col === 'Sl No' || col === 'SI No') ? { width: '45px', minWidth: '45px' } : {}),
                                        ...(col === 'Actions' ? { width: '60px', minWidth: '60px' } : {}),
                                        ...(col === 'Status' ? { width: '90px', minWidth: '90px' } : {})
                                    }}>
                                        {col}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {(() => {
                                if (assets.length === 0) {
                                    return (
                                        <tr>
                                            <td colSpan={visibleColumns.length || 1} style={{ textAlign: 'center', padding: '100px 20px', background: '#f8fafc' }}>
                                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                                                    <i className="bi bi-inbox" style={{ fontSize: '3rem', color: '#cbd5e1' }}></i>
                                                    <div style={{ color: '#64748b', fontWeight: '500' }}>
                                                        {loading ? 'Fetching assets...' : 'Your inventory is currently empty.'}
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                }

                                if (filteredAssets.length === 0) {
                                    return (
                                        <tr>
                                            <td colSpan={visibleColumns.length || 1} style={{ textAlign: 'center', padding: '100px 20px', background: '#f8fafc' }}>
                                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
                                                    <i className="bi bi-search" style={{ fontSize: '3rem', color: '#cbd5e1' }}></i>
                                                    <div style={{ color: '#64748b', fontWeight: '600', fontSize: '1.1rem' }}>No matching records found.</div>
                                                    <div style={{ color: '#94a3b8', fontSize: '0.85rem', maxWidth: '400px' }}>
                                                        We couldn't find any assets matching your criteria.
                                                        Try adjusting your search or filters.
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                }

                                return currentAssets.map((asset, index) => {
                                    const alloc = activeAllocationsMap[asset.id] || (asset.assetTag ? activeAllocationsMap[asset.assetTag] : null);
                                    const emp = asset.assignedToEmployee;
                                    const dv = asset.dynamicValues || {};
                                    const getDV = (key) => {
                                        if (!key) return null;
                                        const target = key.toLowerCase().trim();
                                        const k = Object.keys(dv).find(k2 => k2.toLowerCase().trim() === target);
                                        if (k && dv[k] !== undefined && dv[k] !== null) {
                                            const str = String(dv[k]).trim();
                                            return str !== '' ? str : null;
                                        }
                                        return null;
                                    };

                                    // Date formatter: DD-MMM-YY
                                    const formatAllocDate = (dateVal) => {
                                        if (!dateVal) return '-';
                                        try {
                                            const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                                            const dateStr = dateVal.toString().trim();
                                            let d;
                                            if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
                                                const [y, m, day] = dateStr.split('T')[0].split('-');
                                                d = new Date(parseInt(y), parseInt(m) - 1, parseInt(day));
                                            } else {
                                                d = new Date(dateVal);
                                            }
                                            if (isNaN(d.getTime())) return dateVal.toString();
                                            const day = String(d.getDate()).padStart(2, '0');
                                            const mon = months[d.getMonth()];
                                            const yr = String(d.getFullYear()).slice(-2);
                                            return `${day}-${mon}-${yr}`;
                                        } catch (e) {
                                            return dateVal.toString();
                                        }
                                    };

                                    return (
                                        <tr key={asset.id}>
                                            {[...visibleColumns].map(col => {
                                                const colKey = getCanonicalColKey(col, templateColumns);

                                                // 1. Actions Column
                                                if (col === 'Actions' || colKey === 'ACTIONS') {
                                                    const isDropdownOpen = openDropdownId === asset.id;
                                                    return (
                                                        <td key="actions" style={{ padding: '3px 6px', textAlign: 'center', width: '60px', minWidth: '60px', verticalAlign: 'middle', zIndex: isDropdownOpen ? 9999 : 1 }}>
                                                            <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                                                                <Dropdown align="end" onToggle={(isOpen) => setOpenDropdownId(isOpen ? asset.id : null)}>
                                                                    <Dropdown.Toggle as={CustomActionsToggle}>
                                                                        <i className="bi bi-three-dots" style={{ color: '#64748b', fontSize: '1rem', cursor: 'pointer' }}></i>
                                                                    </Dropdown.Toggle>

                                                                    <Dropdown.Menu popperConfig={{ strategy: 'fixed' }} renderOnMount className="shadow-sm border-0" style={{ fontSize: '0.85rem', borderRadius: '8px', minWidth: '180px', zIndex: 9999 }}>
                                                                        <Dropdown.Item onClick={() => handleViewClick(asset)}>
                                                                            <i className="bi bi-eye me-2 text-primary"></i> View Details
                                                                        </Dropdown.Item>
                                                                        {viewContext !== 'TEAM' && (() => {
                                                                            const s = String(asset.lifecycleState || asset.dynamicValues?.['Status'] || asset.dynamicValues?.['Asset Status'] || asset.status || 'IN_INVENTORY').toUpperCase().replace(/[^A-Z_]/g, '');
                                                                            const isDisposed = isRetiredOrDisposedAsset(asset) || s.includes('DISPOSED');
                                                                            const isAllocated = s === 'ALLOCATED' || Boolean(asset.assignedToEmployee);
                                                                            const isAvailable = s === 'INSTOCK' || s === 'AVAILABLE' || s === 'IN_STOCK' || (!asset.assignedToEmployee && s !== 'ALLOCATED' && !isDisposed && !s.includes('MAINTENANCE'));
                                                                            return (
                                                                                <>
                                                                                    {!isDisposed && (
                                                                                        <Dropdown.Item onClick={() => handleEditClick(asset)}>
                                                                                            <i className="bi bi-pencil me-2 text-secondary"></i> Edit Asset
                                                                                        </Dropdown.Item>
                                                                                    )}
                                                                                    {isAvailable && (
                                                                                        <Dropdown.Item onClick={() => { setAllocateAsset(asset); setShowAllocateModal(true); }}>
                                                                                            <i className="bi bi-person-plus me-2 text-success"></i> Allocate Asset
                                                                                        </Dropdown.Item>
                                                                                    )}
                                                                                    {!isDisposed && !isAllocated && (
                                                                                        <Dropdown.Item onClick={() => {
                                                                                            setAssetToDispose(asset);
                                                                                            setDisposeForm({
                                                                                                method: '',
                                                                                                reason: '',
                                                                                                disposalDate: new Date().toISOString().split('T')[0],
                                                                                                disposalValue: '',
                                                                                                notes: ''
                                                                                            });
                                                                                            setShowDisposeModal(true);
                                                                                        }}>
                                                                                            <i className="bi bi-trash3 me-2 text-warning"></i> Dispose Asset
                                                                                        </Dropdown.Item>
                                                                                    )}
                                                                                    {!isAllocated && (
                                                                                        <Dropdown.Item onClick={() => handleDelete(asset.id, asset.assetModelName || asset.name || asset.id)} className="text-danger">
                                                                                            <i className="bi bi-trash me-2"></i> Delete Asset
                                                                                        </Dropdown.Item>
                                                                                    )}
                                                                                </>
                                                                            );
                                                                        })()}
                                                                    </Dropdown.Menu>
                                                                </Dropdown>
                                                            </div>
                                                        </td>
                                                    );
                                                }

                                                // 2. SI No
                                                if (col === 'Sl No' || col === 'SI No' || colKey === 'SI_NO') {
                                                    return <td key="cell-sino" style={{ padding: '4px 8px', fontSize: '12px', color: '#475569', verticalAlign: 'middle', textAlign: 'left', fontWeight: 500, width: '45px', minWidth: '45px' }}>{indexOfFirstAsset + index + 1}</td>;
                                                }

                                                // 3. Asset Category (Displays sub-category asset data as requested)
                                                if (col === 'Asset Category' || colKey === 'CATEGORY') {
                                                    let subCatName = asset.subCategory?.name;
                                                    if (!subCatName && asset.subCategory?.id && categories && categories.length > 0) {
                                                        subCatName = categories.find(c => String(c.id) === String(asset.subCategory.id))?.name;
                                                    }
                                                    if (!subCatName) {
                                                        subCatName = getDV('Sub-category') || getDV('Sub Category') || getDV('Subcategory') || getDV('Sub-Category') || getDV('SubCategory');
                                                    }
                                                    const parentCatName = asset.category?.name || getDV('Asset Category') || getDV('Category');
                                                    const displayVal = parentCatName || subCatName || '-';
                                                    const tooltipText = (subCatName && parentCatName && subCatName !== parentCatName) ? `Sub-category: ${subCatName}` : undefined;

                                                    return <td key="cell-category" style={{ padding: '4px 8px', fontSize: '12px', color: '#1e293b', verticalAlign: 'middle', whiteSpace: 'nowrap' }} title={tooltipText}>{displayVal}</td>;
                                                }

                                                // 3.5 Sub-Category
                                                if (col === 'Sub-Category' || col === 'Sub-category' || colKey === 'SUB_CATEGORY') {
                                                    let subCatName = asset.subCategory?.name;
                                                    if (!subCatName && asset.subCategory?.id && categories && categories.length > 0) {
                                                        subCatName = categories.find(c => String(c.id) === String(asset.subCategory.id))?.name;
                                                    }
                                                    if (!subCatName) {
                                                        subCatName = getDV('Sub-category') || getDV('Sub Category') || getDV('Subcategory') || getDV('Sub-Category') || getDV('SubCategory') || getDV(col);
                                                    }
                                                    return <td key="cell-subcategory" style={{ padding: '4px 8px', fontSize: '12px', color: '#1e293b', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>{subCatName || '-'}</td>;
                                                }

                                                // 4. Asset Model
                                                if (col === 'Asset Model' || colKey === 'MODEL') {
                                                    let finalName = asset.assetModelName || getDV('Asset Model Name') || getDV('Asset Model') || getDV('Model Name') || getDV('Model') || getDV('Asset Name') || asset.name;
                                                    if (!finalName || String(finalName).trim() === '') finalName = '-';
                                                    return (
                                                        <td key="cell-model" style={{ padding: '4px 8px', fontSize: '12px', verticalAlign: 'middle' }}>
                                                            <span style={{ fontWeight: 600, color: '#1e293b' }}>{finalName}</span>
                                                        </td>
                                                    );
                                                }

                                                // 5. Configuration
                                                if (col === 'Configuration' || colKey === 'CONFIGURATION') {
                                                    const directConfig = getDV('Configurations') || getDV('Configuration') || getDV('Config') || getDV('Specification') || getDV('Specifications') || asset.configuration || asset.configurations;
                                                    let configVal = '-';
                                                    if (directConfig && directConfig.toString().trim() !== '') {
                                                        configVal = directConfig.toString().trim();
                                                    } else if (asset.technicalSpecs && Object.keys(asset.technicalSpecs).length > 0) {
                                                        const specSummary = Object.entries(asset.technicalSpecs)
                                                            .filter(([_, v]) => v && v.toString().trim() !== '')
                                                            .map(([k, v]) => `${v}`.trim())
                                                            .join('/');
                                                        configVal = specSummary || '-';
                                                    } else {
                                                        const commonSpecKeys = ['RAM', 'Processor', 'Storage', 'Hard Disk', 'CPU', 'OS'];
                                                        const foundSpecs = commonSpecKeys
                                                            .map(k => getDV(k))
                                                            .filter(Boolean);
                                                        if (foundSpecs.length > 0) {
                                                            configVal = foundSpecs.join('/');
                                                        }
                                                    }
                                                    return (
                                                        <td key="cell-config" style={{ padding: '4px 8px', fontSize: '12px', color: '#1e293b', verticalAlign: 'middle' }} title={configVal !== '-' ? configVal : undefined}>
                                                            {configVal.length > 35 ? configVal.substring(0, 32) + '...' : configVal}
                                                        </td>
                                                    );
                                                }

                                                // 6. Serial No
                                                if (col === 'Serial No' || colKey === 'SERIAL_NO') {
                                                    const sn = asset.serialNumber || getDV('Serial Number') || getDV('Serial No') || getDV('SerialNumber') || '-';
                                                    return <td key="cell-serial" style={{ padding: '4px 8px', fontSize: '12px', color: '#1e293b', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>{sn}</td>;
                                                }

                                                // 7. Status
                                                if (col === 'Status' || colKey === 'STATUS') {
                                                    const status = isRetiredOrDisposedAsset(asset)
                                                        ? 'DISPOSED'
                                                        : (asset.lifecycleState || getDV('Status') || getDV('Asset Status') || asset.status || 'IN_INVENTORY');
                                                    let bg = '#f1f5f9';
                                                    let color = '#475569';
                                                    const s = status.toUpperCase().replace(/_/g, '');
                                                    let displayStatus = (status || '').replace(/_/g, ' ').toLowerCase();

                                                    if (s === 'INSTOCK' || s === 'AVAILABLE' || s === 'ININVENTORY' || s === 'INVENTORY' || s === 'RETURNED') {
                                                        bg = '#dcfce7'; color = '#166534'; displayStatus = 'In_Stock';
                                                    } else if (s === 'ALLOCATED' || s === 'ACCEPTED' || s === 'PENDINGACCEPTANCE' || s === 'ASSIGNED') {
                                                        bg = '#ffedd5'; color = '#9a3412'; displayStatus = 'Allocated';
                                                    } else if (s === 'MAINTENANCE') {
                                                        bg = '#fef08a'; color = '#854d0e'; displayStatus = 'Maintenance';
                                                    }

                                                    return (
                                                        <td key="cell-status" style={{ padding: '4px 8px', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                            <span style={{
                                                                padding: '2px 8px',
                                                                borderRadius: 4,
                                                                fontSize: '11px',
                                                                fontWeight: '600',
                                                                background: bg,
                                                                color: color,
                                                                display: 'inline-block',
                                                                whiteSpace: 'nowrap',
                                                                lineHeight: '1.25'
                                                            }}>
                                                                {displayStatus}
                                                            </span>
                                                        </td>
                                                    );
                                                }

                                                // 8. Ownership
                                                if (col === 'Ownership' || colKey === 'OWNERSHIP') {
                                                    let ownership = asset.ownershipModel || getDV('Ownership Model') || getDV('Ownership') || getDV('Owner') || getDV('OwnershipModel') || '-';
                                                    if (ownership && ownership !== '-') {
                                                        const upper = String(ownership).toUpperCase();
                                                        if (upper === 'COMPANY_OWNED') ownership = 'Company Owned';
                                                        else if (upper === 'CUSTOMER_OWNED') ownership = 'Customer Owned';
                                                        else if (upper === 'RENTAL') ownership = 'Rental';
                                                        else if (upper === 'LEASE') ownership = 'Lease';
                                                        else if (upper === 'BYOD') ownership = 'BYOD';
                                                    }
                                                    return <td key="cell-ownership" style={{ padding: '4px 8px', fontSize: '12px', color: '#1e293b', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>{ownership}</td>;
                                                }

                                                // 9. Location
                                                if (col === 'Location' || colKey === 'LOCATION') {
                                                    const loc = asset.location || getDV('Location') || getDV('Work Location') || getDV('Site') || '-';
                                                    return <td key="cell-location" style={{ padding: '4px 8px', fontSize: '12px', color: '#1e293b', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>{loc}</td>;
                                                }

                                                // 9.5 Warranty / Expiry
                                                if (col === 'Warranty End Date' || col === 'Warranty / Expiry' || colKey === 'WARRANTY_END_DATE') {
                                                    const rawW = asset.warrantyEndDate || getDV('Warranty End Date') || '';
                                                    let formattedW = '-';
                                                    if (rawW && /^\d{4}-\d{2}-\d{2}/.test(String(rawW))) {
                                                        const parts = String(rawW).substring(0, 10).split('-');
                                                        formattedW = `${parts[2]}-${parts[1]}-${parts[0]}`;
                                                    } else if (rawW) {
                                                        formattedW = rawW;
                                                    }
                                                    return <td key="cell-warranty" style={{ padding: '4px 8px', fontSize: '12px', color: '#1e293b', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>{formattedW}</td>;
                                                }

                                                // 10. EMP ID
                                                if (col === 'EMP ID' || colKey === 'EMP_ID') {
                                                    let empId = null;
                                                    // 1. From alloc (active allocation)
                                                    if (alloc && alloc.employee) {
                                                        empId = alloc.employee.displayEmployeeId || getDisplayEmployeeId(alloc.employee.employeeId);
                                                    }
                                                    // 2. From asset.assignedToEmployee
                                                    if (!empId && emp && typeof emp === 'object') {
                                                        empId = emp.displayEmployeeId || getDisplayEmployeeId(emp.employeeId);
                                                    } else if (!empId && typeof asset.assignedToEmployee === 'string') {
                                                        empId = getDisplayEmployeeId(asset.assignedToEmployee);
                                                    }
                                                    // 3. From dynamic values
                                                    if (!empId) {
                                                        empId = getDV('Employee ID') || getDV('EmployeeId') || getDV('EMP ID');
                                                    }
                                                    // 4. From "Assigned To" string with ID in parentheses: "Rohan Admin (rohan_EMP001)"
                                                    if (!empId) {
                                                        const assignedVal = getDV('Assigned To') || getDV('Assign to Employee') || getDV('Employee Name');
                                                        if (assignedVal) {
                                                            const parenMatch = assignedVal.match(/\(([^)]+)\)/);
                                                            if (parenMatch) {
                                                                empId = getDisplayEmployeeId(parenMatch[1]);
                                                            }
                                                        }
                                                    }
                                                    // 5. Match from employees list via name
                                                    if (!empId && employees && employees.length > 0) {
                                                        const assignedVal = getDV('Assigned To') || getDV('Assign to Employee') || getDV('Employee Name');
                                                        if (assignedVal) {
                                                            const cleanName = assignedVal.replace(/\s*\([^)]*\)/, '').trim().toLowerCase();
                                                            const matchedEmp = employees.find(e =>
                                                                `${e.firstName || ''} ${e.lastName || ''}`.trim().toLowerCase() === cleanName ||
                                                                e.employeeId?.toLowerCase().trim() === cleanName ||
                                                                e.employeeId?.toLowerCase().trim() === assignedVal.toLowerCase().trim()
                                                            );
                                                            if (matchedEmp) {
                                                                empId = matchedEmp.displayEmployeeId || getDisplayEmployeeId(matchedEmp.employeeId);
                                                            }
                                                        }
                                                    }
                                                    return (
                                                        <td key="cell-empid" style={{ padding: '4px 8px', fontSize: '12px', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                            {empId ? <span style={{ fontWeight: 600, color: '#0f172a' }}>{empId}</span> : <span style={{ color: '#94a3b8' }}>-</span>}
                                                        </td>
                                                    );
                                                }

                                                // 11. EMP Name
                                                if (col === 'EMP Name' || colKey === 'EMP_NAME') {
                                                    let empName = null;
                                                    // 1. From alloc (active allocation)
                                                    if (alloc && alloc.employee) {
                                                        empName = `${alloc.employee.firstName || ''} ${alloc.employee.lastName || ''}`.trim();
                                                    }
                                                    // 2. From asset.assignedToEmployee
                                                    if (!empName && emp && typeof emp === 'object' && (emp.firstName || emp.lastName)) {
                                                        empName = `${emp.firstName || ''} ${emp.lastName || ''}`.trim();
                                                    }
                                                    // 3. From dynamic values
                                                    if (!empName) {
                                                        const raw = getDV('Assigned To') || getDV('Assign to Employee') || getDV('Employee Name') || getDV('EMP Name');
                                                        if (raw) {
                                                            empName = raw.replace(/\s*\([^)]*\)/, '').trim();
                                                        }
                                                    }
                                                    // 4. Fallback lookup in employees list by matched empId
                                                    if (!empName && employees && employees.length > 0) {
                                                        const rawId = alloc?.employee?.employeeId || (typeof emp === 'object' ? emp?.employeeId : null) || (typeof asset.assignedToEmployee === 'string' ? asset.assignedToEmployee : null);
                                                        if (rawId) {
                                                            const matched = employees.find(e => e.employeeId === rawId || getDisplayEmployeeId(e.employeeId) === getDisplayEmployeeId(rawId));
                                                            if (matched) {
                                                                empName = `${matched.firstName || ''} ${matched.lastName || ''}`.trim();
                                                            }
                                                        }
                                                    }
                                                    return (
                                                        <td key="cell-empname" style={{ padding: '4px 8px', fontSize: '12px', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                            {empName ? <span style={{ fontWeight: 600, color: '#1e293b' }}>{empName}</span> : <span style={{ color: '#94a3b8' }}>-</span>}
                                                        </td>
                                                    );
                                                }

                                                // 12. Allocated Date
                                                if (col === 'Allocated Date' || colKey === 'ALLOCATED_DATE') {
                                                    let allocDate = null;
                                                    if (alloc && alloc.allocationDate) {
                                                        allocDate = alloc.allocationDate;
                                                    }
                                                    if (!allocDate) {
                                                        allocDate = getDV('Allocated Date') || getDV('Allocation Date') || getDV('Issue Date') || getDV('Issued Date') || getDV('Assigned Date');
                                                    }
                                                    return (
                                                        <td key="cell-allocdate" style={{ padding: '4px 8px', fontSize: '12px', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                            {allocDate ? <span style={{ color: '#1e293b' }}>{formatAllocDate(allocDate)}</span> : <span style={{ color: '#94a3b8' }}>-</span>}
                                                        </td>
                                                    );
                                                }

                                                // === Optional / Dynamic columns (Price, Category, Sub-category, etc.) ===
                                                let val = '-';
                                                if (col === 'Category' || colKey === 'CATEGORY') {
                                                    let subCatName = asset.subCategory?.name;
                                                    if (!subCatName && asset.subCategory?.id && categories && categories.length > 0) {
                                                        subCatName = categories.find(c => String(c.id) === String(asset.subCategory.id))?.name;
                                                    }
                                                    if (!subCatName) {
                                                        subCatName = getDV('Sub-category') || getDV('Sub Category') || getDV('Subcategory') || getDV('Sub-Category') || getDV('SubCategory');
                                                    }
                                                    val = subCatName || asset.category?.name || getDV('Asset Category') || getDV('Category') || '-';
                                                } else if (col === 'Sub-category' || colKey === 'SUB_CATEGORY') {
                                                    val = asset.subCategory?.name || '-';
                                                } else if (col === 'Price' || col === 'Cost' || colKey === 'PRICE') {
                                                    const priceRaw = asset.price || getDV('Price') || getDV('Cost');
                                                    if (priceRaw) {
                                                        const num = Number(priceRaw.toString().replace(/[^0-9.-]+/g, ""));
                                                        if (!isNaN(num)) {
                                                            val = <span style={{ fontWeight: 600, color: '#334155' }}>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(num)}</span>;
                                                        } else {
                                                            val = <span style={{ fontWeight: 600, color: '#334155' }}>₹{priceRaw}</span>;
                                                        }
                                                    }
                                                } else {
                                                    // Dynamic and fallback with case-insensitive property lookup
                                                    let rawValue = dv[col];
                                                    if (rawValue === undefined || rawValue === null || rawValue === '') {
                                                        const matchedKey = Object.keys(dv).find(k => k.toLowerCase().trim() === col.toLowerCase().trim());
                                                        if (matchedKey) rawValue = dv[matchedKey];
                                                    }
                                                    if (rawValue === undefined || rawValue === null || rawValue === '') {
                                                        const camelCaseKey = col.charAt(0).toLowerCase() + col.slice(1).replace(/ /g, '');
                                                        rawValue = asset[camelCaseKey];
                                                        if (rawValue === undefined || rawValue === null || rawValue === '') {
                                                            const matchedEntityKey = Object.keys(asset).find(k => k.toLowerCase().trim() === col.toLowerCase().replace(/ /g, '').trim());
                                                            if (matchedEntityKey) rawValue = asset[matchedEntityKey];
                                                        }
                                                    }
                                                    if (rawValue === undefined || rawValue === null || rawValue === '') {
                                                        val = '-';
                                                    } else {
                                                        if (col.toLowerCase() === 'vendor') {
                                                            const matchedVendor = vendors.find(v => String(v.id) === String(rawValue));
                                                            if (matchedVendor) rawValue = matchedVendor.vendorName;
                                                        }
                                                        if (col.toLowerCase().includes('date')) {
                                                            try {
                                                                const dateStr = rawValue.toString().trim();
                                                                if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
                                                                    const [year, month, day] = dateStr.split('-');
                                                                    val = `${day}-${month}-${year}`;
                                                                } else if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) {
                                                                    val = dateStr;
                                                                } else if (!isNaN(new Date(rawValue))) {
                                                                    const d2 = new Date(rawValue);
                                                                    const d2day = String(d2.getDate()).padStart(2, '0');
                                                                    const d2month = String(d2.getMonth() + 1).padStart(2, '0');
                                                                    val = `${d2day}-${d2month}-${d2.getFullYear()}`;
                                                                } else {
                                                                    val = rawValue.toString();
                                                                }
                                                            } catch (e) {
                                                                val = rawValue.toString();
                                                            }
                                                        } else if (col.toLowerCase().includes('price') && !isNaN(parseFloat(rawValue))) {
                                                            val = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(parseFloat(rawValue));
                                                        } else {
                                                            val = rawValue.toString();
                                                        }
                                                    }
                                                }

                                                return <td key={'cell-' + col} style={{ padding: '4px 8px', fontSize: '12px', color: '#334155', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>{val}</td>;
                                            })}
                                        </tr>
                                    );
                                });
                            })()}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Controls */}
                {filteredAssets.length > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 14px', borderTop: '1px solid #e2e8f0', background: '#fff', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            Showing {indexOfFirstAsset + 1} to {Math.min(indexOfLastAsset, filteredAssets.length)} of {filteredAssets.length} entries
                        </div>
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                            <button
                                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                disabled={currentPage === 1}
                                className="pagination-btn"
                                style={{ padding: '3px 9px', fontSize: '0.78rem', height: '26px' }}
                            >
                                Previous
                            </button>
                            <div style={{ display: 'flex', alignItems: 'center', padding: '0 8px', fontSize: '0.78rem', fontWeight: '600', color: '#0f172a' }}>
                                {currentPage} / {totalPages > 0 ? totalPages : 1}
                            </div>
                            <button
                                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                disabled={currentPage === totalPages || totalPages === 0}
                                className="pagination-btn"
                                style={{ padding: '3px 9px', fontSize: '0.78rem', height: '26px' }}
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Add/Edit Asset Modal */}
            {showModal && (
                <div className="ealm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) { setShowModal(false); setIsEditMode(false); setNewAsset({ assetTag: '', serialNumber: '', category: { id: '' }, subCategory: { id: '' }, dynamicValues: {}, conditionAtStock: '', location: '', status: '', price: '' }); setSelectedFields({}); } }}>
                    <div className="ealm-modal" style={{ width: '660px', maxWidth: '95vw' }}>
                        <div className="ealm-modal-header" style={{ padding: '16px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>{isEditMode ? 'Edit Asset' : 'Register New Asset'}</h3>
                                <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                                    {isEditMode ? 'Update asset attributes and inventory specifications' : 'Fill in the details below to add a new asset into inventory'}
                                </p>
                            </div>
                            <button className="ealm-modal-close" onClick={() => {
                                setShowModal(false);
                                setIsEditMode(false);
                                setNewAsset({ assetTag: '', serialNumber: '', category: { id: '' }, subCategory: { id: '' }, dynamicValues: {}, conditionAtStock: '', location: '', status: '', price: '' });
                                setSelectedFields({});
                            }}>&times;</button>
                        </div>
                        <div className="ealm-modal-body" style={{ padding: '20px 24px', overflowY: 'auto' }}>
                            <div className="ealm-form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '14px 18px', width: '100%', boxSizing: 'border-box' }}>
                                {(() => {
                                    const explicitOrder = [
                                        "Category", "Sub-category",
                                        "Asset Model Name", "Configurations",
                                        "Serial Number", "Location",
                                        "Ownership Model", "Vendor",
                                        "Asset Status", "Price",
                                        "Purchase Date", "Warranty / Expiry Date"
                                    ];

                                    // Canonical keys and normalized names already included in explicitOrder
                                    const seenCanonKeys = new Set([
                                        'CATEGORY',
                                        'SUB_CATEGORY',
                                        'MODEL',
                                        'CONFIGURATION',
                                        'SERIAL_NO',
                                        'LOCATION',
                                        'OWNERSHIP',
                                        'VENDOR',
                                        'STATUS',
                                        'PRICE',
                                        'PURCHASE_DATE',
                                        'WARRANTY_END_DATE'
                                    ]);
                                    const seenNames = new Set(explicitOrder.map(f => f.toLowerCase().trim()));

                                    // Excluded from modal form inputs:
                                    // SI_NO: sequential row index in the table, auto-calculated (indexOfFirstAsset + index + 1)
                                    // ACTIONS: table actions column
                                    // ASSET_TAG: auto-generated identifier
                                    // EMP_ID, EMP_NAME, ALLOCATED_DATE, ASSIGNED_TO: allocation workflow fields
                                    const EXCLUDED_FORM_KEYS = new Set([
                                        'SI_NO',
                                        'ACTIONS',
                                        'ASSET_TAG',
                                        'EMP_ID',
                                        'EMP_NAME',
                                        'ALLOCATED_DATE',
                                        'ASSIGNED_TO'
                                    ]);
                                    const EXCLUDED_FORM_NAMES = new Set([
                                        'si no', 'sino', 'sl no', 'sl. no', 'sl.no',
                                        'actions', 'asset tag', 'assettag', 'tag', 'asset_tag',
                                        'emp id', 'employee id', 'empid', 'employeeid',
                                        'emp name', 'employee name', 'employeename',
                                        'allocated date', 'allocation date', 'assigned date',
                                        'assign to employee', 'assigned to',
                                        'purchase order (po)', 'invoice', 'warranty'
                                    ]);

                                    const ordered = [...explicitOrder];

                                    // 1. Add genuinely new custom fields from templateColumns
                                    (templateColumns || []).forEach(tc => {
                                        const colName = tc?.value ? tc.value.trim() : '';
                                        if (!colName) return;
                                        const norm = colName.toLowerCase().trim();
                                        const stripped = norm.replace(/[\s_\-]/g, '');
                                        const canonKey = getCanonicalColKey(colName, templateColumns);

                                        if (EXCLUDED_FORM_KEYS.has(canonKey) || EXCLUDED_FORM_NAMES.has(norm) || EXCLUDED_FORM_NAMES.has(stripped)) {
                                            return;
                                        }

                                        // Deduplicate against already rendered fields using canonical key OR normalized name
                                        if (canonKey && seenCanonKeys.has(canonKey)) {
                                            return;
                                        }
                                        if (seenNames.has(norm) || seenNames.has(stripped)) {
                                            return;
                                        }
                                        const isAlreadyInExplicit = explicitOrder.some(e => e.toLowerCase().replace(/[\s_\-]/g, '') === stripped);
                                        if (isAlreadyInExplicit) {
                                            return;
                                        }

                                        seenNames.add(norm);
                                        seenNames.add(stripped);
                                        if (canonKey) seenCanonKeys.add(canonKey);
                                        ordered.push(colName);
                                    });

                                    // 2. Add structural core fields (Condition) if configured in template
                                    const optionalCore = ["Condition"];
                                    optionalCore.forEach(f => {
                                        const norm = f.toLowerCase().trim();
                                        const canonKey = getCanonicalColKey(f);
                                        if (!seenNames.has(norm) && (!canonKey || !seenCanonKeys.has(canonKey))) {
                                            const inTemplate = (templateColumns || []).some(t => {
                                                const tNorm = (t?.value || '').toLowerCase().trim();
                                                return tNorm === norm || (canonKey && getCanonicalColKey(t?.value, templateColumns) === canonKey);
                                            });
                                            if (inTemplate) {
                                                seenNames.add(norm);
                                                if (canonKey) seenCanonKeys.add(canonKey);
                                                ordered.push(f);
                                            }
                                        }
                                    });

                                    return ordered;
                                })().map((col) => {
                                    const templateCol = templateColumns.find(t => {
                                        if (!t?.value) return false;
                                        const tVal = t.value.trim().toLowerCase();
                                        const cVal = col.trim().toLowerCase();
                                        if (tVal === cVal) return true;
                                        const tCanon = getCanonicalColKey(t.value, templateColumns);
                                        const cCanon = getCanonicalColKey(col, templateColumns);
                                        return tCanon && cCanon && tCanon === cCanon;
                                    });
                                    const name = col;
                                    const mandatoryFieldNames = ['category', 'asset model name', 'asset model', 'configurations', 'serial number', 'ownership model', 'owner', 'location', 'asset status', 'status'];
                                    const isMandatory = mandatoryFieldNames.includes(col.toLowerCase().trim()) || (templateCol ? templateCol.mandatory === true : false);

                                    // 1. Category Dropdown
                                    if (name.toLowerCase().trim() === 'category') {
                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>Category {isMandatory && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                                <Select
                                                    options={categories.filter(cat => {
                                                        return !cat.parentCategory ||
                                                            cat.parentCategory === null ||
                                                            (typeof cat.parentCategory === 'object' && Object.keys(cat.parentCategory).length === 0);
                                                    }).map(cat => ({
                                                        value: cat.id,
                                                        label: cat.name
                                                    }))}
                                                    value={newAsset.category?.id ? {
                                                        value: newAsset.category.id,
                                                        label: categories.find(c => String(c.id) === String(newAsset.category.id))?.name || ''
                                                    } : null}
                                                    onChange={(selected) => handleCategoryChange(selected?.value || '')}
                                                    placeholder="Select Category"
                                                    styles={getCustomSelectStyles(10)}
                                                    isSearchable
                                                    isClearable
                                                    menuPortalTarget={document.body}
                                                    menuPlacement="auto"
                                                    menuShouldScrollIntoView={false}
                                                    className="react-select-container"
                                                    classNamePrefix="react-select"
                                                />
                                            </div>
                                        );
                                    }

                                    // 2. Sub-category Dropdown (with standard options + on-the-fly creation)
                                    const lowerName = name.toLowerCase().trim();
                                    if (lowerName === 'sub-category' || lowerName === 'subcategory') {
                                        const subOptions = filteredSubCategories.map(sub => ({
                                            value: sub.id,
                                            label: sub.name
                                        }));

                                        const currentSubVal = newAsset.subCategory?.id ? {
                                            value: newAsset.subCategory.id,
                                            label: categories.find(c => String(c.id) === String(newAsset.subCategory.id))?.name || newAsset.subCategory?.name || newAsset.dynamicValues?.['Sub-category'] || ''
                                        } : (newAsset.dynamicValues?.['Sub-category'] ? {
                                            value: newAsset.dynamicValues['Sub-category'],
                                            label: newAsset.dynamicValues['Sub-category']
                                        } : null);

                                        const handleCreateSubCategory = async (inputValue) => {
                                            if (!inputValue || !inputValue.trim()) return;
                                            const subName = inputValue.trim();
                                            const currentCatId = newAsset.category?.id;
                                            try {
                                                const tokenHeader = token ? { Authorization: `Bearer ${token}` } : {};
                                                const res = await api.post('/assets/categories', {
                                                    name: subName,
                                                    parentCategory: currentCatId ? { id: Number(currentCatId) } : null,
                                                    active: true
                                                }, { headers: tokenHeader });
                                                const created = res.data;
                                                if (created && created.id) {
                                                    setCategories(prev => [...prev, created]);
                                                    handleSubCategoryChange(created.id);
                                                    showToast(`Sub-category "${subName}" created successfully!`);
                                                }
                                            } catch (err) {
                                                console.error("Error creating sub-category:", err);
                                                setNewAsset(prev => ({
                                                    ...prev,
                                                    subCategory: { id: '', name: subName },
                                                    dynamicValues: {
                                                        ...prev.dynamicValues,
                                                        'Sub-category': subName,
                                                        'Sub Category': subName,
                                                        'Subcategory': subName
                                                    }
                                                }));
                                                showToast(`Sub-category set to "${subName}"`);
                                            }
                                        };

                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>Sub-Category {isMandatory && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                                <CreatableSelect
                                                    options={subOptions}
                                                    value={currentSubVal}
                                                    onChange={(selected) => handleSubCategoryChange(selected?.value || '')}
                                                    onCreateOption={handleCreateSubCategory}
                                                    placeholder={newAsset.category?.id ? "Select or type Sub-category" : "Select Category first"}
                                                    styles={getCustomSelectStyles(10)}
                                                    isSearchable
                                                    isClearable
                                                    disabled={!newAsset.category?.id}
                                                    menuPortalTarget={document.body}
                                                    menuPlacement="auto"
                                                    menuShouldScrollIntoView={false}
                                                    className="react-select-container"
                                                    classNamePrefix="react-select"
                                                    formatCreateLabel={(inputValue) => `+ Create "${inputValue}"`}
                                                />
                                            </div>
                                        );
                                    }

                                    // 3. Condition Dropdown
                                    if (lowerName === 'condition at stock' || lowerName === 'condition' || lowerName === 'asset condition') {
                                        const rawCondition = newAsset.dynamicValues?.[name] || newAsset.conditionAtStock || '';
                                        const matchedCondition = customConditions.find(c => c.toLowerCase().trim() === rawCondition.toLowerCase().trim()) || rawCondition;
                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>{toTitleCase(name)} {isMandatory && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                                <Select
                                                    options={customConditions.map(cond => ({
                                                        value: cond,
                                                        label: cond
                                                    }))}
                                                    value={matchedCondition ? { value: matchedCondition, label: matchedCondition } : null}
                                                    onChange={(selected) => handleFieldChange(name, selected?.value || '')}
                                                    placeholder="Select Condition"
                                                    styles={getCustomSelectStyles(10)}
                                                    isSearchable
                                                    isClearable
                                                    menuPortalTarget={document.body}
                                                    menuPlacement="auto"
                                                    menuShouldScrollIntoView={false}
                                                    className="react-select-container"
                                                    classNamePrefix="react-select"
                                                />
                                            </div>
                                        );
                                    }

                                    // 3.5 Ownership Model Dropdown
                                    if (lowerName === 'ownership model' || lowerName === 'ownership') {
                                        const ownershipOptions = ['Company Owned', 'Rental', 'Customer Owned'];
                                        const rawOwnership = newAsset.dynamicValues?.[name] || '';
                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>{toTitleCase(name)} {isMandatory && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                                <Select
                                                    options={ownershipOptions.map(opt => ({ value: opt, label: opt }))}
                                                    value={rawOwnership ? { value: rawOwnership, label: rawOwnership } : null}
                                                    onChange={(selected) => handleFieldChange(name, selected?.value || '')}
                                                    placeholder="Select Ownership Model"
                                                    styles={getCustomSelectStyles(10)}
                                                    isSearchable
                                                    isClearable
                                                    menuPortalTarget={document.body}
                                                    menuPlacement="auto"
                                                    menuShouldScrollIntoView={false}
                                                    className="react-select-container"
                                                    classNamePrefix="react-select"
                                                />
                                            </div>
                                        );
                                    }

                                    // 4. Status Dropdown
                                    if (lowerName === 'asset status' || lowerName === 'status') {
                                        // Get the current status value with proper fallback logic matching the table display
                                        const rawStatus = newAsset.dynamicValues?.['Status'] ||
                                            newAsset.dynamicValues?.['Asset Status'] ||
                                            newAsset.status ||
                                            '';
                                        // Ensure we match the value exactly as stored in customStatuses (handles case/format mismatches)
                                        const matchedStatus = customStatuses.find(s => s.toLowerCase().trim() === rawStatus.toLowerCase().trim()) || rawStatus;

                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>{toTitleCase(name)} {isMandatory && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                                <Select
                                                    options={customStatuses.map(stat => ({
                                                        value: stat,
                                                        label: stat.replace(/_/g, ' ')
                                                    }))}
                                                    value={matchedStatus ? { value: matchedStatus, label: matchedStatus.replace(/_/g, ' ') } : null}
                                                    onChange={(selected) => handleFieldChange(name, selected?.value || '')}
                                                    placeholder="Select Status"
                                                    styles={getCustomSelectStyles(10)}
                                                    isSearchable
                                                    isClearable
                                                    menuPortalTarget={document.body}
                                                    menuPlacement="auto"
                                                    menuShouldScrollIntoView={false}
                                                    className="react-select-container"
                                                    classNamePrefix="react-select"
                                                />
                                            </div>
                                        );
                                    }

                                    // 5. Assign to Employee Searchable Select (NEW: Dynamic allocation)
                                    if (lowerName === 'assign to employee' || lowerName === 'assigned to') {
                                        // Handle mapping from dynamic value string or entity field
                                        const currentEmp = newAsset.assignedToEmployee || (newAsset.dynamicValues?.[name] ? employees.find(e => {
                                            const val = String(newAsset.dynamicValues[name]).toLowerCase();
                                            return e.employeeId.toLowerCase() === val ||
                                                (e.firstName + ' ' + e.lastName + ' (' + getDisplayEmployeeId(e.employeeId) + ')').toLowerCase() === val;
                                        }) : null);

                                        // Custom styles for Assign to Employee dropdown with proper positioning
                                        const assignEmployeeSelectStyles = {
                                            ...customSelectStyles,
                                            menuPortal: (base) => ({
                                                ...base,
                                                zIndex: 99999
                                            }),
                                            menu: (provided, state) => ({
                                                ...provided,
                                                zIndex: 99999,
                                                minWidth: '300px',
                                                width: 'auto',
                                                position: 'absolute',
                                                background: 'white',
                                                boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)',
                                                borderRadius: '8px',
                                                // Constrain positioning to stay within viewport
                                                ...state.placement === 'top' ? { bottom: '100%' } : { top: '100%' }
                                            }),
                                            menuList: (provided) => ({
                                                ...provided,
                                                padding: 0,
                                                overflowY: 'auto',
                                                borderRadius: '8px',
                                                zIndex: 99999,
                                                maxHeight: '130px' // Show 4 employees with scrollbar for more
                                            })
                                        };

                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>{toTitleCase(name)} {isMandatory && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                                <Select
                                                    options={employees.map(emp => ({
                                                        value: emp.employeeId,
                                                        label: `${emp.firstName} ${emp.lastName} (${getDisplayEmployeeId(emp.employeeId)})`
                                                    }))}
                                                    value={currentEmp ? {
                                                        value: currentEmp.employeeId,
                                                        label: `${currentEmp.firstName} ${currentEmp.lastName} (${getDisplayEmployeeId(currentEmp.employeeId)})`
                                                    } : null}
                                                    onChange={(selected) => {
                                                        const emp = employees.find(e => e.employeeId === selected?.value);
                                                        const displayVal = emp ? `${emp.firstName} ${emp.lastName} (${getDisplayEmployeeId(emp.employeeId)})` : '';
                                                        handleFieldChange(name, displayVal);
                                                        setNewAsset(prev => ({ ...prev, assignedToEmployee: emp || null }));
                                                    }}
                                                    placeholder="- Select Holder -"
                                                    styles={assignEmployeeSelectStyles}
                                                    isClearable
                                                    isSearchable
                                                    filterOption={(option, inputValue) => {
                                                        if (!inputValue) return true;
                                                        const search = inputValue.toLowerCase();
                                                        return option.label.toLowerCase().includes(search);
                                                    }}
                                                    classNamePrefix="react-select"
                                                    menuShouldScrollIntoView={false}
                                                    maxMenuHeight={130}
                                                />
                                            </div>
                                        );
                                    }

                                    // 6. Price/Cost Special Validation (Numeric with currency prefix)
                                    if (name.toLowerCase().includes('price') || name.toLowerCase().includes('cost')) {
                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>{toTitleCase(name)} {isMandatory && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                                <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%', minWidth: 0 }}>
                                                    <span style={{
                                                        position: 'absolute',
                                                        left: '12px',
                                                        color: '#64748b',
                                                        fontSize: '0.84rem',
                                                        fontWeight: 600,
                                                        pointerEvents: 'none'
                                                    }}>₹</span>
                                                    <input
                                                        type="text"
                                                        className="form-control"
                                                        placeholder="0.00"
                                                        style={{ paddingLeft: '28px' }}
                                                        value={newAsset.dynamicValues?.[name] || newAsset.price || ''}
                                                        onChange={(e) => {
                                                            // Only allow numbers and decimal point
                                                            const value = e.target.value.replace(/[^0-9.]/g, '');
                                                            handleFieldChange(name, value);
                                                            setNewAsset(prev => ({ ...prev, price: value }));
                                                        }}
                                                        onKeyDown={(e) => {
                                                            // Prevent arrow keys from changing value
                                                            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                                                                e.preventDefault();
                                                            }
                                                        }}
                                                        required={isMandatory}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    }

                                    // 6.1 Purchase Date & Warranty / Expiry Date (Optional, all categories)
                                    if (name === 'Purchase Date') {
                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>Purchase Date</label>
                                                <input
                                                    type="date"
                                                    className="form-control"
                                                    value={newAsset.purchaseDate || ''}
                                                    onChange={(e) => setNewAsset(prev => ({ ...prev, purchaseDate: e.target.value }))}
                                                />
                                            </div>
                                        );
                                    }
                                    if (name === 'Warranty / Expiry Date') {
                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>Warranty End Date</label>
                                                <input
                                                    type="date"
                                                    className="form-control"
                                                    min={newAsset.purchaseDate || undefined}
                                                    value={newAsset.warrantyEndDate || ''}
                                                    onChange={(e) => setNewAsset(prev => ({ ...prev, warrantyEndDate: e.target.value }))}
                                                />
                                            </div>
                                        );
                                    }

                                    // 6. Date Picker for any field with "Date" in its name
                                    if (name.toLowerCase().includes('date')) {
                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>{toTitleCase(name)} {isMandatory && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                                <SmartDatePicker
                                                    value={newAsset.dynamicValues?.[name] || ''}
                                                    onChange={(date) => handleFieldChange(name, date)}
                                                    placeholder={`Select ${toTitleCase(name)}`}
                                                    disabled={false}
                                                />
                                            </div>
                                        );
                                    }

                                    // 6.5 Vendor Dropdown
                                    if (lowerName === 'vendor') {
                                        const rawVendor = newAsset.dynamicValues?.[name] || '';
                                        const selectedVendorObj = vendors.find(v => String(v.id) === String(rawVendor));
                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>{toTitleCase(name)} {isMandatory && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                                <Select
                                                    options={vendors.map(v => ({ value: String(v.id), label: v.vendorName }))}
                                                    value={rawVendor ? { value: String(rawVendor), label: selectedVendorObj?.vendorName || rawVendor } : null}
                                                    onChange={(selected) => handleFieldChange(name, selected?.value || '')}
                                                    placeholder="Select Vendor"
                                                    styles={getCustomSelectStyles(10)}
                                                    isSearchable
                                                    isClearable
                                                    menuPortalTarget={document.body}
                                                    menuPlacement="auto"
                                                    menuShouldScrollIntoView={false}
                                                    className="react-select-container"
                                                    classNamePrefix="react-select"
                                                />
                                            </div>
                                        );
                                    }

                                    // 6.8 Location - strictly one from predefined list
                                    if (lowerName === 'location' || lowerName === 'asset location') {
                                        return (
                                            <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>{toTitleCase(name)} {isMandatory && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                                <Select
                                                    options={locations.map(loc => ({ value: loc, label: loc }))}
                                                    value={newAsset.dynamicValues?.[name] ? { value: newAsset.dynamicValues[name], label: newAsset.dynamicValues[name] } : null}
                                                    onChange={(selectedOption) => {
                                                        handleFieldChange(name, selectedOption ? selectedOption.value : '');
                                                    }}
                                                    placeholder="Select Location"
                                                    isClearable
                                                    required={isMandatory}
                                                    styles={getCustomSelectStyles(10)}
                                                    isSearchable
                                                    menuPortalTarget={document.body}
                                                    menuPlacement="auto"
                                                    menuShouldScrollIntoView={false}
                                                    className="react-select-container"
                                                    classNamePrefix="react-select"
                                                />
                                            </div>
                                        );
                                    }

                                    // 7. Standard Text Inputs for everything else
                                    const cKey = getCanonicalColKey(name, templateColumns);
                                    let currentVal = newAsset.dynamicValues?.[name] || '';
                                    if (!currentVal) {
                                        if (cKey === 'MODEL') {
                                            currentVal = newAsset.dynamicValues?.['Asset Model Name'] || newAsset.dynamicValues?.['Asset Model'] || newAsset.dynamicValues?.['Model'] || newAsset.assetModelName || '';
                                        } else if (cKey === 'SERIAL_NO') {
                                            currentVal = newAsset.dynamicValues?.['Serial Number'] || newAsset.dynamicValues?.['Serial No'] || newAsset.serialNumber || '';
                                        } else if (cKey === 'CONFIGURATION') {
                                            currentVal = newAsset.dynamicValues?.['Configurations'] || newAsset.dynamicValues?.['Configuration'] || '';
                                        }
                                    }

                                    return (
                                        <div className="ealm-form-group" key={name} style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}>
                                            <label style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '3px', textTransform: 'none' }}>{toTitleCase(name)} {isMandatory && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                            <input
                                                type="text"
                                                className="form-control"
                                                placeholder={`Enter ${toTitleCase(name)}`}
                                                value={currentVal}
                                                onChange={(e) => handleFieldChange(name, e.target.value)}
                                                required={isMandatory}
                                            />
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Removed Financial & Contractual Details as per request */}
                        </div>
                        <div className="ealm-modal-footer" style={{ padding: '14px 22px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '10px', background: '#ffffff' }}>
                            <button className="ealm-btn ealm-btn-outline" style={{ height: '38px', borderRadius: '8px', padding: '0 18px' }} onClick={() => setShowModal(false)}>Cancel</button>
                            <button className="ealm-btn ealm-btn-primary" style={{ height: '38px', borderRadius: '8px', padding: '0 20px', fontWeight: 600 }} onClick={handleSave}>
                                {isEditMode ? 'Update Asset' : 'Register Asset'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Allocate Asset Modal */}
            {showAllocateModal && allocateAsset && (
                <div className="ealm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) { setShowAllocateModal(false); setAllocateAsset(null); } }}>
                    <div className="ealm-modal" style={{ width: '640px', maxWidth: '95vw' }}>
                        <div className="ealm-modal-header">
                            <h3>Allocate Asset</h3>
                            <button className="ealm-modal-close" onClick={() => {
                                setShowAllocateModal(false);
                                setAllocateAsset(null);
                                setAllocateForm({ employeeId: '', conditionAtIssue: 'Good', expectedReturnDate: '' });
                            }}>&times;</button>
                        </div>
                        <div className="ealm-modal-body premium-form">
                            <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', marginBottom: '24px', border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '4px' }}>Asset to Allocate</div>
                                <div style={{ fontWeight: '600', color: '#0f172a', fontSize: '1.1rem' }}>
                                    {allocateAsset.assetModelName || allocateAsset.serialNumber || 'Asset'} - {allocateAsset.category?.name || 'Asset'}
                                </div>
                            </div>

                            <div className="ealm-form-group">
                                <label>Assign To Employee <span style={{ color: '#ef4444' }}>*</span></label>
                                <Select
                                    options={employees.map(e => ({ value: e.employeeId, label: `${e.firstName} ${e.lastName} (${e.employeeId})` }))}
                                    value={allocateForm.employeeId ? { value: allocateForm.employeeId, label: employees.find(e => e.employeeId === allocateForm.employeeId) ? `${employees.find(e => e.employeeId === allocateForm.employeeId).firstName} ${employees.find(e => e.employeeId === allocateForm.employeeId).lastName} (${allocateForm.employeeId})` : allocateForm.employeeId } : null}
                                    onChange={(selected) => setAllocateForm({ ...allocateForm, employeeId: selected ? selected.value : '' })}
                                    placeholder="Search employee..."
                                    isClearable
                                    styles={{
                                        control: (base) => ({
                                            ...base,
                                            border: '2px solid #e5e7eb',
                                            borderRadius: '8px',
                                            minHeight: '46px'
                                        }),
                                        menuPortal: base => ({ ...base, zIndex: 999999 })
                                    }}
                                    menuPortalTarget={document.body}
                                    menuPosition="fixed"
                                />
                            </div>

                            <div className="ealm-form-group" style={{ marginTop: '20px' }}>
                                <label>Condition at Issue <span style={{ color: '#ef4444' }}>*</span></label>
                                <select
                                    className="form-control"
                                    value={allocateForm.conditionAtIssue}
                                    onChange={(e) => setAllocateForm({ ...allocateForm, conditionAtIssue: e.target.value })}
                                    required
                                >
                                    <option value="New">New</option>
                                    <option value="Good">Good</option>
                                    <option value="Fair">Fair</option>
                                    <option value="Poor">Poor</option>
                                </select>
                            </div>

                            <div className="ealm-form-group" style={{ marginTop: '20px' }}>
                                <label>Expected Return Date (Optional)</label>
                                <MaterialDatePicker
                                    value={allocateForm.expectedReturnDate ? new Date(allocateForm.expectedReturnDate) : null}
                                    onChange={(date) => {
                                        if (!date) {
                                            setAllocateForm({ ...allocateForm, expectedReturnDate: '' });
                                            return;
                                        }
                                        const dObj = date instanceof Date ? date : new Date(date);
                                        const y = dObj.getFullYear();
                                        const m = String(dObj.getMonth() + 1).padStart(2, '0');
                                        const d = String(dObj.getDate()).padStart(2, '0');
                                        setAllocateForm({ ...allocateForm, expectedReturnDate: `${y}-${m}-${d}` });
                                    }}
                                    placeholder="Select date"
                                    disabled={false}
                                    minDate={new Date()}
                                />
                            </div>
                        </div>
                        <div className="ealm-modal-footer">
                            <button className="ealm-btn ealm-btn-outline" onClick={() => {
                                setShowAllocateModal(false);
                                setAllocateAsset(null);
                                setAllocateForm({ employeeId: '', conditionAtIssue: 'Good', expectedReturnDate: '' });
                            }}>Cancel</button>
                            <button className="ealm-btn ealm-btn-primary" onClick={handleAllocateSubmit} disabled={!allocateForm.employeeId}>
                                <i className="bi bi-check2-circle"></i> Confirm Allocation
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Bulk Import Modal replaced by dedicated Import Assets module */}
            {/* Bulk Import Modal */}
            {showImportModal && (
                <div className="ealm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) { setShowImportModal(false); setImportResults(null); } }}>
                    <div className="ealm-modal" style={{ width: '640px', maxWidth: '95vw' }}>
                        <div className="ealm-modal-header">
                            <h3>Bulk Import Assets</h3>
                            <button className="ealm-modal-close" onClick={() => { setShowImportModal(false); setImportResults(null); fetchAssets(); if (onAssetChange) onAssetChange(); }}>&times;</button>
                        </div>
                        <div className="ealm-modal-body">
                            {!importResults ? (
                                <div style={{ textAlign: 'center', padding: '20px 0' }}>


                                    <div style={{ marginBottom: '24px', padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div style={{ textAlign: 'left' }}>
                                            <div style={{ color: '#0f172a', fontWeight: '600', fontSize: '0.95rem', marginBottom: '4px' }}>Step 1: Download Template</div>
                                            <div style={{ color: '#64748b', fontSize: '0.85rem' }}>Get the required structure for importing</div>
                                        </div>
                                        <button className="ealm-btn ealm-btn-outline" onClick={handleDownloadTemplate}>
                                            <i className="bi bi-download"></i> Download
                                        </button>
                                    </div>

                                    <div style={{ marginBottom: '20px' }}>
                                        <div style={{ textAlign: 'left', marginBottom: '12px' }}>
                                            <div style={{ color: '#0f172a', fontWeight: '600', fontSize: '0.95rem', marginBottom: '4px' }}>Step 2: Upload File</div>
                                            <div style={{ color: '#64748b', fontSize: '0.85rem' }}>Upload filled Excel or CSV file</div>
                                        </div>
                                        <div
                                            style={{
                                                border: '2px dashed #00B3A4',
                                                padding: '32px 20px',
                                                borderRadius: '8px',
                                                textAlign: 'center',
                                                backgroundColor: '#f0fdfa',
                                                cursor: 'pointer'
                                            }}
                                            onDragOver={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                            }}
                                            onDrop={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                                                    const file = e.dataTransfer.files[0];
                                                    if (validateImportFile(file)) {
                                                        setImportFile(file);
                                                    }
                                                }
                                            }}
                                        >
                                            <input
                                                type="file"
                                                accept=".xlsx, .xls, .csv"
                                                style={{ display: 'none' }}
                                                id="bulk-import-file-input"
                                                onChange={(e) => {
                                                    console.log('Asset bulk import file change triggered');
                                                    console.log('Files selected:', e.target.files);
                                                    const file = e.target.files[0];
                                                    if (file && validateImportFile(file)) {
                                                        console.log('File validation passed:', file.name);
                                                        setImportFile(file);
                                                    } else {
                                                        console.log('File validation failed or no file selected');
                                                        // Clear input if validation fails
                                                        e.target.value = '';
                                                        setImportFile(null);
                                                    }
                                                }}
                                            />
                                            <label
                                                htmlFor="bulk-import-file-input"
                                                style={{
                                                    display: 'inline-block',
                                                    padding: '10px 24px',
                                                    background: 'white',
                                                    color: '#00B3A4',
                                                    borderRadius: '8px',
                                                    cursor: 'pointer',
                                                    fontWeight: '600',
                                                    fontSize: '0.95rem',
                                                    border: '1px solid #00B3A4',
                                                    marginBottom: '12px',
                                                    transition: 'all 0.2s'
                                                }}
                                                onMouseEnter={(e) => { e.target.style.background = '#00B3A4'; e.target.style.color = 'white'; }}
                                                onMouseLeave={(e) => { e.target.style.background = 'white'; e.target.style.color = '#00B3A4'; }}
                                            >
                                                <i className="bi bi-upload" style={{ marginRight: '8px' }}></i>
                                                Choose File
                                            </label>
                                            <div style={{ color: '#64748b', fontSize: '0.9rem' }}>
                                                {importFile ? importFile.name : "or drag and drop your file here"}
                                            </div>
                                            {importFile && (
                                                <button
                                                    type="button"
                                                    onClick={() => setImportFile(null)}
                                                    style={{
                                                        background: '#ef4444',
                                                        color: 'white',
                                                        border: 'none',
                                                        padding: '6px 12px',
                                                        borderRadius: '8px',
                                                        cursor: 'pointer',
                                                        fontSize: '0.8rem',
                                                        marginTop: '12px'
                                                    }}
                                                >
                                                    <i className="bi bi-trash"></i> Remove File
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div style={{ maxHeight: '400px', overflowY: 'auto', padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                    <h5 style={{ fontSize: '1rem', fontWeight: '700', color: '#0f172a', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <i className="bi bi-file-earmark-bar-graph" style={{ color: 'var(--color-cta)' }}></i>
                                        Import Results Summary
                                    </h5>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        {Array.isArray(importResults) ? importResults.map((msg, idx) => {
                                            const isSuccess = String(msg).toLowerCase().includes('success');
                                            return (
                                                <div key={idx} style={{
                                                    fontSize: '0.85rem',
                                                    padding: '12px 16px',
                                                    background: isSuccess ? '#ecfdf5' : '#fff1f2',
                                                    border: `1px solid ${isSuccess ? '#d1fae5' : '#ffe4e6'}`,
                                                    borderRadius: '8px',
                                                    color: isSuccess ? '#065f46' : '#9f1239',
                                                    display: 'flex',
                                                    alignItems: 'baseline',
                                                    gap: '12px',
                                                    lineHeight: '1.4'
                                                }}>
                                                    <i className={`bi ${isSuccess ? 'bi-check-circle-fill' : 'bi-exclamation-circle-fill'}`} style={{
                                                        fontSize: '1rem',
                                                        color: isSuccess ? '#10b981' : '#f43f5e',
                                                        marginTop: '2px'
                                                    }}></i>
                                                    <span style={{ fontWeight: '500' }}>{msg}</span>
                                                </div>
                                            );
                                        }) : (
                                            <div style={{ padding: '12px', background: '#fff1f2', borderRadius: '8px', color: '#9f1239', fontSize: '0.85rem' }}>
                                                {String(importResults)}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="ealm-modal-footer">
                            <button className="ealm-btn ealm-btn-outline" onClick={() => { setShowImportModal(false); setImportResults(null); fetchAssets(); if (onAssetChange) onAssetChange(); }}>
                                {importResults ? 'Close' : 'Cancel'}
                            </button>
                            {!importResults && (
                                <button className="ealm-btn ealm-btn-primary" onClick={handleImport} disabled={!importFile || importing}>
                                    {importing ? 'Importing...' : 'Start Import'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Import Confirmation Modal */}
            {showImportConfirm && (
                <div className="ealm-modal-overlay">
                    <div className="ealm-modal" style={{ maxWidth: '500px' }}>
                        <div className="ealm-modal-header">
                            <h3>Confirm Import</h3>
                            <button className="ealm-modal-close" onClick={() => setShowImportConfirm(false)}>&times;</button>
                        </div>
                        <div className="ealm-modal-body">
                            <div style={{ marginBottom: '16px' }}>
                                <p style={{ fontSize: '1rem', color: '#374151', marginBottom: '12px' }}>
                                    Please ensure your Excel file contains the following mandatory columns:
                                </p>
                                <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '12px' }}>
                                    <ul style={{ margin: 0, paddingLeft: '20px', color: '#374151' }}>
                                        {/* Default mandatory system fields */}
                                        <li style={{ margin: '4px 0', fontWeight: '500' }}>
                                            Category <span style={{ color: '#dc2626' }}>*</span>
                                        </li>
                                        <li style={{ margin: '4px 0', fontWeight: '500' }}>
                                            Sub-category <span style={{ color: '#dc2626' }}>*</span>
                                        </li>
                                        <li style={{ margin: '4px 0', fontWeight: '500' }}>
                                            Condition At Stock <span style={{ color: '#dc2626' }}>*</span>
                                        </li>
                                        <li style={{ margin: '4px 0', fontWeight: '500' }}>
                                            Asset Status <span style={{ color: '#dc2626' }}>*</span>
                                        </li>
                                        {/* Template mandatory fields */}
                                        {templateColumns.filter(col => col.mandatory === true).map(col => (
                                            <li key={col.id} style={{ margin: '4px 0', fontWeight: '500' }}>
                                                {col.value} <span style={{ color: '#dc2626' }}>*</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                                <p style={{ fontSize: '0.875rem', color: '#6b7280', marginTop: '12px', fontStyle: 'italic' }}>
                                    These fields are required for all assets. Make sure your file contains these columns with valid data.
                                </p>
                            </div>
                            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '12px' }}>
                                <p style={{ margin: 0, fontSize: '0.875rem', color: '#166534' }}>
                                    <strong>Ready to proceed?</strong> Click "Confirm Import" to continue or "Cancel" to review your file.
                                </p>
                            </div>
                        </div>
                        <div className="ealm-modal-footer">
                            <button className="ealm-btn ealm-btn-outline" onClick={() => setShowImportConfirm(false)}>
                                Cancel
                            </button>
                            <button className="ealm-btn ealm-btn-primary" onClick={executeImport} disabled={importing}>
                                {importing ? 'Importing...' : 'Confirm Import'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* View Asset Modal */}
            {showViewModal && selectedAsset && (
                <div className="ealm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowViewModal(false); }}>
                    <div className="ealm-modal" style={{ width: '580px', maxWidth: '92vw' }}>
                        <div className="ealm-modal-header" style={{ padding: '16px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '700', color: '#0f172a' }}>Asset Details</h3>
                                <div style={{ color: '#64748b', fontSize: '0.85rem', marginTop: '4px' }}>
                                    {(() => {
                                        const dv = selectedAsset.dynamicValues || {};
                                        const getDV = (key) => {
                                            const k = Object.keys(dv).find(k => k.toLowerCase() === key.toLowerCase());
                                            return k ? dv[k] : null;
                                        };
                                        return selectedAsset.assetModelName || getDV('Asset Model Name') || getDV('Model Name') || getDV('Model') || selectedAsset.serialNumber || 'Asset';
                                    })()}
                                </div>
                            </div>
                            <button className="ealm-modal-close" onClick={() => setShowViewModal(false)}>&times;</button>
                        </div>
                        <div className="ealm-modal-body" style={{ overflowY: 'auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                            {/* 1. Core Asset Information */}
                            <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#1e293b', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    Asset details
                                </div>
                                <div className="ealm-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Asset model</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b', fontWeight: 600 }}>
                                            {(() => {
                                                const dv = selectedAsset.dynamicValues || {};
                                                const getDV = (key) => {
                                                    const k = Object.keys(dv).find(k => k.toLowerCase() === key.toLowerCase());
                                                    return k ? dv[k] : null;
                                                };
                                                return selectedAsset.assetModelName || getDV('Asset Model Name') || getDV('Model Name') || getDV('Model') || getDV('Asset Name') || selectedAsset.name || '-';
                                            })()}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Serial number</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.serialNumber || selectedAsset.dynamicValues?.['Serial Number'] || '-'}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Ownership model</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.ownershipModel || selectedAsset.dynamicValues?.['Ownership Model'] || selectedAsset.dynamicValues?.['Owner'] || '-'}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Status</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b', textTransform: 'capitalize' }}>
                                            {(selectedAsset.lifecycleState || selectedAsset.dynamicValues?.['Status'] || selectedAsset.status || 'In Stock').replace(/_/g, ' ').toLowerCase()}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Category</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.category?.name || selectedAsset.dynamicValues?.['Category'] || '-'}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Sub-category</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.subCategory?.name || selectedAsset.dynamicValues?.['Sub-category'] || '-'}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* 2. Assignment Details - Only displayed when asset is allocated */}
                            {(() => {
                                const isAllocated = Boolean(
                                    selectedAsset.assignedToEmployee ||
                                    selectedAsset.dynamicValues?.['Employee ID'] ||
                                    selectedAsset.dynamicValues?.['Assigned To'] ||
                                    selectedAsset.dynamicValues?.['Assign to Employee'] ||
                                    String(selectedAsset.lifecycleState || selectedAsset.status || selectedAsset.dynamicValues?.['Status'] || '').toUpperCase().includes('ALLOCAT') ||
                                    String(selectedAsset.lifecycleState || selectedAsset.status || selectedAsset.dynamicValues?.['Status'] || '').toUpperCase().includes('ASSIGN')
                                );
                                if (!isAllocated) return null;

                                return (
                                    <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                        <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#1e293b', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            Assignment details
                                        </div>
                                        <div className="ealm-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                                            <div className="ealm-form-group">
                                                <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Employee id</label>
                                                <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b', fontWeight: 600 }}>
                                                    {selectedAsset.assignedToEmployee ? (selectedAsset.assignedToEmployee.displayEmployeeId || getDisplayEmployeeId(selectedAsset.assignedToEmployee.employeeId) || 'Assigned') : (selectedAsset.dynamicValues?.['Employee ID'] || 'Assigned')}
                                                </div>
                                            </div>
                                            <div className="ealm-form-group">
                                                <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Employee name</label>
                                                <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                                    {selectedAsset.assignedToEmployee ? `${selectedAsset.assignedToEmployee.firstName || ''} ${selectedAsset.assignedToEmployee.lastName || ''}`.trim() : (selectedAsset.dynamicValues?.['Assigned To'] || selectedAsset.dynamicValues?.['Assign to Employee'] || '-')}
                                                </div>
                                            </div>
                                            <div className="ealm-form-group">
                                                <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Department / email</label>
                                                <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                                    {selectedAsset.assignedToEmployee?.department || selectedAsset.assignedToEmployee?.workEmail || '-'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* 3. Configurations & Technical Specs */}
                            <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#1e293b', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    Configurations & specifications
                                </div>
                                <div className="ealm-form-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                                    <div className="ealm-form-group" style={{ gridColumn: 'span 2' }}>
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Configuration</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b', minHeight: '38px', wordBreak: 'break-word' }}>
                                            {selectedAsset.dynamicValues?.['Configurations'] || selectedAsset.dynamicValues?.['Configuration'] || selectedAsset.configuration || '-'}
                                        </div>
                                    </div>
                                    {selectedAsset.technicalSpecs && Object.entries(selectedAsset.technicalSpecs).map(([specKey, specVal]) => (
                                        <div className="ealm-form-group" key={specKey}>
                                            <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>{specKey ? specKey.charAt(0).toUpperCase() + specKey.slice(1).toLowerCase() : specKey}</label>
                                            <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                                {String(specVal || '-')}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* 4. Financial & Procurement Details */}
                            <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#1e293b', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    Financial & procurement details
                                </div>
                                <div className="ealm-form-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Cost / price</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b', fontWeight: 600 }}>
                                            {(() => {
                                                const rawPrice = selectedAsset.price || selectedAsset.dynamicValues?.['Price'] || selectedAsset.dynamicValues?.['Asset Price'] || selectedAsset.dynamicValues?.['Cost'];
                                                return rawPrice ? `₹${new Intl.NumberFormat('en-IN').format(parseFloat(String(rawPrice).replaceAll(/[^0-9.]/g, '')))}` : '-';
                                            })()}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Vendor</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {(() => {
                                                const vVal = selectedAsset.dynamicValues?.['Vendor'] || selectedAsset.vendor;
                                                const matched = vendors.find(v => String(v.id) === String(vVal));
                                                return matched?.vendorName || vVal || '-';
                                            })()}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Purchase order (PO)</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.dynamicValues?.['Purchase Order (PO)'] || selectedAsset.dynamicValues?.['PO'] || selectedAsset.poNumber || '-'}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Invoice</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.dynamicValues?.['Invoice'] || selectedAsset.invoiceNumber || '-'}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Warranty</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.dynamicValues?.['Warranty'] || selectedAsset.warranty || '-'}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Purchase date</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.dynamicValues?.['Purchase Date'] || '-'}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* 5. Location & Inventory Metadata */}
                            <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#1e293b', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    Location & metadata
                                </div>
                                <div className="ealm-form-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Location</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.location || selectedAsset.dynamicValues?.['Location'] || '-'}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Condition</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.conditionAtStock || selectedAsset.dynamicValues?.['Condition'] || '-'}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Creation date</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.createdAt ? (() => { const d = new Date(selectedAsset.createdAt); return `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`; })() : '-'}
                                        </div>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Added by</label>
                                        <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '0.9rem', color: '#1e293b' }}>
                                            {selectedAsset.createdBy || '-'}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* 6. Disposal Information (shown for disposed assets) */}
                            {(String(selectedAsset.lifecycleState || selectedAsset.status || '').toUpperCase().includes('DISPOSED') || selectedAsset.disposalMethod || selectedAsset.disposedAt) && (
                                <div style={{ background: '#fef2f2', padding: '16px', borderRadius: '8px', border: '1px solid #fecaca', marginTop: '16px' }}>
                                    <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#991b1b', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        Disposal Information
                                    </div>
                                    <div className="ealm-form-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
                                        <div className="ealm-form-group">
                                            <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Disposal Method</label>
                                            <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #fecaca', fontSize: '0.9rem', color: '#1e293b' }}>
                                                {selectedAsset.disposalMethod ? selectedAsset.disposalMethod.replace(/_/g, ' ') : '-'}
                                            </div>
                                        </div>
                                        <div className="ealm-form-group">
                                            <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Disposal Date</label>
                                            <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #fecaca', fontSize: '0.9rem', color: '#1e293b' }}>
                                                {selectedAsset.disposalDate || (selectedAsset.disposedAt ? new Date(selectedAsset.disposedAt).toLocaleDateString() : '-')}
                                            </div>
                                        </div>
                                        <div className="ealm-form-group">
                                            <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Disposed By</label>
                                            <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #fecaca', fontSize: '0.9rem', color: '#1e293b' }}>
                                                {selectedAsset.disposedBy || '-'}
                                            </div>
                                        </div>
                                        <div className="ealm-form-group">
                                            <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Sale Value</label>
                                            <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #fecaca', fontSize: '0.9rem', color: '#1e293b' }}>
                                                {selectedAsset.disposalValue !== null && selectedAsset.disposalValue !== undefined ? `₹ ${Number(selectedAsset.disposalValue).toLocaleString()}` : '-'}
                                            </div>
                                        </div>
                                        <div className="ealm-form-group" style={{ gridColumn: 'span 2' }}>
                                            <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Reason</label>
                                            <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #fecaca', fontSize: '0.9rem', color: '#1e293b' }}>
                                                {selectedAsset.disposalReason || '-'}
                                            </div>
                                        </div>
                                        <div className="ealm-form-group" style={{ gridColumn: 'span 2' }}>
                                            <label style={{ fontSize: '12px', color: '#64748b', fontWeight: 600 }}>Notes</label>
                                            <div style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #fecaca', fontSize: '0.9rem', color: '#1e293b' }}>
                                                {selectedAsset.disposalNotes || '-'}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="ealm-modal-footer">
                            <button className="ealm-btn ealm-btn-primary" onClick={() => setShowViewModal(false)}>Close Details</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Dispose Asset Modal */}
            {showDisposeModal && assetToDispose && (() => {
                const isAssigned = !!assetToDispose.assignedToEmployee ||
                    !!assetToDispose.dynamicValues?.['Assigned To'] ||
                    String(assetToDispose.lifecycleState || assetToDispose.status || '').toUpperCase() === 'ALLOCATED';
                const disposalMethodOptions = [
                    { value: 'E-WASTE', label: 'Recycled / E-Waste' },
                    { value: 'SOLD', label: 'Sold' },
                    { value: 'DONATED', label: 'Donated' },
                    { value: 'LOST_STOLEN', label: 'Lost / Stolen' },
                    { value: 'RETURNED_TO_VENDOR', label: 'Returned to Vendor' }
                ];

                return (
                    <div className="ealm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget && !isDisposing) setShowDisposeModal(false); }}>
                        <div className="ealm-modal" style={{ width: '580px', maxWidth: '95vw' }}>
                            <div className="ealm-modal-header" style={{ padding: '16px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>Dispose Asset</h3>
                                    <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                                        {assetToDispose.assetTag || assetToDispose.assetId || ''} {assetToDispose.assetModelName ? `• ${assetToDispose.assetModelName}` : ''}
                                    </p>
                                </div>
                                <button type="button" className="ealm-modal-close" onClick={() => !isDisposing && setShowDisposeModal(false)}>&times;</button>
                            </div>
                            <form onSubmit={submitDispose}>
                                <div className="ealm-modal-body" style={{ padding: '20px 24px' }}>
                                    {isAssigned ? (
                                        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '12px 14px', marginBottom: '16px', fontSize: '0.84rem', color: '#991b1b', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                                            <i className="bi bi-exclamation-octagon-fill" style={{ fontSize: '1rem', marginTop: '2px', color: '#dc2626' }}></i>
                                            <div>
                                                <strong>Asset Currently Assigned:</strong> This asset is allocated to an employee. Please return or unassign it before disposing.
                                            </div>
                                        </div>
                                    ) : (
                                        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '12px 14px', marginBottom: '16px', fontSize: '0.84rem', color: '#92400e', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                                            <i className="bi bi-exclamation-triangle-fill" style={{ fontSize: '1rem', marginTop: '2px', color: '#d97706' }}></i>
                                            <div>
                                                <strong>Retirement Warning:</strong> Disposing this asset marks it as permanently retired and blocks any future allocation or maintenance.
                                            </div>
                                        </div>
                                    )}

                                    <div className="ealm-form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '16px', width: '100%', boxSizing: 'border-box' }}>
                                        <div className="ealm-form-group">
                                            <label>Disposal Method <span style={{ color: '#ef4444' }}>*</span></label>
                                            <Select
                                                options={disposalMethodOptions}
                                                value={disposalMethodOptions.find(o => o.value === disposeForm.method) || null}
                                                onChange={(selected) => setDisposeForm(prev => ({ ...prev, method: selected?.value || '' }))}
                                                placeholder="Select Method"
                                                styles={getCustomSelectStyles(6)}
                                                isDisabled={isAssigned || isDisposing}
                                                menuPortalTarget={document.body}
                                                className="react-select-container"
                                                classNamePrefix="react-select"
                                            />
                                        </div>

                                        <div className="ealm-form-group">
                                            <label>Disposal Date <span style={{ color: '#ef4444' }}>*</span></label>
                                            <input
                                                type="date"
                                                className="form-control"
                                                required
                                                disabled={isAssigned || isDisposing}
                                                value={disposeForm.disposalDate}
                                                onChange={e => setDisposeForm(prev => ({ ...prev, disposalDate: e.target.value }))}
                                            />
                                        </div>

                                        <div className="ealm-form-group">
                                            <label>Reason <span style={{ color: '#ef4444' }}>*</span></label>
                                            <input
                                                type="text"
                                                className="form-control"
                                                required
                                                disabled={isAssigned || isDisposing}
                                                placeholder="e.g., End of Lifecycle, Damaged beyond repair"
                                                value={disposeForm.reason}
                                                onChange={e => setDisposeForm(prev => ({ ...prev, reason: e.target.value }))}
                                            />
                                        </div>

                                        <div className="ealm-form-group">
                                            <label>Sale Value {disposeForm.method === 'SOLD' && <span style={{ color: '#ef4444' }}>*</span>}</label>
                                            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%' }}>
                                                <span style={{ position: 'absolute', left: '12px', color: '#64748b', fontSize: '0.84rem', fontWeight: 600, pointerEvents: 'none' }}>₹</span>
                                                <input
                                                    type="text"
                                                    className="form-control"
                                                    required={disposeForm.method === 'SOLD'}
                                                    disabled={isAssigned || isDisposing}
                                                    placeholder="0.00"
                                                    style={{ paddingLeft: '28px' }}
                                                    value={disposeForm.disposalValue}
                                                    onChange={e => {
                                                        const val = e.target.value.replace(/[^0-9.]/g, '');
                                                        setDisposeForm(prev => ({ ...prev, disposalValue: val }));
                                                    }}
                                                />
                                            </div>
                                        </div>

                                        <div className="ealm-form-group full-width">
                                            <label>Additional Notes</label>
                                            <textarea
                                                className="form-control"
                                                rows="3"
                                                disabled={isAssigned || isDisposing}
                                                placeholder="Optional vendor details, certificate number, or remarks..."
                                                style={{ height: 'auto', minHeight: '76px', padding: '8px 12px' }}
                                                value={disposeForm.notes}
                                                onChange={e => setDisposeForm(prev => ({ ...prev, notes: e.target.value }))}
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div className="ealm-modal-footer" style={{ padding: '14px 24px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '10px', background: '#ffffff' }}>
                                    <button type="button" className="ealm-btn ealm-btn-outline" style={{ height: '38px', borderRadius: '8px', padding: '0 18px' }} disabled={isDisposing} onClick={() => setShowDisposeModal(false)}>Cancel</button>
                                    <button
                                        type="submit"
                                        className="ealm-btn ealm-btn-primary"
                                        disabled={isAssigned || isDisposing}
                                        style={{ height: '38px', borderRadius: '8px', padding: '0 20px', fontWeight: 600, background: isAssigned ? '#fca5a5' : '#ef4444', borderColor: isAssigned ? '#fca5a5' : '#ef4444', cursor: isAssigned ? 'not-allowed' : 'pointer' }}
                                    >
                                        {isDisposing ? 'Disposing...' : 'Confirm Disposal'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                );
            })()}



            <ToastNotification
                isOpen={toast.isOpen}
                onClose={closeToast}
                message={toast.message}
                type={toast.type}
            />
        </div>
    );
};

export default AssetMaster;










