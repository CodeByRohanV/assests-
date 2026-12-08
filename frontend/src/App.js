import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import AssetLayout from './components/AssetLayout';
import AssetDashboardNew from './pages/AssetManagement/AssetDashboardNew';
import AssetMaster from './pages/AssetManagement/AssetMaster';
import AssetAllocation from './pages/AssetManagement/AssetAllocation';
import AssetMaintenanceTab from './pages/AssetManagement/AssetMaintenanceTab';
import AssetReportsTab from './pages/AssetManagement/AssetReportsTab';
import AssetSettingsTab from './pages/AssetManagement/AssetSettingsTab';
import AssetImportModule from './pages/AssetManagement/AssetImport/AssetImportModule';
import AssetImportHistory from './pages/AssetManagement/AssetImport/AssetImportHistory';
import AssetCategoryManagement from './pages/AssetManagement/AssetCategoryManagement';
import CategoriesV2Page from './pages/AssetManagement/CategoriesV2/CategoriesV2Page';
import MyAssetRequests from './pages/AssetManagement/MyAssetRequests';
import TeamAssetRequests from './pages/AssetManagement/TeamAssetRequests';
import AssetRequestsHub from './pages/AssetManagement/AssetRequestsHub';
import AssetContractsList from './pages/AssetManagement/AssetContractsList';
import ProcurementStage1Placeholder from './pages/AssetManagement/ProcurementV2/ProcurementStage1Placeholder';
import PurchasesPage from './pages/AssetManagement/ProcurementV2/PurchasesPage';
import SuppliersPage from './pages/AssetManagement/ProcurementV2/SuppliersPage';
import DepreciationPage from './pages/AssetManagement/ProcurementV2/DepreciationPage';
import LeasesPage from './pages/AssetManagement/ProcurementV2/LeasesPage';
import DisposalDetailPage from './pages/AssetManagement/ProcurementV2/DisposalDetailPage';
import { ProcurementPermissionsProvider } from './utils/procurementV2';
import { handleSSOCallback, getSSOToken, redirectToLogin, decodeToken } from './auth/SSOHandler';
import assetLogo from './assets/asset_logo.svg';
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
      const claims = decodeToken(token);
      if (claims) {
        const empId = claims.employeeId || claims.sub || claims.email;
        if (empId && !sessionStorage.getItem('employeeId')) {
          sessionStorage.setItem('employeeId', empId);
          sessionStorage.setItem('userId', empId);
        }
        if (claims.name && !sessionStorage.getItem('employeeName')) {
          sessionStorage.setItem('employeeName', claims.name);
        }
        if (claims.role && !sessionStorage.getItem('role')) {
          sessionStorage.setItem('role', claims.role);
        }
      }
      setIsAuthenticated(true);
    } else {
      setIsAuthenticated(false);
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
          <img src={assetLogo} alt="Assets" style={{ height: '48px', marginBottom: '24px', objectFit: 'contain', borderRadius: '8px' }} />
          <div>
            <div className="spinner-border text-primary" role="status" style={{ width: '2.5rem', height: '2.5rem', borderWidth: '0.2em' }}>
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
          <p style={{ marginTop: '16px', color: '#64748B', fontWeight: 500, fontSize: '14px' }}>Loading Asset Portal...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <ProcurementPermissionsProvider>
        <AssetLayout>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/overview" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<AssetDashboardNew />} />
            <Route path="/my-assets" element={<Navigate to="/dashboard" replace />} />
            <Route path="/team-assets" element={<Navigate to="/dashboard" replace />} />

            {/* Requests Module - Commented out per user request */}
            {/*
          <Route path="/requests" element={<AssetRequestsHub />} />
          <Route path="/requests/my" element={<AssetRequestsHub initialTab="my" />} />
          <Route path="/requests/team" element={<AssetRequestsHub initialTab="team" />} />
          <Route path="/requests/all" element={<AssetRequestsHub initialTab="all" />} />
          */}
            <Route path="/requests/*" element={<Navigate to="/dashboard" replace />} />
            <Route path="/requests" element={<Navigate to="/dashboard" replace />} />

          <Route path="/assets" element={<AssetMaster onAssetChange={handleAssetChange} />} />
          <Route
            path="/assets/categories"
            element={process.env.REACT_APP_CATEGORIES_V2 !== 'false' ? <CategoriesV2Page /> : <AssetCategoryManagement />}
          />
          <Route path="/assets/import" element={<AssetImportModule />} />
          <Route path="/assets/import-history" element={<AssetImportHistory />} />
          <Route path="/allocations" element={<AssetAllocation onAssetChange={handleAssetChange} />} />
          <Route path="/maintenance" element={<AssetMaintenanceTab onAssetChange={handleAssetChange} />} />
          <Route path="/procurement" element={<Navigate to="/procurement/purchases" replace />} />
          <Route path="/procurement/purchases" element={<PurchasesPage />} />
          <Route path="/procurement/suppliers" element={<SuppliersPage />} />
          <Route path="/procurement/depreciation" element={<DepreciationPage />} />
          <Route path="/procurement/leases" element={<LeasesPage />} />
          <Route path="/procurement/disposal" element={<DisposalDetailPage />} />
          <Route path="/procurement/disposal/:disposalNumber" element={<DisposalDetailPage />} />
          <Route path="/contracts" element={<AssetContractsList />} />
          <Route path="/settings/procurement-finance" element={<AssetSettingsTab activeSubTab="procurement-finance" />} />
          <Route path="/reports" element={<AssetReportsTab />} />
          <Route path="/settings" element={<Navigate to="/settings/dropdowns" replace />} />
          <Route path="/settings/categories" element={<Navigate to="/assets/categories" replace />} />
          <Route path="/settings/dropdowns" element={<AssetSettingsTab activeSubTab="dropdowns" />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AssetLayout>
      </ProcurementPermissionsProvider>
    </Router>
  );
}

export default App;
