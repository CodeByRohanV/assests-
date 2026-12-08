import React, { useState, useEffect } from 'react';
import api from "../../api";
import ToastNotification from "../../components/ToastNotification";

const AssetCategoryManagement = ({ onCategoryUpdated, isModalView, onClose }) => {
    const [categories, setCategories] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [isViewMode, setIsViewMode] = useState(false);
    const [loading, setLoading] = useState(false);
    const token = sessionStorage.getItem("token");

    const [customDropdownTypes, setCustomDropdownTypes] = useState([]);
    const [FIELD_TYPES, setFieldTypes] = useState([]);

    const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });

    // Sub-categories inline expandable rows state
    const [expandedCatIds, setExpandedCatIds] = useState(new Set());
    const [newSubNames, setNewSubNames] = useState({});
    const [submittingSubId, setSubmittingSubId] = useState(null);
    const [editingSubId, setEditingSubId] = useState(null);
    const [editingSubName, setEditingSubName] = useState('');
    const [savingEditSubId, setSavingEditSubId] = useState(null);

    // Modal sub-category tag input state
    const [modalSubInput, setModalSubInput] = useState('');

    const toggleExpand = (catId) => {
        setExpandedCatIds(prev => {
            const next = new Set(prev);
            if (next.has(catId)) {
                next.delete(catId);
            } else {
                next.add(catId);
            }
            return next;
        });
        setEditingSubId(null);
    };

    const handleModalAddSub = () => {
        const val = modalSubInput.trim();
        if (!val) return;
        const currentSubs = categoriesToCreate[0]?.subCategories || [];
        if (currentSubs.some(s => s.toLowerCase() === val.toLowerCase())) {
            showToast(`Subcategory "${val}" already added.`, "error");
            return;
        }
        const updated = [...categoriesToCreate];
        if (!updated[0].subCategories) updated[0].subCategories = [];
        updated[0].subCategories.push(val);
        setCategoriesToCreate(updated);
        setModalSubInput('');
    };

    const showToast = (message, type = 'success') => {
        const msgStr = message?.message || (typeof message === 'object' ? JSON.stringify(message) : String(message));
        setToast({ isOpen: true, message: msgStr, type });
    };

    const closeToast = () => {
        setToast(prev => ({ ...prev, isOpen: false }));
    };

    // State for categories to create/edit
    const [categoriesToCreate, setCategoriesToCreate] = useState([
        { name: '', active: true, fieldConfigs: [], parentCategory: null, subCategories: [], depreciationMethod: 'NONE', usefulLifeMonths: 0, salvageValue: 0 }
    ]);


    useEffect(() => {
        fetchCategories();
        fetchCustomTypes();
    }, []);

    const fetchCustomTypes = async () => {
        if (!token) return;
        try {
            const response = await api.get('/assets/options/FIELD_TYPE', {
                headers: { Authorization: `Bearer ${token}` }
            });
            const data = Array.isArray(response.data) ? response.data : [];
            const typesFromDb = data.map(opt => opt.value);
            setFieldTypes(typesFromDb);
        } catch (error) {
            console.error("Error fetching custom types", error);
            setFieldTypes([]);
        }
    };

    useEffect(() => {
        if (showModal) {
            fetchCategories(); // Refresh categories when modal opens
        }
    }, [showModal]);

    const fetchCategories = async () => {
        setLoading(true);
        try {
            const tokenHeader = token ? { Authorization: `Bearer ${token}` } : {};
            const response = await api.get('/assets/categories', {
                headers: tokenHeader
            });
            console.log('Categories fetched (raw):', response.data);
            let data = Array.isArray(response.data) ? response.data : (response.data?.content || []);
            console.log('Categories prepared for state:', data);

            // Retain all categories from database (both active and inactive) so admins can toggle status
            setCategories(data);
        } catch (error) {
            console.error("Error fetching categories", error);
            setCategories([]);
        } finally {
            setLoading(false);
        }
    };

    const handleCategoryChange = (index, field, value) => {
        console.log('Category change:', index, field, value);
        const updated = [...categoriesToCreate];
        if (field === 'parentCategory') {
            updated[index][field] = value ? { id: parseInt(value) } : null;
        } else {
            updated[index][field] = value;
        }
        setCategoriesToCreate(updated);
    };

    const handleAddField = (catIdx) => {
        const updated = [...categoriesToCreate];
        updated[catIdx].fieldConfigs.push({
            fieldName: '',
            fieldType: '',
            mandatory: false,
            uniqueField: false,
            active: true
        });
        setCategoriesToCreate(updated);
    };

    const handleAddSubCategory = (catIdx) => {
        const updated = [...categoriesToCreate];
        if (!updated[catIdx].subCategories) {
            updated[catIdx].subCategories = [];
        }
        updated[catIdx].subCategories.push('');
        setCategoriesToCreate(updated);
    };

    const handleRemoveSubCategory = (catIdx, subIdx) => {
        const updated = [...categoriesToCreate];
        updated[catIdx].subCategories.splice(subIdx, 1);
        setCategoriesToCreate(updated);
    };

    const handleSubCategoryChange = (catIdx, subIdx, value) => {
        const updated = [...categoriesToCreate];
        updated[catIdx].subCategories[subIdx] = value;
        setCategoriesToCreate(updated);
    };

    const handleRemoveField = (catIdx, fieldIdx) => {
        const updated = [...categoriesToCreate];
        updated[catIdx].fieldConfigs.splice(fieldIdx, 1);
        setCategoriesToCreate(updated);
    };

    const handleFieldChange = (catIdx, fieldIdx, prop, value) => {
        const updated = [...categoriesToCreate];
        updated[catIdx].fieldConfigs[fieldIdx][prop] = value;
        setCategoriesToCreate(updated);
    };

    const handleAddClick = () => {
        setIsEditMode(false);
        setIsViewMode(false);
        setModalSubInput('');
        setCategoriesToCreate([{
            name: '',
            active: true,
            fieldConfigs: [],
            parentCategory: null,
            subCategories: [],
            depreciationMethod: 'NONE',
            usefulLifeMonths: 0,
            salvageValue: 0
        }]);
        setShowModal(true);
    };

    const handleViewClick = (cat) => {
        setIsEditMode(false);
        setIsViewMode(true);
        // Find existing sub-categories from the main list
        const existingSubs = categories
            .filter(c => c.parentCategory && c.parentCategory.id === cat.id)
            .map(c => c.name);

        setCategoriesToCreate([{
            ...cat,
            parentCategory: cat.parentCategory ? { id: cat.parentCategory.id } : null,
            fieldConfigs: cat.fieldConfigs ? cat.fieldConfigs.map(f => ({ ...f })) : [],
            subCategories: existingSubs
        }]);
        setShowModal(true);
    };

    const handleAddSubClick = (parent) => {
        console.log('Adding subcategory to parent:', parent);
        setIsEditMode(false);
        setCategoriesToCreate([{
            name: '',
            active: true,
            fieldConfigs: [],
            parentCategory: { id: parent.id },
            subCategories: [],
            depreciationMethod: 'NONE',
            usefulLifeMonths: 0,
            salvageValue: 0
        }]);
        setShowModal(true);
    };

    const handleEditClick = (cat) => {
        setIsEditMode(true);
        setIsViewMode(false);
        // Find existing sub-categories from the main list
        const existingSubs = categories
            .filter(c => c.parentCategory && c.parentCategory.id === cat.id)
            .map(c => c.name);

        // Map category to state, ensuring all properties are present
        setCategoriesToCreate([{
            ...cat,
            parentCategory: cat.parentCategory ? { id: cat.parentCategory.id } : null,
            fieldConfigs: cat.fieldConfigs ? cat.fieldConfigs.map(f => ({ ...f })) : [],
            subCategories: existingSubs
        }]);
        setShowModal(true);
    };

    const handleSaveAll = async () => {
        const mainCategory = categoriesToCreate[0];
        if (!mainCategory.name.trim()) {
            showToast("Please provide a category name.");
            return;
        }

        // Validate subcategories
        if (mainCategory.subCategories) {
            const subNames = new Set();
            for (let i = 0; i < mainCategory.subCategories.length; i++) {
                const subName = mainCategory.subCategories[i].trim();
                if (!subName) {
                    showToast(`Please provide a name for subcategory ${i + 1}.`);
                    return;
                }
                if (subNames.has(subName.toLowerCase())) {
                    showToast(`Duplicate subcategory name entered: ${subName}`);
                    return;
                }
                // Global existence check for subcategories
                const existsGlobally = categories.find(c => c.name.toLowerCase() === subName.toLowerCase());
                const isExistingChild = existsGlobally && existsGlobally.parentCategory && mainCategory.id && existsGlobally.parentCategory.id === mainCategory.id;

                if (existsGlobally && !isExistingChild) {
                    showToast(`Category "${subName}" already exists.`);
                    return;
                }
                subNames.add(subName.toLowerCase());
            }
        }

        // Check for duplicate root category name
        const isDuplicateRoot = categories.some(c =>
            c.id !== mainCategory.id &&
            c.name.toLowerCase() === mainCategory.name.trim().toLowerCase()
        );

        if (isDuplicateRoot) {
            showToast("A category with this name already exists.");
            return;
        }

        try {
            setLoading(true);

            // Separate sub-category names from the main payload to avoid JSON parse errors
            // as the backend expects a list of AssetCategory objects, not Strings.
            const payload = { ...mainCategory };
            const subCategoryNames = payload.subCategories || [];
            delete payload.subCategories;

            if (isEditMode) {
                // 1. Update main category (handles fields and name changes)
                await api.put(`/assets/categories/${mainCategory.id}`, payload, {
                    headers: { Authorization: `Bearer ${token}` }
                });

                // 2. Identify and create ONLY new subcategories
                // Get all existing categories to check for global name conflicts and current children
                const currentSubs = categories
                    .filter(c => c.parentCategory && c.parentCategory.id === mainCategory.id)
                    .map(c => c.name.toLowerCase());

                for (const subName of subCategoryNames) {
                    const cleanName = subName.trim();
                    if (!cleanName) continue;

                    // Skip if already a subcategory of this parent
                    if (currentSubs.includes(cleanName.toLowerCase())) {
                        console.log(`Skipping existing subcategory: ${cleanName}`);
                        continue;
                    }

                    // Check if category exists elsewhere in system (since name is globally unique)
                    const existsGlobally = categories.some(c => c.name.toLowerCase() === cleanName.toLowerCase());
                    if (existsGlobally) {
                        console.warn(`Category ${cleanName} already exists elsewhere. Skipping auto-create.`);
                        continue;
                    }

                    const subCategoryWithParent = {
                        name: cleanName,
                        active: true,
                        fieldConfigs: [],
                        parentCategory: { id: mainCategory.id }
                    };
                    await api.post('/assets/categories', subCategoryWithParent, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                }
            } else {
                // 1. Create main category first
                // Check if root category already exists
                const rootExists = categories.find(c => !c.parentCategory && c.name.toLowerCase() === mainCategory.name.trim().toLowerCase());

                let mainCatId;
                if (rootExists) {
                    mainCatId = rootExists.id;
                    // If it exists, maybe update it? For now, we use existing
                } else {
                    const createdMainCategory = await api.post('/assets/categories', payload, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    mainCatId = createdMainCategory.data.id;
                }

                // 2. Create subcategories
                for (const subName of subCategoryNames) {
                    const cleanName = subName.trim();
                    if (!cleanName) continue;

                    // Check global existence
                    if (categories.some(c => c.name.toLowerCase() === cleanName.toLowerCase())) continue;

                    const subCategoryWithParent = {
                        name: cleanName,
                        active: true,
                        fieldConfigs: [],
                        parentCategory: { id: mainCatId }
                    };
                    await api.post('/assets/categories', subCategoryWithParent, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                }
            }

            setShowModal(false);
            showToast("Category saved successfully!");
            await fetchCategories();
            if (onCategoryUpdated) onCategoryUpdated();
        } catch (error) {
            console.error('Error saving category:', error);
            showToast(error.response?.data?.message || "Error saving category");
        } finally {
            setLoading(false);
        }
    };

    const toggleStatus = async (cat) => {
        try {
            const newStatus = !cat.active;
            await api.put(`/assets/categories/${cat.id}`, { ...cat, active: newStatus }, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showToast(`Category "${cat.name}" marked as ${newStatus ? 'Active' : 'Inactive'}.`, "success");
            await fetchCategories();
            if (onCategoryUpdated) onCategoryUpdated();
        } catch (error) {
            showToast("Error updating status", "error");
        }
    };

    const deleteCategory = async (id) => {
        if (!window.confirm("Are you sure you want to delete this category? All associated assets will also be deleted.")) return;
        try {
            await api.delete(`/assets/categories/${id}?userId=ADMIN`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            await fetchCategories();
            if (onCategoryUpdated) onCategoryUpdated();
        } catch (error) {
            const msg = error.response?.data || "Error deleting category";
            showToast(msg);
        }
    };

    const handleNewSubNameChange = (catId, value) => {
        setNewSubNames(prev => ({ ...prev, [catId]: value }));
    };

    const handleCreateSubCategory = async (parentCat) => {
        const subName = (newSubNames[parentCat.id] || '').trim();
        if (!subName) {
            showToast("Please enter a subcategory name.", "error");
            return;
        }

        // Check if subcategory already exists under this parent
        const existingChild = categories.find(c =>
            c.parentCategory &&
            c.parentCategory.id === parentCat.id &&
            c.name.toLowerCase() === subName.toLowerCase()
        );
        if (existingChild) {
            showToast(`Subcategory "${subName}" already exists in ${parentCat.name}.`, "error");
            return;
        }

        // Check if subcategory name already exists globally
        const existingGlobal = categories.find(c => c.name.toLowerCase() === subName.toLowerCase());
        if (existingGlobal) {
            showToast(`Category/Subcategory "${subName}" already exists in the system.`, "error");
            return;
        }

        setSubmittingSubId(parentCat.id);
        try {
            const payload = {
                name: subName,
                active: true,
                fieldConfigs: [],
                parentCategory: { id: parentCat.id }
            };
            await api.post('/assets/categories', payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showToast(`Subcategory "${subName}" added to ${parentCat.name} successfully!`, "success");
            setNewSubNames(prev => ({ ...prev, [parentCat.id]: '' }));
            await fetchCategories();
            if (onCategoryUpdated) onCategoryUpdated();
        } catch (error) {
            console.error("Error creating subcategory:", error);
            showToast(error.response?.data?.message || error.response?.data || "Error adding subcategory", "error");
        } finally {
            setSubmittingSubId(null);
        }
    };

    const handleDeleteSubCategory = async (subCatId, subCatName, parentCatName) => {
        if (!window.confirm(`Are you sure you want to delete subcategory "${subCatName}" from ${parentCatName}?`)) {
            return;
        }
        try {
            await api.delete(`/assets/categories/${subCatId}?userId=ADMIN`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showToast(`Subcategory "${subCatName}" deleted successfully.`, "success");
            await fetchCategories();
            if (onCategoryUpdated) onCategoryUpdated();
        } catch (error) {
            console.error("Error deleting subcategory:", error);
            showToast(error.response?.data?.message || error.response?.data || "Error deleting subcategory", "error");
        }
    };

    const handleSaveEditedSubCategory = async (subCat, parentCat) => {
        const cleanName = (editingSubName || '').trim();
        if (!cleanName) {
            showToast("Subcategory name cannot be empty.", "error");
            return;
        }
        if (cleanName.toLowerCase() === subCat.name.toLowerCase()) {
            setEditingSubId(null);
            return;
        }

        // Check if duplicate globally or under parent
        const duplicate = categories.find(c =>
            c.id !== subCat.id &&
            c.name.toLowerCase() === cleanName.toLowerCase()
        );
        if (duplicate) {
            showToast(`Category or subcategory "${cleanName}" already exists.`, "error");
            return;
        }

        setSavingEditSubId(subCat.id);
        try {
            const payload = {
                id: subCat.id,
                name: cleanName,
                active: subCat.active !== false,
                fieldConfigs: subCat.fieldConfigs || [],
                parentCategory: { id: parentCat.id }
            };
            await api.put(`/assets/categories/${subCat.id}`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showToast(`Subcategory updated to "${cleanName}" successfully!`, "success");
            setEditingSubId(null);
            await fetchCategories();
            if (onCategoryUpdated) onCategoryUpdated();
        } catch (error) {
            console.error("Error updating subcategory:", error);
            showToast(error.response?.data?.message || error.response?.data || "Error updating subcategory", "error");
        } finally {
            setSavingEditSubId(null);
        }
    };

    const renderCategoryRows = () => {
        if (!Array.isArray(categories)) {
            console.warn('renderCategoryRows: categories is not an array', categories);
            return null;
        }

        const rootCategories = categories.filter(cat => {
            const isRoot = !cat.parentCategory ||
                cat.parentCategory === null ||
                (typeof cat.parentCategory === 'object' && Object.keys(cat.parentCategory).length === 0);
            return isRoot;
        });

        console.log('Rendering root categories:', rootCategories.length, 'out of', categories.length);

        if (rootCategories.length === 0 && categories.length > 0) {
            console.warn('All categories were filtered out. Check parentCategory values:', categories.map(c => ({ id: c.id, name: c.name, parent: c.parentCategory })));
        }

        return rootCategories.map((cat) => {
            const subCats = categories.filter(c => c.parentCategory && c.parentCategory.id === cat.id);
            const isExpanded = expandedCatIds.has(cat.id);

            return (
                <React.Fragment key={cat.id}>
                    <tr className={`root-category-row ${isExpanded ? 'row-expanded' : ''}`} style={{ background: isExpanded ? '#f8fafc' : 'white', transition: 'background 0.15s' }}>
                        <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <button
                                    type="button"
                                    onClick={() => toggleExpand(cat.id)}
                                    title={isExpanded ? `Collapse sub-categories` : `Expand sub-categories for ${cat.name}`}
                                    style={{
                                        width: '24px',
                                        height: '24px',
                                        padding: 0,
                                        borderRadius: '8px',
                                        border: isExpanded ? '1px solid #00B3A4' : '1px solid #e2e8f0',
                                        background: isExpanded ? '#f0fdfa' : '#f8fafc',
                                        color: isExpanded ? '#00B3A4' : '#64748b',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        transition: 'all 0.15s ease'
                                    }}
                                >
                                    {isExpanded ? (
                                        <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
                                            <path fillRule="evenodd" d="M1.646 4.646a.5.5 0 0 1 .708 0L8 10.293l5.646-5.647a.5.5 0 0 1 .708.708l-6 6a.5.5 0 0 1-.708 0l-6-6a.5.5 0 0 1 0-.708"/>
                                        </svg>
                                    ) : (
                                        <svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor">
                                            <path fillRule="evenodd" d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708"/>
                                        </svg>
                                    )}
                                </button>

                                <div>
                                    <span
                                        onClick={() => toggleExpand(cat.id)}
                                        style={{ fontWeight: '600', color: '#1e293b', fontSize: '0.88rem', cursor: 'pointer' }}
                                        title={`Click to ${isExpanded ? 'collapse' : 'expand'} sub-categories`}
                                    >
                                        {cat.name}
                                    </span>
                                    <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '1px' }}>
                                        ID: #{cat.id} • {subCats.length} sub-categor{subCats.length === 1 ? 'y' : 'ies'}
                                    </div>
                                </div>
                            </div>
                        </td>
                        <td>
                            <button
                                onClick={() => !isViewMode && toggleStatus(cat)}
                                className={`status-pill ${cat.active ? 'active' : 'inactive'}`}
                                disabled={isViewMode}
                                style={{ cursor: isViewMode ? 'default' : 'pointer', borderRadius: '8px' }}
                                title={`Click to mark as ${cat.active ? 'Inactive' : 'Active'}`}
                            >
                                {cat.active ? 'Active' : 'Inactive'}
                            </button>
                        </td>
                        <td>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                <button
                                    className="icon-btn-delete"
                                    title="Delete Category"
                                    onClick={() => deleteCategory(cat.id)}
                                    style={{ borderRadius: '8px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                                >
                                    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                                        <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z"/>
                                        <path d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4zM2.5 3h11V2h-11z"/>
                                    </svg>
                                </button>
                            </div>
                        </td>
                    </tr>

                    {/* Inline Expanded Subcategories Row in the Same Page (Compact Size) */}
                    {isExpanded && (
                        <tr className="subcategories-expanded-row" style={{ background: '#f8fafc' }}>
                            <td colSpan="3" style={{ padding: '0 20px 10px 36px', borderBottom: '1px solid #e2e8f0' }}>
                                <div style={{
                                    background: '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '8px',
                                    padding: '10px 14px',
                                    marginTop: '2px',
                                    maxWidth: '650px',
                                    boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.04)'
                                }}>
                                    {/* Compact Header */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', paddingBottom: '6px', borderBottom: '1px solid #f1f5f9' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                            <i className="bi bi-diagram-2" style={{ color: '#00B3A4', fontSize: '0.8rem' }}></i>
                                            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1e293b' }}>
                                                {cat.name} Sub-categories
                                            </span>
                                            <span style={{ fontSize: '0.68rem', background: '#e0f2fe', color: '#0284c7', padding: '1px 6px', borderRadius: '10px', fontWeight: 600 }}>
                                                {subCats.length} total
                                            </span>
                                        </div>
                                        <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                                            Manage sub-categories for {cat.name}
                                        </span>
                                    </div>

                                    {/* Subcategories Compact Pills */}
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                                        {subCats.length === 0 ? (
                                            <div style={{ padding: '4px 8px', color: '#94a3b8', fontSize: '0.76rem', fontStyle: 'italic' }}>
                                                No sub-categories yet for {cat.name}.
                                            </div>
                                        ) : (
                                            subCats.map(sub => (
                                                <div
                                                    key={sub.id}
                                                    style={{
                                                        padding: '3px 8px',
                                                        borderRadius: '8px',
                                                        background: editingSubId === sub.id ? '#eff6ff' : '#f8fafc',
                                                        border: editingSubId === sub.id ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '5px',
                                                        fontSize: '0.78rem'
                                                    }}
                                                >
                                                    {editingSubId === sub.id ? (
                                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                            <input
                                                                type="text"
                                                                value={editingSubName}
                                                                onChange={(e) => setEditingSubName(e.target.value)}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter') handleSaveEditedSubCategory(sub, cat);
                                                                    if (e.key === 'Escape') setEditingSubId(null);
                                                                }}
                                                                style={{
                                                                    width: '110px',
                                                                    height: '24px',
                                                                    fontSize: '0.74rem',
                                                                    padding: '2px 6px',
                                                                    border: '1px solid #3b82f6',
                                                                    borderRadius: '8px',
                                                                    outline: 'none'
                                                                }}
                                                                autoFocus
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={() => handleSaveEditedSubCategory(sub, cat)}
                                                                disabled={savingEditSubId === sub.id}
                                                                style={{
                                                                    height: '24px',
                                                                    padding: '0 6px',
                                                                    background: '#3b82f6',
                                                                    color: '#ffffff',
                                                                    border: 'none',
                                                                    borderRadius: '8px',
                                                                    fontSize: '0.72rem',
                                                                    fontWeight: 600,
                                                                    cursor: 'pointer'
                                                                }}
                                                            >
                                                                Save
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setEditingSubId(null)}
                                                                style={{
                                                                    height: '24px',
                                                                    padding: '0 5px',
                                                                    background: '#f1f5f9',
                                                                    color: '#64748b',
                                                                    border: '1px solid #cbd5e1',
                                                                    borderRadius: '8px',
                                                                    fontSize: '0.72rem',
                                                                    cursor: 'pointer'
                                                                }}
                                                            >
                                                                ✕
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <span style={{ fontWeight: 500, color: '#334155', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                                <i className="bi bi-tag-fill" style={{ color: '#00B3A4', fontSize: '0.62rem' }}></i>
                                                                {sub.name}
                                                            </span>
                                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', marginLeft: '2px' }}>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setEditingSubId(sub.id);
                                                                        setEditingSubName(sub.name);
                                                                    }}
                                                                    title={`Edit ${sub.name}`}
                                                                    style={{
                                                                        border: 'none',
                                                                        background: 'transparent',
                                                                        color: '#64748b',
                                                                        cursor: 'pointer',
                                                                        padding: '1px 3px',
                                                                        borderRadius: '8px',
                                                                        fontSize: '0.72rem',
                                                                        lineHeight: 1
                                                                    }}
                                                                >
                                                                    <i className="bi bi-pencil"></i>
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDeleteSubCategory(sub.id, sub.name, cat.name)}
                                                                    title={`Delete ${sub.name}`}
                                                                    style={{
                                                                        border: 'none',
                                                                        background: 'transparent',
                                                                        color: '#94a3b8',
                                                                        cursor: 'pointer',
                                                                        padding: '1px 3px',
                                                                        borderRadius: '8px',
                                                                        fontSize: '0.72rem',
                                                                        lineHeight: 1
                                                                    }}
                                                                    onMouseEnter={(e) => { e.currentTarget.style.color = '#ef4444'; }}
                                                                    onMouseLeave={(e) => { e.currentTarget.style.color = '#94a3b8'; }}
                                                                >
                                                                    <i className="bi bi-trash3"></i>
                                                                </button>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            ))
                                        )}
                                    </div>

                                    {/* Compact Inline Add Form */}
                                    <div style={{ display: 'flex', gap: '6px', maxWidth: '320px' }}>
                                        <input
                                            type="text"
                                            placeholder={`Add sub-category to ${cat.name}...`}
                                            value={newSubNames[cat.id] || ''}
                                            onChange={(e) => handleNewSubNameChange(cat.id, e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                    e.preventDefault();
                                                    handleCreateSubCategory(cat);
                                                }
                                            }}
                                            style={{
                                                flex: 1,
                                                height: '28px',
                                                fontSize: '0.76rem',
                                                padding: '2px 8px',
                                                border: '1px solid #cbd5e1',
                                                borderRadius: '8px',
                                                outline: 'none'
                                            }}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => handleCreateSubCategory(cat)}
                                            disabled={submittingSubId === cat.id}
                                            style={{
                                                height: '28px',
                                                padding: '0 10px',
                                                background: '#00B3A4',
                                                color: '#ffffff',
                                                border: 'none',
                                                borderRadius: '8px',
                                                fontSize: '0.75rem',
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '3px',
                                                whiteSpace: 'nowrap'
                                            }}
                                        >
                                            <i className="bi bi-plus-lg" style={{ fontSize: '0.7rem' }}></i>
                                            {submittingSubId === cat.id ? '...' : 'Add'}
                                        </button>
                                    </div>
                                </div>
                            </td>
                        </tr>
                    )}
                </React.Fragment>
            );
        });
    };

    return (
        <div className="category-management" style={{ padding: '0 0 20px 0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', marginBottom: '14px' }}>
                <button className="ealm-btn ealm-btn-primary" onClick={handleAddClick} style={{ borderRadius: '8px' }}>
                    <i className="bi bi-plus-lg"></i> Add New Category
                </button>
            </div>

            <div className="asset-table-container" style={{ background: 'white', borderRadius: '8px', border: '1px solid #e2e8f0', overflow: 'visible' }}>
                <table className="enterprise-table" style={{ width: '100%' }}>
                    <thead>
                        <tr>
                            <th style={{ width: '50%' }}>Category</th>
                            <th style={{ width: '25%' }}>Status</th>
                            <th style={{ width: '25%' }}>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {Array.isArray(categories) && categories.length > 0 ? (
                            renderCategoryRows()
                        ) : (
                            <tr>
                                <td colSpan="3" style={{ textAlign: 'center', padding: '60px' }}>
                                    {loading ? 'Refreshing list...' : 'No categories defined yet.'}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {showModal && (
                                                                            <div className="ealm-modal-overlay" style={{ zIndex: 10000 }} onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
                                                                                <div className="ealm-modal" style={{ width: '580px', maxWidth: '95vw' }}>
                                                                                    {/* Header */}
                                                                                    <div className="ealm-modal-header">
                                                                                        <div>
                                                                                            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
                                                                                                {isEditMode ? 'Edit Category' : 'Add New Category'}
                                                                                            </h3>
                                                                                            <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                                                                                                Define the category name and its sub-categories.
                                                                                            </p>
                                                                                        </div>
                                                                                        <button
                                                                                            type="button"
                                                                                            className="ealm-modal-close"
                                                                                            onClick={() => setShowModal(false)}
                                                                                        >
                                                                                            &times;
                                                                                        </button>
                                                                                    </div>

                                                                                    {/* Body */}
                                                                                    <div className="ealm-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                                                                                        {/* Category Name */}
                                                                                        <div>
                                                                                            <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                                                                                                Category Name <span style={{ color: '#ef4444' }}>*</span>
                                                                                            </label>
                                                                                            <input
                                                                                                type="text"
                                                                                                placeholder="e.g. Hardware, Software Licenses, Furniture"
                                                                                                value={categoriesToCreate[0]?.name || ''}
                                                                                                onChange={(e) => handleCategoryChange(0, 'name', e.target.value)}
                                                                                                style={{
                                                                                                    width: '100%',
                                                                                                    height: '38px',
                                                                                                    padding: '6px 12px',
                                                                                                    borderRadius: '8px',
                                                                                                    border: '1px solid #cbd5e1',
                                                                                                    fontSize: '0.85rem',
                                                                                                    outline: 'none',
                                                                                                    boxSizing: 'border-box'
                                                                                                }}
                                                                                                autoFocus
                                                                                            />
                                                                                        </div>

                                                                                        {/* Status */}
                                                                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                                                            <div>
                                                                                                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#1e293b' }}>Category Status</div>
                                                                                                <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Active categories can be selected for assets</div>
                                                                                            </div>
                                                                                            <button
                                                                                                type="button"
                                                                                                onClick={() => handleCategoryChange(0, 'active', !categoriesToCreate[0]?.active)}
                                                                                                style={{
                                                                                                    padding: '6px 14px',
                                                                                                    borderRadius: '8px',
                                                                                                    border: 'none',
                                                                                                    background: categoriesToCreate[0]?.active ? '#dcfce7' : '#fee2e2',
                                                                                                    color: categoriesToCreate[0]?.active ? '#166534' : '#991b1b',
                                                                                                    fontWeight: 600,
                                                                                                    fontSize: '0.78rem',
                                                                                                    cursor: 'pointer'
                                                                                                }}
                                                                                            >
                                                                                                {categoriesToCreate[0]?.active ? 'Active' : 'Inactive'}
                                                                                            </button>
                                                                                        </div>

                                                                                        {/* Sub-categories */}
                                                                                        <div>
                                                                                            <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                                                                                                Sub-categories <span style={{ fontWeight: 400, color: '#94a3b8' }}>(Optional)</span>
                                                                                            </label>
                                                                                            <p style={{ margin: '0 0 8px 0', fontSize: '0.75rem', color: '#64748b' }}>
                                                                                                Type a sub-category name and click Add (or press Enter)
                                                                                            </p>
                                                                                            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                                                                                                <input
                                                                                                    type="text"
                                                                                                    placeholder="e.g. Laptops, Desktops, Monitors"
                                                                                                    value={modalSubInput}
                                                                                                    onChange={(e) => setModalSubInput(e.target.value)}
                                                                                                    onKeyDown={(e) => {
                                                                                                        if (e.key === 'Enter') {
                                                                                                            e.preventDefault();
                                                                                                            handleModalAddSub();
                                                                                                        }
                                                                                                    }}
                                                                                                    style={{
                                                                                                        flex: 1,
                                                                                                        height: '36px',
                                                                                                        padding: '6px 12px',
                                                                                                        borderRadius: '8px',
                                                                                                        border: '1px solid #cbd5e1',
                                                                                                        fontSize: '0.82rem',
                                                                                                        outline: 'none',
                                                                                                        boxSizing: 'border-box'
                                                                                                    }}
                                                                                                />
                                                                                                <button
                                                                                                    type="button"
                                                                                                    onClick={handleModalAddSub}
                                                                                                    style={{
                                                                                                        height: '36px',
                                                                                                        padding: '0 16px',
                                                                                                        background: '#00B3A4',
                                                                                                        color: '#ffffff',
                                                                                                        border: 'none',
                                                                                                        borderRadius: '8px',
                                                                                                        fontSize: '0.8rem',
                                                                                                        fontWeight: 600,
                                                                                                        cursor: 'pointer',
                                                                                                        display: 'inline-flex',
                                                                                                        alignItems: 'center',
                                                                                                        gap: '4px'
                                                                                                    }}
                                                                                                >
                                                                                                    <i className="bi bi-plus-lg"></i> Add
                                                                                                </button>
                                                                                            </div>

                                                                                            {/* Chips list */}
                                                                                            {categoriesToCreate[0]?.subCategories && categoriesToCreate[0].subCategories.length > 0 ? (
                                                                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '120px', overflowY: 'auto', padding: '2px' }}>
                                                                                                    {categoriesToCreate[0].subCategories.map((subName, subIdx) => (
                                                                                                        <span
                                                                                                            key={subIdx}
                                                                                                            style={{
                                                                                                                background: '#f0fdfa',
                                                                                                                color: '#0f766e',
                                                                                                                border: '1px solid #99f6e4',
                                                                                                                padding: '4px 10px',
                                                                                                                borderRadius: '6px',
                                                                                                                fontSize: '0.78rem',
                                                                                                                fontWeight: 500,
                                                                                                                display: 'inline-flex',
                                                                                                                alignItems: 'center',
                                                                                                                gap: '6px'
                                                                                                            }}
                                                                                                        >
                                                                                                            <i className="bi bi-tag-fill" style={{ fontSize: '0.65rem' }}></i>
                                                                                                            {subName}
                                                                                                            <button
                                                                                                                type="button"
                                                                                                                onClick={() => handleRemoveSubCategory(0, subIdx)}
                                                                                                                style={{ border: 'none', background: 'transparent', color: '#0f766e', cursor: 'pointer', padding: 0, fontSize: '0.9rem', lineHeight: 1 }}
                                                                                                                title={`Remove ${subName}`}
                                                                                                            >
                                                                                                                &times;
                                                                                                            </button>
                                                                                                        </span>
                                                                                                    ))}
                                                                                                </div>
                                                                                            ) : (
                                                                                                <div style={{ fontSize: '0.76rem', color: '#94a3b8', fontStyle: 'italic' }}>
                                                                                                    No sub-categories added yet. You can also add them from the table anytime.
                                                                                                </div>
                                                                                            )}
                                                                                        </div>
                                                                                    </div>

                                                                                    {/* Footer */}
                                                                                    <div className="ealm-modal-footer">
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => setShowModal(false)}
                                                                                            style={{
                                                                                                height: '38px',
                                                                                                padding: '0 18px',
                                                                                                borderRadius: '8px',
                                                                                                border: '1px solid #cbd5e1',
                                                                                                background: '#ffffff',
                                                                                                color: '#475569',
                                                                                                fontSize: '0.84rem',
                                                                                                fontWeight: 600,
                                                                                                cursor: 'pointer'
                                                                                            }}
                                                                                        >
                                                                                            Cancel
                                                                                        </button>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={handleSaveAll}
                                                                                            disabled={loading}
                                                                                            style={{
                                                                                                height: '38px',
                                                                                                padding: '0 20px',
                                                                                                borderRadius: '8px',
                                                                                                border: 'none',
                                                                                                background: '#00B3A4',
                                                                                                color: '#ffffff',
                                                                                                fontSize: '0.84rem',
                                                                                                fontWeight: 600,
                                                                                                cursor: 'pointer',
                                                                                                display: 'inline-flex',
                                                                                                alignItems: 'center',
                                                                                                gap: '6px'
                                                                                            }}
                                                                                        >
                                                                                            {loading ? 'Saving...' : 'Save Category'}
                                                                                        </button>
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        )}

                                                                        <style>{`
                    .category-management { padding: 24px; color: #1e293b; }
                    .section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 32px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; }
                    .section-title { font-size: 1.5rem; font-weight: 700; margin: 0; color: #0f172a; }
                    .section-subtitle { color: #64748b; font-size: 0.95rem; margin-top: 4px; }
                    .category-management { padding: 0; color: #1e293b; }
                    
                    .asset-table th { background: #14B8A6; color: white; border-bottom: 2px solid #0d9488; font-size: 0.85rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.025em; padding: 16px; }
                    .asset-table td { padding: 16px; vertical-align: middle; border-bottom: 1px solid #f1f5f9; }
                    
                    .root-category-row { background: #fff; }
                    .sub-category-row { background: #fafafa; }
                    
                    .parent-cat-badge { background: #e0f2fe; color: #0369a1; padding: 4px 10px; border-radius: 6px; font-size: 0.8rem; font-weight: 600; }
                    .root-cat-badge { color: #94a3b8; font-style: italic; font-size: 0.8rem; }
                    
                    .field-tags-container { display: flex; flex-wrap: wrap; gap: 6px; }
                    .field-tag { background: #f1f5f9; color: #334155; padding: 4px 10px; border-radius: 6px; border: 1px solid #e2e8f0; font-size: 0.75rem; font-weight: 500; display: flex; align-items: center; gap: 4px; }
                    .type-label { color: #64748b; font-size: 0.7rem; }
                    .mandatory-star { color: #ef4444; font-weight: bold; }
                    .no-fields { color: #cbd5e1; font-size: 0.85rem; }
                    
                    .status-pill { border: none; padding: 6px 14px; border-radius: 8px; font-size: 0.75rem; font-weight: 600; cursor: pointer; transition: all 0.2s; }
                    .status-pill.active { background: #dcfce7; color: #166534; }
                    .status-pill.inactive { background: #fee2e2; color: #991b1b; }
                    .status-pill:hover { opacity: 0.85; transform: translateY(-1px); }
                    .icon-btn-delete { background: #fff1f2; color: #e11d48; border: 1px solid #f43f5e; padding: 6px 10px; border-radius: 8px; cursor: pointer; transition: all 0.2s; }
                    .icon-btn-delete:hover { background: #fee2e2; color: #be123c; }

                    .category-form-row { background: white; padding: 24px; border-radius: 12px; border: 1px solid #e2e8f0; margin-bottom: 24px; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); }
                    .category-main-inputs { display: flex; gap: 24px; margin-bottom: 24px; border-bottom: 1px solid #f1f5f9; padding-bottom: 24px; align-items: flex-start; }
                    .category-main-inputs label { font-weight: 600; margin-bottom: 10px; display: block; font-size: 0.85rem; color: #334155; }
                    
                    .fields-config-area { background: #f8fafc; padding: 20px; border-radius: 10px; border: 1px solid #e2e8f0; }
                    .fields-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
                    .fields-header h4 { font-size: 0.95rem; font-weight: 700; margin: 0; color: #334155; }
                    
                    .fields-grid { display: flex; flex-direction: column; gap: 10px; }
                    .fields-grid-header { display: grid; grid-template-columns: 2fr 1.5fr 1fr 1fr 40px; gap: 16px; font-size: 0.75rem; font-weight: 700; color: #94a3b8; padding: 0 16px; text-transform: uppercase; }
                    .field-config-row { display: grid; grid-template-columns: 2fr 1.5fr 1fr 1fr 40px; gap: 16px; align-items: center; background: white; padding: 10px 16px; border-radius: 8px; border: 1px solid #e2e8f0; box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05); }
                    
                    .no-fields-msg { text-align: center; color: #94a3b8; font-size: 0.9rem; padding: 24px; background: white; border-radius: 8px; border: 1px dashed #cbd5e1; }
                    
                    /* Improved Modal Styles */
                    .modal-overlay {
                        position: fixed;
                        top: 0; left: 0; right: 0; bottom: 0;
                        background-color: rgba(0, 0, 0, 0.6);
                        backdrop-filter: blur(4px);
                        zIndex: 1000;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        padding: 20px;
                    }
                    
                    .modal-content.premium-form {
                        background: white;
                        border-radius: 20px;
                        width: 100%;
                        max-width: 900px;
                        max-height: 95vh;
                        display: flex;
                        flex-direction: column;
                        overflow: hidden;
                        box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
                        position: relative;
                    }
                    
                    .modal-header {
                        padding: 24px 32px;
                        border-bottom: 1px solid #f1f5f9;
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        background: white;
                        flex-shrink: 0;
                    }
                    
                    .modal-body {
                        padding: 32px;
                        overflow-y: auto;
                        flex: 1;
                        background: #fdfdfd;
                    }
                    
                    .modal-footer {
                        padding: 20px 32px;
                        border-top: 1px solid #f1f5f9;
                        display: flex;
                        gap: 16px;
                        background: white;
                        flex-shrink: 0;
                    }
                    
                    .close-btn {
                        background: #f1f5f9;
                        border: none;
                        color: #64748b;
                        font-size: 28px;
                        width: 40px;
                        height: 40px;
                        border-radius: 50%;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        cursor: pointer;
                        transition: all 0.2s;
                        line-height:1;
                        padding-bottom: 4px;
                    }
                    
                    .close-btn:hover {
                        background: #e2e8f0;
                        color: #1e293b;
                        transform: rotate(90deg);
                    }

                    .toggle-switch { position: relative; display: inline-block; width: 44px; height: 24px; }
                    .toggle-switch input { opacity: 0; width: 0; height: 0; }
                    .slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: #cbd5e1; transition: .3s; }
                    .slider:before { position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px; background-color: white; transition: .3s; }
                    input:checked + .slider { background-color: #3b82f6; }
                    input:checked + .slider:before { transform: translateX(20px); }
                    .slider.round { border-radius: 34px; }
                    .slider.round:before { border-radius: 50%; }

                    @media (max-width: 768px) {
                        .modal-header, .modal-body, .modal-footer { padding: 16px 20px; }
                        .modal-content.premium-form { max-height: 100vh; border-radius: 0; }
                        .category-main-inputs { flex-direction: column; gap: 16px; }
                    }

                    .category-management .asset-table-container {
                        overflow: visible !important;
                    }
                    .category-management .enterprise-table {
                        position: relative;
                    }
                    .subcat-dropdown-wrapper {
                        position: relative;
                    }
                `}</style>

                                                                        <ToastNotification
                                                                            isOpen={toast.isOpen}
                                                                            onClose={closeToast}
                                                                            message={toast.message}
                                                                            type={toast.type}
                                                                        />
                                                                    </div>
                                                                    );
};

                                                                    export default AssetCategoryManagement;
