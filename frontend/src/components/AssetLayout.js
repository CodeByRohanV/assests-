import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { 
  FiHome, 
  FiBox, 
  FiUsers, 
  FiUser,
  FiInbox,
  FiTool, 
  FiShoppingBag, 
  FiBarChart2, 
  FiSettings, 
  FiLogOut,
  FiCheckSquare
} from 'react-icons/fi';
import { getTenantSubdomain } from '../utils/tenant';
import { clearSSOToken } from '../auth/SSOHandler';
import './AssetLayout.css';

const NAV_ITEMS = [
  { id: 'dashboard', path: '/dashboard', label: 'Home', icon: FiHome },
  { id: 'my-assets', path: '/my-assets', label: 'My Assets', icon: FiUser },
  { id: 'team-assets', path: '/team-assets', label: 'Team Assets', icon: FiUsers },
  { id: 'requests', path: '/requests', label: 'Requests', icon: FiInbox },
  { id: 'assets', path: '/assets', label: 'All Assets', icon: FiBox },
  { id: 'allocations', path: '/allocations', label: 'Allocations', icon: FiCheckSquare },
  { id: 'maintenance', path: '/maintenance', label: 'Maintenance', icon: FiTool },
  { id: 'procurement', path: '/procurement', label: 'Procurement', icon: FiShoppingBag },
  { id: 'reports', path: '/reports', label: 'Reports', icon: FiBarChart2 },
  { id: 'settings', path: '/settings', label: 'Settings', icon: FiSettings },
];

const AssetLayout = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  
  const [userName, setUserName] = useState('Admin User');
  const [empId, setEmpId] = useState('EMP001');

  useEffect(() => {
    // Resolve user info from session or storage
    const storedName = sessionStorage.getItem('employeeName') || sessionStorage.getItem('name') || localStorage.getItem('employeeName') || 'Rohan Admin';
    const storedEmpId = sessionStorage.getItem('employeeId') || localStorage.getItem('employeeId') || 'EMP001';

    setUserName(storedName);
    setEmpId(storedEmpId);
  }, []);

  const currentPath = location.pathname;
  const activeItem = NAV_ITEMS.find(item => currentPath.startsWith(item.path)) || NAV_ITEMS[0];

  const workspaceUrl = process.env.REACT_APP_WORKSPACE_URL || 'http://localhost:3001';

  const handleLogout = () => {
    clearSSOToken();
    window.location.href = `${workspaceUrl}/login`;
  };

  return (
    <div className="asset-app-container">
      {/* Shrunk Enterprise Sidebar */}
      <aside className="asset-sidebar">
        <div className="asset-sidebar-brand">
          <Link to="/dashboard" className="asset-brand-link">
            <div className="asset-brand-text">
              <div className="asset-brand-title">Scaloz</div>
              <div className="asset-brand-subtitle">Asset Inventory</div>
            </div>
          </Link>
        </div>

        <nav className="asset-sidebar-menu">
          {NAV_ITEMS.map((item) => {
            const isActive = activeItem.id === item.id;
            const IconComponent = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.path)}
                className={`asset-nav-item ${isActive ? 'active' : ''}`}
                id={`nav-${item.id}`}
                title={item.label}
              >
                <IconComponent className="asset-nav-icon" style={{ marginRight: '8px', flexShrink: 0 }} />
                <span className="asset-nav-label">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Compact User Footer - No Connected Apps, Never Scrolls */}
        <div className="asset-sidebar-footer">
          <div className="asset-user-compact">
            <div className="asset-avatar-small">
              {userName.charAt(0).toUpperCase()}
            </div>
            <div className="asset-user-compact-info">
              <div className="asset-user-name-compact" title={userName}>{userName}</div>
              <div className="asset-user-role-compact">{empId}</div>
            </div>
            <button 
              className="asset-logout-btn" 
              onClick={handleLogout}
              title="Logout"
            >
              <FiLogOut />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area - Header Removed, Full Viewport Single Screen */}
      <div className="asset-main-wrapper">
        <main className="asset-content-body">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AssetLayout;
