import { showToast } from '../../utils/toastHelper';
import React, { useState, useEffect } from 'react';
import api from '../../api';

const AssetAuditExecution = () => {
    const [campaigns, setCampaigns] = useState([]);
    const [selectedCampaignId, setSelectedCampaignId] = useState('');
    const [auditItems, setAuditItems] = useState([]);
    const [loading, setLoading] = useState(false);

    const token = sessionStorage.getItem("token");

    useEffect(() => {
        fetchActiveCampaigns();
    }, []);

    useEffect(() => {
        if (selectedCampaignId) {
            fetchAuditItems(selectedCampaignId);
        } else {
            setAuditItems([]);
        }
    }, [selectedCampaignId]);

    const fetchActiveCampaigns = async () => {
        try {
            const res = await api.get('/asset-audit-campaigns', {
                headers: { Authorization: `Bearer ${token}` }
            });
            // Only show IN_PROGRESS campaigns for execution
            const active = res.data.filter(c => c.status === 'IN_PROGRESS');
            setCampaigns(active);
        } catch (error) {
            console.error("Error fetching active campaigns", error);
        }
    };

    const fetchAuditItems = async (campaignId) => {
        setLoading(true);
        try {
            const res = await api.get(`/asset-audit-campaigns/${campaignId}/items`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setAuditItems(res.data);
        } catch (error) {
            console.error("Error fetching audit items", error);
        } finally {
            setLoading(false);
        }
    };

    const handleVerify = async (itemId, status) => {
        const userStr = sessionStorage.getItem("user");
        let userId = "admin";
        if (userStr) {
            const u = JSON.parse(userStr);
            userId = u.id || u.employeeId || "admin";
        }

        const verificationData = {
            verificationStatus: status,
            actualLocation: '', // In a real app, this might come from a modal/input
            actualCustodian: '',
            remarks: '',
            verifiedBy: userId
        };

        if (status === 'MISSING' || status === 'LOCATION_MISMATCH') {
            const remarks = prompt("Please enter remarks for this discrepancy:");
            if (remarks === null) return; // User cancelled
            verificationData.remarks = remarks;
        }

        try {
            await api.put(`/asset-audit-campaigns/items/${itemId}/verify`, verificationData, {
                headers: { Authorization: `Bearer ${token}` }
            });
            
            // Update local state
            setAuditItems(items => items.map(item => 
                item.id === itemId ? { ...item, verificationStatus: status } : item
            ));
            
        } catch (error) {
            console.error("Error verifying item", error);
            showToast("Failed to verify item");
        }
    };

    const getStatusBadge = (status) => {
        let bg = '#64748b'; // PENDING
        if (status === 'VERIFIED') bg = '#22c55e';
        if (status === 'MISSING') bg = '#ef4444';
        if (status === 'LOCATION_MISMATCH' || status === 'CUSTODIAN_MISMATCH') bg = '#f59e0b';
        if (status === 'DAMAGED') bg = '#dc2626';
        
        return (
            <span style={{ 
                background: bg, color: 'white', padding: '4px 8px', borderRadius: 8, fontSize: '0.75rem', fontWeight: 'bold' 
            }}>
                {status.replace('_', ' ')}
            </span>
        );
    };

    return (
        <div className="audit-execution-container">
            <div className="row mb-4 align-items-center">
                <div className="col-md-6">
                    <h4 style={{ margin: 0, color: '#1e293b', fontWeight: '600' }}>Audit Execution</h4>
                </div>
                <div className="col-md-6 text-end">
                    <select 
                        className="form-select w-50 d-inline-block"
                        value={selectedCampaignId}
                        onChange={e => setSelectedCampaignId(e.target.value)}
                    >
                        <option value="">Select Active Campaign...</option>
                        {campaigns.map(c => (
                            <option key={c.id} value={c.id}>{c.auditName}</option>
                        ))}
                    </select>
                </div>
            </div>

            {loading ? (
                <div className="text-center py-5"><div className="spinner-border text-primary"></div></div>
            ) : selectedCampaignId && auditItems.length > 0 ? (
                <div className="enterprise-table-wrapper">
                    <table className="enterprise-table">
                        <thead>
                            <tr>
                                <th>Serial Number</th>
                                <th>Name</th>
                                <th>Expected Location</th>
                                <th>Expected Custodian</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {auditItems.map(item => (
                                <tr key={item.id}>
                                    <td style={{ fontWeight: '600' }}>{item.asset?.serialNumber || item.asset?.assetTag || '-'}</td>
                                    <td>{item.asset?.assetName}</td>
                                    <td>{item.expectedLocation || 'N/A'}</td>
                                    <td>{item.expectedCustodian || 'Unassigned'}</td>
                                    <td>{getStatusBadge(item.verificationStatus)}</td>
                                    <td>
                                        <div className="dropdown">
                                            <button className="ealm-btn ealm-btn-outline btn-sm dropdown-toggle" type="button" data-bs-toggle="dropdown">
                                                Verify As
                                            </button>
                                            <ul className="dropdown-menu shadow-sm">
                                                <li><button className="dropdown-item text-success fw-bold" onClick={() => handleVerify(item.id, 'VERIFIED')}><i className="bi bi-check-circle me-2"></i> Verified (Match)</button></li>
                                                <li><hr className="dropdown-divider" /></li>
                                                <li><button className="dropdown-item text-danger" onClick={() => handleVerify(item.id, 'MISSING')}><i className="bi bi-x-circle me-2"></i> Missing</button></li>
                                                <li><button className="dropdown-item text-warning" onClick={() => handleVerify(item.id, 'LOCATION_MISMATCH')}><i className="bi bi-geo-alt me-2"></i> Location Mismatch</button></li>
                                                <li><button className="dropdown-item text-warning" onClick={() => handleVerify(item.id, 'CUSTODIAN_MISMATCH')}><i className="bi bi-person-x me-2"></i> Custodian Mismatch</button></li>
                                                <li><button className="dropdown-item text-danger" onClick={() => handleVerify(item.id, 'DAMAGED')}><i className="bi bi-bandaid me-2"></i> Damaged</button></li>
                                            </ul>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : selectedCampaignId ? (
                <div className="text-center py-5 text-muted">No items found for this campaign.</div>
            ) : (
                <div className="text-center py-5 text-muted" style={{ border: '1px dashed #cbd5e1', borderRadius: '8px', background: '#f8fafc' }}>
                    <i className="bi bi-upc-scan fs-1 mb-3 d-block text-secondary"></i>
                    Please select an active audit campaign to begin execution.
                </div>
            )}
        </div>
    );
};

export default AssetAuditExecution;

