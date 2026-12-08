import React, { useState, useEffect, useCallback, useMemo } from 'react';
import api from '../../api';
import { showToast } from '../../utils/toastHelper';
import { formatDateOnly } from '../../utils/DateUtils';
import { useVendors } from '../../hooks/useVendors';
import './CategoriesV2/CategoriesV2.css';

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

const formatDateTime = (dateTimeStr) => {
    if (!dateTimeStr) return '-';
    const d = new Date(dateTimeStr);
    if (isNaN(d)) return dateTimeStr;
    return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
};

const PRIORITY_CONFIG = {
    CRITICAL: { label: 'Critical', bg: '#fee2e2', color: '#991b1b', border: '#fecaca', icon: 'bi-exclamation-octagon-fill' },
    HIGH: { label: 'High', bg: '#ffedd5', color: '#9a3412', border: '#fed7aa', icon: 'bi-arrow-up-circle-fill' },
    MEDIUM: { label: 'Medium', bg: '#fef3c7', color: '#92400e', border: '#fde68a', icon: 'bi-dash-circle-fill' },
    LOW: { label: 'Low', bg: '#e0f2fe', color: '#075985', border: '#bae6fd', icon: 'bi-arrow-down-circle-fill' }
};

const STATUS_CONFIG = {
    DRAFT: { label: 'Draft', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
    SUBMITTED: { label: 'Submitted', bg: '#e0e7ff', color: '#3730a3', border: '#c7d2fe' },
    UNDER_REVIEW: { label: 'Under Review', bg: '#ede9fe', color: '#5b21b6', border: '#ddd6fe' },
    APPROVED: { label: 'Approved', bg: '#dbeafe', color: '#1e40af', border: '#bfdbfe' },
    SCHEDULED: { label: 'Scheduled', bg: '#fef3c7', color: '#92400e', border: '#fde68a' },
    IN_PROGRESS: { label: 'In Progress', bg: '#e0f2fe', color: '#0369a1', border: '#bae6fd' },
    ON_HOLD: { label: 'On Hold', bg: '#f1f5f9', color: '#64748b', border: '#cbd5e1' },
    COMPLETED: { label: 'Completed', bg: '#dcfce7', color: '#166534', border: '#bbf7d0' },
    VERIFIED: { label: 'Verified', bg: '#ccfbf1', color: '#115e59', border: '#99f6e4' },
    CLOSED: { label: 'Closed', bg: '#f1f5f9', color: '#334155', border: '#cbd5e1' },
    REJECTED: { label: 'Rejected', bg: '#fee2e2', color: '#991b1b', border: '#fecaca' },
    CANCELLED: { label: 'Cancelled', bg: '#fee2e2', color: '#991b1b', border: '#fecaca' }
};

const AssetMaintenanceTab = ({ onAssetChange }) => {
    const [activeMainTab, setActiveMainTab] = useState('WORK_ORDERS'); // WORK_ORDERS or PLANS
    const [records, setRecords] = useState([]);
    const [plans, setPlans] = useState([]);
    const [kpis, setKpis] = useState({ openCount: 0, overdueCount: 0, inProgressCount: 0, completedCount: 0, totalCount: 0, totalCost: 0 });
    const [assets, setAssets] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [typeFilter, setTypeFilter] = useState('ALL');
    const [priorityFilter, setPriorityFilter] = useState('ALL');

    // Modals & Drawers
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showDetailDrawer, setShowDetailDrawer] = useState(false);
    const [selectedWorkOrder, setSelectedWorkOrder] = useState(null);
    const [drawerTab, setDrawerTab] = useState('OVERVIEW'); // OVERVIEW, CHECKLIST, PARTS, COMPLETION, AUDIT
    const [showPlanModal, setShowPlanModal] = useState(false);

    // Completion / Verification inline states
    const [completionForm, setCompletionForm] = useState({
        workPerformed: '',
        findingsRootCause: '',
        actualLaborHours: '',
        actualCost: '',
        completedDate: formatDateOnly(new Date()),
        assetConditionAfter: 'GOOD',
        technicianNotes: ''
    });

    const [verificationForm, setVerificationForm] = useState({
        passed: true,
        verificationNotes: '',
        verifiedBy: ''
    });

    const { vendors } = useVendors();
    const token = sessionStorage.getItem('token');
    const employeeId = sessionStorage.getItem('employeeId') || 'ADMIN';

    // Work Order Creation Form State
    const emptyWorkOrderForm = {
        assetId: '',
        title: '',
        description: '',
        type: 'CORRECTIVE',
        priority: 'MEDIUM',
        scheduledDate: formatDateOnly(new Date()),
        dueDate: formatDateOnly(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)),
        status: 'SCHEDULED',
        vendor: '',
        assignedTechnicianId: '',
        assignedTechnicianName: '',
        assignedTeam: '',
        estimatedCost: '',
        estimatedDurationHours: '2.0',
        notes: '',
        checklistItems: [],
        parts: []
    };
    const [woForm, setWoForm] = useState(emptyWorkOrderForm);

    // PM Plan Form State
    const emptyPlanForm = {
        assetId: '',
        title: '',
        description: '',
        maintenanceType: 'PREVENTIVE',
        priority: 'MEDIUM',
        frequency: 'MONTHLY',
        startDate: formatDateOnly(new Date()),
        nextDueDate: formatDateOnly(new Date()),
        endDate: '',
        vendor: '',
        assignedTechnicianName: '',
        assignedTeam: '',
        estimatedCost: '',
        estimatedDurationHours: '1.5',
        active: true
    };
    const [planForm, setPlanForm] = useState(emptyPlanForm);

    // Fetchers
    const fetchKPIs = useCallback(async () => {
        if (!token) return;
        try {
            const res = await api.get('/assets/maintenance/kpis', { headers: { Authorization: `Bearer ${token}` } });
            if (res.data) setKpis(res.data);
        } catch (err) {
            console.error('Error fetching KPIs:', err);
        }
    }, [token]);

    const fetchRecords = useCallback(async () => {
        if (!token) return;
        setLoading(true);
        try {
            const res = await api.get('/assets/maintenance', { headers: { Authorization: `Bearer ${token}` } });
            setRecords(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error('Error fetching maintenance records:', err);
        } finally {
            setLoading(false);
        }
    }, [token]);

    const fetchPlans = useCallback(async () => {
        if (!token) return;
        try {
            const res = await api.get('/assets/maintenance/plans', { headers: { Authorization: `Bearer ${token}` } });
            setPlans(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error('Error fetching maintenance plans:', err);
        }
    }, [token]);

    const fetchAssets = useCallback(async () => {
        if (!token) return;
        try {
            const res = await api.get('/assets', { headers: { Authorization: `Bearer ${token}` } });
            setAssets(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error('Error fetching assets:', err);
        }
    }, [token]);

    const fetchEmployees = useCallback(async () => {
        if (!token) return;
        try {
            const res = await api.get('/employees', { headers: { Authorization: `Bearer ${token}` } });
            setEmployees(Array.isArray(res.data) ? res.data : []);
        } catch (err) {
            console.error('Error fetching employees:', err);
        }
    }, [token]);

    const loadData = useCallback(() => {
        fetchKPIs();
        fetchRecords();
        fetchPlans();
        fetchAssets();
        fetchEmployees();
    }, [fetchKPIs, fetchRecords, fetchPlans, fetchAssets, fetchEmployees]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // Open Work Order Drawer and fetch full details
    const handleOpenDrawer = async (wo) => {
        try {
            const res = await api.get(`/assets/maintenance/${wo.id}`, { headers: { Authorization: `Bearer ${token}` } });
            setSelectedWorkOrder(res.data || wo);
        } catch {
            setSelectedWorkOrder(wo);
        }
        setDrawerTab('OVERVIEW');
        setShowDetailDrawer(true);
    };

    // Refresh selected WO
    const refreshSelectedWO = async (id) => {
        try {
            const res = await api.get(`/assets/maintenance/${id}`, { headers: { Authorization: `Bearer ${token}` } });
            setSelectedWorkOrder(res.data);
            fetchRecords();
            fetchKPIs();
        } catch (e) {
            console.error(e);
        }
    };

    // Transition Status Action
    const handleTransition = async (woId, targetStatus, comments = '') => {
        try {
            await api.post(`/assets/maintenance/${woId}/transition?userId=${employeeId}`, {
                targetStatus,
                comments: comments || `Transitioned to ${targetStatus}`,
                performedBy: employeeId
            }, { headers: { Authorization: `Bearer ${token}` } });
            showToast(`Work Order transitioned to ${targetStatus}`, 'success');
            await refreshSelectedWO(woId);
            if (onAssetChange) onAssetChange();
        } catch (err) {
            const msg = err.response?.data?.message || 'Error transitioning status';
            showToast(msg, 'error');
        }
    };

    // Submit Completion
    const handleCompleteWorkOrder = async (e) => {
        e.preventDefault();
        if (!selectedWorkOrder) return;
        try {
            await api.post(`/assets/maintenance/${selectedWorkOrder.id}/complete?userId=${employeeId}`, {
                ...completionForm,
                actualLaborHours: completionForm.actualLaborHours ? Number(completionForm.actualLaborHours) : 0,
                actualCost: completionForm.actualCost ? Number(completionForm.actualCost) : 0
            }, { headers: { Authorization: `Bearer ${token}` } });
            showToast('Work Order completed successfully!', 'success');
            await refreshSelectedWO(selectedWorkOrder.id);
            if (onAssetChange) onAssetChange();
        } catch (err) {
            const msg = err.response?.data?.message || 'Error completing work order';
            showToast(msg, 'error');
        }
    };

    // Submit Verification
    const handleVerifyWorkOrder = async (e) => {
        e.preventDefault();
        if (!selectedWorkOrder) return;
        try {
            await api.post(`/assets/maintenance/${selectedWorkOrder.id}/verify?userId=${employeeId}`, {
                ...verificationForm,
                verifiedBy: verificationForm.verifiedBy || employeeId
            }, { headers: { Authorization: `Bearer ${token}` } });
            showToast(verificationForm.passed ? 'Work Order verified and accepted!' : 'Work Order rejected, sent back to In Progress', 'info');
            await refreshSelectedWO(selectedWorkOrder.id);
            if (onAssetChange) onAssetChange();
        } catch (err) {
            const msg = err.response?.data?.message || 'Error verifying work order';
            showToast(msg, 'error');
        }
    };

    // Toggle Checklist Item in Drawer
    const handleToggleChecklist = async (itemId, currentCompleted) => {
        if (!selectedWorkOrder) return;
        try {
            await api.put(`/assets/maintenance/${selectedWorkOrder.id}/checklist/${itemId}?completed=${!currentCompleted}&userId=${employeeId}`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            await refreshSelectedWO(selectedWorkOrder.id);
        } catch (err) {
            showToast('Error updating checklist item', 'error');
        }
    };

    // Delete Work Order
    const handleDeleteWorkOrder = async (id, e) => {
        if (e) e.stopPropagation();
        if (!window.confirm('Are you sure you want to delete this maintenance record?')) return;
        try {
            await api.delete(`/assets/maintenance/${id}?userId=${employeeId}`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showToast('Work order deleted successfully', 'success');
            setShowDetailDrawer(false);
            fetchRecords();
            fetchKPIs();
            if (onAssetChange) onAssetChange();
        } catch (err) {
            const msg = err.response?.data?.message || 'Error deleting work order';
            showToast(msg, 'error');
        }
    };

    // Create Work Order Submit
    const handleCreateWOSubmit = async (e) => {
        e.preventDefault();
        if (!woForm.assetId) {
            showToast('Asset selection is mandatory.', 'error');
            return;
        }
        try {
            const payload = {
                ...woForm,
                estimatedCost: woForm.estimatedCost ? Number(woForm.estimatedCost) : 0,
                estimatedDurationHours: woForm.estimatedDurationHours ? Number(woForm.estimatedDurationHours) : 0
            };
            const res = await api.post(`/assets/maintenance?userId=${employeeId}`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showToast(`Work Order ${res.data.maintenanceId} created successfully!`, 'success');
            setShowCreateModal(false);
            setWoForm(emptyWorkOrderForm);
            fetchRecords();
            fetchKPIs();
            if (onAssetChange) onAssetChange();
        } catch (err) {
            const msg = err.response?.data?.message || 'Error creating work order';
            showToast(msg, 'error');
        }
    };

    // Create PM Plan Submit
    const handleCreatePlanSubmit = async (e) => {
        e.preventDefault();
        if (!planForm.assetId || !planForm.title) {
            showToast('Asset and Plan Title are required.', 'error');
            return;
        }
        try {
            const payload = {
                ...planForm,
                estimatedCost: planForm.estimatedCost ? Number(planForm.estimatedCost) : 0,
                estimatedDurationHours: planForm.estimatedDurationHours ? Number(planForm.estimatedDurationHours) : 0
            };
            await api.post(`/assets/maintenance/plans?userId=${employeeId}`, payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showToast('Preventive Maintenance Plan created!', 'success');
            setShowPlanModal(false);
            setPlanForm(emptyPlanForm);
            fetchPlans();
        } catch (err) {
            const msg = err.response?.data?.message || 'Error creating plan';
            showToast(msg, 'error');
        }
    };

    // Toggle Plan Active
    const handleTogglePlanActive = async (planId, currentActive) => {
        try {
            await api.put(`/assets/maintenance/plans/${planId}/toggle-active?active=${!currentActive}&userId=${employeeId}`, {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showToast(`Plan ${!currentActive ? 'Activated' : 'Deactivated'}`, 'info');
            fetchPlans();
        } catch (err) {
            showToast('Error updating plan status', 'error');
        }
    };

    // Trigger Scheduler Now
    const handleTriggerScheduler = async () => {
        try {
            const res = await api.post('/assets/maintenance/plans/trigger-scheduler', {}, {
                headers: { Authorization: `Bearer ${token}` }
            });
            showToast(`${res.data.message} (${res.data.workOrdersGenerated} work orders created)`, 'success');
            fetchRecords();
            fetchPlans();
            fetchKPIs();
        } catch (err) {
            showToast('Error triggering scheduler', 'error');
        }
    };

    // Add Checklist Row in Create Form
    const handleAddChecklistRow = () => {
        setWoForm(prev => ({
            ...prev,
            checklistItems: [
                ...prev.checklistItems,
                { taskDescription: '', completed: false, displayOrder: prev.checklistItems.length + 1 }
            ]
        }));
    };

    const handleRemoveChecklistRow = (idx) => {
        setWoForm(prev => ({
            ...prev,
            checklistItems: prev.checklistItems.filter((_, i) => i !== idx)
        }));
    };

    // Add Part Row in Create Form
    const handleAddPartRow = () => {
        setWoForm(prev => ({
            ...prev,
            parts: [
                ...prev.parts,
                { partName: '', partNumber: '', quantity: 1, unitCost: 0 }
            ]
        }));
    };

    const handleRemovePartRow = (idx) => {
        setWoForm(prev => ({
            ...prev,
            parts: prev.parts.filter((_, i) => i !== idx)
        }));
    };

    // Filtered Records
    const filteredRecords = useMemo(() => {
        return records.filter(r => {
            if (statusFilter !== 'ALL') {
                if (statusFilter === 'OPEN') {
                    if (!['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'SCHEDULED'].includes(r.status)) return false;
                } else if (statusFilter === 'IN_PROGRESS') {
                    if (!['IN_PROGRESS', 'ON_HOLD'].includes(r.status)) return false;
                } else if (statusFilter === 'COMPLETED') {
                    if (!['COMPLETED', 'VERIFIED', 'CLOSED'].includes(r.status)) return false;
                } else if (statusFilter === 'OVERDUE') {
                    const today = formatDateOnly(new Date());
                    const due = r.dueDate || r.scheduledDate;
                    if (['COMPLETED', 'VERIFIED', 'CLOSED', 'CANCELLED'].includes(r.status) || !due || due >= today) return false;
                } else {
                    if (r.status !== statusFilter) return false;
                }
            }

            if (typeFilter !== 'ALL') {
                const woType = r.type || r.maintenanceType;
                if (woType !== typeFilter) return false;
            }

            if (priorityFilter !== 'ALL') {
                if (r.priority !== priorityFilter) return false;
            }

            if (searchTerm) {
                const s = searchTerm.toLowerCase();
                const idMatch = (r.maintenanceId || '').toLowerCase().includes(s);
                const titleMatch = (r.title || '').toLowerCase().includes(s);
                const assetMatch = (r.assetNameSnapshot || r.asset?.dynamicValues?.['Model'] || r.asset?.dynamicValues?.['Category'] || '').toLowerCase().includes(s);
                const tagMatch = (r.assetTagSnapshot || r.asset?.assetTag || '').toLowerCase().includes(s);
                const vendorMatch = (r.vendor || '').toLowerCase().includes(s);
                const techMatch = (r.assignedTechnicianName || r.performedBy || '').toLowerCase().includes(s);
                return idMatch || titleMatch || assetMatch || tagMatch || vendorMatch || techMatch;
            }

            return true;
        });
    }, [records, statusFilter, typeFilter, priorityFilter, searchTerm]);

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const recordsPerPage = 10;
    useEffect(() => { setCurrentPage(1); }, [searchTerm, statusFilter, typeFilter, priorityFilter, activeMainTab]);

    const getTypeIcon = (type) => {
        switch (type) {
            case 'PREVENTIVE': return <span style={{ color: '#0d9488' }}>Preventive</span>;
            case 'EMERGENCY': return <span style={{ color: '#dc2626' }}>Emergency</span>;
            case 'INSPECTION': return <span style={{ color: '#2563eb' }}>Inspection</span>;
            default: return <span style={{ color: '#475569' }}>Corrective</span>;
        }
    };

    return (
        <div className="asset-maintenance-tab" style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden', padding: '4px 0' }}>
            <style>{`
                .mnt-kpi-card {
                    background: #fff;
                    border: 1px solid #e2e8f0;
                    border-radius: 8px;
                    padding: 10px 16px;
                    display: flex;
                    align-items: center;
                    gap: 14px;
                    cursor: pointer;
                    transition: all 0.2s ease;
                    flex: 1;
                    min-width: 140px;
                }
                .mnt-kpi-card:hover {
                    box-shadow: 0 4px 12px rgba(0,0,0,0.06);
                    transform: translateY(-1px);
                    border-color: #cbd5e1;
                }
                .mnt-kpi-card.active {
                    border-color: #0d9488;
                    background: #f0fdfa;
                    box-shadow: 0 0 0 2px rgba(13, 148, 136, 0.15);
                }
                .mnt-badge {
                    display: inline-flex;
                    align-items: center;
                    gap: 4px;
                    padding: 3px 8px;
                    border-radius: 8px;
                    font-size: 0.72rem;
                    font-weight: 600;
                    white-space: nowrap;
                    line-height: 1.2;
                }
                .mnt-drawer-overlay {
                    position: fixed;
                    inset: 0;
                    background: rgba(15, 23, 42, 0.45);
                    z-index: 9999;
                    display: flex;
                    justify-content: flex-end;
                    animation: fadeIn 0.15s ease-out;
                }
                .mnt-drawer {
                    width: 680px;
                    max-width: 92vw;
                    height: 100%;
                    background: #fff;
                    box-shadow: -4px 0 24px rgba(0,0,0,0.15);
                    display: flex;
                    flex-direction: column;
                    animation: slideInRight 0.2s ease-out;
                }
                @keyframes slideInRight {
                    from { transform: translateX(100%); }
                    to { transform: translateX(0); }
                }
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                .mnt-tab-btn {
                    padding: 6px 14px;
                    border: none;
                    background: transparent;
                    font-size: 0.78rem;
                    font-weight: 600;
                    color: #64748b;
                    cursor: pointer;
                    border-bottom: 2px solid transparent;
                    transition: all 0.15s;
                }
                .mnt-tab-btn.active {
                    color: #0d9488;
                    border-bottom-color: #0d9488;
                }
                .mnt-lifecycle-btn {
                    padding: 4px 10px;
                    border-radius: 8px;
                    font-size: 0.75rem;
                    font-weight: 600;
                    cursor: pointer;
                    border: 1px solid transparent;
                    display: inline-flex;
                    align-items: center;
                    gap: 5px;
                    transition: all 0.15s;
                }
            `}</style>

            {/* Top KPI Cards (Uniform with Categories module, no logos) */}
            <div className="catv2-kpi-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)', marginBottom: '12px', flexShrink: 0 }}>
                <div
                    className={`catv2-kpi-card ${statusFilter === 'OPEN' ? 'active' : ''}`}
                    onClick={() => setStatusFilter(prev => prev === 'OPEN' ? 'ALL' : 'OPEN')}
                >
                    <div className="catv2-kpi-label">Open work orders</div>
                    <div className="catv2-kpi-value">{kpis.openCount || 0}</div>
                    <div className="catv2-kpi-subtext">Pending &amp; scheduled</div>
                </div>

                <div
                    className={`catv2-kpi-card ${statusFilter === 'OVERDUE' ? 'active' : ''}`}
                    onClick={() => setStatusFilter(prev => prev === 'OVERDUE' ? 'ALL' : 'OVERDUE')}
                >
                    <div className="catv2-kpi-label">Overdue</div>
                    <div className="catv2-kpi-value">{kpis.overdueCount || 0}</div>
                    <div className="catv2-kpi-subtext">Past target due date</div>
                </div>

                <div
                    className={`catv2-kpi-card ${statusFilter === 'IN_PROGRESS' ? 'active' : ''}`}
                    onClick={() => setStatusFilter(prev => prev === 'IN_PROGRESS' ? 'ALL' : 'IN_PROGRESS')}
                >
                    <div className="catv2-kpi-label">In progress</div>
                    <div className="catv2-kpi-value">{kpis.inProgressCount || 0}</div>
                    <div className="catv2-kpi-subtext">Active repairs</div>
                </div>

                <div
                    className={`catv2-kpi-card ${statusFilter === 'COMPLETED' ? 'active' : ''}`}
                    onClick={() => setStatusFilter(prev => prev === 'COMPLETED' ? 'ALL' : 'COMPLETED')}
                >
                    <div className="catv2-kpi-label">Completed</div>
                    <div className="catv2-kpi-value">{kpis.completedCount || 0}</div>
                    <div className="catv2-kpi-subtext">Verified &amp; closed</div>
                </div>

                <div className="catv2-kpi-card" style={{ cursor: 'default' }}>
                    <div className="catv2-kpi-label">Total spend</div>
                    <div className="catv2-kpi-value">{formatINR(kpis.totalCost || 0)}</div>
                    <div className="catv2-kpi-subtext">Maintenance cost</div>
                </div>
            </div>

            {/* Navigation & Action Bar */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '8px', flexShrink: 0 }}>
                {/* Left: Tab Switcher (Work Orders vs PM Plans) */}
                <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '3px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <button
                        onClick={() => setActiveMainTab('WORK_ORDERS')}
                        style={{
                            padding: '4px 14px',
                            border: 'none',
                            background: activeMainTab === 'WORK_ORDERS' ? '#fff' : 'transparent',
                            borderRadius: '8px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color: activeMainTab === 'WORK_ORDERS' ? '#0f172a' : '#64748b',
                            cursor: 'pointer',
                            boxShadow: activeMainTab === 'WORK_ORDERS' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px'
                        }}
                    >
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                            <path d="M14.5 3a.5.5 0 0 1 .5.5v9a.5.5 0 0 1-.5.5h-13a.5.5 0 0 1-.5-.5v-9a.5.5 0 0 1 .5-.5zm-13-1A1.5 1.5 0 0 0 0 3.5v9A1.5 1.5 0 0 0 1.5 14h13a1.5 1.5 0 0 0 1.5-1.5v-9A1.5 1.5 0 0 0 14.5 2z"/>
                            <path d="M7 5.5a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5m-1.496-.854a.5.5 0 0 1 0 .708l-1.5 1.5a.5.5 0 0 1-.708 0l-.5-.5a.5.5 0 1 1 .708-.708l.146.147 1.146-1.147a.5.5 0 0 1 .708 0M7 9.5a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5m-1.496-.854a.5.5 0 0 1 0 .708l-1.5 1.5a.5.5 0 0 1-.708 0l-.5-.5a.5.5 0 0 1 .708-.708l.146.147 1.146-1.147a.5.5 0 0 1 .708 0"/>
                        </svg>
                        Work Orders ({records.length})
                    </button>
                    <button
                        onClick={() => setActiveMainTab('PLANS')}
                        style={{
                            padding: '4px 14px',
                            border: 'none',
                            background: activeMainTab === 'PLANS' ? '#fff' : 'transparent',
                            borderRadius: '8px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            color: activeMainTab === 'PLANS' ? '#0f172a' : '#64748b',
                            cursor: 'pointer',
                            boxShadow: activeMainTab === 'PLANS' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px'
                        }}
                    >
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                            <path d="M11 6.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5zm-3 0a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5zm-5 3a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5zm3 0a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5z"/>
                            <path d="M3.5 0a.5.5 0 0 1 .5.5V1h8V.5a.5.5 0 0 1 1 0V1h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V3a2 2 0 0 1 2-2h1V.5a.5.5 0 0 1 .5-.5M1 4v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V4z"/>
                        </svg>
                        Preventive Plans ({plans.length})
                    </button>
                </div>

                {/* Right: Search, Filters & Action Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {activeMainTab === 'WORK_ORDERS' ? (
                        <>
                            {/* Search */}
                            <div style={{ position: 'relative', width: '240px', height: '32px' }}>
                                <svg width="13" height="13" viewBox="0 0 16 16" fill="#94a3b8" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}>
                                    <path d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001q.044.06.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1 1 0 0 0-.115-.1zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0"/>
                                </svg>
                                <input
                                    type="text"
                                    placeholder="Search WO, Asset, Tech, Vendor..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    style={{
                                        height: '32px',
                                        width: '100%',
                                        borderRadius: '8px',
                                        padding: '0 24px 0 28px',
                                        fontSize: '0.78rem',
                                        border: '1.5px solid #e2e8f0',
                                        background: '#fff',
                                        outline: 'none'
                                    }}
                                />
                                {searchTerm && (
                                    <span onClick={() => setSearchTerm('')} style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', cursor: 'pointer', display: 'flex' }}>
                                        <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor">
                                            <path d="M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0M5.354 4.646a.5.5 0 1 0-.708.708L7.293 8l-2.647 2.646a.5.5 0 0 0 .708.708L8 8.707l2.646 2.647a.5.5 0 0 0 .708-.708L8.707 8l2.647-2.646a.5.5 0 0 0-.708-.708L8 7.293z"/>
                                        </svg>
                                    </span>
                                )}
                            </div>

                            {/* Status Filter */}
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                style={{ height: '32px', borderRadius: '8px', border: '1.5px solid #e2e8f0', fontSize: '0.76rem', fontWeight: 600, padding: '0 8px', background: '#fff', color: '#334155' }}
                            >
                                <option value="ALL">All Statuses</option>
                                <option value="DRAFT">Draft</option>
                                <option value="SUBMITTED">Submitted</option>
                                <option value="APPROVED">Approved</option>
                                <option value="SCHEDULED">Scheduled</option>
                                <option value="IN_PROGRESS">In Progress</option>
                                <option value="ON_HOLD">On Hold</option>
                                <option value="COMPLETED">Completed</option>
                                <option value="VERIFIED">Verified</option>
                                <option value="CLOSED">Closed</option>
                                <option value="REJECTED">Rejected</option>
                                <option value="CANCELLED">Cancelled</option>
                            </select>

                            {/* Priority Filter */}
                            <select
                                value={priorityFilter}
                                onChange={(e) => setPriorityFilter(e.target.value)}
                                style={{ height: '32px', borderRadius: '8px', border: '1.5px solid #e2e8f0', fontSize: '0.76rem', fontWeight: 600, padding: '0 8px', background: '#fff', color: '#334155' }}
                            >
                                <option value="ALL">All Priorities</option>
                                <option value="CRITICAL">Critical</option>
                                <option value="HIGH">High</option>
                                <option value="MEDIUM">Medium</option>
                                <option value="LOW">Low</option>
                            </select>

                            {/* Create Work Order Button */}
                            <button
                                className="ealm-btn ealm-btn-primary"
                                onClick={() => { setWoForm(emptyWorkOrderForm); setShowCreateModal(true); }}
                                style={{ height: '32px', padding: '0 12px', fontSize: '0.78rem', fontWeight: 600, borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                            >
                                <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor">
                                    <path fillRule="evenodd" d="M8 2a.5.5 0 0 1 .5.5v5h5a.5.5 0 0 1 0 1h-5v5a.5.5 0 0 1-1 0v-5h-5a.5.5 0 0 1 0-1h5v-5A.5.5 0 0 1 8 2"/>
                                </svg>
                                New Work Order
                            </button>
                        </>
                    ) : (
                        <>
                            {/* Run Scheduler Now Button */}
                            <button
                                className="ealm-btn"
                                onClick={handleTriggerScheduler}
                                title="Evaluate due preventive plans and generate work orders"
                                style={{ height: '32px', padding: '0 12px', fontSize: '0.78rem', fontWeight: 600, borderRadius: '8px', background: '#f0fdfa', color: '#0d9488', border: '1.5px solid #99f6e4', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                            >
                                <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor">
                                    <path d="M11.534 7h3.932a.25.25 0 0 1 .192.41l-1.966 2.36a.25.25 0 0 1-.384 0l-1.966-2.36a.25.25 0 0 1 .192-.41zm-11 2h3.932a.25.25 0 0 0 .192-.41L2.692 6.23a.25.25 0 0 0-.384 0L.342 8.59A.25.25 0 0 0 .534 9z"/>
                                    <path fillRule="evenodd" d="M8 3c-1.552 0-2.94.707-3.857 1.818a.5.5 0 1 1-.771-.636A6.002 6.002 0 0 1 13.917 7H12.9A5 5 0 0 0 8 3M3.1 9a5.002 5.002 0 0 0 8.757 2.182.5.5 0 1 1 .771.636A6.002 6.002 0 0 1 2.083 9z"/>
                                </svg>
                                Run Scheduler Now
                            </button>

                            {/* Create PM Plan Button */}
                            <button
                                className="ealm-btn ealm-btn-primary"
                                onClick={() => { setPlanForm(emptyPlanForm); setShowPlanModal(true); }}
                                style={{ height: '32px', padding: '0 12px', fontSize: '0.78rem', fontWeight: 600, borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                            >
                                <svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor">
                                    <path fillRule="evenodd" d="M8 2a.5.5 0 0 1 .5.5v5h5a.5.5 0 0 1 0 1h-5v5a.5.5 0 0 1-1 0v-5h-5a.5.5 0 0 1 0-1h5v-5A.5.5 0 0 1 8 2"/>
                                </svg>
                                New PM Plan
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Main Content Area */}
            {activeMainTab === 'WORK_ORDERS' ? (
                <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <div style={{ overflowX: 'auto', overflowY: 'auto', flex: 1, minHeight: 0 }}>
                        <table className="enterprise-table" style={{ width: '100%', minWidth: '950px' }}>
                            <thead>
                                <tr>
                                    <th style={{ width: '45px', textAlign: 'center', padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>SI</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>WO Number</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>Asset Details</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>Type</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>Priority</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>Status</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>Assigned To</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>Due Date</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>Cost</th>
                                    <th style={{ width: '110px', textAlign: 'center', padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569' }}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan="10" style={{ textAlign: 'center', padding: '60px 20px', color: '#94a3b8' }}>
                                            Loading maintenance records...
                                        </td>
                                    </tr>
                                ) : filteredRecords.length > 0 ? (
                                    (() => {
                                        const indexOfLast = currentPage * recordsPerPage;
                                        const indexOfFirst = indexOfLast - recordsPerPage;
                                        const currentRecords = filteredRecords.slice(indexOfFirst, indexOfLast);
                                        const today = formatDateOnly(new Date());

                                        return currentRecords.map((wo, index) => {
                                            const statusCfg = STATUS_CONFIG[wo.status] || { label: wo.status, bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' };
                                            const prioCfg = PRIORITY_CONFIG[wo.priority] || { label: wo.priority || 'Medium', bg: '#fef3c7', color: '#92400e' };
                                            const isOverdue = !['COMPLETED', 'VERIFIED', 'CLOSED', 'CANCELLED'].includes(wo.status) && (wo.dueDate || wo.scheduledDate) && (wo.dueDate || wo.scheduledDate) < today;

                                            // Asset snapshot resolution
                                            const assetName = wo.assetNameSnapshot || (wo.asset?.dynamicValues?.['Brand'] ? `${wo.asset?.dynamicValues?.['Brand']} ` : '') + (wo.asset?.subCategory?.name || wo.asset?.category?.name || 'Asset');
                                            const assetTag = wo.assetTagSnapshot || wo.asset?.assetTag || (wo.assetId ? `ID: #${wo.assetId}` : 'N/A');
                                            const assetLoc = wo.assetLocationSnapshot || wo.asset?.dynamicValues?.['Location'] || wo.asset?.location || '';

                                            return (
                                                <tr key={wo.id} style={{ transition: 'background 0.15s' }}>
                                                    <td style={{ padding: '6px 8px', fontSize: '0.76rem', color: '#64748b', textAlign: 'center' }}>
                                                        {indexOfFirst + index + 1}
                                                    </td>
                                                    <td style={{ padding: '6px 8px', fontSize: '0.78rem', fontWeight: 600 }}>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleOpenDrawer(wo)}
                                                            style={{
                                                                background: 'none',
                                                                border: 'none',
                                                                padding: 0,
                                                                color: '#0d9488',
                                                                fontWeight: 600,
                                                                fontSize: '0.78rem',
                                                                cursor: 'pointer',
                                                                textAlign: 'left'
                                                            }}
                                                            title="Open Work Order Details"
                                                        >
                                                            {wo.maintenanceId}
                                                        </button>
                                                    </td>
                                                    <td style={{ padding: '6px 8px' }}>
                                                        <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#1e293b' }}>
                                                            {assetName}
                                                        </div>
                                                        <div style={{ fontSize: '0.72rem', color: '#64748b' }}>
                                                            Tag: <span style={{ fontWeight: 600, color: '#334155' }}>{assetTag}</span> {assetLoc ? `· 📍 ${assetLoc}` : ''}
                                                        </div>
                                                    </td>
                                                    <td style={{ padding: '6px 8px', fontSize: '0.76rem' }}>
                                                        {getTypeIcon(wo.type || wo.maintenanceType)}
                                                    </td>
                                                    <td style={{ padding: '6px 8px', fontSize: '0.76rem', fontWeight: 500, color: '#1e293b' }}>
                                                        {prioCfg.label}
                                                    </td>
                                                    <td style={{ padding: '6px 8px', fontSize: '0.76rem', fontWeight: 500, color: '#1e293b' }}>
                                                        {statusCfg.label}
                                                    </td>
                                                    <td style={{ padding: '6px 8px', fontSize: '0.76rem', color: '#334155' }}>
                                                        {wo.assignedTechnicianName || wo.performedBy || wo.vendor || <span style={{ color: '#94a3b8' }}>Unassigned</span>}
                                                    </td>
                                                    <td style={{ padding: '6px 8px', fontSize: '0.76rem', color: isOverdue ? '#dc2626' : '#334155', fontWeight: isOverdue ? 600 : 400 }}>
                                                        {formatDate(wo.dueDate || wo.scheduledDate)}
                                                    </td>
                                                    <td style={{ padding: '6px 8px', fontSize: '0.76rem', fontWeight: 600, color: '#1e293b' }}>
                                                        {formatINR(wo.actualCost || wo.cost || wo.estimatedCost)}
                                                    </td>
                                                    <td style={{ padding: '6px 8px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                                                        <div style={{ display: 'inline-flex', gap: '4px', alignItems: 'center' }}>
                                                            <button
                                                                className="icon-btn-view"
                                                                title="View Work Order Details"
                                                                onClick={() => handleOpenDrawer(wo)}
                                                                style={{ padding: '4px 6px', border: 'none', background: '#f1f5f9', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem', color: '#0d9488', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                                                            >
                                                                <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                                                                    <path d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8M1.173 8a13 13 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5s3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-1.066 1.38-2.08 2.187C11.26 11.332 9.68 12.5 8 12.5s-3.26-1.168-4.553-2.525A13 13 0 0 1 1.172 8z"/>
                                                                    <path d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M4.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0"/>
                                                                </svg>
                                                            </button>
                                                            <button
                                                                className="icon-btn-delete"
                                                                title="Delete Work Order"
                                                                onClick={(e) => handleDeleteWorkOrder(wo.id, e)}
                                                                style={{ padding: '4px 6px', border: 'none', background: '#fef2f2', borderRadius: '8px', cursor: 'pointer', fontSize: '0.75rem', color: '#ef4444', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                                                            >
                                                                <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                                                                    <path d="M5.5 5.5A.5.5 0 0 1 6 6v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m2.5 0a.5.5 0 0 1 .5.5v6a.5.5 0 0 1-1 0V6a.5.5 0 0 1 .5-.5m3 .5a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0z"/>
                                                                    <path d="M14.5 3a1 1 0 0 1-1 1H13v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V4h-.5a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1H6a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1h3.5a1 1 0 0 1 1 1zM4.118 4 4 4.059V13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V4.059L11.882 4zM2.5 3h11V2h-11z"/>
                                                                </svg>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        });
                                    })()
                                ) : (
                                    <tr>
                                        <td colSpan="10">
                                            <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b' }}>
                                                <i className="bi bi-inbox" style={{ fontSize: '2.5rem', color: '#cbd5e1' }} />
                                                <h4 style={{ fontSize: '0.95rem', marginTop: '8px', color: '#1e293b' }}>No Work Orders Found</h4>
                                                <p style={{ fontSize: '0.78rem' }}>Create a work order or adjust your search filters.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {filteredRecords.length > 0 && (() => {
                        const totalPages = Math.ceil(filteredRecords.length / recordsPerPage);
                        const indexOfLast = currentPage * recordsPerPage;
                        const indexOfFirst = indexOfLast - recordsPerPage;

                        return (
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 14px', borderTop: '1px solid #e2e8f0', background: '#fff', flexShrink: 0 }}>
                                <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                                    Showing {indexOfFirst + 1} to {Math.min(indexOfLast, filteredRecords.length)} of {filteredRecords.length} entries
                                </div>
                                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                    <button
                                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                        disabled={currentPage === 1}
                                        style={{ padding: '2px 8px', border: '1px solid #e2e8f0', background: '#fff', borderRadius: '8px', fontSize: '0.76rem', cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
                                    >
                                        Previous
                                    </button>
                                    <span style={{ fontSize: '0.76rem', fontWeight: 600, padding: '0 6px', color: '#1e293b' }}>
                                        {currentPage} / {totalPages || 1}
                                    </span>
                                    <button
                                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                        disabled={currentPage === totalPages || totalPages === 0}
                                        style={{ padding: '2px 8px', border: '1px solid #e2e8f0', background: '#fff', borderRadius: '8px', fontSize: '0.76rem', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer' }}
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        );
                    })()}
                </div>
            ) : (
                /* Preventive Maintenance Plans View */
                <div style={{ background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                    <div style={{ overflowX: 'auto', overflowY: 'auto', flex: 1, minHeight: 0 }}>
                        <table className="enterprise-table" style={{ width: '100%', minWidth: '850px' }}>
                            <thead>
                                <tr>
                                    <th style={{ width: '45px', textAlign: 'center', padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>SI</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Plan Number</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Plan Title</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Asset</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Frequency</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Next Due Date</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Technician / Vendor</th>
                                    <th style={{ padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Est. Cost</th>
                                    <th style={{ width: '90px', textAlign: 'center', padding: '6px 8px', fontSize: '0.76rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {plans.length > 0 ? (
                                    plans.map((p, idx) => (
                                        <tr key={p.id}>
                                             <td style={{ textAlign: 'center', padding: '6px 8px', fontSize: '0.76rem', color: '#64748b' }}>{idx + 1}</td>
                                            <td style={{ padding: '6px 8px', fontSize: '0.78rem', fontWeight: 600, color: '#0d9488' }}>{p.planNumber}</td>
                                            <td style={{ padding: '6px 8px', fontSize: '0.78rem', fontWeight: 600, color: '#1e293b' }}>
                                                {p.title}
                                                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{p.description}</div>
                                            </td>
                                            <td style={{ padding: '6px 8px', fontSize: '0.76rem' }}>
                                                <span style={{ fontWeight: 600, color: '#334155' }}>{p.assetNameSnapshot || `Asset #${p.assetId}`}</span>
                                                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Tag: {p.assetTagSnapshot || 'N/A'}</div>
                                            </td>
                                            <td style={{ padding: '6px 8px', fontSize: '0.76rem', fontWeight: 600, color: '#0f766e' }}>
                                                <i className="bi bi-clock" /> {p.frequency}
                                            </td>
                                            <td style={{ padding: '6px 8px', fontSize: '0.76rem', fontWeight: 600, color: '#1e293b' }}>
                                                {formatDate(p.nextDueDate)}
                                            </td>
                                            <td style={{ padding: '6px 8px', fontSize: '0.76rem', color: '#475569' }}>
                                                {p.assignedTechnicianName || p.vendorName || <span style={{ color: '#94a3b8' }}>Unassigned</span>}
                                            </td>
                                            <td style={{ padding: '6px 8px', fontSize: '0.76rem', fontWeight: 600, color: '#1e293b' }}>
                                                {formatINR(p.estimatedCost)}
                                            </td>
                                            <td style={{ textAlign: 'center', padding: '6px 8px' }}>
                                                <button
                                                    onClick={() => handleTogglePlanActive(p.id, p.active)}
                                                    style={{
                                                        padding: '3px 8px',
                                                        borderRadius: '8px',
                                                        fontSize: '0.72rem',
                                                        fontWeight: 600,
                                                        border: 'none',
                                                        cursor: 'pointer',
                                                        background: p.active ? '#dcfce7' : '#f1f5f9',
                                                        color: p.active ? '#15803d' : '#64748b'
                                                    }}
                                                >
                                                    {p.active ? '● Active' : '○ Inactive'}
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="9">
                                            <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b' }}>
                                                <i className="bi bi-calendar-x" style={{ fontSize: '2.5rem', color: '#cbd5e1' }} />
                                                <h4 style={{ fontSize: '0.95rem', marginTop: '8px', color: '#1e293b' }}>No Preventive Maintenance Plans</h4>
                                                <p style={{ fontSize: '0.78rem' }}>Set up scheduled plans to auto-generate recurring work orders.</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Work Order Detail Drawer (IBM Maximo / MaintainX Style) */}
            {showDetailDrawer && selectedWorkOrder && (
                <div className="mnt-drawer-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowDetailDrawer(false); }}>
                    <div className="mnt-drawer">
                        {/* Drawer Header */}
                        <div style={{ padding: '14px 20px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f8fafc' }}>
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                                        {selectedWorkOrder.maintenanceId}
                                    </h3>
                                    <span className="mnt-badge" style={{ background: STATUS_CONFIG[selectedWorkOrder.status]?.bg, color: STATUS_CONFIG[selectedWorkOrder.status]?.color, border: `1px solid ${STATUS_CONFIG[selectedWorkOrder.status]?.border}` }}>
                                        {selectedWorkOrder.status}
                                    </span>
                                    <span className="mnt-badge" style={{ background: PRIORITY_CONFIG[selectedWorkOrder.priority]?.bg, color: PRIORITY_CONFIG[selectedWorkOrder.priority]?.color, border: `1px solid ${PRIORITY_CONFIG[selectedWorkOrder.priority]?.border || '#fde68a'}` }}>
                                        {selectedWorkOrder.priority}
                                    </span>
                                </div>
                                <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                                    {selectedWorkOrder.title || 'Asset Work Order'}
                                </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <button className="ealm-modal-close" onClick={() => setShowDetailDrawer(false)} style={{ background: '#e2e8f0', borderRadius: '50%', width: '28px', height: '28px', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    &times;
                                </button>
                            </div>
                        </div>

                        {/* Lifecycle Contextual Action Banner */}
                        <div style={{ padding: '8px 20px', background: '#f1f5f9', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                            <div style={{ fontSize: '0.76rem', color: '#475569' }}>
                                <strong>Next Action:</strong> Transition work order status in accordance with EAM lifecycle.
                            </div>
                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                {selectedWorkOrder.status === 'DRAFT' && (
                                    <button className="mnt-lifecycle-btn" style={{ background: '#4338ca', color: '#fff' }} onClick={() => handleTransition(selectedWorkOrder.id, 'SUBMITTED', 'Submitted for review')}>
                                        <i className="bi bi-send" /> Submit for Review
                                    </button>
                                )}
                                {['SUBMITTED', 'UNDER_REVIEW'].includes(selectedWorkOrder.status) && (
                                    <>
                                        <button className="mnt-lifecycle-btn" style={{ background: '#1e40af', color: '#fff' }} onClick={() => handleTransition(selectedWorkOrder.id, 'APPROVED', 'Approved by maintenance manager')}>
                                            <i className="bi bi-check-circle" /> Approve Work Order
                                        </button>
                                        <button className="mnt-lifecycle-btn" style={{ background: '#fee2e2', color: '#991b1b', borderColor: '#fca5a5' }} onClick={() => handleTransition(selectedWorkOrder.id, 'REJECTED', 'Rejected by maintenance manager')}>
                                            <i className="bi bi-x-circle" /> Reject
                                        </button>
                                    </>
                                )}
                                {selectedWorkOrder.status === 'APPROVED' && (
                                    <button className="mnt-lifecycle-btn" style={{ background: '#0d9488', color: '#fff' }} onClick={() => handleTransition(selectedWorkOrder.id, 'IN_PROGRESS', 'Work started by technician')}>
                                        <i className="bi bi-play-fill" /> Start Work (In Progress)
                                    </button>
                                )}
                                {selectedWorkOrder.status === 'SCHEDULED' && (
                                    <button className="mnt-lifecycle-btn" style={{ background: '#0d9488', color: '#fff' }} onClick={() => handleTransition(selectedWorkOrder.id, 'IN_PROGRESS', 'Technician started maintenance')}>
                                        <i className="bi bi-play-fill" /> Start Work
                                    </button>
                                )}
                                {selectedWorkOrder.status === 'IN_PROGRESS' && (
                                    <>
                                        <button className="mnt-lifecycle-btn" style={{ background: '#166534', color: '#fff' }} onClick={() => setDrawerTab('COMPLETION')}>
                                            <i className="bi bi-check2-all" /> Complete Work Order
                                        </button>
                                        <button className="mnt-lifecycle-btn" style={{ background: '#fef3c7', color: '#92400e', borderColor: '#fde68a' }} onClick={() => handleTransition(selectedWorkOrder.id, 'ON_HOLD', 'Waiting for parts / vendor')}>
                                            <i className="bi bi-pause-fill" /> Put On Hold
                                        </button>
                                    </>
                                )}
                                {selectedWorkOrder.status === 'ON_HOLD' && (
                                    <button className="mnt-lifecycle-btn" style={{ background: '#0d9488', color: '#fff' }} onClick={() => handleTransition(selectedWorkOrder.id, 'IN_PROGRESS', 'Work resumed')}>
                                        <i className="bi bi-play-fill" /> Resume Work
                                    </button>
                                )}
                                {selectedWorkOrder.status === 'COMPLETED' && (
                                    <button className="mnt-lifecycle-btn" style={{ background: '#0f766e', color: '#fff' }} onClick={() => setDrawerTab('COMPLETION')}>
                                        <i className="bi bi-patch-check" /> Verify & Close
                                    </button>
                                )}
                                {selectedWorkOrder.status === 'VERIFIED' && (
                                    <button className="mnt-lifecycle-btn" style={{ background: '#1e293b', color: '#fff' }} onClick={() => handleTransition(selectedWorkOrder.id, 'CLOSED', 'Work order formally closed')}>
                                        <i className="bi bi-lock-fill" /> Close Work Order
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Drawer Tabs Navigation */}
                        <div style={{ display: 'flex', borderBottom: '1px solid #e2e8f0', background: '#fff', padding: '0 16px' }}>
                            <button className={`mnt-tab-btn ${drawerTab === 'OVERVIEW' ? 'active' : ''}`} onClick={() => setDrawerTab('OVERVIEW')}>
                                <i className="bi bi-info-circle" /> Overview
                            </button>
                            <button className={`mnt-tab-btn ${drawerTab === 'CHECKLIST' ? 'active' : ''}`} onClick={() => setDrawerTab('CHECKLIST')}>
                                <i className="bi bi-check2-square" /> Checklist ({selectedWorkOrder.checklistItems?.length || 0})
                            </button>
                            <button className={`mnt-tab-btn ${drawerTab === 'PARTS' ? 'active' : ''}`} onClick={() => setDrawerTab('PARTS')}>
                                <i className="bi bi-box-seam" /> Parts & Costs ({selectedWorkOrder.parts?.length || 0})
                            </button>
                            <button className={`mnt-tab-btn ${drawerTab === 'COMPLETION' ? 'active' : ''}`} onClick={() => setDrawerTab('COMPLETION')}>
                                <i className="bi bi-clipboard2-check" /> Completion & Sign-off
                            </button>
                            <button className={`mnt-tab-btn ${drawerTab === 'AUDIT' ? 'active' : ''}`} onClick={() => setDrawerTab('AUDIT')}>
                                <i className="bi bi-clock-history" /> Audit Trail ({selectedWorkOrder.history?.length || 0})
                            </button>
                        </div>

                        {/* Drawer Body */}
                        <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
                            {drawerTab === 'OVERVIEW' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                    {/* Asset Snapshot Card */}
                                    <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '8px' }}>
                                            Asset Under Maintenance
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                                            <div>
                                                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Asset Name / Model</div>
                                                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#1e293b' }}>
                                                    {selectedWorkOrder.assetNameSnapshot || selectedWorkOrder.asset?.dynamicValues?.['Model'] || selectedWorkOrder.asset?.category?.name || 'Asset'}
                                                </div>
                                            </div>
                                            <div>
                                                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Asset Tag</div>
                                                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#0d9488' }}>
                                                    {selectedWorkOrder.assetTagSnapshot || selectedWorkOrder.asset?.assetTag || 'N/A'}
                                                </div>
                                            </div>
                                            <div>
                                                <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Location</div>
                                                <div style={{ fontSize: '0.84rem', fontWeight: 600, color: '#1e293b' }}>
                                                    📍 {selectedWorkOrder.assetLocationSnapshot || selectedWorkOrder.asset?.dynamicValues?.['Location'] || 'N/A'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Work Order Info Grid */}
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                                        <div style={{ padding: '14px', background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '10px' }}>
                                                Schedule & Planning
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span style={{ color: '#64748b' }}>Reported Date:</span>
                                                    <span style={{ fontWeight: 600 }}>{formatDate(selectedWorkOrder.reportedDate)}</span>
                                                </div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span style={{ color: '#64748b' }}>Scheduled Date:</span>
                                                    <span style={{ fontWeight: 600 }}>{formatDate(selectedWorkOrder.scheduledDate)}</span>
                                                </div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span style={{ color: '#64748b' }}>Target Due Date:</span>
                                                    <span style={{ fontWeight: 600, color: '#0f766e' }}>{formatDate(selectedWorkOrder.dueDate)}</span>
                                                </div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span style={{ color: '#64748b' }}>Estimated Duration:</span>
                                                    <span style={{ fontWeight: 600 }}>{selectedWorkOrder.estimatedDurationHours || 2.0} Hours</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ padding: '14px', background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '10px' }}>
                                                Assignment & Vendor
                                            </div>
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.78rem' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span style={{ color: '#64748b' }}>Technician:</span>
                                                    <span style={{ fontWeight: 600 }}>{selectedWorkOrder.assignedTechnicianName || selectedWorkOrder.performedBy || 'Unassigned'}</span>
                                                </div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span style={{ color: '#64748b' }}>Team:</span>
                                                    <span style={{ fontWeight: 600 }}>{selectedWorkOrder.assignedTeam || 'Internal Maintenance'}</span>
                                                </div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span style={{ color: '#64748b' }}>Service Vendor:</span>
                                                    <span style={{ fontWeight: 600 }}>{selectedWorkOrder.vendor || 'None / Internal'}</span>
                                                </div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                    <span style={{ color: '#64748b' }}>Estimated Cost:</span>
                                                    <span style={{ fontWeight: 600, color: '#0d9488' }}>{formatINR(selectedWorkOrder.estimatedCost || selectedWorkOrder.cost)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Description & Work Scope */}
                                    <div style={{ padding: '14px', background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '6px' }}>
                                            Description & Scope of Work
                                        </div>
                                        <div style={{ fontSize: '0.8rem', color: '#1e293b', whiteSpace: 'pre-line', lineHeight: 1.5 }}>
                                            {selectedWorkOrder.description || 'No detailed scope provided.'}
                                        </div>
                                    </div>

                                    {selectedWorkOrder.notes && (
                                        <div style={{ padding: '14px', background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginBottom: '6px' }}>
                                                Internal Notes
                                            </div>
                                            <div style={{ fontSize: '0.8rem', color: '#475569', lineHeight: 1.5 }}>
                                                {selectedWorkOrder.notes}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {drawerTab === 'CHECKLIST' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                                        Check off maintenance tasks as they are carried out. Each completed step records who performed it and the exact timestamp.
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        {selectedWorkOrder.checklistItems && selectedWorkOrder.checklistItems.length > 0 ? (
                                            selectedWorkOrder.checklistItems.map((item) => (
                                                <div
                                                    key={item.id}
                                                    onClick={() => handleToggleChecklist(item.id, item.completed)}
                                                    style={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'space-between',
                                                        padding: '10px 14px',
                                                        borderRadius: '8px',
                                                        border: `1.5px solid ${item.completed ? '#a7f3d0' : '#e2e8f0'}`,
                                                        background: item.completed ? '#f0fdf4' : '#fff',
                                                        cursor: 'pointer',
                                                        transition: 'all 0.15s'
                                                    }}
                                                >
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                        <input
                                                            type="checkbox"
                                                            checked={item.completed}
                                                            onChange={() => {}}
                                                            style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#0d9488' }}
                                                        />
                                                        <span style={{ fontSize: '0.8rem', fontWeight: 500, color: item.completed ? '#166534' : '#1e293b', textDecoration: item.completed ? 'line-through' : 'none' }}>
                                                            {item.taskDescription}
                                                        </span>
                                                    </div>
                                                    {item.completed && (
                                                        <div style={{ fontSize: '0.7rem', color: '#059669', textAlign: 'right' }}>
                                                            Completed by {item.completedBy || 'Technician'} {item.completedAt ? `· ${formatDateTime(item.completedAt)}` : ''}
                                                        </div>
                                                    )}
                                                </div>
                                            ))
                                        ) : (
                                            <div style={{ textAlign: 'center', padding: '30px', color: '#94a3b8', fontSize: '0.8rem' }}>
                                                No checklist tasks defined for this work order.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {drawerTab === 'PARTS' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                    <div style={{ padding: '14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Total Parts & Materials</div>
                                            <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0f766e' }}>
                                                {formatINR((selectedWorkOrder.parts || []).reduce((acc, p) => acc + (p.totalCost || (p.quantity * p.unitCost) || 0), 0))}
                                            </div>
                                        </div>
                                        <div>
                                            <div style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>Actual Labor Hours</div>
                                            <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#1e293b' }}>
                                                {selectedWorkOrder.actualLaborHours || 0} Hours
                                            </div>
                                        </div>
                                    </div>

                                    <table className="enterprise-table" style={{ width: '100%' }}>
                                        <thead>
                                            <tr>
                                                <th style={{ padding: '6px 8px', fontSize: '0.74rem' }}>Part Name</th>
                                                <th style={{ padding: '6px 8px', fontSize: '0.74rem' }}>Part Number</th>
                                                <th style={{ padding: '6px 8px', fontSize: '0.74rem', textAlign: 'center' }}>Qty</th>
                                                <th style={{ padding: '6px 8px', fontSize: '0.74rem', textAlign: 'right' }}>Unit Cost</th>
                                                <th style={{ padding: '6px 8px', fontSize: '0.74rem', textAlign: 'right' }}>Total</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {selectedWorkOrder.parts && selectedWorkOrder.parts.length > 0 ? (
                                                selectedWorkOrder.parts.map((part) => (
                                                    <tr key={part.id}>
                                                        <td style={{ padding: '6px 8px', fontSize: '0.78rem', fontWeight: 600 }}>{part.partName}</td>
                                                        <td style={{ padding: '6px 8px', fontSize: '0.76rem', color: '#64748b' }}>{part.partNumber || '-'}</td>
                                                        <td style={{ padding: '6px 8px', fontSize: '0.76rem', textAlign: 'center' }}>{part.quantity}</td>
                                                        <td style={{ padding: '6px 8px', fontSize: '0.76rem', textAlign: 'right' }}>{formatINR(part.unitCost)}</td>
                                                        <td style={{ padding: '6px 8px', fontSize: '0.76rem', fontWeight: 600, textAlign: 'right' }}>{formatINR(part.totalCost || (part.quantity * part.unitCost))}</td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan="5" style={{ textAlign: 'center', padding: '24px', color: '#94a3b8', fontSize: '0.78rem' }}>
                                                        No parts consumed on this maintenance order.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {drawerTab === 'COMPLETION' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                    {selectedWorkOrder.status === 'IN_PROGRESS' && (
                                        <form onSubmit={handleCompleteWorkOrder} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                            <div style={{ padding: '10px 14px', background: '#eff6ff', borderRadius: '8px', border: '1px solid #bfdbfe', fontSize: '0.78rem', color: '#1e40af' }}>
                                                <i className="bi bi-info-circle-fill" /> Fill out work performed and observations to mark this work order as <strong>COMPLETED</strong>.
                                            </div>

                                            <div className="ealm-form-group">
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Work Performed <span style={{ color: '#ef4444' }}>*</span></label>
                                                <textarea
                                                    rows={3}
                                                    required
                                                    value={completionForm.workPerformed}
                                                    onChange={(e) => setCompletionForm(prev => ({ ...prev, workPerformed: e.target.value }))}
                                                    placeholder="Describe repairs, calibration, or servicing conducted..."
                                                    style={{ width: '100%', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '8px', fontSize: '0.8rem' }}
                                                />
                                            </div>

                                            <div className="ealm-form-group">
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Findings / Root Cause</label>
                                                <textarea
                                                    rows={2}
                                                    value={completionForm.findingsRootCause}
                                                    onChange={(e) => setCompletionForm(prev => ({ ...prev, findingsRootCause: e.target.value }))}
                                                    placeholder="Root cause diagnosis, component wear, environmental issues..."
                                                    style={{ width: '100%', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '8px', fontSize: '0.8rem' }}
                                                />
                                            </div>

                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                                                <div className="ealm-form-group">
                                                    <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Actual Labor Hours</label>
                                                    <input
                                                        type="number"
                                                        step="0.5"
                                                        value={completionForm.actualLaborHours}
                                                        onChange={(e) => setCompletionForm(prev => ({ ...prev, actualLaborHours: e.target.value }))}
                                                        placeholder="2.5"
                                                        style={{ width: '100%', height: '32px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem' }}
                                                    />
                                                </div>

                                                <div className="ealm-form-group">
                                                    <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Actual Total Cost (₹)</label>
                                                    <input
                                                        type="number"
                                                        step="0.01"
                                                        value={completionForm.actualCost}
                                                        onChange={(e) => setCompletionForm(prev => ({ ...prev, actualCost: e.target.value }))}
                                                        placeholder="0.00"
                                                        style={{ width: '100%', height: '32px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem' }}
                                                    />
                                                </div>

                                                <div className="ealm-form-group">
                                                    <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Asset Condition After Service</label>
                                                    <select
                                                        value={completionForm.assetConditionAfter}
                                                        onChange={(e) => setCompletionForm(prev => ({ ...prev, assetConditionAfter: e.target.value }))}
                                                        style={{ width: '100%', height: '32px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem', background: '#fff' }}
                                                    >
                                                        <option value="EXCELLENT">Excellent (Like New)</option>
                                                        <option value="GOOD">Good (Operational)</option>
                                                        <option value="FAIR">Fair (Minor Wear)</option>
                                                        <option value="POOR">Poor (Requires Replacement)</option>
                                                    </select>
                                                </div>
                                            </div>

                                            <div className="ealm-form-group">
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Technician Work Notes</label>
                                                <textarea
                                                    rows={2}
                                                    value={completionForm.technicianNotes}
                                                    onChange={(e) => setCompletionForm(prev => ({ ...prev, technicianNotes: e.target.value }))}
                                                    placeholder="Bench test results, recommended next service interval..."
                                                    style={{ width: '100%', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '8px', fontSize: '0.8rem' }}
                                                />
                                            </div>

                                            <button type="submit" className="ealm-btn ealm-btn-primary" style={{ padding: '8px 16px', fontSize: '0.82rem', fontWeight: 600, borderRadius: '8px', alignSelf: 'flex-start', marginTop: '6px' }}>
                                                <i className="bi bi-check-circle" /> Submit Work Order Completion
                                            </button>
                                        </form>
                                    )}

                                    {selectedWorkOrder.status === 'COMPLETED' && (
                                        <form onSubmit={handleVerifyWorkOrder} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                            <div style={{ padding: '10px 14px', background: '#f0fdf4', borderRadius: '8px', border: '1px solid #bbf7d0', fontSize: '0.78rem', color: '#166534' }}>
                                                <i className="bi bi-shield-check" /> <strong>Verification Stage:</strong> Review completed work and technician sign-off before closing.
                                            </div>

                                            <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.78rem' }}>
                                                <div><strong>Work Performed:</strong> {selectedWorkOrder.workPerformed || 'N/A'}</div>
                                                <div style={{ marginTop: '4px' }}><strong>Findings:</strong> {selectedWorkOrder.findingsRootCause || 'N/A'}</div>
                                                <div style={{ marginTop: '4px' }}><strong>Asset Condition:</strong> {selectedWorkOrder.assetConditionAfter || 'GOOD'}</div>
                                                <div style={{ marginTop: '4px' }}><strong>Actual Cost:</strong> {formatINR(selectedWorkOrder.actualCost || selectedWorkOrder.cost)}</div>
                                            </div>

                                            <div className="ealm-form-group">
                                                <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Verification Notes <span style={{ color: '#ef4444' }}>*</span></label>
                                                <textarea
                                                    rows={3}
                                                    required
                                                    value={verificationForm.verificationNotes}
                                                    onChange={(e) => setVerificationForm(prev => ({ ...prev, verificationNotes: e.target.value }))}
                                                    placeholder="Confirm quality checks, testing protocols, and operational readiness..."
                                                    style={{ width: '100%', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '8px', fontSize: '0.8rem' }}
                                                />
                                            </div>

                                            <div style={{ display: 'flex', gap: '10px' }}>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        setVerificationForm(prev => ({ ...prev, passed: true }));
                                                        handleVerifyWorkOrder(e);
                                                    }}
                                                    className="ealm-btn ealm-btn-primary"
                                                    style={{ padding: '8px 16px', fontSize: '0.82rem', fontWeight: 600, borderRadius: '8px' }}
                                                >
                                                    <i className="bi bi-patch-check" /> Approve & Verify
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        setVerificationForm(prev => ({ ...prev, passed: false }));
                                                        handleVerifyWorkOrder(e);
                                                    }}
                                                    style={{ padding: '8px 16px', fontSize: '0.82rem', fontWeight: 600, borderRadius: '8px', background: '#fee2e2', color: '#991b1b', border: '1px solid #fca5a5', cursor: 'pointer' }}
                                                >
                                                    <i className="bi bi-x-circle" /> Reject / Return to In Progress
                                                </button>
                                            </div>
                                        </form>
                                    )}

                                    {['VERIFIED', 'CLOSED'].includes(selectedWorkOrder.status) && (
                                        <div style={{ padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.8rem' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#0d9488', fontSize: '0.9rem', fontWeight: 700 }}>
                                                <i className="bi bi-patch-check-fill" style={{ fontSize: '1.2rem' }} /> Verified & Closed Certificate
                                            </div>
                                            <div><strong>Work Performed:</strong> {selectedWorkOrder.workPerformed}</div>
                                            <div><strong>Root Cause Findings:</strong> {selectedWorkOrder.findingsRootCause || 'N/A'}</div>
                                            <div><strong>Asset Condition After:</strong> <span style={{ fontWeight: 600, color: '#166534' }}>{selectedWorkOrder.assetConditionAfter}</span></div>
                                            <div><strong>Verified By:</strong> {selectedWorkOrder.verifiedBy}</div>
                                            <div><strong>Verification Sign-off:</strong> {selectedWorkOrder.verificationNotes}</div>
                                        </div>
                                    )}

                                    {!['IN_PROGRESS', 'COMPLETED', 'VERIFIED', 'CLOSED'].includes(selectedWorkOrder.status) && (
                                        <div style={{ textAlign: 'center', padding: '30px', color: '#94a3b8', fontSize: '0.8rem' }}>
                                            Completion and verification forms become active once the work order is moved to <strong>IN_PROGRESS</strong>.
                                        </div>
                                    )}
                                </div>
                            )}

                            {drawerTab === 'AUDIT' && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                    <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                                        Append-only immutable audit trail capturing state changes, technician actions, and verification approvals.
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                        {selectedWorkOrder.history && selectedWorkOrder.history.length > 0 ? (
                                            selectedWorkOrder.history.map((event) => (
                                                <div key={event.id} style={{ display: 'flex', gap: '12px', padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                    <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: '#ccfbf1', color: '#0f766e', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', flexShrink: 0 }}>
                                                        <i className="bi bi-clock-history" />
                                                    </div>
                                                    <div style={{ flex: 1 }}>
                                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                                            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#1e293b' }}>
                                                                {event.action} {event.fromStatus ? `(${event.fromStatus} → ${event.toStatus})` : `(${event.toStatus})`}
                                                            </span>
                                                            <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                                                                {formatDateTime(event.timestamp)}
                                                            </span>
                                                        </div>
                                                        <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: '2px' }}>
                                                            {event.comments || 'No comment provided'}
                                                        </div>
                                                        <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '4px' }}>
                                                            By: <strong>{event.performedBy}</strong>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))
                                        ) : (
                                            <div style={{ textAlign: 'center', padding: '24px', color: '#94a3b8', fontSize: '0.78rem' }}>
                                                No historical audit records available.
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Create Work Order Modal */}
            {showCreateModal && (
                <div className="ealm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowCreateModal(false); }}>
                    <div className="ealm-modal" style={{ width: '600px', maxWidth: '92vw' }}>
                        <div className="ealm-modal-header">
                            <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>Create Work Order</h3>
                            <button className="ealm-modal-close" onClick={() => setShowCreateModal(false)}>&times;</button>
                        </div>
                        <form onSubmit={handleCreateWOSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                            <div className="ealm-modal-body" style={{ overflowY: 'auto', flex: 1, padding: '16px' }}>
                                <div className="ealm-form-grid">
                                    {/* Asset Selection (Mandatory) */}
                                    <div className="ealm-form-group full-width">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Asset <span style={{ color: '#ef4444' }}>*</span></label>
                                        <select
                                            value={woForm.assetId}
                                            onChange={(e) => setWoForm(prev => ({ ...prev, assetId: e.target.value }))}
                                            required
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem', background: '#fff' }}
                                        >
                                            <option value="">Select Asset (Active Inventory)</option>
                                            {assets.map(a => {
                                                const tag = a.assetTag || a.dynamicValues?.['Asset Tag'] || a.assetId;
                                                const name = (a.dynamicValues?.['Brand'] ? `${a.dynamicValues?.['Brand']} ` : '') + (a.subCategory?.name || a.category?.name || 'Asset');
                                                const sn = a.serialNumber || a.dynamicValues?.['Serial Number'] || '';
                                                return (
                                                    <option key={a.id} value={a.id}>
                                                        {name} · Tag: {tag} {sn ? `· SN: ${sn}` : ''}
                                                    </option>
                                                );
                                            })}
                                        </select>
                                    </div>

                                    {/* Work Order Title */}
                                    <div className="ealm-form-group full-width">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Work Order Title <span style={{ color: '#ef4444' }}>*</span></label>
                                        <input
                                            type="text"
                                            required
                                            value={woForm.title}
                                            onChange={(e) => setWoForm(prev => ({ ...prev, title: e.target.value }))}
                                            placeholder="e.g. Server Thermal Paste Replacement & Firmware Patching"
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem' }}
                                        />
                                    </div>

                                    {/* Maintenance Type */}
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Maintenance Type <span style={{ color: '#ef4444' }}>*</span></label>
                                        <select
                                            value={woForm.type}
                                            onChange={(e) => setWoForm(prev => ({ ...prev, type: e.target.value }))}
                                            required
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem', background: '#fff' }}
                                        >
                                            <option value="PREVENTIVE">Preventive Maintenance</option>
                                            <option value="CORRECTIVE">Corrective Repair</option>
                                            <option value="EMERGENCY">Emergency Breakdown</option>
                                            <option value="INSPECTION">Safety / Quality Inspection</option>
                                        </select>
                                    </div>

                                    {/* Priority */}
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Priority <span style={{ color: '#ef4444' }}>*</span></label>
                                        <select
                                            value={woForm.priority}
                                            onChange={(e) => setWoForm(prev => ({ ...prev, priority: e.target.value }))}
                                            required
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem', background: '#fff' }}
                                        >
                                            <option value="CRITICAL">Critical (Immediate Attention)</option>
                                            <option value="HIGH">High Priority</option>
                                            <option value="MEDIUM">Medium</option>
                                            <option value="LOW">Low</option>
                                        </select>
                                    </div>

                                    {/* Scheduled Date */}
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Scheduled Date <span style={{ color: '#ef4444' }}>*</span></label>
                                        <input
                                            type="date"
                                            required
                                            value={woForm.scheduledDate}
                                            onChange={(e) => setWoForm(prev => ({ ...prev, scheduledDate: e.target.value }))}
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem' }}
                                        />
                                    </div>

                                    {/* Due Date */}
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Target Due Date <span style={{ color: '#ef4444' }}>*</span></label>
                                        <input
                                            type="date"
                                            required
                                            value={woForm.dueDate}
                                            onChange={(e) => setWoForm(prev => ({ ...prev, dueDate: e.target.value }))}
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem' }}
                                        />
                                    </div>

                                    {/* Assigned Technician */}
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Assigned Technician</label>
                                        <select
                                            value={woForm.assignedTechnicianName}
                                            onChange={(e) => setWoForm(prev => ({ ...prev, assignedTechnicianName: e.target.value, assignedTechnicianId: e.target.value }))}
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem', background: '#fff' }}
                                        >
                                            <option value="">Select Technician (Internal Directory)</option>
                                            {employees.map(emp => (
                                                <option key={emp.employeeId} value={`${emp.firstName} ${emp.lastName || ''}`}>
                                                    {emp.firstName} {emp.lastName || ''} ({emp.employeeId}) · {emp.department || 'IT'}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Vendor */}
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Vendor</label>
                                        <select
                                            value={woForm.vendor}
                                            onChange={(e) => setWoForm(prev => ({ ...prev, vendor: e.target.value }))}
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem', background: '#fff' }}
                                        >
                                            <option value="">None (Handled Internally)</option>
                                            {vendors.map(v => (
                                                <option key={v.id} value={v.vendorName}>{v.vendorName}</option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Estimated Cost */}
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Estimated Cost (₹)</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={woForm.estimatedCost}
                                            onChange={(e) => setWoForm(prev => ({ ...prev, estimatedCost: e.target.value }))}
                                            placeholder="0.00"
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem' }}
                                        />
                                    </div>

                                    {/* Estimated Duration */}
                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Est. Duration (Hours)</label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            value={woForm.estimatedDurationHours}
                                            onChange={(e) => setWoForm(prev => ({ ...prev, estimatedDurationHours: e.target.value }))}
                                            placeholder="2.0"
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem' }}
                                        />
                                    </div>

                                    {/* Scope Description */}
                                    <div className="ealm-form-group full-width">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Description & Procedure Scope</label>
                                        <textarea
                                            rows={2}
                                            value={woForm.description}
                                            onChange={(e) => setWoForm(prev => ({ ...prev, description: e.target.value }))}
                                            placeholder="Scope of work, reported symptoms, procedure instructions..."
                                            style={{ width: '100%', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '8px', fontSize: '0.8rem' }}
                                        />
                                    </div>

                                    {/* Checklist Items Builder */}
                                    <div className="ealm-form-group full-width" style={{ marginTop: '8px' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}>Inspection / Maintenance Checklist Tasks</label>
                                            <button type="button" onClick={handleAddChecklistRow} style={{ padding: '2px 8px', fontSize: '0.72rem', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', color: '#0d9488', fontWeight: 600 }}>
                                                + Add Step
                                            </button>
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                            {woForm.checklistItems.length === 0 ? (
                                                <div style={{ padding: '8px 12px', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1', fontSize: '0.76rem', color: '#94a3b8', fontStyle: 'italic' }}>
                                                    No checklist tasks added. Click &quot;+ Add Step&quot; above if you want to specify inspection steps.
                                                </div>
                                            ) : (
                                                woForm.checklistItems.map((item, idx) => (
                                                    <div key={idx} style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                                        <span style={{ fontSize: '0.74rem', color: '#64748b', width: '20px' }}>#{idx + 1}</span>
                                                        <input
                                                            type="text"
                                                            value={item.taskDescription}
                                                            onChange={(e) => {
                                                                const newDesc = e.target.value;
                                                                setWoForm(prev => {
                                                                    const copy = [...prev.checklistItems];
                                                                    copy[idx].taskDescription = newDesc;
                                                                    return { ...prev, checklistItems: copy };
                                                                });
                                                            }}
                                                            placeholder="Describe task (e.g. Inspect power cables, test battery backup...)"
                                                            style={{ flex: 1, height: '30px', borderRadius: '8px', border: '1px solid #cbd5e1', padding: '0 8px', fontSize: '0.78rem' }}
                                                        />
                                                        <button type="button" onClick={() => handleRemoveChecklistRow(idx)} style={{ border: 'none', background: '#fee2e2', color: '#b91c1c', borderRadius: '8px', width: '26px', height: '26px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                            &times;
                                                        </button>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div className="ealm-modal-footer" style={{ borderTop: '1px solid #e2e8f0', padding: '10px 16px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                                <button type="button" className="ealm-btn ealm-btn-outline" onClick={() => setShowCreateModal(false)}>Cancel</button>
                                <button type="submit" className="ealm-btn ealm-btn-primary">Generate Work Order</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Create Preventive Maintenance Plan Modal */}
            {showPlanModal && (
                <div className="ealm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowPlanModal(false); }}>
                    <div className="ealm-modal" style={{ width: '640px', maxWidth: '95vw' }}>
                        <div className="ealm-modal-header">
                            <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>New Preventive Maintenance (PM) Plan</h3>
                            <button className="ealm-modal-close" onClick={() => setShowPlanModal(false)}>&times;</button>
                        </div>
                        <form onSubmit={handleCreatePlanSubmit}>
                            <div className="ealm-modal-body" style={{ padding: '16px' }}>
                                <div className="ealm-form-grid">
                                    <div className="ealm-form-group full-width">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Target Asset <span style={{ color: '#ef4444' }}>*</span></label>
                                        <select
                                            required
                                            value={planForm.assetId}
                                            onChange={(e) => setPlanForm(prev => ({ ...prev, assetId: e.target.value }))}
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem', background: '#fff' }}
                                        >
                                            <option value="">Select Asset</option>
                                            {assets.map(a => (
                                                <option key={a.id} value={a.id}>
                                                    {a.assetTag || a.assetId} · {a.category?.name || 'Asset'} ({a.dynamicValues?.['Brand'] || ''} {a.dynamicValues?.['Model'] || ''})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="ealm-form-group full-width">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Plan Title <span style={{ color: '#ef4444' }}>*</span></label>
                                        <input
                                            type="text"
                                            required
                                            value={planForm.title}
                                            onChange={(e) => setPlanForm(prev => ({ ...prev, title: e.target.value }))}
                                            placeholder="e.g. Monthly Data Center Server Inspection"
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem' }}
                                        />
                                    </div>

                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Frequency <span style={{ color: '#ef4444' }}>*</span></label>
                                        <select
                                            value={planForm.frequency}
                                            onChange={(e) => setPlanForm(prev => ({ ...prev, frequency: e.target.value }))}
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem', background: '#fff' }}
                                        >
                                            <option value="DAILY">Daily</option>
                                            <option value="WEEKLY">Weekly</option>
                                            <option value="MONTHLY">Monthly</option>
                                            <option value="QUARTERLY">Quarterly</option>
                                            <option value="SEMI_ANNUALLY">Semi-Annually (6 Mo)</option>
                                            <option value="ANNUALLY">Annually</option>
                                        </select>
                                    </div>

                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Priority</label>
                                        <select
                                            value={planForm.priority}
                                            onChange={(e) => setPlanForm(prev => ({ ...prev, priority: e.target.value }))}
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem', background: '#fff' }}
                                        >
                                            <option value="CRITICAL">Critical</option>
                                            <option value="HIGH">High</option>
                                            <option value="MEDIUM">Medium</option>
                                            <option value="LOW">Low</option>
                                        </select>
                                    </div>

                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Start Date <span style={{ color: '#ef4444' }}>*</span></label>
                                        <input
                                            type="date"
                                            required
                                            value={planForm.startDate}
                                            onChange={(e) => setPlanForm(prev => ({ ...prev, startDate: e.target.value, nextDueDate: e.target.value }))}
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem' }}
                                        />
                                    </div>

                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Next Due Date <span style={{ color: '#ef4444' }}>*</span></label>
                                        <input
                                            type="date"
                                            required
                                            value={planForm.nextDueDate}
                                            onChange={(e) => setPlanForm(prev => ({ ...prev, nextDueDate: e.target.value }))}
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem' }}
                                        />
                                    </div>

                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Estimated Cost (₹)</label>
                                        <input
                                            type="number"
                                            value={planForm.estimatedCost}
                                            onChange={(e) => setPlanForm(prev => ({ ...prev, estimatedCost: e.target.value }))}
                                            placeholder="0.00"
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem' }}
                                        />
                                    </div>

                                    <div className="ealm-form-group">
                                        <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>Vendor / Contractor</label>
                                        <select
                                            value={planForm.vendor}
                                            onChange={(e) => setPlanForm(prev => ({ ...prev, vendor: e.target.value }))}
                                            style={{ width: '100%', height: '34px', borderRadius: '8px', border: '1.5px solid #cbd5e1', padding: '0 8px', fontSize: '0.8rem', background: '#fff' }}
                                        >
                                            <option value="">Internal Staff</option>
                                            {vendors.map(v => (
                                                <option key={v.id} value={v.vendorName}>{v.vendorName}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>
                            <div className="ealm-modal-footer" style={{ borderTop: '1px solid #e2e8f0', padding: '10px 16px', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                                <button type="button" className="ealm-btn ealm-btn-outline" onClick={() => setShowPlanModal(false)}>Cancel</button>
                                <button type="submit" className="ealm-btn ealm-btn-primary">Save PM Plan</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AssetMaintenanceTab;
