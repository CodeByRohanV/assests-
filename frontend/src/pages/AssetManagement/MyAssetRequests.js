import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from "../../api";
import { showToast } from '../../utils/toastHelper';
import EmployeeAssetModal from './EmployeeAssetModal';
import AssetRequestDrawer from './AssetRequestDrawer';
import RequestTimelineModal from './RequestTimelineModal';
import "./AssetManagement.css";

const MyAssetRequests = () => {
    const navigate = useNavigate();
    const [myAssets, setMyAssets] = useState([]);
    const [myRequests, setMyRequests] = useState([]);
    const [assetsLoading, setAssetsLoading] = useState(false);
    const [requestsLoading, setRequestsLoading] = useState(false);
    
    // Modal & Drawer states
    const [showDetailsModal, setShowDetailsModal] = useState(false);
    const [activeAsset, setActiveAsset] = useState(null);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [timelineRequestId, setTimelineRequestId] = useState(null);

    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    const employeeId = sessionStorage.getItem("employeeId") || localStorage.getItem("employeeId") || 'rohan_EMP001';
    const employeeName = sessionStorage.getItem("employeeName") || localStorage.getItem("employeeName") || 'Rohan Admin';

    useEffect(() => {
        fetchMyAssets();
        fetchMyRequests();
    }, [employeeId]);

    const fetchMyAssets = async () => {
        if (!employeeId) return;
        setAssetsLoading(true);
        try {
            const res = await api.get(`/assets/employee/${employeeId}`);
            setMyAssets(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error("Error fetching my assets:", error);
            setMyAssets([]);
        } finally {
            setAssetsLoading(false);
        }
    };

    const fetchMyRequests = async () => {
        if (!employeeId) return;
        setRequestsLoading(true);
        try {
            const res = await api.get(`/assets/requests/my/${employeeId}`);
            setMyRequests(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            console.error("Error fetching my requests:", error);
            setMyRequests([]);
        } finally {
            setRequestsLoading(false);
        }
    };

    const handleAcknowledge = async (assetId) => {
        try {
            await api.put(`/assets/allocations/${assetId}/acknowledge`);
            fetchMyAssets();
            showToast("Receipt acknowledged successfully.");
        } catch (error) {
            console.error("Error acknowledging receipt:", error);
            showToast("Failed to acknowledge receipt.");
        }
    };

    const handleRequestAcknowledge = async (requestId) => {
        try {
            await api.put(`/assets/requests/${requestId}/acknowledge`, {
                employeeId,
                notes: 'Receipt acknowledged by employee from My Assets'
            });
            fetchMyAssets();
            fetchMyRequests();
            showToast("Equipment receipt confirmed. Request closed!");
        } catch (error) {
            console.error("Error acknowledging request receipt:", error);
            showToast("Failed to acknowledge receipt.");
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        let date;
        if (Array.isArray(dateString) && dateString.length >= 3) {
            date = new Date(dateString[0], dateString[1] - 1, dateString[2]);
        } else {
            date = new Date(dateString);
        }
        if (isNaN(date)) return dateString;
        const dd = String(date.getDate()).padStart(2, '0');
        const mm = String(date.getMonth() + 1).padStart(2, '0');
        return `${dd}-${mm}-${date.getFullYear()}`;
    };

    const getIconForCategory = (categoryName) => {
        const name = (categoryName || '').toLowerCase();
        if (name.includes('laptop') || name.includes('macbook')) return 'bi-laptop';
        if (name.includes('monitor') || name.includes('display')) return 'bi-display';
        if (name.includes('phone') || name.includes('mobile')) return 'bi-phone';
        if (name.includes('tablet') || name.includes('ipad')) return 'bi-tablet';
        if (name.includes('keyboard') || name.includes('mouse')) return 'bi-mouse';
        return 'bi-pc-display';
    };

    const getConditionBadge = (asset) => {
        const text = asset.condition || 'Good condition';
        const lower = text.toLowerCase();
        if (lower.includes('repair') || lower.includes('attention')) return { class: 'warning', text: 'Under repair' };
        if (lower.includes('broken') || lower.includes('bad')) return { class: 'danger', text: 'Needs attention' };
        return { class: 'good', text: 'Good condition' };
    };

    const getStatusPill = (status) => {
        switch (status) {
            case 'PENDING_MANAGER_APPROVAL':
            case 'SUBMITTED':
                return { bg: '#FEF3C7', color: '#B45309', label: 'Pending Manager' };
            case 'PENDING_IT_ADMIN_REVIEW':
            case 'APPROVED':
                return { bg: '#E0E7FF', color: '#3730A3', label: 'Pending IT Review' };
            case 'ASSET_RESERVED':
                return { bg: '#EDE9FE', color: '#5B21B6', label: 'Asset Reserved' };
            case 'ALLOCATED':
                return { bg: '#D1FAE5', color: '#065F46', label: 'Allocated' };
            case 'CLOSED':
                return { bg: '#ECFDF5', color: '#047857', label: 'Closed' };
            case 'REJECTED':
                return { bg: '#FEE2E2', color: '#B91C1C', label: 'Rejected' };
            case 'CANCELLED':
                return { bg: '#F1F5F9', color: '#64748B', label: 'Cancelled' };
            default:
                return { bg: '#F8FAFC', color: '#64748B', label: status };
        }
    };

    const getNextAction = (status, r) => {
        switch (status) {
            case 'SUBMITTED':
            case 'PENDING_MANAGER_APPROVAL':
                return { text: 'Manager to review', sub: r.reportingManagerName ? `Pending ${r.reportingManagerName}` : 'Manager review', icon: 'bi-person-check', color: '#B45309', bg: '#FEF3C7' };
            case 'PENDING_IT_ADMIN_REVIEW':
                return { text: 'IT to check stock', sub: 'Inventory check', icon: 'bi-shield-check', color: '#3730A3', bg: '#E0E7FF' };
            case 'APPROVED':
                return { text: 'Awaiting allocation', sub: 'Approved by reviewers', icon: 'bi-box-seam', color: '#0F766E', bg: '#CCFBF1' };
            case 'AWAITING_PROCUREMENT':
                return { text: 'IT procuring stock', sub: 'Purchase order in progress', icon: 'bi-cart-check', color: '#C2410C', bg: '#FFEDD5' };
            case 'ASSET_RESERVED':
                return { text: 'Ready for collection', sub: 'Asset reserved in stock', icon: 'bi-bookmark-check', color: '#6B21A8', bg: '#F3E8FF' };
            case 'ALLOCATED':
                return { text: 'Employee acknowledgement pending', sub: 'Confirm receipt below', icon: 'bi-pen', color: '#065F46', bg: '#D1FAE5' };
            case 'REJECTED':
                return { text: 'Reason provided', sub: r.rejectionReason || 'Declined', icon: 'bi-x-circle', color: '#B91C1C', bg: '#FEE2E2' };
            case 'CLOSED':
                return { text: 'Workflow complete', sub: 'Receipt confirmed', icon: 'bi-check-all', color: '#047857', bg: '#ECFDF5' };
            default:
                return { text: 'In progress', sub: status, icon: 'bi-clock', color: '#475569', bg: '#F1F5F9' };
        }
    };

    return (
        <div style={{ padding: '24px 32px', height: '100%', overflowY: 'auto', background: '#F8FAFC' }}>
            {/* Hero Header with prominent "Request an Asset" Button */}
            <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '16px',
                marginBottom: '24px',
                paddingBottom: '16px',
                borderBottom: '1px solid #E2E8F0'
            }}>
                <div>
                    <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 800, color: '#0F172A', letterSpacing: '-0.4px' }}>
                        My Assets
                    </h2>
                    <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: '#64748B' }}>
                        View IT assets assigned to you and submit new equipment requests
                    </p>
                </div>
                
                <button
                    onClick={() => setDrawerOpen(true)}
                    style={{
                        padding: '10px 20px',
                        borderRadius: '9px',
                        background: 'linear-gradient(135deg, #0B7F72 0%, #086358 100%)',
                        color: '#FFFFFF',
                        fontSize: '13.5px',
                        fontWeight: 700,
                        border: 'none',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        boxShadow: '0 4px 12px rgba(11, 127, 114, 0.25)',
                        transition: 'all 0.15s ease'
                    }}
                >
                    <i className="bi bi-plus-lg" /> Request an Asset
                </button>
            </div>

            {/* Section 1: Assigned Assets Cards */}
            <div style={{ marginBottom: '36px' }}>
                <h4 style={{ fontSize: '15px', fontWeight: 700, color: '#0F172A', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <i className="bi bi-laptop text-primary" /> Currently Assigned Equipment ({myAssets.length})
                </h4>

                {assetsLoading ? (
                    <div style={{ textAlign: 'center', padding: '40px', color: '#64748B' }}>
                        <div className="spinner-border text-primary spinner-border-sm me-2" role="status" />
                        Loading assigned assets...
                    </div>
                ) : myAssets.length > 0 ? (
                    <div className="ealm-asset-cards-grid">
                        {myAssets.map(asset => {
                            const conditionInfo = getConditionBadge(asset);
                            return (
                                <div className="ealm-asset-card" key={asset.id}>
                                    <div className="ealm-asset-card-header">
                                        <div className="ealm-asset-card-info">
                                            <div className="ealm-asset-icon-circle">
                                                <i className={`bi ${getIconForCategory(asset.categoryName)}`}></i>
                                            </div>
                                            <div>
                                                <div className="ealm-asset-title">
                                                    {asset.assetName || 
                                                     (asset.dynamicValues && (asset.dynamicValues['Asset Model Name'] || asset.dynamicValues['Model'] || asset.dynamicValues['Item Name'])) || 
                                                     (asset.categoryName || 'Equipment')}
                                                </div>
                                                <div className="ealm-asset-subtitle">Tag: {asset.assetTag || asset.assetId} • Assigned {formatDate(asset.assignedDate)}</div>
                                            </div>
                                        </div>
                                        <div className={`ealm-asset-condition ${conditionInfo.class}`}>
                                            {conditionInfo.text}
                                        </div>
                                    </div>

                                    <div className="ealm-asset-card-divider"></div>

                                    <div className="ealm-asset-card-actions" style={{ display: 'flex', gap: '8px' }}>
                                        <button 
                                            className="ealm-btn ealm-btn-outline" 
                                            onClick={() => { setActiveAsset(asset); setShowDetailsModal(true); }} 
                                            style={{ flex: 1 }}
                                        >
                                            <i className="bi bi-info-circle me-1"></i> View Details
                                        </button>
                                        {asset.acknowledgementStatus === 'PENDING' && (
                                            <button 
                                                className="ealm-btn ealm-btn-primary" 
                                                onClick={() => handleAcknowledge(asset.id)}
                                                style={{ flex: 1, background: '#0B7F72', color: '#FFFFFF', border: 'none' }}
                                            >
                                                <i className="bi bi-check2-circle me-1"></i> Confirm Receipt
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="ealm-empty-state" style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', padding: '36px', textAlign: 'center' }}>
                        <i className="bi bi-pc-display" style={{ fontSize: '36px', color: '#CBD5E1', display: 'block', marginBottom: '10px' }} />
                        <h4 style={{ margin: '0 0 6px', fontWeight: 700, color: '#0F172A' }}>No Assets Currently Assigned</h4>
                        <p style={{ margin: '0 0 16px', color: '#64748B', fontSize: '13.5px' }}>You do not have any physical hardware checked out to your profile.</p>
                        <button
                            onClick={() => setDrawerOpen(true)}
                            style={{
                                padding: '8px 16px',
                                borderRadius: '8px',
                                background: '#0B7F72',
                                color: '#FFFFFF',
                                border: 'none',
                                fontWeight: 600,
                                fontSize: '13px',
                                cursor: 'pointer'
                            }}
                        >
                            Submit Equipment Request
                        </button>
                    </div>
                )}
            </div>

            {/* Section 2: Recent Requisitions Snapshot */}
            <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                    <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <i className="bi bi-inbox text-primary" /> My Recent Asset Requests
                    </h4>
                    <button
                        onClick={() => navigate('/requests')}
                        style={{ background: 'none', border: 'none', color: '#0B7F72', fontWeight: 600, fontSize: '13px', cursor: 'pointer' }}
                    >
                        View all in Requests Hub <i className="bi bi-arrow-right" />
                    </button>
                </div>

                <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '12px', overflow: 'hidden' }}>
                    {requestsLoading ? (
                        <div style={{ textAlign: 'center', padding: '30px', color: '#64748B' }}>Loading requests...</div>
                    ) : myRequests.length > 0 ? (
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                            <thead>
                                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                                    <th style={{ padding: '12px 16px', color: '#475569', fontWeight: 700 }}>Request</th>
                                    <th style={{ padding: '12px 16px', color: '#475569', fontWeight: 700 }}>Status</th>
                                    <th style={{ padding: '12px 16px', color: '#475569', fontWeight: 700 }}>Next Action</th>
                                    <th style={{ padding: '12px 16px', color: '#475569', fontWeight: 700 }}>Priority & Date</th>
                                    <th style={{ padding: '12px 16px', textAlign: 'right', color: '#475569', fontWeight: 700 }}>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {myRequests.slice(0, 8).map(r => {
                                    const pill = getStatusPill(r.status);
                                    const next = getNextAction(r.status, r);
                                    const isAllocated = r.status === 'ALLOCATED';

                                    return (
                                        <tr key={r.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                                            <td style={{ padding: '12px 16px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <i className={`bi ${getIconForCategory(r.category)} text-primary`} style={{ fontSize: '16px' }} />
                                                    <div>
                                                        <div style={{ fontWeight: 700, color: '#0F172A' }}>{r.category}</div>
                                                        <div style={{ fontSize: '11px', color: '#64748B' }}>
                                                            <span 
                                                                style={{ color: '#0B7F72', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }} 
                                                                onClick={() => setTimelineRequestId(r.id)}
                                                            >
                                                                {r.requestNumber || `REQ-${r.id}`}
                                                            </span> • {r.requestType?.replace(/_/g, ' ')}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            <td style={{ padding: '12px 16px' }}>
                                                <span style={{ fontSize: '11.5px', fontWeight: 700, padding: '3px 10px', borderRadius: '20px', background: pill.bg, color: pill.color, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                                                    <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor' }} />
                                                    {pill.label}
                                                </span>
                                            </td>

                                            <td style={{ padding: '12px 16px' }}>
                                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '6px', background: next.bg, color: next.color, fontSize: '12px', fontWeight: 600 }}>
                                                    <i className={`bi ${next.icon}`} />
                                                    <span>{next.text}</span>
                                                </div>
                                                <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px', paddingLeft: '2px' }}>
                                                    {next.sub}
                                                </div>
                                            </td>

                                            <td style={{ padding: '12px 16px' }}>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                                    <span style={{ fontSize: '11px', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', background: r.priority === 'URGENT' ? '#FEE2E2' : '#F1F5F9', color: r.priority === 'URGENT' ? '#B91C1C' : '#475569', width: 'fit-content' }}>
                                                        {r.priority}
                                                    </span>
                                                    <span style={{ fontSize: '11px', color: '#94A3B8' }}>
                                                        {r.requiredByDate ? formatDate(r.requiredByDate) : 'Standard'}
                                                    </span>
                                                </div>
                                            </td>

                                            <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                                                <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', alignItems: 'center' }}>
                                                    {isAllocated && (
                                                        <button
                                                            onClick={() => handleRequestAcknowledge(r.id)}
                                                            style={{
                                                                padding: '5px 12px',
                                                                borderRadius: '6px',
                                                                background: '#0B7F72',
                                                                color: '#FFFFFF',
                                                                border: 'none',
                                                                fontSize: '12px',
                                                                fontWeight: 700,
                                                                cursor: 'pointer',
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '4px',
                                                                boxShadow: '0 2px 6px rgba(11, 127, 114, 0.25)'
                                                            }}
                                                        >
                                                            <i className="bi bi-check2" /> Confirm Receipt
                                                        </button>
                                                    )}
                                                    <button
                                                        onClick={() => setTimelineRequestId(r.id)}
                                                        style={{ padding: '5px 10px', borderRadius: '6px', border: '1px solid #E2E8F0', background: '#FFFFFF', color: '#334155', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                                                    >
                                                        <i className="bi bi-clock-history me-1" /> Details
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    ) : (
                        <div style={{ textAlign: 'center', padding: '30px', color: '#64748B', fontSize: '13px' }}>
                            You have not submitted any asset requests yet.
                        </div>
                    )}
                </div>
            </div>

            {/* Asset Details Modal */}
            {showDetailsModal && activeAsset && (
                <EmployeeAssetModal
                    asset={activeAsset}
                    onClose={() => setShowDetailsModal(false)}
                />
            )}

            {/* Shared Asset Request Drawer */}
            <AssetRequestDrawer
                isOpen={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                onSuccess={() => { fetchMyAssets(); fetchMyRequests(); }}
            />

            {/* Timeline Modal */}
            <RequestTimelineModal
                requestId={timelineRequestId}
                isOpen={Boolean(timelineRequestId)}
                onClose={() => setTimelineRequestId(null)}
            />
        </div>
    );
};

export default MyAssetRequests;
