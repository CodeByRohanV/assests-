import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { 
  FiHome, 
  FiBox, 
  FiUsers, 
  FiUser,
  FiClipboard,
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
  { 
    id: 'requests', 
    path: '/requests', 
    label: 'Requests', 
    icon: FiClipboard,
    subItems: [
      { id: 'my-requests', path: '/requests?tab=my', label: 'My Requests', tabKey: 'my' },
      { id: 'team-requests', path: '/requests?tab=team', label: 'Team Requests', tabKey: 'team', badge: '2' },
      { id: 'all-requests', path: '/requests?tab=all', label: 'All Requests', tabKey: 'all', badge: 'Admin' },
    ]
  },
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
    const storedEmpId = sessionStorage.getItem('employeeId') || localStorage.getItem('employeeId') || 'rohan_EMP001';

    setUserName(storedName);
    setEmpId(storedEmpId);
  }, []);

  const currentPath = location.pathname;
  const searchParams = new URLSearchParams(location.search);
  const currentTab = searchParams.get('tab') || (currentPath === '/requests/team' ? 'team' : (currentPath === '/requests/all' ? 'all' : 'my'));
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
            const isRequests = item.id === 'requests';
            const isRequestsActive = currentPath.startsWith('/requests');

            if (item.subItems) {
              return (
                <div key={item.id} className="asset-nav-group">
                  <button
                    onClick={() => navigate(item.path)}
                    className={`asset-nav-item ${isRequestsActive ? 'requests-active' : ''}`}
                    id={`nav-${item.id}`}
                    title={item.label}
                  >
                    <span className="asset-nav-label" style={{ fontWeight: 600 }}>{item.label}</span>
                  </button>
                  <div className="asset-nav-sublist">
                    {item.subItems.map((sub) => {
                      const isSubActive =
                        isRequestsActive &&
                        ((sub.tabKey === 'my' && (currentTab === 'my' || currentPath === '/requests/my')) ||
                         (sub.tabKey === 'team' && (currentTab === 'team' || currentPath === '/requests/team')) ||
                         (sub.tabKey === 'all' && (currentTab === 'all' || currentPath === '/requests/all')));

                      return (
                        <button
                          key={sub.id}
                          onClick={() => navigate(sub.path)}
                          className={`asset-nav-subitem ${isSubActive ? 'active' : ''}`}
                          title={sub.label}
                        >
                          <span className="asset-subitem-label">{sub.label}</span>
                          {sub.badge && (
                            <span className={`asset-subitem-badge ${sub.badge === 'Admin' ? 'admin' : ''}`}>
                              {sub.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            }

            return (
              <button
                key={item.id}
                onClick={() => navigate(item.path)}
                className={`asset-nav-item ${isActive ? 'active' : ''}`}
                id={`nav-${item.id}`}
                title={item.label}
              >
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
