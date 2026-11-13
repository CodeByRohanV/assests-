import React, { useState, useEffect } from 'react';
import AssetAuditDashboard from './AssetAuditDashboard';
import AssetAuditCampaignsList from './AssetAuditCampaignsList';
import AssetAuditExecution from './AssetAuditExecution';
import AssetAuditExceptions from './AssetAuditExceptions';
import './AssetManagement.css';

const AssetAuditsTab = () => {
    const [activeSubTab, setActiveSubTab] = useState('dashboard');

    const renderContent = () => {
        switch (activeSubTab) {
            case 'dashboard':
                return <AssetAuditDashboard />;
            case 'campaigns':
                return <AssetAuditCampaignsList />;
            case 'execution':
                return <AssetAuditExecution />;
            case 'exceptions':
                return <AssetAuditExceptions />;
            case 'reports':
                return <div>Audit Reports Coming Soon...</div>;
            default:
                return <div>Audit Dashboard Coming Soon...</div>;
        }
    };

    return (
        <div className="procurement-tab-container">
            <div className="ealm-tabs-wrapper" style={{ marginBottom: '20px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                    className={`ealm-tab ${activeSubTab === 'dashboard' ? 'active' : ''}`}
                    onClick={() => setActiveSubTab('dashboard')}
                >
                    <i className="bi bi-grid-1x2"></i> Dashboard
                </button>
                <button
                    className={`ealm-tab ${activeSubTab === 'campaigns' ? 'active' : ''}`}
                    onClick={() => setActiveSubTab('campaigns')}
                >
                    <i className="bi bi-card-checklist"></i> Audit Campaigns
                </button>
                <button
                    className={`ealm-tab ${activeSubTab === 'execution' ? 'active' : ''}`}
                    onClick={() => setActiveSubTab('execution')}
                >
                    <i className="bi bi-upc-scan"></i> Audit Execution
                </button>
                <button
                    className={`ealm-tab ${activeSubTab === 'exceptions' ? 'active' : ''}`}
                    onClick={() => setActiveSubTab('exceptions')}
                >
                    <i className="bi bi-exclamation-triangle"></i> Exceptions
                </button>
                <button
                    className={`ealm-tab ${activeSubTab === 'reports' ? 'active' : ''}`}
                    onClick={() => setActiveSubTab('reports')}
                >
                    <i className="bi bi-graph-up"></i> Reports
                </button>
            </div>
            
            <div className="procurement-content-wrapper">
                {renderContent()}
            </div>
        </div>
    );
};

export default AssetAuditsTab;
