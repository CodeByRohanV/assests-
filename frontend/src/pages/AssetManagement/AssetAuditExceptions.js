import React, { useState, useEffect } from 'react';
import api from '../../api';

const AssetAuditExceptions = () => {
    const [campaigns, setCampaigns] = useState([]);
    const [selectedCampaignId, setSelectedCampaignId] = useState('');
    const [exceptions, setExceptions] = useState([]);
    const [loading, setLoading] = useState(false);

    const token = sessionStorage.getItem("token");

    useEffect(() => {
        fetchCampaigns();
    }, []);

    useEffect(() => {
        if (selectedCampaignId) {
            fetchExceptions(selectedCampaignId);
        } else {
            setExceptions([]);
        }
    }, [selectedCampaignId]);

    const fetchCampaigns = async () => {
        try {
            const res = await api.get('/asset-audit-campaigns', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCampaigns(res.data);
            if (res.data.length > 0) {
                setSelectedCampaignId(res.data[0].id);
            }
        } catch (error) {
            console.error("Error fetching campaigns", error);
        }
    };

    const fetchExceptions = async (campaignId) => {
        setLoading(true);
        try {
            const res = await api.get(`/asset-audit-campaigns/${campaignId}/exceptions`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setExceptions(res.data);
        } catch (error) {
            console.error("Error fetching exceptions", error);
        } finally {
            setLoading(false);
        }
    };

    const getStatusBadge = (status) => {
        let bg = '#64748b';
        if (status === 'MISSING') bg = '#ef4444';
        if (status === 'LOCATION_MISMATCH' || status === 'CUSTODIAN_MISMATCH') bg = '#f59e0b';
        if (status === 'DAMAGED') bg = '#dc2626';
        if (status === 'NEEDS_INVESTIGATION') bg = '#8b5cf6';
        
        return (
            <span style={{ 
                background: bg, color: 'white', padding: '4px 8px', borderRadius: 8, fontSize: '0.75rem', fontWeight: 'bold' 
            }}>
                {status.replace('_', ' ')}
            </span>
        );
    };

    return (
        <div className="audit-exceptions-container">
            <div className="row mb-4 align-items-center">
                <div className="col-md-6">
                    <h4 style={{ margin: 0, color: '#1e293b', fontWeight: '600' }}>Audit Exceptions</h4>
                </div>
                <div className="col-md-6 text-end">
                    <select 
                        className="form-select w-50 d-inline-block"
                        value={selectedCampaignId}
                        onChange={e => setSelectedCampaignId(e.target.value)}
                    >
                        <option value="">Select Campaign...</option>
                        {campaigns.map(c => (
                            <option key={c.id} value={c.id}>{c.auditName} ({c.status})</option>
                        ))}
                    </select>
                </div>
            </div>

            {loading ? (
                <div className="text-center py-5"><div className="spinner-border text-primary"></div></div>
            ) : selectedCampaignId && exceptions.length > 0 ? (
                <div className="enterprise-table-wrapper">
                    <table className="enterprise-table">
                        <thead>
                            <tr>
                                <th>Serial Number</th>
                                <th>Name</th>
                                <th>Exception Type</th>
                                <th>Expected vs Actual</th>
                                <th>Remarks</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {exceptions.map(item => (
                                <tr key={item.id}>
                                    <td style={{ fontWeight: '600' }}>{item.asset?.serialNumber || item.asset?.assetTag || '-'}</td>
                                    <td>{item.asset?.assetName}</td>
                                    <td>{getStatusBadge(item.verificationStatus)}</td>
                                    <td>
                                        <div style={{ fontSize: '0.8rem' }}>
                                            <span className="text-muted">Expected: </span> 
                                            {item.verificationStatus === 'LOCATION_MISMATCH' ? item.expectedLocation : item.expectedCustodian}
                                        </div>
                                        <div style={{ fontSize: '0.8rem', marginTop: '4px' }}>
                                            <span className="text-muted">Actual: </span> 
                                            <span className="text-danger fw-bold">
                                                {item.verificationStatus === 'LOCATION_MISMATCH' ? (item.actualLocation || 'Unknown') : (item.actualCustodian || 'Unknown')}
                                            </span>
                                        </div>
                                    </td>
                                    <td>{item.remarks || 'None'}</td>
                                    <td>
                                        {/* Future integration: Transfer, Maintenance, Dispose buttons */}
                                        <button className="ealm-btn ealm-btn-outline btn-sm me-2">
                                            Initiate Transfer
                                        </button>
                                        <button className="ealm-btn ealm-btn-outline btn-sm">
                                            Update Master
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : selectedCampaignId ? (
                <div className="text-center py-5" style={{ border: '1px dashed #22c55e', borderRadius: '8px', background: '#f0fdf4' }}>
                    <i className="bi bi-shield-check fs-1 mb-3 d-block text-success"></i>
                    <h5 className="text-success">All Clear!</h5>
                    <p className="text-muted">No exceptions found for this campaign.</p>
                </div>
            ) : (
                <div className="text-center py-5 text-muted">
                    Please select a campaign to view exceptions.
                </div>
            )}
        </div>
    );
};

export default AssetAuditExceptions;
