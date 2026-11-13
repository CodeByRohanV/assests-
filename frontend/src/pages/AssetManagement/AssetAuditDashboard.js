import React, { useState, useEffect } from 'react';
import api from '../../api';

const AssetAuditDashboard = () => {
    const [stats, setStats] = useState({
        activeAudits: 0,
        completedAudits: 0,
        assetsVerified: 0,
        missingAssets: 0,
        mismatchedAssets: 0,
        overallProgress: 0
    });
    const [loading, setLoading] = useState(true);

    const token = sessionStorage.getItem("token");

    useEffect(() => {
        fetchDashboardStats();
    }, []);

    const fetchDashboardStats = async () => {
        setLoading(true);
        try {
            // Fetch all campaigns
            const campaignsRes = await api.get('/asset-audit-campaigns', {
                headers: { Authorization: `Bearer ${token}` }
            });
            const campaigns = campaignsRes.data;
            
            let active = 0;
            let completed = 0;
            let totalVerified = 0;
            let totalMissing = 0;
            let totalMismatch = 0;
            let totalItems = 0;

            for (const campaign of campaigns) {
                if (campaign.status === 'IN_PROGRESS') active++;
                if (campaign.status === 'COMPLETED' || campaign.status === 'CLOSED') completed++;
                
                // Fetch items for each campaign to aggregate stats (in a real app, this should be a backend endpoint)
                try {
                    const itemsRes = await api.get(`/asset-audit-campaigns/${campaign.id}/items`, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    const items = itemsRes.data;
                    totalItems += items.length;
                    
                    items.forEach(item => {
                        if (item.verificationStatus === 'VERIFIED') totalVerified++;
                        if (item.verificationStatus === 'MISSING') totalMissing++;
                        if (item.verificationStatus === 'LOCATION_MISMATCH' || item.verificationStatus === 'CUSTODIAN_MISMATCH') totalMismatch++;
                    });
                } catch (e) {
                    console.error("Error fetching items for campaign", campaign.id);
                }
            }

            const processed = totalVerified + totalMissing + totalMismatch;
            const progress = totalItems > 0 ? (processed / totalItems) * 100 : 0;

            setStats({
                activeAudits: active,
                completedAudits: completed,
                assetsVerified: totalVerified,
                missingAssets: totalMissing,
                mismatchedAssets: totalMismatch,
                overallProgress: Math.round(progress)
            });

        } catch (error) {
            console.error("Error fetching dashboard stats", error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <div className="text-center py-5"><div className="spinner-border text-primary"></div></div>;
    }

    return (
        <div className="audit-dashboard-container">
            <h4 style={{ margin: '0 0 20px 0', color: '#1e293b', fontWeight: '600' }}>Audit Dashboard</h4>
            
            <div className="row g-4 mb-4">
                <div className="col-md-3">
                    <div className="ealm-card" style={{ padding: '20px', borderLeft: '4px solid #3b82f6', background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                        <div className="text-muted" style={{ fontSize: '0.85rem', fontWeight: 'bold', textTransform: 'uppercase' }}>Active Audits</div>
                        <div style={{ fontSize: '2rem', fontWeight: '700', color: '#1e293b', marginTop: '10px' }}>{stats.activeAudits}</div>
                    </div>
                </div>
                <div className="col-md-3">
                    <div className="ealm-card" style={{ padding: '20px', borderLeft: '4px solid #22c55e', background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                        <div className="text-muted" style={{ fontSize: '0.85rem', fontWeight: 'bold', textTransform: 'uppercase' }}>Assets Verified</div>
                        <div style={{ fontSize: '2rem', fontWeight: '700', color: '#1e293b', marginTop: '10px' }}>{stats.assetsVerified}</div>
                    </div>
                </div>
                <div className="col-md-3">
                    <div className="ealm-card" style={{ padding: '20px', borderLeft: '4px solid #ef4444', background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                        <div className="text-muted" style={{ fontSize: '0.85rem', fontWeight: 'bold', textTransform: 'uppercase' }}>Missing Assets</div>
                        <div style={{ fontSize: '2rem', fontWeight: '700', color: '#1e293b', marginTop: '10px' }}>{stats.missingAssets}</div>
                    </div>
                </div>
                <div className="col-md-3">
                    <div className="ealm-card" style={{ padding: '20px', borderLeft: '4px solid #f59e0b', background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                        <div className="text-muted" style={{ fontSize: '0.85rem', fontWeight: 'bold', textTransform: 'uppercase' }}>Mismatched</div>
                        <div style={{ fontSize: '2rem', fontWeight: '700', color: '#1e293b', marginTop: '10px' }}>{stats.mismatchedAssets}</div>
                    </div>
                </div>
            </div>

            <div className="ealm-card" style={{ padding: '24px', background: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                <h6 style={{ fontWeight: '600', color: '#334155', marginBottom: '15px' }}>Overall Completion Progress</h6>
                <div className="d-flex align-items-center">
                    <div style={{ flex: 1, background: '#e2e8f0', borderRadius: 8, height: '12px', overflow: 'hidden' }}>
                        <div style={{ width: `${stats.overallProgress}%`, background: '#3b82f6', height: '100%', transition: 'width 1s ease-in-out' }}></div>
                    </div>
                    <div style={{ marginLeft: '15px', fontWeight: 'bold', color: '#1e293b' }}>
                        {stats.overallProgress}%
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AssetAuditDashboard;
