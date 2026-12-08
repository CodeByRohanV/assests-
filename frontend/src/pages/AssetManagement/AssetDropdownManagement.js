import { showToast } from '../../utils/toastHelper';
import React, { useState, useEffect } from 'react';
import api from '../../api';
import { FiActivity, FiTag, FiHash, FiTrash2, FiPlus, FiMoreVertical, FiEdit2, FiCheck, FiX, FiSave, FiMove, FiArrowUp, FiArrowDown, FiRotateCcw, FiSliders } from 'react-icons/fi';
import ToastNotification from "../../components/ToastNotification";

const CATEGORIES = [
    {
        key: 'TEMPLATE_COLUMN',
        label: 'Asset Template Columns',
        icon: <FiSliders />,
        description: 'Configure column names, order, and mandatory requirements for All Assets table and Bulk Import templates.',
        color: '#0B7F72',
        bg: '#f8faff',
        border: '#bfdbfe'
    },
    {
        key: 'STATUS',
        label: 'Asset Statuses',
        icon: <FiActivity />,
        description: 'Status values shown in the Asset Status dropdown when registering assets.',
        color: '#0B7F72',
        bg: '#f8faff',
        border: '#bfdbfe'
    },
    {
        key: 'CONDITION',
        label: 'Asset Conditions',
        icon: <FiTag />,
        description: 'Condition values shown when registering a new asset.',
        color: '#0B7F72',
        bg: '#f8faff',
        border: '#bfdbfe'
    },
    {
        key: 'LOCATION',
        label: 'Asset Locations',
        icon: <FiTag />,
        description: 'Locations available when registering a new asset.',
        color: '#0B7F72',
        bg: '#f8faff',
        border: '#bfdbfe'
    }
];

const CANONICAL_DEFAULT_COLUMNS = [
    { value: 'SI No', mandatory: false, sortOrder: 1 },
    { value: 'Asset Category', mandatory: true, sortOrder: 2 },
    { value: 'Asset Model', mandatory: true, sortOrder: 3 },
    { value: 'Configuration', mandatory: false, sortOrder: 4 },
    { value: 'Serial No', mandatory: true, sortOrder: 5 },
    { value: 'Ownership', mandatory: false, sortOrder: 6 },
    { value: 'Location', mandatory: false, sortOrder: 7 },
    { value: 'Status', mandatory: true, sortOrder: 8 },
    { value: 'EMP ID', mandatory: false, sortOrder: 9 },
    { value: 'EMP Name', mandatory: false, sortOrder: 10 },
    { value: 'Allocated Date', mandatory: false, sortOrder: 11 }
];

const getInitialTemplateColumns = () => {
    return CANONICAL_DEFAULT_COLUMNS.map((col) => ({
        id: `default-${col.sortOrder}`,
        type: 'TEMPLATE_COLUMN',
        value: col.value,
        sortOrder: col.sortOrder,
        mandatory: col.mandatory
    }));
};

const sortBySortOrder = (items = []) => {
    return [...items].sort((a, b) => {
        const orderA = a.sortOrder !== undefined && a.sortOrder !== null ? Number(a.sortOrder) : 999;
        const orderB = b.sortOrder !== undefined && b.sortOrder !== null ? Number(b.sortOrder) : 999;
        return orderA - orderB;
    });
};

const deduplicateColumns = (cols = [], autoDeleteDuplicates = false, token = null) => {
    const seen = new Set();
    const unique = [];
    const duplicateIds = [];

    const sorted = sortBySortOrder(cols || []);

    for (const col of sorted) {
        const val = col?.value ? col.value.trim() : '';
        if (!val) continue;
        const norm = val.toLowerCase();
        if (!seen.has(norm)) {
            seen.add(norm);
            unique.push(col);
        } else if (col?.id) {
            duplicateIds.push(col.id);
        }
    }

    if (autoDeleteDuplicates && duplicateIds.length > 0 && token) {
        duplicateIds.forEach(id => {
            api.delete(`/assets/options/${id}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
        });
    }

    return unique.map((item, idx) => ({
        ...item,
        sortOrder: idx + 1
    }));
};

const SUGGESTED_ADDITIONAL_COLUMNS = [
    'Sub-Category',
    'Price',
    'Warranty End Date',
    'Condition'
];

const AssetDropdownManagement = () => {
    const token = sessionStorage.getItem('token');
    const [activeCategory, setActiveCategory] = useState('TEMPLATE_COLUMN');
    const [options, setOptions] = useState({
        STATUS: [],
        FIELD_TYPE: [],
        CONDITION: [],
        LOCATION: [],
        TEMPLATE_COLUMN: getInitialTemplateColumns()
    });
    const [newValue, setNewValue] = useState({ STATUS: '', FIELD_TYPE: '', CONDITION: '', LOCATION: '', TEMPLATE_COLUMN: '' });
    const [newMandatory, setNewMandatory] = useState({ TEMPLATE_COLUMN: 'optional' }); // 'mandatory' or 'optional'
    const [selectedPredefined, setSelectedPredefined] = useState([]);
    const [showAddPanel, setShowAddPanel] = useState(false);

    const togglePredefinedSelection = (colName) => {
        setSelectedPredefined(prev => {
            if (prev.includes(colName)) {
                return prev.filter(c => c !== colName);
            } else {
                return [...prev, colName];
            }
        });
    };

    const handleAddSelectedPredefined = async () => {
        if (selectedPredefined.length === 0) return;
        setSavingKey('TEMPLATE_COLUMN');
        let successCount = 0;
        let failCount = 0;
        let newOptionsList = [...options.TEMPLATE_COLUMN];

        for (const colName of selectedPredefined) {
            const isDuplicate = options.TEMPLATE_COLUMN.some(opt =>
                opt.value.toLowerCase() === colName.trim().toLowerCase()
            );

            if (isDuplicate) {
                continue;
            }

            try {
                const payload = {
                    value: colName.trim(),
                    mandatory: false
                };

                const res = await api.post(
                    `/assets/options/TEMPLATE_COLUMN`,
                    JSON.stringify(payload),
                    { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
                );

                newOptionsList.push(res.data);
                successCount++;
            } catch (err) {
                console.error(`Error adding predefined column ${colName}`, err);
                failCount++;
            }
        }

        setOptions(prev => ({ ...prev, TEMPLATE_COLUMN: newOptionsList }));
        setSelectedPredefined([]);
        setSavingKey(null);

        if (successCount > 0 && failCount === 0) {
            showToast(`Successfully added ${successCount} predefined columns!`);
        } else if (successCount > 0 && failCount > 0) {
            showToast(`Added ${successCount} columns successfully. Failed to add ${failCount} columns.`);
        } else if (failCount > 0) {
            showToast(`Failed to add predefined columns.`);
        }
    };
    const [loading, setLoading] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [savingKey, setSavingKey] = useState(null);
    const [draggedItem, setDraggedItem] = useState(null);
    const [updatingOrder, setUpdatingOrder] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [editingValue, setEditingValue] = useState('');
    const [editingMandatory, setEditingMandatory] = useState(null); // { id: 'mandatory' | 'optional' }
    const [updatingValue, setUpdatingValue] = useState(false);
    const [editingOrder, setEditingOrder] = useState({});
    const [updatingOrderMap, setUpdatingOrderMap] = useState({});
    const [bulkEditMode, setBulkEditMode] = useState(false);
    const [bulkOrders, setBulkOrders] = useState({});
    const [savingBulkOrders, setSavingBulkOrders] = useState(false);

    const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });

    const showToast = (message, type = 'success') => {
        const msgStr = message?.message || (typeof message === 'object' ? JSON.stringify(message) : String(message));
        setToast({ isOpen: true, message: msgStr, type });
    };

    const closeToast = () => {
        setToast(prev => ({ ...prev, isOpen: false }));
    };

    useEffect(() => {
        fetchAll();
    }, []);

    const seedCanonicalDefaultColumns = async () => {
        // 1. First attempt backend dedicated reset endpoint
        try {
            const res = await api.post('/assets/options/TEMPLATE_COLUMN/reset', {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.data && Array.isArray(res.data) && res.data.length >= 10) {
                return deduplicateColumns(res.data, true, token);
            }
        } catch (err) {
            console.warn('Backend reset endpoint not available or error, falling back to client-driven sequence:', err);
        }

        // 2. Resilient fallback: Delete any existing columns in database
        try {
            const curRes = await api.get('/assets/options/TEMPLATE_COLUMN', {
                headers: { Authorization: `Bearer ${token}` }
            });
            const existing = curRes.data || [];
            for (const item of existing) {
                if (item.id) {
                    try {
                        await api.delete(`/assets/options/${item.id}`, {
                            headers: { Authorization: `Bearer ${token}` }
                        });
                    } catch (delErr) {
                        console.warn(`Error deleting old column ID ${item.id}:`, delErr);
                    }
                }
            }
        } catch (e) {
            console.warn('Could not clear existing options:', e);
        }

        // 3. Sequentially create all 11 canonical default columns
        const createdCols = [];
        for (const col of CANONICAL_DEFAULT_COLUMNS) {
            try {
                const postRes = await api.post(
                    '/assets/options/TEMPLATE_COLUMN',
                    JSON.stringify({ value: col.value, mandatory: col.mandatory }),
                    { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
                );
                const newItem = postRes.data;
                if (newItem && newItem.id) {
                    try {
                        const putRes = await api.put(
                            `/assets/options/${newItem.id}`,
                            {
                                id: newItem.id,
                                type: 'TEMPLATE_COLUMN',
                                value: col.value,
                                sortOrder: col.sortOrder,
                                mandatory: col.mandatory
                            },
                            { headers: { Authorization: `Bearer ${token}` } }
                        );
                        createdCols.push(putRes.data || { ...newItem, sortOrder: col.sortOrder, mandatory: col.mandatory });
                    } catch (putErr) {
                        createdCols.push({ ...newItem, sortOrder: col.sortOrder, mandatory: col.mandatory });
                    }
                }
            } catch (createErr) {
                console.error(`Error creating canonical default column ${col.value}:`, createErr);
                createdCols.push({
                    id: `default-${col.sortOrder}`,
                    type: 'TEMPLATE_COLUMN',
                    value: col.value,
                    sortOrder: col.sortOrder,
                    mandatory: col.mandatory
                });
            }
        }

        return deduplicateColumns(createdCols.length > 0 ? createdCols : getInitialTemplateColumns(), true, token);
    };

    const fetchAll = async () => {
        setLoading(true);
        try {
            const [statusRes, fieldRes, conditionRes, templateRes, locationRes] = await Promise.all([
                api.get('/assets/options/STATUS?t=' + Date.now(), { headers: { Authorization: `Bearer ${token}` } }),
                api.get('/assets/options/FIELD_TYPE?t=' + Date.now(), { headers: { Authorization: `Bearer ${token}` } }),
                api.get('/assets/options/CONDITION?t=' + Date.now(), { headers: { Authorization: `Bearer ${token}` } }),
                api.get('/assets/options/TEMPLATE_COLUMN?t=' + Date.now(), { headers: { Authorization: `Bearer ${token}` } }),
                api.get('/assets/options/LOCATION?t=' + Date.now(), { headers: { Authorization: `Bearer ${token}` } })
            ]);

            let rawTemplateCols = templateRes.data || [];
            let templateCols = deduplicateColumns(rawTemplateCols, true, token);
            const isOnlyLegacy = templateCols.length === 1 && templateCols[0].value?.trim().toLowerCase() === 'assign to employee';

            if (templateCols.length === 0 || isOnlyLegacy) {
                // If backend has no template columns configured yet, auto-seed canonical defaults immediately!
                try {
                    templateCols = await seedCanonicalDefaultColumns();
                } catch (seedErr) {
                    console.warn('Auto-seed default columns failed, using initial defaults:', seedErr);
                    templateCols = getInitialTemplateColumns();
                }
            } else {
                templateCols = deduplicateColumns(templateCols, true, token);
            }

            setOptions({
                STATUS: statusRes.data || [],
                FIELD_TYPE: fieldRes.data || [],
                CONDITION: conditionRes.data || [],
                TEMPLATE_COLUMN: templateCols.length > 0 ? templateCols : getInitialTemplateColumns(),
                LOCATION: locationRes.data || []
            });
        } catch (err) {
            console.error('Error fetching dropdown options', err);
            showToast('Error fetching dropdown options');
        } finally {
            setLoading(false);
        }
    };

    const handleResetToDefaults = async () => {
        if (!window.confirm('Reset all template columns back to default order? (SI No, Asset Category, Asset Model, Configuration, Serial No, Ownership, Location, Status, EMP ID, EMP Name, Allocated Date)')) {
            return;
        }
        setUpdatingOrder(true);
        try {
            const finalCols = await seedCanonicalDefaultColumns();
            const deduplicated = deduplicateColumns(finalCols, true, token);
            setOptions(prev => ({
                ...prev,
                TEMPLATE_COLUMN: deduplicated
            }));
            showToast('Template columns reset to defaults successfully! All Assets order updated.');
        } catch (err) {
            console.error('Error resetting columns:', err);
            showToast('Error resetting template columns: ' + (err.response?.data?.message || err.message));
        } finally {
            setUpdatingOrder(false);
        }
    };

    const handleMoveUp = async (index) => {
        if (index <= 0 || updatingOrder || bulkEditMode) return;
        const items = [...options.TEMPLATE_COLUMN];
        const temp = items[index - 1];
        items[index - 1] = items[index];
        items[index] = temp;

        const updated = items.map((item, idx) => ({
            ...item,
            sortOrder: idx + 1
        }));
        setOptions(prev => ({ ...prev, TEMPLATE_COLUMN: updated }));

        setUpdatingOrder(true);
        try {
            await Promise.all(
                updated.map(col =>
                    api.put(`/assets/options/${col.id}`, {
                        id: col.id,
                        type: col.type || 'TEMPLATE_COLUMN',
                        value: col.value,
                        sortOrder: col.sortOrder,
                        mandatory: Boolean(col.mandatory)
                    }, { headers: { Authorization: `Bearer ${token}` } })
                )
            );
            showToast(`Moved "${items[index - 1].value}" up`);
        } catch (err) {
            console.error('Error moving column up:', err);
            showToast('Error updating order');
            fetchAll();
        } finally {
            setUpdatingOrder(false);
        }
    };

    const handleMoveDown = async (index) => {
        if (index >= options.TEMPLATE_COLUMN.length - 1 || updatingOrder || bulkEditMode) return;
        const items = [...options.TEMPLATE_COLUMN];
        const temp = items[index + 1];
        items[index + 1] = items[index];
        items[index] = temp;

        const updated = items.map((item, idx) => ({
            ...item,
            sortOrder: idx + 1
        }));
        setOptions(prev => ({ ...prev, TEMPLATE_COLUMN: updated }));

        setUpdatingOrder(true);
        try {
            await Promise.all(
                updated.map(col =>
                    api.put(`/assets/options/${col.id}`, {
                        id: col.id,
                        type: col.type || 'TEMPLATE_COLUMN',
                        value: col.value,
                        sortOrder: col.sortOrder,
                        mandatory: Boolean(col.mandatory)
                    }, { headers: { Authorization: `Bearer ${token}` } })
                )
            );
            showToast(`Moved "${items[index + 1].value}" down`);
        } catch (err) {
            console.error('Error moving column down:', err);
            showToast('Error updating order');
            fetchAll();
        } finally {
            setUpdatingOrder(false);
        }
    };

    const handleToggleMandatory = async (opt) => {
        if (editingId === opt.id || bulkEditMode || updatingOrder) return;
        const newStatus = !opt.mandatory;
        try {
            await api.put(`/assets/options/${opt.id}`, {
                id: opt.id,
                type: opt.type || 'TEMPLATE_COLUMN',
                value: opt.value,
                sortOrder: opt.sortOrder,
                mandatory: newStatus
            }, { headers: { Authorization: `Bearer ${token}` } });

            setOptions(prev => ({
                ...prev,
                TEMPLATE_COLUMN: prev.TEMPLATE_COLUMN.map(c =>
                    c.id === opt.id ? { ...c, mandatory: newStatus } : c
                )
            }));
            showToast(`"${opt.value}" is now ${newStatus ? 'Mandatory' : 'Optional'}`);
        } catch (err) {
            console.error('Error toggling mandatory:', err);
            showToast('Error updating requirement status');
        }
    };

    const handleQuickAdd = async (colName) => {
        if (!colName || !colName.trim()) return;
        const cleanName = colName.trim();
        const isDuplicate = options.TEMPLATE_COLUMN.some(opt =>
            opt.value.trim().toLowerCase() === cleanName.toLowerCase()
        );
        if (isDuplicate) {
            showToast(`Column "${cleanName}" already exists. Duplicate column names are not allowed.`);
            return;
        }

        setSavingKey('TEMPLATE_COLUMN');
        try {
            const nextOrder = options.TEMPLATE_COLUMN.length + 1;
            const payload = {
                value: cleanName,
                mandatory: false
            };
            const res = await api.post(
                `/assets/options/TEMPLATE_COLUMN`,
                JSON.stringify(payload),
                { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
            );
            await api.put(`/assets/options/${res.data.id}`, {
                id: res.data.id,
                type: 'TEMPLATE_COLUMN',
                value: cleanName,
                sortOrder: nextOrder,
                mandatory: false
            }, { headers: { Authorization: `Bearer ${token}` } });

            setOptions(prev => ({
                ...prev,
                TEMPLATE_COLUMN: deduplicateColumns([...prev.TEMPLATE_COLUMN, { ...res.data, id: res.data.id, type: 'TEMPLATE_COLUMN', value: cleanName, sortOrder: nextOrder, mandatory: false }])
            }));
            showToast(`Added "${cleanName}" column!`);
        } catch (err) {
            console.error('Error adding column:', err);
            showToast('Error adding column');
        } finally {
            setSavingKey(null);
        }
    };

    const handleAdd = async (type) => {
        const val = newValue[type]?.trim();
        if (!val) return;
        const cleanValue = type === 'STATUS' ? val.toUpperCase().replace(/\s+/g, '_') : val;

        // Frontend duplicate check
        const isDuplicate = options[type].some(opt =>
            opt.value.trim().toLowerCase() === (type === 'STATUS' ? cleanValue.toLowerCase() : val.toLowerCase())
        );

        if (isDuplicate) {
            showToast(`"${val}" already exists. Duplicate column names are not allowed.`);
            return;
        }

        setSavingKey(type);
        try {
            let payload;
            if (type === 'TEMPLATE_COLUMN') {
                // For template columns, include mandatory field
                payload = {
                    value: cleanValue,
                    mandatory: newMandatory[type] === 'mandatory' ? true : false
                };
            } else {
                // For other types, send just the value (backward compatibility)
                payload = cleanValue;
            }

            const res = await api.post(
                `/assets/options/${type}`,
                JSON.stringify(payload),
                { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
            );

            let createdItem = res.data;
            if (type === 'TEMPLATE_COLUMN' && createdItem && createdItem.id) {
                const nextOrder = options.TEMPLATE_COLUMN.length + 1;
                try {
                    await api.put(`/assets/options/${createdItem.id}`, {
                        id: createdItem.id,
                        type: 'TEMPLATE_COLUMN',
                        value: cleanValue,
                        sortOrder: nextOrder,
                        mandatory: newMandatory[type] === 'mandatory'
                    }, { headers: { Authorization: `Bearer ${token}` } });
                    createdItem = { ...createdItem, sortOrder: nextOrder, mandatory: newMandatory[type] === 'mandatory' };
                } catch (putErr) {
                    createdItem = { ...createdItem, sortOrder: nextOrder, mandatory: newMandatory[type] === 'mandatory' };
                }
            }

            setOptions(prev => ({ ...prev, [type]: [...prev[type], createdItem] }));
            setNewValue(prev => ({ ...prev, [type]: '' }));
            if (type === 'TEMPLATE_COLUMN') {
                setNewMandatory(prev => ({ ...prev, [type]: 'optional' }));
            }
            showToast(`${type} option added successfully!`);
        } catch (err) {
            showToast(err.response?.data?.message || `Error adding ${type} option`);
        } finally {
            setSavingKey(null);
        }
    };

    const handleDelete = async (type, id) => {
        if (!window.confirm('Delete this option?')) return;
        setDeletingId(id);
        try {
            await api.delete(`/assets/options/${id}`, { headers: { Authorization: `Bearer ${token}` } });
            
            if (type === 'TEMPLATE_COLUMN') {
                const remaining = options.TEMPLATE_COLUMN.filter(o => o.id !== id);
                const reordered = remaining.map((item, idx) => ({
                    ...item,
                    sortOrder: idx + 1
                }));
                setOptions(prev => ({ ...prev, TEMPLATE_COLUMN: reordered }));

                Promise.all(
                    reordered.map(col =>
                        api.put(`/assets/options/${col.id}`, {
                            id: col.id,
                            type: col.type || 'TEMPLATE_COLUMN',
                            value: col.value,
                            sortOrder: col.sortOrder,
                            mandatory: Boolean(col.mandatory)
                        }, { headers: { Authorization: `Bearer ${token}` } })
                    )
                ).catch(err => console.warn('Background reorder after delete warning:', err));
            } else {
                setOptions(prev => ({ ...prev, [type]: prev[type].filter(o => o.id !== id) }));
            }
            showToast('Option deleted successfully!');
        } catch (err) {
            showToast('Error deleting option');
        } finally {
            setDeletingId(null);
        }
    };

    const handleDragStart = (e, item) => {
        setDraggedItem(item);
        e.dataTransfer.effectAllowed = 'move';
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    };

    const handleDrop = async (e, dropItem) => {
        e.preventDefault();
        if (!draggedItem || draggedItem.id === dropItem.id) return;

        // Calculate new sort orders
        const templateColumns = [...options.TEMPLATE_COLUMN];
        const draggedIndex = templateColumns.findIndex(item => item.id === draggedItem.id);
        const dropIndex = templateColumns.findIndex(item => item.id === dropItem.id);

        if (draggedIndex === -1 || dropIndex === -1) return;

        // Reorder array
        const [removed] = templateColumns.splice(draggedIndex, 1);
        templateColumns.splice(dropIndex, 0, removed);

        // Update sort orders and send to backend
        const updatedColumns = templateColumns.map((item, index) => ({
            ...item,
            sortOrder: index + 1
        }));

        // Immediate visual update
        setOptions(prev => ({ ...prev, TEMPLATE_COLUMN: updatedColumns }));
        setUpdatingOrder(true);
        try {
            await Promise.all(
                updatedColumns.map(column =>
                    api.put(`/assets/options/${column.id}`, {
                        id: column.id,
                        type: column.type || 'TEMPLATE_COLUMN',
                        value: column.value,
                        sortOrder: column.sortOrder,
                        mandatory: Boolean(column.mandatory)
                    }, { headers: { Authorization: `Bearer ${token}` } })
                )
            );
            showToast('Sort order updated successfully!');
        } catch (err) {
            console.error('Error updating sort order:', err);
            showToast('Error updating sort order');
            fetchAll();
        } finally {
            setUpdatingOrder(false);
            setDraggedItem(null);
        }
    };

    const handleEdit = (opt) => {
        setEditingId(opt.id);
        setEditingValue(opt.value);
        // Set the current mandatory status
        const mandatoryStatus = opt.mandatory === true ? 'mandatory' : 'optional';
        setEditingMandatory({ [opt.id]: mandatoryStatus });
    };

    const handleSaveEdit = async (opt) => {
        const val = editingValue.trim();
        if (!val) {
            showToast('Value cannot be empty');
            return;
        }

        // Frontend duplicate check
        const isDuplicate = options[opt.type].some(item =>
            item.id !== opt.id && item.value.trim().toLowerCase() === val.toLowerCase()
        );

        if (isDuplicate) {
            showToast(`"${val}" already exists. Duplicate column names are not allowed.`);
            return;
        }

        setUpdatingValue(true);
        try {
            // Determine mandatory value based on editing state
            const mandatoryValue = editingMandatory?.[opt.id] === 'mandatory' ? true : false;

            const payload = {
                type: opt.type,
                value: editingValue.trim(),
                sortOrder: opt.sortOrder,
                mandatory: mandatoryValue
            };

            const updatedOption = await api.put(`/assets/options/${opt.id}`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });

            // Update local state
            setOptions(prev => ({
                ...prev,
                [opt.type]: prev[opt.type].map(item =>
                    item.id === opt.id ? { ...item, value: editingValue.trim(), mandatory: mandatoryValue } : item
                )
            }));

            setEditingId(null);
            setEditingValue('');
            setEditingMandatory(null);
            showToast('Option updated successfully!');
        } catch (err) {
            console.error('Error updating option:', err);
            showToast('Error updating option');
        } finally {
            setUpdatingValue(false);
        }
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setEditingValue('');
        setEditingMandatory(null);
    };

    const handleOrderChange = (id, newOrder) => {
        setEditingOrder(prev => ({
            ...prev,
            [id]: newOrder
        }));
    };

    const handleUpdateOrder = async (opt) => {
        const newOrder = parseInt(editingOrder[opt.id]);
        if (isNaN(newOrder) || newOrder < 1) {
            showToast('Please enter a valid order number (1 or greater)');
            return;
        }

        setUpdatingOrderMap(prev => ({ ...prev, [opt.id]: true }));
        try {
            await api.put(`/assets/options/${opt.id}`, {
                type: opt.type,
                value: opt.value,
                sortOrder: newOrder,
                mandatory: opt.mandatory
            }, { headers: { Authorization: `Bearer ${token}` } });

            // Refresh the data to get the updated order
            await fetchAll();

            // Clear the editing state for this item
            setEditingOrder(prev => {
                const newEditingOrder = { ...prev };
                delete newEditingOrder[opt.id];
                return newEditingOrder;
            });
            showToast('Order updated successfully!');
        } catch (err) {
            console.error('Error updating order:', err);
            showToast('Error updating order');
        } finally {
            setUpdatingOrderMap(prev => {
                const newUpdatingOrderMap = { ...prev };
                delete newUpdatingOrderMap[opt.id];
                return newUpdatingOrderMap;
            });
        }
    };

    const handleCancelOrderEdit = (id) => {
        setEditingOrder(prev => {
            const newEditingOrder = { ...prev };
            delete newEditingOrder[id];
            return newEditingOrder;
        });
    };

    const handleBulkOrderEdit = () => {
        setBulkEditMode(true);
        const initialOrders = {};
        options.TEMPLATE_COLUMN.forEach((item, index) => {
            initialOrders[item.id] = item.sortOrder || index + 1;
        });
        setBulkOrders(initialOrders);
    };

    const handleBulkOrderChange = (id, value) => {
        setBulkOrders(prev => ({
            ...prev,
            [id]: value
        }));
    };

    const handleSaveBulkOrders = async () => {
        setSavingBulkOrders(true);
        try {
            console.log('Saving bulk orders with data:', bulkOrders);
            console.log('Current options.TEMPLATE_COLUMN:', options.TEMPLATE_COLUMN);

            // Validate all orders
            const orders = Object.entries(bulkOrders);
            const seenOrders = new Set();
            for (const [id, order] of orders) {
                const numOrder = parseInt(order);
                if (isNaN(numOrder) || numOrder < 1) {
                    showToast('Please enter valid order numbers (1 or greater) for all items');
                    return;
                }
                if (seenOrders.has(numOrder)) {
                    showToast('Duplicate order numbers are not allowed. Each field must have a unique order number.');
                    return;
                }
                seenOrders.add(numOrder);
            }

            // Optional: Ensure the orders form a contiguous sequence from 1 to N
            const maxOrder = Math.max(...Array.from(seenOrders));
            if (maxOrder > orders.length) {
                showToast(`Order numbers must be sequential from 1 to ${orders.length}.`);
                return;
            }

            // Update all orders
            await Promise.all(
                orders.map(([id, order]) => {
                    const numericId = parseInt(id);
                    const item = options.TEMPLATE_COLUMN.find(opt => opt.id === numericId);
                    if (!item) {
                        throw new Error(`Item with ID ${id} not found in template columns`);
                    }
                    return api.put(`/assets/options/${numericId}`, {
                        id: numericId,
                        type: item.type || 'TEMPLATE_COLUMN',
                        value: item.value,
                        sortOrder: parseInt(order),
                        mandatory: Boolean(item.mandatory)
                    }, { headers: { Authorization: `Bearer ${token}` } });
                })
            );

            // Update local state sorted by new sort orders immediately
            const updatedItems = options.TEMPLATE_COLUMN.map(item => ({
                ...item,
                sortOrder: parseInt(bulkOrders[item.id] !== undefined ? bulkOrders[item.id] : item.sortOrder)
            }));
            setOptions(prev => ({
                ...prev,
                TEMPLATE_COLUMN: sortBySortOrder(updatedItems)
            }));

            setBulkEditMode(false);
            setBulkOrders({});
            showToast('All column orders saved successfully!');
        } catch (err) {
            console.error('Error saving bulk orders:', err);
            showToast('Error saving orders: ' + (err.response?.data?.message || err.message));
        } finally {
            setSavingBulkOrders(false);
        }
    };

    const handleCancelBulkEdit = () => {
        setBulkEditMode(false);
        setBulkOrders({});
    };

        return (
        <div style={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {loading ? (
                <div style={{ textAlign: 'center', padding: '60px', color: '#94a3b8' }}>Loading...</div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', height: '100%', minHeight: 0, flex: 1, overflow: 'hidden' }}>
                    {/* Enterprise Tabs */}
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        borderBottom: '2px solid #e2e8f0',
                        gap: '8px',
                        overflow: 'hidden',
                        flexShrink: 0,
                        width: '100%',
                        marginBottom: '4px'
                    }}>
                        {[
                            {
                                key: 'TEMPLATE_COLUMN',
                                label: 'Asset Template Columns',
                                count: options.TEMPLATE_COLUMN?.length || 0
                            },
                            {
                                key: 'DROPDOWN_OPTIONS',
                                label: 'Dropdown Options',
                                count: (options.STATUS?.length || 0) + (options.CONDITION?.length || 0) + (options.LOCATION?.length || 0)
                            }
                        ].map(tab => {
                            const isTabActive = activeCategory === tab.key || (tab.key === 'DROPDOWN_OPTIONS' && activeCategory !== 'TEMPLATE_COLUMN');
                            return (
                                <button
                                    key={tab.key}
                                    onClick={() => setActiveCategory(tab.key)}
                                    style={{
                                        padding: '10px 18px',
                                        background: 'transparent',
                                        border: 'none',
                                        borderBottom: isTabActive ? '2px solid #0B7F72' : '2px solid transparent',
                                        marginBottom: '-2px',
                                        color: isTabActive ? '#0B7F72' : '#64748b',
                                        fontWeight: isTabActive ? '600' : '500',
                                        fontSize: '0.88rem',
                                        cursor: 'pointer',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        transition: 'all 0.15s ease',
                                        whiteSpace: 'nowrap'
                                    }}
                                >
                                    <span>{tab.label}</span>
                                    <span style={{
                                        background: isTabActive ? '#E8F5F2' : '#f1f5f9',
                                        color: isTabActive ? '#0B7F72' : '#64748b',
                                        padding: '2px 8px',
                                        borderRadius: '8px',
                                        fontSize: '0.72rem',
                                        fontWeight: '600',
                                        marginLeft: '4px'
                                    }}>
                                        {tab.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Active Category Content */}
                    {activeCategory === 'TEMPLATE_COLUMN' ? (() => {
                        const cat = CATEGORIES.find(c => c.key === 'TEMPLATE_COLUMN');
                        return (
                        <div
                            key={cat.key}
                            style={{
                                width: '100%',
                                flex: 1,
                                minHeight: 0,
                                border: '1px solid #e2e8f0',
                                borderRadius: '8px',
                                background: '#ffffff',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                                display: 'flex',
                                flexDirection: 'column',
                                overflow: 'hidden'
                            }}
                        >
                            <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, gap: '12px', overflow: 'hidden' }}>
                                    {/* Header & Controls Bar */}
                                    <div style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: '16px',
                                        paddingBottom: '12px',
                                        borderBottom: '1px solid #e2e8f0',
                                        flexShrink: 0
                                    }}>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <h4 style={{ margin: 0, fontSize: '0.98rem', fontWeight: '700', color: '#0f172a' }}>
                                                Template Columns Configuration
                                            </h4>
                                            <p style={{ margin: '3px 0 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                                                All default columns are active. You can customize column order, rename labels, or mark fields as Mandatory/Optional.
                                            </p>
                                        </div>
                                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexShrink: 0 }}>
                                            {/* Reset to Defaults button */}
                                            <button
                                                type="button"
                                                onClick={handleResetToDefaults}
                                                disabled={updatingOrder || savingBulkOrders}
                                                style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    background: '#ffffff',
                                                    color: '#475569',
                                                    border: '1px solid #cbd5e1',
                                                    padding: '7px 13px',
                                                    borderRadius: '7px',
                                                    fontSize: '0.8rem',
                                                    fontWeight: '600',
                                                    cursor: updatingOrder || savingBulkOrders ? 'not-allowed' : 'pointer',
                                                    transition: 'all 0.15s ease'
                                                }}
                                                title="Reset all columns to canonical defaults"
                                            >
                                                <FiRotateCcw style={{ fontSize: '0.85rem' }} />
                                                Reset to Defaults
                                            </button>

                                            {/* Edit Orders Bulk Mode */}
                                            {!bulkEditMode ? (
                                                <button
                                                    type="button"
                                                    onClick={handleBulkOrderEdit}
                                                    disabled={updatingOrder || updatingValue}
                                                    style={{
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '6px',
                                                        background: '#ffffff',
                                                        color: 'var(--primary, #0B7F72)',
                                                        border: '1px solid var(--primary, #0B7F72)',
                                                        padding: '7px 13px',
                                                        borderRadius: '7px',
                                                        fontSize: '0.8rem',
                                                        fontWeight: '600',
                                                        cursor: updatingOrder || updatingValue ? 'not-allowed' : 'pointer',
                                                        transition: 'all 0.15s ease'
                                                    }}
                                                >
                                                    <FiEdit2 style={{ fontSize: '0.85rem' }} />
                                                    Edit Orders
                                                </button>
                                            ) : (
                                                <div style={{ display: 'flex', gap: '6px' }}>
                                                    <button
                                                        type="button"
                                                        onClick={handleSaveBulkOrders}
                                                        disabled={savingBulkOrders}
                                                        style={{
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '6px',
                                                            background: savingBulkOrders ? '#e2e8f0' : '#10b981',
                                                            color: savingBulkOrders ? '#94a3b8' : '#ffffff',
                                                            border: 'none',
                                                            padding: '7px 13px',
                                                            borderRadius: '7px',
                                                            fontSize: '0.8rem',
                                                            fontWeight: '600',
                                                            cursor: savingBulkOrders ? 'not-allowed' : 'pointer'
                                                        }}
                                                    >
                                                        <FiSave style={{ fontSize: '0.85rem' }} />
                                                        {savingBulkOrders ? 'Saving...' : 'Save All Orders'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={handleCancelBulkEdit}
                                                        disabled={savingBulkOrders}
                                                        style={{
                                                            background: '#f1f5f9',
                                                            color: '#475569',
                                                            border: '1px solid #cbd5e1',
                                                            padding: '7px 11px',
                                                            borderRadius: '7px',
                                                            fontSize: '0.8rem',
                                                            fontWeight: '600',
                                                            cursor: savingBulkOrders ? 'not-allowed' : 'pointer'
                                                        }}
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            )}

                                            {/* Toggle Add Column Panel */}
                                            <button
                                                type="button"
                                                onClick={() => setShowAddPanel(prev => !prev)}
                                                style={{
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    background: showAddPanel ? '#f1f5f9' : 'var(--primary, #0B7F72)',
                                                    color: showAddPanel ? '#334155' : '#ffffff',
                                                    border: showAddPanel ? '1px solid #cbd5e1' : 'none',
                                                    padding: '7px 14px',
                                                    borderRadius: '7px',
                                                    fontSize: '0.8rem',
                                                    fontWeight: '600',
                                                    cursor: 'pointer',
                                                    transition: 'all 0.15s ease'
                                                }}
                                            >
                                                <FiPlus style={{ fontSize: '0.9rem' }} />
                                                {showAddPanel ? 'Close Form' : 'Add Custom Column'}
                                            </button>
                                        </div>
                                    </div>

                                    {/* Collapsible Add Custom Column Panel */}
                                    {showAddPanel && (
                                        <div style={{
                                            background: '#f8fafc',
                                            border: '1px solid #e2e8f0',
                                            borderRadius: '8px',
                                            padding: '12px 16px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            gap: '10px',
                                            flexShrink: 0
                                        }}>
                                            <div style={{ fontSize: '0.85rem', fontWeight: '600', color: '#334155' }}>
                                                Add New Column to Asset Template
                                            </div>
                                            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
                                                <input
                                                    type="text"
                                                    value={newValue.TEMPLATE_COLUMN}
                                                    onChange={(e) => setNewValue({ ...newValue, TEMPLATE_COLUMN: e.target.value })}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' && !savingKey && newValue.TEMPLATE_COLUMN?.trim()) {
                                                            handleAdd('TEMPLATE_COLUMN');
                                                        }
                                                    }}
                                                    placeholder="Enter column name (e.g. Price, Warranty End Date)..."
                                                    className="ealm-dropdown-input"
                                                    style={{ flex: '1', minWidth: '220px' }}
                                                    disabled={savingKey === 'TEMPLATE_COLUMN'}
                                                />
                                                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', cursor: 'pointer', color: '#475569' }}>
                                                        <input
                                                            type="radio"
                                                            name="req-new"
                                                            checked={newMandatory.TEMPLATE_COLUMN === 'mandatory'}
                                                            onChange={() => setNewMandatory({ ...newMandatory, TEMPLATE_COLUMN: 'mandatory' })}
                                                            style={{ accentColor: 'var(--primary, #0B7F72)' }}
                                                        />
                                                        Mandatory
                                                    </label>
                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.8rem', cursor: 'pointer', color: '#475569' }}>
                                                        <input
                                                            type="radio"
                                                            name="req-new"
                                                            checked={newMandatory.TEMPLATE_COLUMN === 'optional'}
                                                            onChange={() => setNewMandatory({ ...newMandatory, TEMPLATE_COLUMN: 'optional' })}
                                                            style={{ accentColor: 'var(--primary, #0B7F72)' }}
                                                        />
                                                        Optional
                                                    </label>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => handleAdd('TEMPLATE_COLUMN')}
                                                    disabled={savingKey === 'TEMPLATE_COLUMN' || !newValue.TEMPLATE_COLUMN?.trim()}
                                                    style={{
                                                        background: 'var(--primary, #0B7F72)',
                                                        color: 'white',
                                                        border: 'none',
                                                        padding: '7px 16px',
                                                        borderRadius: '7px',
                                                        fontSize: '0.82rem',
                                                        fontWeight: '600',
                                                        cursor: savingKey === 'TEMPLATE_COLUMN' || !newValue.TEMPLATE_COLUMN?.trim() ? 'not-allowed' : 'pointer'
                                                    }}
                                                >
                                                    {savingKey === 'TEMPLATE_COLUMN' ? 'Adding...' : '+ Add Column'}
                                                </button>
                                            </div>

                                            {/* Predefined quick suggestions */}
                                            {(() => {
                                                const unadded = SUGGESTED_ADDITIONAL_COLUMNS.filter(col =>
                                                    !options.TEMPLATE_COLUMN.some(opt => opt.value?.trim().toLowerCase() === col.trim().toLowerCase())
                                                );
                                                if (unadded.length === 0) return null;
                                                return (
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', paddingTop: '8px', borderTop: '1px dashed #e2e8f0' }}>
                                                        <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: '500' }}>
                                                            Quick suggestions:
                                                        </span>
                                                        {unadded.map(col => (
                                                            <button
                                                                key={col}
                                                                type="button"
                                                                onClick={() => handleQuickAdd(col)}
                                                                disabled={savingKey === 'TEMPLATE_COLUMN'}
                                                                style={{
                                                                    padding: '3px 9px',
                                                                    borderRadius: '6px',
                                                                    fontSize: '0.75rem',
                                                                    fontWeight: '500',
                                                                    border: '1px solid #cbd5e1',
                                                                    background: 'white',
                                                                    color: '#334155',
                                                                    cursor: 'pointer',
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    gap: '4px'
                                                                }}
                                                            >
                                                                <FiPlus style={{ fontSize: '0.75rem', color: '#0B7F72' }} /> {col}
                                                            </button>
                                                        ))}
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    )}

                                    {/* Table Column Headers */}
                                    <div style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        padding: '7px 14px',
                                        background: '#f8fafc',
                                        borderRadius: '7px',
                                        border: '1px solid #e2e8f0',
                                        fontSize: '0.72rem',
                                        fontWeight: '700',
                                        color: '#64748b',
                                        letterSpacing: '0.04em',
                                        textTransform: 'uppercase',
                                        flexShrink: 0
                                    }}>
                                        <div style={{ width: '105px', flexShrink: 0 }}>Order</div>
                                        <div style={{ width: '220px', minWidth: '200px', flexShrink: 0 }}>Column Name</div>
                                        <div style={{ width: '140px', flexShrink: 0 }}>Requirement</div>
                                        <div style={{ flex: 1 }}></div>
                                        <div style={{ width: '120px', textAlign: 'right', flexShrink: 0 }}>Actions</div>
                                    </div>

                                    {/* Columns List - Scrollable */}
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: '4px' }}>
                                        {options.TEMPLATE_COLUMN.length === 0 ? (
                                            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                                                <p style={{ margin: '0 0 12px 0', fontSize: '0.9rem' }}>No template columns configured.</p>
                                                <button
                                                    type="button"
                                                    onClick={handleResetToDefaults}
                                                    style={{
                                                        background: 'var(--primary, #0B7F72)',
                                                        color: 'white',
                                                        border: 'none',
                                                        padding: '8px 16px',
                                                        borderRadius: '8px',
                                                        fontSize: '0.85rem',
                                                        cursor: 'pointer'
                                                    }}
                                                >
                                                    Load Default Columns
                                                </button>
                                            </div>
                                        ) : (
                                            options.TEMPLATE_COLUMN.map((opt, index) => {
                                                const isEditing = editingId === opt.id;
                                                const isFirst = index === 0;
                                                const isLast = index === options.TEMPLATE_COLUMN.length - 1;

                                                return (
                                                    <div
                                                        key={opt.id}
                                                        style={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            padding: '8px 14px',
                                                            background: isEditing ? '#f8fafc' : '#ffffff',
                                                            border: isEditing ? '1px solid var(--primary, #0B7F72)' : '1px solid #e2e8f0',
                                                            borderRadius: '8px',
                                                            transition: 'all 0.15s ease',
                                                            boxShadow: isEditing ? '0 2px 6px rgba(11,127,114,0.1)' : 'none',
                                                            cursor: bulkEditMode ? 'default' : 'move',
                                                            flexShrink: 0
                                                        }}
                                                        draggable={!bulkEditMode && !isEditing}
                                                        onDragStart={(e) => !bulkEditMode && !isEditing && handleDragStart(e, opt)}
                                                        onDragOver={!bulkEditMode && !isEditing ? handleDragOver : undefined}
                                                        onDrop={(e) => !bulkEditMode && !isEditing && handleDrop(e, opt)}
                                                    >
                                                        {/* 1. Drag & Order Position (width: 105px) */}
                                                        <div style={{ display: 'flex', alignItems: 'center', width: '105px', flexShrink: 0, gap: '6px' }}>
                                                            {!bulkEditMode && (
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
                                                                    <span
                                                                        style={{ color: '#94a3b8', cursor: 'grab', display: 'flex', alignItems: 'center' }}
                                                                        title="Drag to reorder"
                                                                    >
                                                                        <FiMoreVertical style={{ fontSize: '0.95rem' }} />
                                                                    </span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleMoveUp(index)}
                                                                        disabled={isFirst || updatingOrder || isEditing}
                                                                        style={{
                                                                            background: 'none',
                                                                            border: 'none',
                                                                            padding: '2px',
                                                                            cursor: isFirst || updatingOrder || isEditing ? 'not-allowed' : 'pointer',
                                                                            color: isFirst ? '#cbd5e1' : '#64748b',
                                                                            fontSize: '0.85rem',
                                                                            display: 'flex',
                                                                            alignItems: 'center'
                                                                        }}
                                                                        title="Move Up"
                                                                    >
                                                                        <FiArrowUp />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleMoveDown(index)}
                                                                        disabled={isLast || updatingOrder || isEditing}
                                                                        style={{
                                                                            background: 'none',
                                                                            border: 'none',
                                                                            padding: '2px',
                                                                            cursor: isLast || updatingOrder || isEditing ? 'not-allowed' : 'pointer',
                                                                            color: isLast ? '#cbd5e1' : '#64748b',
                                                                            fontSize: '0.85rem',
                                                                            display: 'flex',
                                                                            alignItems: 'center'
                                                                        }}
                                                                        title="Move Down"
                                                                    >
                                                                        <FiArrowDown />
                                                                    </button>
                                                                </div>
                                                            )}

                                                            {bulkEditMode ? (
                                                                <input
                                                                    type="number"
                                                                    min="1"
                                                                    value={bulkOrders[opt.id] ?? ''}
                                                                    onChange={(e) => handleBulkOrderChange(opt.id, e.target.value)}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') e.preventDefault();
                                                                    }}
                                                                    style={{
                                                                        width: '45px',
                                                                        padding: '3px 4px',
                                                                        border: '1px solid #cbd5e1',
                                                                        borderRadius: '6px',
                                                                        fontSize: '0.8rem',
                                                                        textAlign: 'center',
                                                                        background: 'white'
                                                                    }}
                                                                />
                                                            ) : (
                                                                <span style={{
                                                                    display: 'inline-block',
                                                                    padding: '2px 8px',
                                                                    background: '#f1f5f9',
                                                                    color: '#475569',
                                                                    borderRadius: '5px',
                                                                    fontSize: '0.74rem',
                                                                    fontWeight: '700'
                                                                }}>
                                                                    #{opt.sortOrder || index + 1}
                                                                </span>
                                                            )}
                                                        </div>

                                                        {/* 2. Column Name (width: 220px) */}
                                                        <div style={{ width: '220px', minWidth: '200px', flexShrink: 0, paddingRight: '12px' }}>
                                                            {isEditing ? (
                                                                <input
                                                                    type="text"
                                                                    value={editingValue}
                                                                    onChange={(e) => setEditingValue(e.target.value)}
                                                                    onKeyDown={(e) => {
                                                                        if (e.key === 'Enter') handleSaveEdit(opt);
                                                                        if (e.key === 'Escape') handleCancelEdit();
                                                                    }}
                                                                    autoFocus
                                                                    style={{
                                                                        width: '100%',
                                                                        padding: '5px 8px',
                                                                        border: '1px solid var(--primary, #0B7F72)',
                                                                        borderRadius: '6px',
                                                                        fontSize: '0.85rem',
                                                                        outline: 'none',
                                                                        background: 'white'
                                                                    }}
                                                                    placeholder="Column label..."
                                                                />
                                                            ) : (
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                                                    <span style={{ fontSize: '0.88rem', fontWeight: '600', color: '#1e293b' }}>
                                                                        {opt.value}
                                                                    </span>
                                                                    {opt.isCore && (
                                                                        <span style={{
                                                                            fontSize: '0.68rem',
                                                                            fontWeight: '600',
                                                                            color: '#475569',
                                                                            background: '#f1f5f9',
                                                                            border: '1px solid #e2e8f0',
                                                                            borderRadius: '4px',
                                                                            padding: '1px 6px'
                                                                        }}>
                                                                            Core
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>

                                                        {/* 3. Requirement Status (width: 140px) */}
                                                        <div style={{ width: '140px', flexShrink: 0 }}>
                                                            {isEditing ? (
                                                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.78rem', cursor: 'pointer', color: '#475569' }}>
                                                                        <input
                                                                            type="radio"
                                                                            name={`edit-req-${opt.id}`}
                                                                            checked={editingMandatory?.[opt.id] === 'mandatory'}
                                                                            onChange={() => setEditingMandatory(prev => ({ ...prev, [opt.id]: 'mandatory' }))}
                                                                            style={{ accentColor: 'var(--primary, #0B7F72)' }}
                                                                        />
                                                                        Mandatory
                                                                    </label>
                                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '0.78rem', cursor: 'pointer', color: '#475569' }}>
                                                                        <input
                                                                            type="radio"
                                                                            name={`edit-req-${opt.id}`}
                                                                            checked={editingMandatory?.[opt.id] === 'optional'}
                                                                            onChange={() => setEditingMandatory(prev => ({ ...prev, [opt.id]: 'optional' }))}
                                                                            style={{ accentColor: 'var(--primary, #0B7F72)' }}
                                                                        />
                                                                        Optional
                                                                    </label>
                                                                </div>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => opt.fieldKey !== 'SI_NO' && handleToggleMandatory(opt)}
                                                                    disabled={opt.fieldKey === 'SI_NO'}
                                                                    style={{
                                                                        background: opt.mandatory ? '#fee2e2' : '#e0f2fe',
                                                                        color: opt.mandatory ? '#dc2626' : '#0369a1',
                                                                        border: opt.mandatory ? '1px solid #fecaca' : '1px solid #bae6fd',
                                                                        borderRadius: '6px',
                                                                        padding: '3px 10px',
                                                                        fontSize: '0.74rem',
                                                                        fontWeight: '600',
                                                                        cursor: opt.fieldKey === 'SI_NO' ? 'not-allowed' : 'pointer',
                                                                        opacity: opt.fieldKey === 'SI_NO' ? 0.65 : 1,
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        gap: '4px',
                                                                        transition: 'all 0.15s ease'
                                                                    }}
                                                                    title={opt.fieldKey === 'SI_NO' ? "Row numbering column is auto-generated and always optional" : "Click to toggle Mandatory / Optional"}
                                                                >
                                                                    {opt.mandatory ? 'Mandatory *' : 'Optional'}
                                                                </button>
                                                            )}
                                                        </div>

                                                        {/* 4. Spacer flex: 1 */}
                                                        <div style={{ flex: 1 }}></div>

                                                        {/* 5. Action Buttons (Rename & Delete) */}
                                                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
                                                            {isEditing ? (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleSaveEdit(opt)}
                                                                        disabled={updatingValue}
                                                                        style={{
                                                                            background: updatingValue ? '#e2e8f0' : '#10b981',
                                                                            border: 'none',
                                                                            color: 'white',
                                                                            padding: '5px 10px',
                                                                            borderRadius: '6px',
                                                                            fontSize: '0.78rem',
                                                                            fontWeight: '600',
                                                                            cursor: updatingValue ? 'not-allowed' : 'pointer',
                                                                            display: 'inline-flex',
                                                                            alignItems: 'center',
                                                                            gap: '4px'
                                                                        }}
                                                                        title="Save changes"
                                                                    >
                                                                        <FiCheck /> Save
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={handleCancelEdit}
                                                                        disabled={updatingValue}
                                                                        style={{
                                                                            background: '#f1f5f9',
                                                                            border: '1px solid #cbd5e1',
                                                                            color: '#64748b',
                                                                            padding: '5px 8px',
                                                                            borderRadius: '6px',
                                                                            fontSize: '0.78rem',
                                                                            cursor: updatingValue ? 'not-allowed' : 'pointer',
                                                                            display: 'inline-flex',
                                                                            alignItems: 'center'
                                                                        }}
                                                                        title="Cancel edit"
                                                                    >
                                                                        <FiX />
                                                                    </button>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleEdit(opt)}
                                                                        disabled={bulkEditMode || updatingOrder || updatingValue}
                                                                        style={{
                                                                            background: '#ffffff',
                                                                            border: '1px solid #cbd5e1',
                                                                            color: '#2563eb',
                                                                            padding: '5px 10px',
                                                                            borderRadius: '6px',
                                                                            fontSize: '0.78rem',
                                                                            fontWeight: '500',
                                                                            cursor: bulkEditMode || updatingOrder || updatingValue ? 'not-allowed' : 'pointer',
                                                                            display: 'inline-flex',
                                                                            alignItems: 'center',
                                                                            gap: '4px',
                                                                            transition: 'all 0.15s ease'
                                                                        }}
                                                                        title="Rename column"
                                                                    >
                                                                        <FiEdit2 style={{ fontSize: '0.78rem' }} /> Rename
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => !opt.isCore && handleDelete(cat.key, opt.id)}
                                                                        disabled={opt.isCore || bulkEditMode || deletingId === opt.id || updatingOrder || updatingValue}
                                                                        style={{
                                                                            background: opt.isCore ? '#f8fafc' : '#fef2f2',
                                                                            border: opt.isCore ? '1px solid #e2e8f0' : '1px solid #fecaca',
                                                                            color: opt.isCore ? '#94a3b8' : '#ef4444',
                                                                            padding: '5px 8px',
                                                                            borderRadius: '6px',
                                                                            fontSize: '0.78rem',
                                                                            cursor: opt.isCore || bulkEditMode || deletingId === opt.id || updatingOrder || updatingValue ? 'not-allowed' : 'pointer',
                                                                            opacity: opt.isCore ? 0.6 : 1,
                                                                            display: 'inline-flex',
                                                                            alignItems: 'center',
                                                                            transition: 'all 0.15s ease'
                                                                        }}
                                                                        title={opt.isCore ? "Core system column cannot be deleted (you can still rename or reorder it)" : "Delete column"}
                                                                    >
                                                                        <FiTrash2 style={{ fontSize: '0.82rem' }} />
                                                                    </button>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                        </div>
                        );
                    })() : (
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                            gap: '16px',
                            flex: 1,
                            minHeight: 0,
                            width: '100%',
                            alignItems: 'stretch',
                            overflow: 'hidden'
                        }}>
                            {CATEGORIES.filter(c => c.key !== 'TEMPLATE_COLUMN').map(cat => {
                                const CORE_STATUSES = new Set(['IN_STOCK', 'AVAILABLE', 'ALLOCATED', 'IN_USE', 'MAINTENANCE', 'UNDER_REPAIR', 'DISPOSED']);
                                const items = options[cat.key] || [];
                                const placeholderText = cat.key === 'STATUS'
                                    ? 'Add status (e.g. Retired)...'
                                    : cat.key === 'CONDITION'
                                        ? 'Add condition (e.g. Refurbished)...'
                                        : 'Add location (e.g. Pune Hub)...';

                                return (
                                    <div
                                        key={cat.key}
                                        style={{
                                            background: '#ffffff',
                                            border: '1px solid #e2e8f0',
                                            borderRadius: '8px',
                                            boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            minHeight: 0,
                                            overflow: 'hidden'
                                        }}
                                    >
                                        {/* Card Header */}
                                        <div style={{
                                            padding: '14px 16px',
                                            borderBottom: '1px solid #e2e8f0',
                                            background: '#f8fafc',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'flex-start',
                                            gap: '10px',
                                            flexShrink: 0
                                        }}>
                                            <div style={{ minWidth: 0 }}>
                                                <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.25 }}>
                                                    {cat.label}
                                                </div>
                                                <div style={{ fontSize: '0.76rem', color: '#64748b', marginTop: '3px', lineHeight: 1.35 }}>
                                                    {cat.description}
                                                </div>
                                            </div>
                                            <span style={{
                                                background: '#E8F5F2',
                                                color: '#0B7F72',
                                                padding: '2px 8px',
                                                borderRadius: '10px',
                                                fontSize: '0.74rem',
                                                fontWeight: 700,
                                                flexShrink: 0
                                            }}>
                                                {items.length}
                                            </span>
                                        </div>

                                        {/* Compact Add Input */}
                                        <div style={{
                                            padding: '12px 16px',
                                            borderBottom: '1px solid #f1f5f9',
                                            display: 'flex',
                                            gap: '8px',
                                            alignItems: 'center',
                                            flexShrink: 0
                                        }}>
                                            <input
                                                type="text"
                                                value={newValue[cat.key]}
                                                onChange={(e) => setNewValue({ ...newValue, [cat.key]: e.target.value })}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter' && !savingKey && newValue[cat.key]?.trim()) {
                                                        handleAdd(cat.key);
                                                    }
                                                }}
                                                placeholder={placeholderText}
                                                disabled={savingKey === cat.key}
                                                style={{
                                                    flex: 1,
                                                    minWidth: 0,
                                                    height: '34px',
                                                    padding: '0 10px',
                                                    borderRadius: '6px',
                                                    border: '1px solid #cbd5e1',
                                                    fontSize: '0.82rem',
                                                    color: '#0f172a',
                                                    background: '#ffffff',
                                                    boxSizing: 'border-box',
                                                    outline: 'none'
                                                }}
                                            />
                                            <button
                                                type="button"
                                                onClick={() => handleAdd(cat.key)}
                                                disabled={savingKey === cat.key || !newValue[cat.key]?.trim()}
                                                style={{
                                                    height: '34px',
                                                    padding: '0 12px',
                                                    borderRadius: '6px',
                                                    border: 'none',
                                                    background: savingKey === cat.key || !newValue[cat.key]?.trim() ? '#e2e8f0' : '#1d6774',
                                                    color: savingKey === cat.key || !newValue[cat.key]?.trim() ? '#94a3b8' : '#ffffff',
                                                    fontSize: '0.8rem',
                                                    fontWeight: 600,
                                                    cursor: savingKey === cat.key || !newValue[cat.key]?.trim() ? 'not-allowed' : 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '4px',
                                                    flexShrink: 0,
                                                    whiteSpace: 'nowrap',
                                                    transition: 'all 0.15s ease'
                                                }}
                                            >
                                                {savingKey === cat.key ? '...' : 'Add'}
                                            </button>
                                        </div>

                                        {/* Soft-Tinted Chips Container */}
                                        <div style={{
                                            padding: '14px 16px',
                                            flex: 1,
                                            minHeight: 0,
                                            overflowY: 'auto',
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            alignContent: 'flex-start',
                                            gap: '8px'
                                        }}>
                                            {items.length === 0 ? (
                                                <div style={{ width: '100%', textAlign: 'center', padding: '24px 0', color: '#94a3b8', fontSize: '0.82rem' }}>
                                                    No options added yet.
                                                </div>
                                            ) : (
                                                items.map((opt) => {
                                                    const isCoreStatus = cat.key === 'STATUS' && CORE_STATUSES.has(String(opt.value || '').toUpperCase().replace(/\s+/g, '_'));
                                                    return (
                                                        <div
                                                            key={opt.id}
                                                            style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                background: isCoreStatus ? '#f0fdfa' : '#f8fafc',
                                                                color: isCoreStatus ? '#115e59' : '#1e293b',
                                                                border: isCoreStatus ? '1px solid #99f6e4' : '1px solid #e2e8f0',
                                                                borderRadius: '6px',
                                                                padding: '5px 10px',
                                                                fontSize: '0.8rem',
                                                                fontWeight: 500,
                                                                lineHeight: 1.2
                                                            }}
                                                        >
                                                            <span>{opt.value}</span>
                                                            {!isCoreStatus && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleDelete(cat.key, opt.id)}
                                                                    disabled={deletingId === opt.id}
                                                                    style={{
                                                                        background: 'transparent',
                                                                        border: 'none',
                                                                        padding: 0,
                                                                        marginLeft: '2px',
                                                                        color: '#94a3b8',
                                                                        cursor: deletingId === opt.id ? 'not-allowed' : 'pointer',
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center'
                                                                    }}
                                                                    title="Delete option"
                                                                >
                                                                    <FiX style={{ fontSize: '0.9rem' }} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    );
                                                })
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* Toast Notifications */}
            <ToastNotification
                isOpen={toast.isOpen}
                onClose={closeToast}
                message={toast.message}
                type={toast.type}
            />
        </div>
    );
};

export default AssetDropdownManagement;
