import { showToast } from '../../utils/toastHelper';
import React, { useState, useEffect, useCallback } from 'react';
import api from "../../api";
import { formatDateOnly } from '../../utils/DateUtils';
import { useVendors } from '../../hooks/useVendors';

const formatINR = (value) => {
    if (value === null || value === undefined || value === '') return '-';
    return `₹${Number(value).toLocaleString('en-IN')}`;
};

const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d)) return dateStr;
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}-${mm}-${d.getFullYear()}`;
};

const AssetMaintenanceTab = ({ onAssetChange }) => {
    const [records, setRecords] = useState([]);
    const [assets, setAssets] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [searchTerm, setSearchTerm] = useState('');
    
    const { vendors } = useVendors();

    const token = sessionStorage.getItem("token");
    const employeeId = sessionStorage.getItem("employeeId");

    const emptyForm = {
        assetId: '',
        type: 'CORRECTIVE',
        status: 'SCHEDULED',
        description: '',
        scheduledDate: '',
        completedDate: '',
        cost: '',
        vendor: '',
        performedBy: '',
        notes: ''
    };
    const [form, setForm] = useState(emptyForm);

    const fetchRecords = useCallback(async () => {
        if (!token) return;
        setLoading(true);
        try {
            const res = await api.get('/assets/maintenance', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setRecords(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error("Error fetching maintenance records:", err);
        } finally {
            setLoading(false);
        }
    }, [token]);

    const fetchAssets = useCallback(async () => {
        if (!token) return;
        try {
            const res = await api.get('/assets', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setAssets(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error("Error fetching assets:", err);
        }
    }, [token]);

    useEffect(() => {
        fetchRecords();
        fetchAssets();
    }, [fetchRecords, fetchAssets]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.assetId || !form.type || !form.scheduledDate) {
            showToast('Please fill in required fields: Asset, Type, and Scheduled Date.', 'error');
            return;
        }
        try {
            const payload = { ...form };
            if (payload.cost === '') delete payload.cost;

            if (editingId) {
                await api.put(`/assets/maintenance/${editingId}?userId=${employeeId}`, payload, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            } else {
                await api.post(`/assets/maintenance?userId=${employeeId}`, payload, {
                    headers: { Authorization: `Bearer ${token}` }
                });
            }
            setShowModal(false);
            setForm(emptyForm);
            setEditingId(null);
            fetchRecords();
            if (onAssetChange) onAssetChange();
        } catch (err) {
            const errorMsg = err.response?.data?.message || err.response?.data || 'Error saving maintenance record';
            showToast(typeof errorMsg === 'string' ? errorMsg : 'Error saving maintenance record', 'error');
        }
    };

    const handleEdit = (record) => {
        setForm({
            assetId: record.asset?.id || '',
            type: record.type || 'CORRECTIVE',
            status: record.status || 'SCHEDULED',
            description: record.description || '',
            scheduledDate: record.scheduledDate || '',
            completedDate: record.completedDate || '',
            cost: record.cost || '',
            vendor: record.vendor || '',
            performedBy: record.performedBy || '',
            notes: record.notes || ''
        });
        setEditingId(record.id);
        setShowModal(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this maintenance record?')) return;
        try {
            await api.delete(`/assets/maintenance/${id}?userId=${employeeId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchRecords();
            if (onAssetChange) onAssetChange();
        } catch (err) {
            const errorMsg = err.response?.data?.message || err.response?.data || 'Error deleting record';
            showToast(typeof errorMsg === 'string' ? errorMsg : 'Error deleting record', 'error');
        }
    };

    const handleMarkComplete = async (record) => {
        try {
            const payload = {
                assetId: record.asset?.id,
                type: record.type,
                status: 'COMPLETED',
                description: record.description,
                scheduledDate: record.scheduledDate,
                completedDate: formatDateOnly(new Date()),
                cost: record.cost,
                vendor: record.vendor,
                performedBy: record.performedBy,
                notes: record.notes
            };
            await api.put(`/assets/maintenance/${record.id}?userId=${employeeId}`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            fetchRecords();
            if (onAssetChange) onAssetChange();
        } catch (err) {
            showToast(err.response?.data || 'Error updating record', 'error');
        }
    };

    // Filter records
    const filtered = records.map(r => {
        // Map the asset details if missing
        if (!r.asset && r.assetId && assets.length > 0) {
            return { ...r, asset: assets.find(a => a.id === r.assetId) };
        }
        return r;
    }).filter(r => {
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        if (searchTerm) {
            const s = searchTerm.toLowerCase();
            // Map type to its human-readable label for search
            const typeLabel = (r.type || '').replace('_', ' ').toLowerCase();
            return (r.maintenanceId || '').toLowerCase().includes(s) ||
                   (r.asset?.assetTag || '').toLowerCase().includes(s) ||
                   (r.vendor || '').toLowerCase().includes(s) ||
                   (r.description || '').toLowerCase().includes(s) ||
                   (r.type || '').toLowerCase().includes(s) ||
                   typeLabel.includes(s);
        }
        return true;
    });

    const getStatusClass = (status) => {
        if (!status) return '';
        return `mnt-status-${status.toLowerCase()}`;
    };

    const getTypeLabel = (type) => {
        switch (type) {
            case 'PREVENTIVE': return '🔧 Preventive';
            case 'CORRECTIVE': return '🛠️ Corrective';
            case 'AMC': return '📋 AMC';
            default: return type;
        }
    };

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const recordsPerPage = 10;

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, statusFilter]);

    return (
        <div className="asset-maintenance-tab" style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
            <style>{`
                .pagination-btn {
                    padding: 3px 9px;
                    border: 1px solid #e2e8f0;
                    background: #fff;
                    border-radius: 4px;
                    font-size: 0.78rem;
                    color: #475569;
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    height: 26px;
                }
                .pagination-btn:hover:not(:disabled) {
                    background: #f1f5f9;
                    border-color: #cbd5e1;
                }
                .pagination-btn:disabled {
                    background: #f8fafc;
                    color: #cbd5e1;
                    cursor: not-allowed;
                }
            `}</style>

            {/* Header: Single Row */}
            <div className="section-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '8px', width: '100%', flexShrink: 0 }}>
                {/* Left: Search Box */}
                <div style={{ position: 'relative', width: '320px', minWidth: '220px', height: '32px', display: 'flex', alignItems: 'center', boxSizing: 'border-box' }}>
                    <i className="bi bi-search" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontSize: '0.74rem', pointerEvents: 'none' }} />
                    <input
                        type="text"
                        placeholder="Search maintenance records..."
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
                        />
                    )}
                </div>

                {/* Right: Filter Pills + Schedule Maintenance Button */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {/* Status Filter Pills */}
                    <div style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        background: '#f1f5f9',
                        padding: '3px',
                        borderRadius: '6px',
                        gap: '3px',
                        border: '1.5px solid #e2e8f0',
                        height: '32px',
                        boxSizing: 'border-box'
                    }}>
                        {[
                            { key: 'ALL', label: 'All' },
                            { key: 'SCHEDULED', label: 'Scheduled' },
                            { key: 'IN_PROGRESS', label: 'In Progress' },
                            { key: 'COMPLETED', label: 'Completed' }
                        ].map(f => (
                            <button
                                key={f.key}
                                onClick={() => setStatusFilter(f.key)}
                                style={{
                                    padding: '0 12px',
                                    height: '24px',
                                    border: 'none',
                                    background: statusFilter === f.key ? '#fff' : 'transparent',
                                    borderRadius: '4px',
                                    fontSize: '0.76rem',
                                    fontWeight: 600,
                                    color: statusFilter === f.key ? '#0f172a' : '#64748b',
                                    cursor: 'pointer',
                                    boxShadow: statusFilter === f.key ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                                    transition: 'all 0.15s ease',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    lineHeight: 1,
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                {f.label}
                            </button>
                        ))}
                    </div>

                    {/* Schedule Maintenance Button */}
                    <button
                        className="ealm-btn ealm-btn-primary"
                        onClick={() => { setForm(emptyForm); setEditingId(null); setShowModal(true); }}
                        style={{
                            height: '32px',
                            boxSizing: 'border-box',
                            padding: '0 12px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            borderRadius: '6px',
                            border: '1.5px solid transparent !important',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                            flexShrink: 0,
                            whiteSpace: 'nowrap',
                            lineHeight: 1
                        }}
                    >
                        <i className="bi bi-plus-lg" style={{ fontSize: '0.78rem' }} /> Schedule Maintenance
                    </button>
                </div>
            </div>

            {/* Table */}
            <div className="asset-table-container" style={{ background: 'white', borderRadius: '8px', border: '1px solid #e2e8f0', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto', overflowY: 'auto', flex: 1, minHeight: 0, position: 'relative' }}>
                    <table className="enterprise-table" style={{ width: '100%', minWidth: '100%' }}>
                        <thead>
                            <tr>
                                <th style={{ whiteSpace: 'nowrap', padding: '6px 8px', fontWeight: '600', fontSize: '0.76rem', color: '#475569', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', width: '50px', textAlign: 'center' }}>SI No</th>
                                <th style={{ whiteSpace: 'nowrap', padding: '6px 8px', fontWeight: '600', fontSize: '0.76rem', color: '#475569', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>ID</th>
                                <th style={{ whiteSpace: 'nowrap', padding: '6px 8px', fontWeight: '600', fontSize: '0.76rem', color: '#475569', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Asset</th>
                                <th style={{ whiteSpace: 'nowrap', padding: '6px 8px', fontWeight: '600', fontSize: '0.76rem', color: '#475569', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Type</th>
                                <th style={{ whiteSpace: 'nowrap', padding: '6px 8px', fontWeight: '600', fontSize: '0.76rem', color: '#475569', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Status</th>
                                <th style={{ whiteSpace: 'nowrap', padding: '6px 8px', fontWeight: '600', fontSize: '0.76rem', color: '#475569', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Scheduled</th>
                                <th style={{ whiteSpace: 'nowrap', padding: '6px 8px', fontWeight: '600', fontSize: '0.76rem', color: '#475569', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Vendor</th>
                                <th style={{ whiteSpace: 'nowrap', padding: '6px 8px', fontWeight: '600', fontSize: '0.76rem', color: '#475569', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Cost</th>
                                <th style={{ whiteSpace: 'nowrap', padding: '6px 8px', fontWeight: '600', fontSize: '0.76rem', color: '#475569', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'center', width: '80px' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="9" style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8' }}>
                                        Loading maintenance records...
                                    </td>
                                </tr>
                            ) : filtered.length > 0 ? (
                                (() => {
                                    const indexOfLast = currentPage * recordsPerPage;
                                    const indexOfFirst = indexOfLast - recordsPerPage;
                                    const currentRecords = filtered.slice(indexOfFirst, indexOfLast);

                                    return currentRecords.map((record, index) => (
                                        <tr key={record.id}>
                                            <td style={{ padding: '4px 8px', fontSize: '12px', color: '#64748b', textAlign: 'center', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                {indexOfFirst + index + 1}
                                            </td>
                                            <td style={{ padding: '4px 8px', fontSize: '12px', fontWeight: 600, color: 'var(--color-cta)', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                {record.maintenanceId}
                                            </td>
                                            <td style={{ padding: '4px 8px', fontSize: '12px', verticalAlign: 'middle' }}>
                                                <div style={{ fontWeight: 600, color: '#1e293b' }}>
                                                    {record.asset?.dynamicValues?.['Brand'] || ''} {record.asset?.dynamicValues?.['Model'] || record.asset?.subCategory?.name || record.asset?.dynamicValues?.['Sub-category'] || record.asset?.category?.name || record.asset?.dynamicValues?.['Category'] || 'Unknown Asset'} 
                                                </div>
                                                <div style={{ fontSize: '11px', color: '#64748b' }}>
                                                    SN: {record.asset?.serialNumber || record.asset?.dynamicValues?.['Serial Number'] || 'N/A'}
                                                </div>
                                            </td>
                                            <td style={{ padding: '4px 8px', fontSize: '12px', color: '#334155', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                {getTypeLabel(record.type)}
                                            </td>
                                            <td style={{ padding: '4px 8px', verticalAlign: 'middle' }}>
                                                <span className={`mnt-status-badge ${getStatusClass(record.status)}`} style={{ padding: '2px 8px', borderRadius: 4, fontSize: '11px', lineHeight: '1.25' }}>
                                                    {record.status === 'IN_PROGRESS' ? 'In Progress' : (record.status || '-').charAt(0) + (record.status || '-').slice(1).toLowerCase()}
                                                </span>
                                            </td>
                                            <td style={{ padding: '4px 8px', fontSize: '12px', color: '#334155', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                {formatDate(record.scheduledDate)}
                                            </td>
                                            <td style={{ padding: '4px 8px', fontSize: '12px', color: '#334155', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                {record.vendor || '-'}
                                            </td>
                                            <td style={{ padding: '4px 8px', fontSize: '12px', color: '#334155', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                {record.cost ? formatINR(record.cost) : '-'}
                                            </td>
                                            <td style={{ padding: '4px 8px', textAlign: 'center', verticalAlign: 'middle' }}>
                                                <div style={{ display: 'inline-flex', gap: '4px', alignItems: 'center', justifyContent: 'center' }}>
                                                    {record.status !== 'COMPLETED' && record.status !== 'CANCELLED' && (
                                                        <button
                                                            className="icon-btn-add-sub"
                                                            title="Mark Complete"
                                                            onClick={() => handleMarkComplete(record)}
                                                            style={{ fontSize: '0.75rem', padding: '4px 6px', border: 'none', borderRadius: 4, cursor: 'pointer' }}
                                                        >
                                                            <i className="bi bi-check-lg" />
                                                        </button>
                                                    )}
                                                    <button
                                                        className="icon-btn-edit"
                                                        title="Edit"
                                                        onClick={() => handleEdit(record)}
                                                        style={{ fontSize: '0.75rem', padding: '4px 6px', border: 'none', borderRadius: 4, cursor: 'pointer' }}
                                                    >
                                                        <i className="bi bi-pencil" />
                                                    </button>
                                                    <button
                                                        className="icon-btn-delete"
                                                        title="Delete"
                                                        onClick={() => handleDelete(record.id)}
                                                        style={{ fontSize: '0.75rem', padding: '4px 6px', border: 'none', borderRadius: 4, cursor: 'pointer' }}
                                                    >
                                                        <i className="bi bi-trash" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ));
                                })()
                            ) : (
                                <tr>
                                    <td colSpan="9">
                                        <div className="ealm-empty-state" style={{ padding: '40px 20px' }}>
                                            <i className="bi bi-tools" style={{ fontSize: '2.5rem' }} />
                                            <h4 style={{ fontSize: '1rem', marginTop: '8px' }}>No Maintenance Records</h4>
                                            <p style={{ fontSize: '0.8rem' }}>Schedule preventive maintenance or log repairs to track them here.</p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Controls */}
                {filtered.length > 0 && (() => {
                    const totalPages = Math.ceil(filtered.length / recordsPerPage);
                    const indexOfLast = currentPage * recordsPerPage;
                    const indexOfFirst = indexOfLast - recordsPerPage;

                    return (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 14px', borderTop: '1px solid #e2e8f0', background: '#fff', flexWrap: 'wrap', gap: '8px', flexShrink: 0 }}>
                            <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                                Showing {indexOfFirst + 1} to {Math.min(indexOfLast, filtered.length)} of {filtered.length} entries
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
                    );
                })()}
            </div>

            {/* Create/Edit Modal */}
            {showModal && (
                <div className="ealm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
                    <div className="ealm-modal">
                        <div className="ealm-modal-header">
                            <h3>{editingId ? 'Edit Maintenance Record' : 'Schedule Maintenance'}</h3>
                            <button className="ealm-modal-close" onClick={() => setShowModal(false)}>&times;</button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="ealm-modal-body">
                                <div className="ealm-form-grid">
                                    <div className="ealm-form-group">
                                        <label>Asset</label>
                                        <select name="assetId" value={form.assetId} onChange={handleChange} required>
                                            <option value="">Select Asset</option>
                                            {assets.filter(a => {
                                                const hasActiveMaintenance = records.some(r => 
                                                    (r.assetId === a.id || r.asset?.id === a.id) && 
                                                    (r.status === 'SCHEDULED' || r.status === 'IN_PROGRESS') && 
                                                    r.id !== editingId
                                                );
                                                return !hasActiveMaintenance;
                                            }).map(a => {
                                                const serialNumber = a.dynamicValues?.['Serial Number'] || a.dynamicValues?.['SerialNumber'] || a.serialNumber;
                                                return (
                                                    <option key={a.id} value={a.id}>
                                                        {a.dynamicValues?.['Category'] || 'Asset'} · tag {a.assetTag || a.assetId}{serialNumber ? ` · SN: ${serialNumber}` : ''}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label>Type</label>
                                        <select name="type" value={form.type} onChange={handleChange} required>
                                            <option value="PREVENTIVE">Preventive</option>
                                            <option value="CORRECTIVE">Corrective</option>
                                            <option value="AMC">AMC</option>
                                        </select>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label>Scheduled date</label>
                                        <input type="date" name="scheduledDate" value={form.scheduledDate} onChange={handleChange} required />
                                    </div>
                                    <div className="ealm-form-group">
                                        <label>Vendor <span style={{ color: '#ef4444' }}>*</span></label>
                                        <select name="vendor" value={form.vendor} onChange={handleChange} required>
                                            <option value="">Select vendor</option>
                                            {vendors && vendors.map(v => (
                                                <option key={v.id} value={v.vendorName}>{v.vendorName}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="ealm-form-group">
                                        <label>Estimated cost <span style={{ color: '#ef4444' }}>*</span></label>
                                        <input type="number" name="cost" value={form.cost} onChange={handleChange} placeholder="0" min="0" step="0.01" required />
                                    </div>
                                    <div className="ealm-form-group full-width" style={{ marginTop: '8px' }}>
                                        <span style={{ fontSize: '0.8rem', color: '#64748b' }}><span style={{ color: '#ef4444' }}>*</span> Required before this record can be marked complete.</span>
                                    </div>
                                </div>
                            </div>
                            <div className="ealm-modal-footer">
                                <button type="button" className="ealm-btn ealm-btn-outline" onClick={() => setShowModal(false)}>Cancel</button>
                                <button type="submit" className="ealm-btn ealm-btn-primary">
                                    {editingId ? 'Update Record' : 'Schedule Maintenance'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AssetMaintenanceTab;

