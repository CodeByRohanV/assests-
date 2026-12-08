import React, { useState, useEffect } from 'react';
import ReactDOM from 'react-dom';
import { useNavigate } from 'react-router-dom';
import api from '../../../api';
import './CategoriesV2.css';
import CategoryDrawer from './CategoryDrawer';
import {
    FiPlus, FiSearch, FiChevronDown, FiChevronRight,
    FiMoreVertical, FiDownload, FiUpload, FiAlertCircle
} from 'react-icons/fi';

const CategoriesV2Page = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [treeData, setTreeData] = useState(null);
    const [expandedCategories, setExpandedCategories] = useState(new Set());
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL'); // ALL, ACTIVE, INACTIVE, NO_ASSETS
    const [sortBy, setSortBy] = useState('MANUAL'); // MANUAL, NAME, MOST_ASSETS
    const [selectedRows, setSelectedRows] = useState(new Set());

    // Drawer state
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);

    // Inline Add Subcategory
    const [inlineSubNames, setInlineSubNames] = useState({});

    // 10-second Undo toast state
    const [undoState, setUndoState] = useState(null);

    // Active action menu row id & fixed coordinates
    const [menuOpenId, setMenuOpenId] = useState(null);
    const [menuPos, setMenuPos] = useState(null);

    const openActionMenu = (e, rowId) => {
        e.stopPropagation();
        if (menuOpenId === rowId) {
            setMenuOpenId(null);
            setMenuPos(null);
            return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        const openUp = (window.innerHeight - rect.bottom) < 190;
        setMenuPos({
            right: Math.max(8, window.innerWidth - rect.right),
            top: openUp ? 'auto' : rect.bottom + 4,
            bottom: openUp ? window.innerHeight - rect.top + 4 : 'auto'
        });
        setMenuOpenId(rowId);
    };

    useEffect(() => {
        loadCategoriesTree();
    }, []);

    // Close menu on click outside
    useEffect(() => {
        const handleClose = (e) => {
            if (e.target?.closest?.('.catv2-dots-btn') || e.target?.closest?.('.catv2-menu-dropdown')) {
                return;
            }
            setMenuOpenId(null);
            setMenuPos(null);
        };
        window.addEventListener('click', handleClose);
        return () => {
            window.removeEventListener('click', handleClose);
        };
    }, []);

    const loadCategoriesTree = async () => {
        try {
            setLoading(true);
            const res = await api.get('/assets/categories/tree');
            setTreeData(res.data);
        } catch (err) {
            console.error('Failed to load categories tree:', err);
        } finally {
            setLoading(false);
        }
    };

    // Auto-expand parents whose sub-categories match the active search query
    useEffect(() => {
        if (!searchQuery.trim() || !treeData?.categories) return;
        const q = searchQuery.toLowerCase();
        const matchingParents = new Set(expandedCategories);
        treeData.categories.forEach(cat => {
            const hasMatchingSub = (cat.subCategories || []).some(
                sub => sub.name.toLowerCase().includes(q) || (sub.code && sub.code.toLowerCase().includes(q))
            );
            if (hasMatchingSub) {
                matchingParents.add(cat.id);
            }
        });
        setExpandedCategories(matchingParents);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchQuery]);

    const toggleExpand = (catId) => {
        setExpandedCategories(prev => {
            const next = new Set(prev);
            if (next.has(catId)) next.delete(catId);
            else next.add(catId);
            return next;
        });
    };

    const expandAll = () => {
        if (!treeData?.categories) return;
        setExpandedCategories(new Set(treeData.categories.map(c => c.id)));
    };

    const collapseAll = () => {
        setExpandedCategories(new Set());
    };

    // Row selection
    const handleSelectRow = (id) => {
        setSelectedRows(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const handleSelectAll = (e) => {
        if (e.target.checked && treeData?.categories) {
            const allIds = new Set();
            treeData.categories.forEach(c => {
                allIds.add(c.id);
                (c.subCategories || []).forEach(sub => allIds.add(sub.id));
            });
            setSelectedRows(allIds);
        } else {
            setSelectedRows(new Set());
        }
    };

    // Toggle Category Status (Active/Inactive)
    const handleToggleStatus = async (category, e) => {
        e.stopPropagation();
        const newStatus = !category.active;
        const confirmMsg = newStatus
            ? `Activate category "${category.name}"? It will become available for new assets.`
            : `Deactivate category "${category.name}"? Hidden from Add Asset form. Existing assets stay visible and keep working.`;

        if (!window.confirm(confirmMsg)) return;

        try {
            await api.put(`/assets/categories/${category.id}`, {
                ...category,
                active: newStatus
            });
            await loadCategoriesTree();
        } catch (err) {
            alert('Failed to update category status: ' + (err.response?.data?.message || err.message));
        }
    };

    // Inline Add Subcategory
    const handleInlineAddSub = async (parentCat, e) => {
        if (e.key === 'Enter') {
            const name = (inlineSubNames[parentCat.id] || '').trim();
            if (!name) return;

            try {
                const subCode = (parentCat.code ? parentCat.code.substring(0, 2) : 'SB') + '-' + name.substring(0, 3).toUpperCase();
                await api.post('/assets/categories', {
                    name,
                    code: subCode,
                    parentCategory: { id: parentCat.id },
                    active: true
                });
                setInlineSubNames(prev => ({ ...prev, [parentCat.id]: '' }));
                await loadCategoriesTree();
            } catch (err) {
                alert('Failed to add sub-category: ' + (err.response?.data?.message || err.message));
            }
        }
    };

    // Delete handling with validation & 10s undo
    const handleDeleteCategory = async (category) => {
        if (category.totalAssets > 0) {
            alert(`Cannot delete "${category.name}". Has ${category.totalAssets} asset(s). Move them first.`);
            return;
        }

        if (!window.confirm(`Are you sure you want to delete empty category "${category.name}"?`)) return;

        try {
            await api.delete(`/assets/categories/${category.id}?userId=admin`);
            await loadCategoriesTree();
        } catch (err) {
            alert('Failed to delete category: ' + (err.response?.data?.message || err.message));
        }
    };

    // Export CSV helper
    const handleExportCsv = (onlySelected = false) => {
        if (!treeData?.categories) return;
        const rows = [['Name', 'Code', 'Parent Category', 'Status', 'Total Assets', 'Available', 'Needs Attention']];
        const appendRow = (item, parentName = '') => {
            if (onlySelected && !selectedRows.has(item.id)) return;
            rows.push([
                `"${(item.name || '').replace(/"/g, '""')}"`,
                item.code || '',
                `"${parentName.replace(/"/g, '""')}"`,
                item.active ? 'Active' : 'Inactive',
                item.totalAssets || 0,
                item.availableAssets || 0,
                `"${(item.attentionReason || '').replace(/"/g, '""')}"`
            ]);
        };
        treeData.categories.forEach(cat => {
            appendRow(cat, '');
            (cat.subCategories || []).forEach(sub => appendRow(sub, cat.name));
        });
        const csv = rows.map(r => r.join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', onlySelected ? 'categories_selected.csv' : 'categories_taxonomy.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    // Bulk Activate / Deactivate
    const handleBulkStatusChange = async (newActive) => {
        if (!treeData?.categories || selectedRows.size === 0) return;
        const allItems = [];
        treeData.categories.forEach(c => {
            if (selectedRows.has(c.id)) allItems.push(c);
            (c.subCategories || []).forEach(s => { if (selectedRows.has(s.id)) allItems.push(s); });
        });
        try {
            await Promise.all(allItems.map(item =>
                api.put(`/assets/categories/${item.id}`, {
                    ...item,
                    parentCategory: item.parentId ? { id: item.parentId } : null,
                    active: newActive
                })
            ));
            setSelectedRows(new Set());
            await loadCategoriesTree();
        } catch (err) {
            alert('Bulk status update failed: ' + (err.response?.data?.message || err.message));
        }
    };

    // Duplicate category (copies structure without assets)
    const handleDuplicateCategory = async (cat) => {
        try {
            const copyName = `${cat.name} Copy`;
            const copyCode = `${cat.code || 'CAT'}2`;
            const created = await api.post('/assets/categories', {
                name: copyName,
                code: copyCode,
                active: cat.active,
                depreciationMethod: cat.depreciationMethod,
                usefulLifeMonths: cat.usefulLifeMonths,
                salvageValue: cat.salvageValue,
                parentCategory: cat.parentId ? { id: cat.parentId } : null
            });
            if (cat.subCategories && cat.subCategories.length > 0 && created.data?.id) {
                await Promise.all(cat.subCategories.map(sub =>
                    api.post('/assets/categories', {
                        name: `${sub.name} Copy`,
                        code: `${sub.code || 'SUB'}2`,
                        active: sub.active,
                        parentCategory: { id: created.data.id }
                    })
                ));
            }
            await loadCategoriesTree();
        } catch (err) {
            alert('Failed to duplicate category: ' + (err.response?.data?.message || err.message));
        }
    };

    // Save Drawer (Create or Edit)
    const handleSaveCategory = async (catData) => {
        try {
            const payload = {
                ...catData,
                parentCategory: catData.parentId ? { id: catData.parentId } : null
            };
            if (catData.id) {
                await api.put(`/assets/categories/${catData.id}`, payload);
            } else {
                await api.post('/assets/categories', payload);
            }
            setIsDrawerOpen(false);
            setEditingCategory(null);
            await loadCategoriesTree();
        } catch (err) {
            alert('Save failed: ' + (err.response?.data?.message || err.message));
        }
    };

    // Filtering & Sorting
    let displayedCategories = (treeData?.categories || []).filter(cat => {
        // Status filter
        if (statusFilter === 'ACTIVE' && !cat.active) return false;
        if (statusFilter === 'INACTIVE' && cat.active) return false;
        if (statusFilter === 'NO_ASSETS' && cat.totalAssets > 0) return false;

        // Search query
        if (searchQuery) {
            const q = searchQuery.toLowerCase();
            const parentMatch = cat.name.toLowerCase().includes(q) || (cat.code && cat.code.toLowerCase().includes(q));
            const childMatch = (cat.subCategories || []).some(sub => sub.name.toLowerCase().includes(q) || (sub.code && sub.code.toLowerCase().includes(q)));
            return parentMatch || childMatch;
        }
        return true;
    });

    if (sortBy === 'NAME') {
        displayedCategories.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortBy === 'MOST_ASSETS') {
        displayedCategories.sort((a, b) => b.totalAssets - a.totalAssets);
    }

    return (
        <div className="catv2-container">
            {/* Breadcrumb */}
            <div className="catv2-breadcrumb">
                <span>Asset Register</span>
                <span>/</span>
                <span className="catv2-breadcrumb-current">Categories</span>
            </div>

            {/* Page Header */}
            <div className="catv2-header">
                <div>
                    <h1 className="catv2-title">Categories</h1>
                    <p className="catv2-subtitle">
                        {treeData ? `${treeData.totalCategories} categories · ${treeData.totalSubCategories} sub-categories · ${treeData.totalAssets} assets` : 'Loading inventory taxonomy...'}
                    </p>
                </div>
                <div className="catv2-header-actions">
                    <button className="catv2-btn-primary" onClick={() => { setEditingCategory(null); setIsDrawerOpen(true); }}>
                        Add Category
                    </button>
                </div>
            </div>

            {/* KPI Summary Cards */}
            <div className="catv2-kpi-grid">
                <div className="catv2-kpi-card" onClick={() => setStatusFilter('ALL')}>
                    <div className="catv2-kpi-label">Total categories</div>
                    <div className="catv2-kpi-value">{treeData?.totalCategories || 0}</div>
                    <div className="catv2-kpi-subtext">Taxonomy roots in register</div>
                </div>

                <div className={`catv2-kpi-card ${statusFilter === 'ACTIVE' ? 'active' : ''}`} onClick={() => setStatusFilter('ACTIVE')}>
                    <div className="catv2-kpi-label">Active</div>
                    <div className="catv2-kpi-value">{treeData?.activeCategories || 0}</div>
                    <div className="catv2-kpi-subtext">Enabled for asset registration</div>
                </div>

                <div className={`catv2-kpi-card ${statusFilter === 'NO_ASSETS' ? 'active' : ''}`} onClick={() => setStatusFilter('NO_ASSETS')}>
                    <div className="catv2-kpi-label">With no assets</div>
                    <div className="catv2-kpi-value">{treeData?.withNoAssets || 0}</div>
                    <div className="catv2-kpi-subtext">Empty category shells</div>
                </div>

                <div className={`catv2-kpi-card ${statusFilter === 'INACTIVE' ? 'active' : ''}`} onClick={() => setStatusFilter('INACTIVE')}>
                    <div className="catv2-kpi-label">Inactive categories</div>
                    <div className="catv2-kpi-value">{Math.max(0, (treeData?.totalCategories || 0) - (treeData?.activeCategories || 0))}</div>
                    <div className="catv2-kpi-subtext">Disabled for new registration</div>
                </div>
            </div>

            {/* Unified Main Card (Toolbar + Bulk Bar + Table + Footer) */}
            <div className="catv2-main-card">
                {/* Toolbar */}
                <div className="catv2-toolbar">
                    <div className="catv2-toolbar-left">
                        <div className="catv2-search-box">
                            <FiSearch className="catv2-search-icon" />
                            <input
                                type="text"
                                className="catv2-search-input"
                                placeholder="Search categories & sub-categories..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="catv2-toolbar-right">
                        <select className="catv2-sort-select" value={sortBy} onChange={e => setSortBy(e.target.value)}>
                            <option value="MANUAL">Manual order</option>
                            <option value="NAME">Sort by Name</option>
                            <option value="MOST_ASSETS">Most assets</option>
                        </select>

                        <button
                            className="catv2-btn-secondary"
                            onClick={expandedCategories.size > 0 ? collapseAll : expandAll}
                            style={{ height: '32px', padding: '0 12px', fontSize: '12.5px' }}
                        >
                            {expandedCategories.size > 0 ? 'Collapse all' : 'Expand all'}
                        </button>
                    </div>
                </div>

                {/* Bulk Selection Bar */}
                {/* Table */}
                <div className="catv2-table-wrapper">
                    <table className="catv2-table">
                        <thead>
                            <tr>
                                <th style={{ width: '46%' }}>Category</th>
                                <th style={{ width: '13%' }}>Assets</th>
                                <th style={{ width: '13%' }}>Available</th>
                                <th style={{ width: '13%' }}>Assigned</th>
                                <th style={{ width: '10%' }}>Status</th>
                                <th style={{ width: 64, textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {displayedCategories.map(cat => {
                                const isExpanded = expandedCategories.has(cat.id);
                                const hasChildren = (cat.subCategories || []).length > 0;

                                return (
                                    <React.Fragment key={cat.id}>
                                        {/* Parent Category Row */}
                                        <tr className="catv2-row">
                                            <td>
                                                <div className="catv2-name-cell">
                                                    {hasChildren ? (
                                                        <button className="catv2-chevron-btn" onClick={() => toggleExpand(cat.id)}>
                                                            {isExpanded ? <FiChevronDown /> : <FiChevronRight />}
                                                        </button>
                                                    ) : <span style={{ width: 18 }} />}

                                                    <div className="catv2-name-block">
                                                        <div className="catv2-name-title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                            <span>{cat.name}</span>
                                                            {cat.source !== 'template' && (
                                                                <span style={{
                                                                    fontSize: '10px',
                                                                    fontWeight: 600,
                                                                    padding: '1px 6px',
                                                                    borderRadius: '4px',
                                                                    background: '#f8fafc',
                                                                    color: '#64748b',
                                                                    border: '1px solid #e2e8f0'
                                                                }}>
                                                                    Custom
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="catv2-name-meta">
                                                            {cat.code || 'CAT'} · {cat.subCategories?.length || 0} {(cat.subCategories?.length || 0) === 1 ? 'sub-category' : 'sub-categories'}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td>
                                                <span
                                                    className="catv2-count-link"
                                                    onClick={() => navigate(`/assets?category=${encodeURIComponent(cat.name)}`)}
                                                >
                                                    {cat.totalAssets}
                                                </span>
                                            </td>
                                            <td>
                                                <span
                                                    className="catv2-count-link"
                                                    onClick={() => navigate(`/assets?category=${encodeURIComponent(cat.name)}&status=IN_STOCK`)}
                                                >
                                                    {cat.availableAssets}
                                                </span>
                                            </td>
                                            <td>
                                                <span
                                                    className="catv2-count-link"
                                                    onClick={() => navigate(`/assets?category=${encodeURIComponent(cat.name)}&status=ALLOCATED`)}
                                                >
                                                    {cat.assignedAssets ?? Math.max(0, (cat.totalAssets || 0) - (cat.availableAssets || 0))}
                                                </span>
                                            </td>
                                            <td>
                                                <label className="catv2-switch">
                                                    <input
                                                        type="checkbox"
                                                        checked={cat.active}
                                                        onChange={(e) => handleToggleStatus(cat, e)}
                                                    />
                                                    <span className="catv2-slider"></span>
                                                </label>
                                            </td>
                                            <td className="catv2-actions-cell">
                                                <button
                                                    className="catv2-dots-btn"
                                                    onClick={(e) => openActionMenu(e, cat.id)}
                                                >
                                                    <FiMoreVertical />
                                                </button>

                                                {menuOpenId === cat.id && menuPos && ReactDOM.createPortal(
                                                    <div
                                                        className="catv2-menu-dropdown"
                                                        onClick={(e) => e.stopPropagation()}
                                                        style={{
                                                            position: 'fixed',
                                                            right: menuPos.right,
                                                            top: menuPos.top,
                                                            bottom: menuPos.bottom,
                                                            zIndex: 9999
                                                        }}
                                                    >
                                                        <button className="catv2-menu-item" onClick={() => { setEditingCategory(cat); setIsDrawerOpen(true); setMenuOpenId(null); }}>
                                                            Edit category
                                                        </button>
                                                        <button className="catv2-menu-item" onClick={() => { toggleExpand(cat.id); setMenuOpenId(null); }}>
                                                            + Add sub-category
                                                        </button>
                                                        <button className="catv2-menu-item" onClick={() => { handleDuplicateCategory(cat); setMenuOpenId(null); }}>
                                                            Duplicate
                                                        </button>
                                                        <button className="catv2-menu-item" onClick={() => { alert('Move or merge dialog initiated'); setMenuOpenId(null); }}>
                                                            Move or merge into…
                                                        </button>
                                                        <button className="catv2-menu-item danger" onClick={() => { handleDeleteCategory(cat); setMenuOpenId(null); }}>
                                                            Delete
                                                        </button>
                                                    </div>,
                                                    document.body
                                                )}
                                            </td>
                                        </tr>

                                        {/* Expanded Sub-categories */}
                                        {isExpanded && (cat.subCategories || []).map(sub => (
                                            <tr key={sub.id} className="catv2-row-sub">
                                                <td>
                                                    <div className="catv2-name-cell" style={{ paddingLeft: 28 }}>
                                                        <div className="catv2-name-block">
                                                            <div className="catv2-name-title" style={{ fontSize: 13, fontWeight: 500, display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                                <span>{sub.name}</span>
                                                                {sub.source !== 'template' && (
                                                                    <span style={{
                                                                        fontSize: '10px',
                                                                        fontWeight: 600,
                                                                        padding: '1px 5px',
                                                                        borderRadius: '4px',
                                                                        background: '#f8fafc',
                                                                        color: '#64748b',
                                                                        border: '1px solid #e2e8f0'
                                                                    }}>
                                                                        Custom
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="catv2-name-meta">
                                                                {sub.code || 'SUB'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>
                                                    <span
                                                        className="catv2-count-link"
                                                        onClick={() => navigate(`/assets?subCategory=${encodeURIComponent(sub.name)}`)}
                                                    >
                                                        {sub.totalAssets}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span
                                                        className="catv2-count-link"
                                                        onClick={() => navigate(`/assets?subCategory=${encodeURIComponent(sub.name)}&status=IN_STOCK`)}
                                                    >
                                                        {sub.availableAssets}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span
                                                        className="catv2-count-link"
                                                        onClick={() => navigate(`/assets?subCategory=${encodeURIComponent(sub.name)}&status=ALLOCATED`)}
                                                    >
                                                        {sub.assignedAssets ?? Math.max(0, (sub.totalAssets || 0) - (sub.availableAssets || 0))}
                                                    </span>
                                                </td>
                                                <td>
                                                    <label className="catv2-switch">
                                                        <input
                                                            type="checkbox"
                                                            checked={sub.active}
                                                            onChange={(e) => handleToggleStatus(sub, e)}
                                                        />
                                                        <span className="catv2-slider"></span>
                                                    </label>
                                                </td>
                                                <td className="catv2-actions-cell">
                                                    <button
                                                        className="catv2-dots-btn"
                                                        onClick={(e) => openActionMenu(e, sub.id)}
                                                    >
                                                        <FiMoreVertical />
                                                    </button>

                                                    {menuOpenId === sub.id && menuPos && ReactDOM.createPortal(
                                                        <div
                                                            className="catv2-menu-dropdown"
                                                            onClick={(e) => e.stopPropagation()}
                                                            style={{
                                                                position: 'fixed',
                                                                right: menuPos.right,
                                                                top: menuPos.top,
                                                                bottom: menuPos.bottom,
                                                                zIndex: 9999
                                                            }}
                                                        >
                                                            <button className="catv2-menu-item" onClick={() => { setEditingCategory(sub); setIsDrawerOpen(true); setMenuOpenId(null); }}>
                                                                Edit sub-category
                                                            </button>
                                                            <button className="catv2-menu-item danger" onClick={() => { handleDeleteCategory(sub); setMenuOpenId(null); }}>
                                                                Delete
                                                            </button>
                                                        </div>,
                                                        document.body
                                                    )}
                                                </td>
                                            </tr>
                                        ))}

                                        {/* Inline Add Sub-category Input */}
                                        {isExpanded && (
                                            <tr className="catv2-inline-add-row">
                                                <td colSpan={7}>
                                                    <input
                                                        type="text"
                                                        className="catv2-inline-add-input"
                                                        placeholder="+ Add sub-category, press Enter"
                                                        value={inlineSubNames[cat.id] || ''}
                                                        onChange={e => setInlineSubNames({ ...inlineSubNames, [cat.id]: e.target.value })}
                                                        onKeyDown={e => handleInlineAddSub(cat, e)}
                                                    />
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Footer */}
                <div className="catv2-footer">
                    <span>Showing {displayedCategories.length} of {treeData?.totalCategories || 0} categories</span>
                </div>
            </div>

            {/* Edit/Add Drawer */}
            <CategoryDrawer
                isOpen={isDrawerOpen}
                editingCategory={editingCategory}
                onClose={() => { setIsDrawerOpen(false); setEditingCategory(null); }}
                onSave={handleSaveCategory}
            />
        </div>
    );
};

export default CategoriesV2Page;
