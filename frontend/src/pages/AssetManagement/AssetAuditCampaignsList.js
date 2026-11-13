import { showToast } from '../../utils/toastHelper';
import React, { useState, useEffect } from 'react';
import api from '../../api';

const AssetAuditCampaignsList = () => {
    const [campaigns, setCampaigns] = useState([]);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [newCampaign, setNewCampaign] = useState({
        auditName: '',
        auditType: 'FULL',
        startDate: '',
        dueDate: '',
        notes: ''
    });

    const token = sessionStorage.getItem("token");

    useEffect(() => {
        fetchCampaigns();
    }, []);

    const fetchCampaigns = async () => {
        try {
            const res = await api.get('/asset-audit-campaigns', {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCampaigns(res.data);
        } catch (error) {
            console.error("Error fetching campaigns", error);
        }
    };

    const handleCreateCampaign = async (e) => {
        e.preventDefault();
        try {
            await api.post('/asset-audit-campaigns', newCampaign, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setIsCreateModalOpen(false);
            fetchCampaigns();
            setNewCampaign({
                auditName: '',
                auditType: 'FULL',
                startDate: '',
                dueDate: '',
                notes: ''
            });
        } catch (error) {
            console.error("Error creating campaign", error);
            showToast("Failed to create campaign");
        }
    };

    const handleStartCampaign = async (id) => {
        if(window.confirm('Are you sure you want to start this audit campaign? This will lock the scope and generate audit items.')) {
            try {
                await api.post(`/asset-audit-campaigns/${id}/start`, {}, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                fetchCampaigns();
            } catch (error) {
                console.error("Error starting campaign", error);
            }
        }
    };

    const getStatusBadge = (status) => {
        let bg = '#64748b';
        if (status === 'DRAFT') bg = '#94a3b8';
        if (status === 'IN_PROGRESS') bg = '#3b82f6';
        if (status === 'COMPLETED' || status === 'CLOSED') bg = '#22c55e';
        
        return (
            <span style={{ 
                background: bg, color: 'white', padding: '4px 8px', borderRadius: 8, fontSize: '0.75rem', fontWeight: 'bold' 
            }}>
                {status.replace('_', ' ')}
            </span>
        );
    };

    return (
        <div className="contracts-container">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 style={{ margin: 0, color: '#1e293b', fontWeight: '600' }}>Audit Campaigns</h4>
                <button className="ealm-btn ealm-btn-primary" onClick={() => setIsCreateModalOpen(true)}>
                    <i className="bi bi-plus-lg me-2"></i> New Campaign
                </button>
            </div>

            <div className="enterprise-table-wrapper">
                <table className="enterprise-table">
                    <thead>
                        <tr>
                            <th>Audit Name</th>
                            <th>Type</th>
                            <th>Start Date</th>
                            <th>Due Date</th>
                            <th>Status</th>
                            <th>Progress</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {campaigns.map(campaign => (
                            <tr key={campaign.id}>
                                <td style={{ fontWeight: '600' }}>{campaign.auditName}</td>
                                <td>{campaign.auditType}</td>
                                <td>{campaign.startDate}</td>
                                <td>{campaign.dueDate}</td>
                                <td>{getStatusBadge(campaign.status)}</td>
                                <td>
                                    <div style={{ width: '100%', background: '#e2e8f0', borderRadius: '4px', height: '8px', overflow: 'hidden', marginTop: '6px' }}>
                                        <div style={{ width: `${campaign.completionPercentage || 0}%`, background: '#3b82f6', height: '100%' }}></div>
                                    </div>
                                    <div style={{ fontSize: '0.7rem', color: '#64748b', marginTop: '4px', textAlign: 'right' }}>
                                        {Math.round(campaign.completionPercentage || 0)}%
                                    </div>
                                </td>
                                <td>
                                    {campaign.status === 'DRAFT' && (
                                        <button className="ealm-btn ealm-btn-outline btn-sm me-2" onClick={() => handleStartCampaign(campaign.id)}>
                                            <i className="bi bi-play-fill"></i> Start
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {campaigns.length === 0 && (
                            <tr>
                                <td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>No campaigns found. Create a new audit campaign to begin.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Create Modal */}
            {isCreateModalOpen && (
                <div className="ealm-modal-overlay">
                    <div className="ealm-modal" style={{ maxWidth: '500px' }}>
                        <div className="ealm-modal-header">
                            <h5>Create Audit Campaign</h5>
                            <button type="button" className="btn-close" onClick={() => setIsCreateModalOpen(false)}></button>
                        </div>
                        <form onSubmit={handleCreateCampaign}>
                            <div className="ealm-modal-body">
                                <div className="row g-3">
                                    <div className="col-12">
                                        <label className="form-label fw-bold">Audit Name <span className="text-danger">*</span></label>
                                        <input type="text" className="form-control" required value={newCampaign.auditName} onChange={e => setNewCampaign({...newCampaign, auditName: e.target.value})} placeholder="e.g. Q3 2026 Laptop Audit" />
                                    </div>
                                    <div className="col-12">
                                        <label className="form-label fw-bold">Type <span className="text-danger">*</span></label>
                                        <select className="form-select" required value={newCampaign.auditType} onChange={e => setNewCampaign({...newCampaign, auditType: e.target.value})}>
                                            <option value="FULL">Full Audit</option>
                                            <option value="LOCATION">Location-based</option>
                                            <option value="DEPARTMENT">Department-based</option>
                                        </select>
                                    </div>
                                    <div className="col-6">
                                        <label className="form-label fw-bold">Start Date</label>
                                        <input type="date" className="form-control" value={newCampaign.startDate} onChange={e => setNewCampaign({...newCampaign, startDate: e.target.value})} />
                                    </div>
                                    <div className="col-6">
                                        <label className="form-label fw-bold">Due Date</label>
                                        <input type="date" className="form-control" value={newCampaign.dueDate} onChange={e => setNewCampaign({...newCampaign, dueDate: e.target.value})} />
                                    </div>
                                    <div className="col-12">
                                        <label className="form-label fw-bold">Notes</label>
                                        <textarea className="form-control" rows="2" value={newCampaign.notes} onChange={e => setNewCampaign({...newCampaign, notes: e.target.value})}></textarea>
                                    </div>
                                </div>
                            </div>
                            <div className="ealm-modal-footer">
                                <button type="button" className="ealm-btn ealm-btn-outline me-2" onClick={() => setIsCreateModalOpen(false)}>Cancel</button>
                                <button type="submit" className="ealm-btn ealm-btn-primary">Create Campaign</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AssetAuditCampaignsList;

