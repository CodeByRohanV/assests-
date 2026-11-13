import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import AssetLayout from './components/AssetLayout';
import AssetDashboardNew from './pages/AssetManagement/AssetDashboardNew';
import AssetMaster from './pages/AssetManagement/AssetMaster';
import AssetAllocation from './pages/AssetManagement/AssetAllocation';
import AssetMaintenanceTab from './pages/AssetManagement/AssetMaintenanceTab';
import AssetProcurementTab from './pages/AssetManagement/AssetProcurementTab';
import AssetReportsTab from './pages/AssetManagement/AssetReportsTab';
import AssetSettingsTab from './pages/AssetManagement/AssetSettingsTab';
import MyAssetRequests from './pages/AssetManagement/MyAssetRequests';
import TeamAssetRequests from './pages/AssetManagement/TeamAssetRequests';
import AssetRequestsHub from './pages/AssetManagement/AssetRequestsHub';
import { handleSSOCallback, getSSOToken, redirectToLogin } from './auth/SSOHandler';
import './App.css';
import './pages/AssetManagement/AssetManagement.css';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);

  useEffect(() => {
    // 1. Check for token in URL or session/local storage
    const token = handleSSOCallback() || 
                  sessionStorage.getItem('scaloz_token') || 
                  sessionStorage.getItem('token') || 
                  localStorage.getItem('scaloz_token') || 
                  localStorage.getItem('token');

    if (token) {
      if (!sessionStorage.getItem('token')) {
        sessionStorage.setItem('token', token);
      }
      if (!sessionStorage.getItem('scaloz_token')) {
        sessionStorage.setItem('scaloz_token', token);
      }
      setIsAuthenticated(true);
    } else {
      // Allow fallback session in development mode or localhost
      const isDev = window.location.hostname === 'localhost' || 
                    window.location.hostname === '127.0.0.1' || 
                    window.location.hostname.endsWith('.localhost');
      if (isDev) {
        // Set mock or admin session for smooth standalone execution
        if (!sessionStorage.getItem('employeeId') || sessionStorage.getItem('tenantId') === 'scaloz-internal' || sessionStorage.getItem('employeeId') === 'EMP001') {
          sessionStorage.setItem('employeeId', 'rohan_EMP001');
          sessionStorage.setItem('employeeName', 'Rohan Admin');
          sessionStorage.setItem('role', 'ADMIN');
          sessionStorage.setItem('tenantId', 'rohan-local-dev');
        }
        if (!sessionStorage.getItem('token')) {
          sessionStorage.setItem('token', 'standalone-dev-token');
          sessionStorage.setItem('scaloz_token', 'standalone-dev-token');
        }
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
      }
    }
    setAuthChecking(false);
  }, []);

  const handleAssetChange = () => {
    console.log('[Asset Inventory] Asset state changed, synced across tabs');
  };

  if (authChecking) {
    return (
      <div style={{
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        height: '100vh',
        background: '#F8FAFC',
        fontFamily: 'Inter, sans-serif'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div className="spinner-border text-primary" role="status" style={{ width: '3rem', height: '3rem' }}>
            <span className="visually-hidden">Loading...</span>
          </div>
          <p style={{ marginTop: '16px', color: '#64748B', fontWeight: 500 }}>Connecting to Scaloz Workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <AssetLayout>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<AssetDashboardNew />} />
          <Route path="/my-assets" element={<MyAssetRequests />} />
          <Route path="/team-assets" element={<TeamAssetRequests />} />
          <Route path="/requests" element={<AssetRequestsHub />} />
          <Route path="/requests/my" element={<AssetRequestsHub initialTab="my" />} />
          <Route path="/requests/team" element={<AssetRequestsHub initialTab="team" />} />
          <Route path="/requests/all" element={<AssetRequestsHub initialTab="all" />} />
          <Route path="/assets" element={<AssetMaster onAssetChange={handleAssetChange} />} />
          <Route path="/allocations" element={<AssetAllocation onAssetChange={handleAssetChange} />} />
          <Route path="/maintenance" element={<AssetMaintenanceTab onAssetChange={handleAssetChange} />} />
          <Route path="/procurement" element={<AssetProcurementTab />} />
          <Route path="/reports" element={<AssetReportsTab />} />
          <Route path="/settings" element={<AssetSettingsTab />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AssetLayout>
    </Router>
  );
}

export default App;
