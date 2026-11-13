import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Sidebar from '../Sidebar.js';
import MyAssetRequests from './MyAssetRequests';
import TeamAssetRequests from './TeamAssetRequests';
import api from '../../api';
import './AssetManagement.css';

const AssetManagement = () => {
    const navigate = useNavigate();
    const location = useLocation();

    // Determine roles from session
    const [roles, setRoles] = useState(() => {
        try {
            return JSON.parse(sessionStorage.getItem('sidebar_roles') || '{}');
        } catch {
            return {};
        }
    });

    useEffect(() => {
        const empId = sessionStorage.getItem("employeeId") || localStorage.getItem("employeeId");
        const token = sessionStorage.getItem("token") || localStorage.getItem("token");
        if (empId && token) {
            api.get(`/access/assigned-ids/${empId}`, {
                headers: { "Authorization": `Bearer ${token}` }
            }).then(res => {
                if (res?.data) {
                    setRoles(prev => ({ ...prev, ...res.data }));
                    sessionStorage.setItem("sidebar_roles", JSON.stringify(res.data));
                }
            }).catch(() => {});
        }
    }, []);

    const userRole = (sessionStorage.getItem('role') || '').toUpperCase();
    const isManager = Boolean(
        roles.manager ||
        roles.hasReports ||
        userRole === 'MANAGER' ||
        userRole === 'ADMIN' ||
        userRole === 'IT_ADMIN' ||
        userRole === 'HR' ||
        roles.hr ||
        roles.admin
    );

    const TOP_TABS = [
        { id: 'my', label: 'My Assets', icon: 'bi-person-badge' }
    ];
    if (isManager) {
        TOP_TABS.push({ id: 'team', label: 'Team Assets', icon: 'bi-people' });
    }

    const [activeTab, setActiveTab] = useState(() => {
        const savedTab = sessionStorage.getItem('ealmUnifiedTab');
        return (savedTab && (savedTab === 'my' || (savedTab === 'team' && isManager))) ? savedTab : 'my';
    });

    useEffect(() => {
        sessionStorage.setItem('ealmUnifiedTab', activeTab);
    }, [activeTab]);

    // Handle navigation state from sidebar or other links
    useEffect(() => {
        if (location.state?.activeTab) {
            let tab = location.state.activeTab;
            if (tab === 'team' && isManager) {
                setActiveTab('team');
            } else {
                setActiveTab('my');
            }
        }
    }, [location.state, isManager]);

    const renderContent = () => {
        switch (activeTab) {
            case 'team':
                return isManager ? <TeamAssetRequests /> : <MyAssetRequests />;
            case 'my':
            default:
                return <MyAssetRequests />;
        }
    };

    return (
        <Sidebar>
            <div className="ealm-container" style={{ padding: '24px 32px' }}>
                {/* Header & Tab Selector */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '20px',
                    paddingBottom: '16px',
                    borderBottom: '1px solid #E2E8F0',
                    flexWrap: 'wrap',
                    gap: '12px'
                }}>
                    <div>
                        <h2 style={{ fontSize: '24px', fontWeight: '700', color: '#1e293b', margin: '0 0 4px 0' }}>
                            {activeTab === 'team' ? 'Team Assets' : 'My Assets'}
                        </h2>
                        <p style={{ fontSize: '14px', color: '#64748b', margin: 0 }}>
                            {activeTab === 'team' 
                                ? 'View and track all hardware and software assets allocated to your team members.' 
                                : 'View your currently assigned company assets and submit asset return or upgrade requests.'}
                        </p>
                    </div>

                    {/* Top Level Tabs for users with access to both */}
                    {isManager && (
                        <div style={{
                            display: 'inline-flex',
                            background: '#F1F5F9',
                            padding: '4px',
                            borderRadius: '10px',
                            border: '1px solid #E2E8F0'
                        }}>
                            {TOP_TABS.map(tab => {
                                const isActive = activeTab === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        onClick={() => setActiveTab(tab.id)}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '8px',
                                            padding: '8px 16px',
                                            border: 'none',
                                            borderRadius: '8px',
                                            fontSize: '14px',
                                            fontWeight: isActive ? 600 : 500,
                                            color: isActive ? '#0B7F72' : '#64748B',
                                            background: isActive ? '#FFFFFF' : 'transparent',
                                            boxShadow: isActive ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s ease'
                                        }}
                                    >
                                        <i className={`bi ${tab.icon}`} style={{ fontSize: '14px' }}></i>
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Content Area */}
                <div>
                    {renderContent()}
                </div>
            </div>
        </Sidebar>
    );
};

export default AssetManagement;
