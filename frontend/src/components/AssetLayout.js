import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  FiHome,
  FiBox,
  FiTool,
  FiShoppingBag,
  FiBarChart2,
  FiSettings,
  FiLogOut,
  FiCheckSquare,
  FiFileText,
  FiSidebar
} from 'react-icons/fi';
import { clearSSOToken } from '../auth/SSOHandler';
import assetLogo from '../assets/asset_logo.svg';
import './AssetLayout.css';

const NAV_ITEMS = [
  { id: 'dashboard', path: '/dashboard', label: 'Dashboard', icon: FiHome, section: 'WORKSPACE' },
  {
    id: 'assets',
    path: '/assets',
    label: 'Asset Register',
    icon: FiBox,
    subItems: [
      { id: 'assets-all', path: '/assets', label: 'All Assets' },
      { id: 'assets-categories', path: '/assets/categories', label: 'Categories' },
      { id: 'assets-import', path: '/assets/import', label: 'Import Assets' },
      { id: 'assets-history', path: '/assets/import-history', label: 'Import History' },
    ]
  },
  { id: 'allocations', path: '/allocations', label: 'Allocations', icon: FiCheckSquare },
  { id: 'maintenance', path: '/maintenance', label: 'Maintenance', icon: FiTool },
  {
    id: 'procurement',
    path: '/procurement/purchases',
    label: 'Procurement',
    icon: FiShoppingBag,
    subItems: [
      { id: 'proc-purchases', path: '/procurement/purchases', label: 'Purchases' },
      { id: 'proc-depreciation', path: '/procurement/depreciation', label: 'Depreciation' },
      { id: 'proc-leases', path: '/procurement/leases', label: 'Leases' },
      { id: 'proc-disposal', path: '/procurement/disposal', label: 'Disposal' },
    ]
  },
  { id: 'contracts', path: '/contracts', label: 'Contracts', icon: FiFileText },
  { id: 'reports', path: '/reports', label: 'Reports', icon: FiBarChart2 },
  {
    id: 'settings',
    path: '/settings/dropdowns',
    label: 'Settings',
    icon: FiSettings,
    section: 'ADMIN'
  },
];

const buildNavItems = () => NAV_ITEMS;

const AssetLayout = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('asset_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleSidebar = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('asset_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const [hoveredNavId, setHoveredNavId] = useState(null);
  const hoverTimeoutRef = useRef(null);

  const handleMouseEnterNav = (id) => {
    if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    setHoveredNavId(id);
  };

  const handleMouseLeaveNav = () => {
    hoverTimeoutRef.current = setTimeout(() => {
      setHoveredNavId(null);
    }, 180);
  };

  const [userName, setUserName] = useState('');
  const [empId, setEmpId] = useState('');

  useEffect(() => {
    // Resolve user info from session/local storage or active JWT claims (no hardcoded fallback)
    let storedName = sessionStorage.getItem('employeeName') || sessionStorage.getItem('name') || localStorage.getItem('employeeName') || '';
    let storedEmpId = sessionStorage.getItem('employeeId') || localStorage.getItem('employeeId') || '';

    if (!storedName || !storedEmpId) {
      const rawToken = sessionStorage.getItem('scaloz_token') || localStorage.getItem('scaloz_token')
        || sessionStorage.getItem('token') || localStorage.getItem('token');
      if (rawToken && rawToken.split('.').length === 3) {
        try {
          const claims = JSON.parse(atob(rawToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
          if (!storedName && claims.name) storedName = claims.name;
          if (!storedEmpId) storedEmpId = claims.employeeId || claims.sub || claims.email || '';
        } catch (e) {
          // Ignore malformed token
        }
      }
    }

    setUserName(storedName);
    setEmpId(storedEmpId);
  }, []);

  const currentPath = location.pathname;

  const isDashboardActive = currentPath === '/' || currentPath.startsWith('/dashboard') || currentPath.startsWith('/overview') || currentPath.startsWith('/my-assets') || currentPath.startsWith('/team-assets');

  const workspaceUrl = process.env.REACT_APP_WORKSPACE_URL || 'http://localhost:3001';

  const handleLogout = () => {
    clearSSOToken();
    window.location.href = `${workspaceUrl}/login`;
  };

  return (
    <div className={`asset-app-container ${isCollapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Enterprise Sidebar */}
      <aside className="asset-sidebar">
        <div className="asset-sidebar-brand">
          <Link to="/dashboard" className="asset-brand-link" title="Assets - Inventory Management">
            <img src={assetLogo} alt="Assets" className="asset-sidebar-logo-img" />
          </Link>
          <button
            type="button"
            className="asset-sidebar-toggle-btn"
            onClick={toggleSidebar}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <FiSidebar />
          </button>
        </div>

        <nav className="asset-sidebar-menu">
          {buildNavItems().map((item) => {
            const isItemActive = item.id === 'dashboard'
              ? isDashboardActive
              : (item.id === 'settings'
                  ? currentPath.startsWith('/settings')
                  : (item.id === 'procurement' ? currentPath.startsWith('/procurement') : currentPath.startsWith(item.path)));

            if (item.subItems) {
              const Icon = item.icon;
              const isHovered = hoveredNavId === item.id;

              return (
                <React.Fragment key={item.id}>
                  {item.section && (
                    <div className="asset-section-header">{item.section}</div>
                  )}
                  <div
                    className={`asset-nav-group ${isHovered ? 'hovered' : ''}`}
                    onMouseEnter={() => handleMouseEnterNav(item.id)}
                    onMouseLeave={handleMouseLeaveNav}
                  >
                    <button
                      onClick={() => navigate(item.path)}
                      className={`asset-nav-item ${isItemActive ? 'active' : ''}`}
                      id={`nav-${item.id}`}
                      title={item.label}
                    >
                      {Icon && <Icon className="asset-nav-icon" />}
                      <span className="asset-nav-label" style={{ fontWeight: 600 }}>{item.label}</span>
                    </button>

                    {/* Indented Sub-items Visible Inside Active Parent */}
                    {isItemActive && (
                      <div className="asset-sidebar-sublist">
                        {item.subItems.map((sub) => {
                          const isSubActive = sub.path === '/assets'
                            ? (currentPath === '/assets' || currentPath === '/assets/')
                            : (currentPath === sub.path
                                || currentPath === `${sub.path}/`
                                || (sub.path === '/procurement/purchases' && currentPath.startsWith('/procurement/suppliers'))
                                || (sub.path !== '/assets' && currentPath.startsWith(`${sub.path}/`)));

                          return (
                            <button
                              key={sub.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(sub.path);
                              }}
                              className={`asset-sidebar-subitem ${isSubActive ? 'active' : ''}`}
                              title={sub.label}
                            >
                              <span className="asset-sidebar-sublabel">{sub.label}</span>
                              {sub.badge && (
                                <span className={`asset-subitem-badge ${sub.badge === 'Admin' ? 'admin' : ''}`}>
                                  {sub.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Floating Flyout Submenu on Hover when item is NOT active */}
                    {!isItemActive && (
                      <div
                        className={`asset-flyout-menu ${isHovered ? 'visible' : ''}`}
                        onMouseEnter={() => handleMouseEnterNav(item.id)}
                        onMouseLeave={handleMouseLeaveNav}
                      >
                        {item.subItems.map((sub) => {
                          const isSubActive = sub.path === '/assets'
                            ? (currentPath === '/assets' || currentPath === '/assets/')
                            : (currentPath === sub.path
                                || currentPath === `${sub.path}/`
                                || (sub.path === '/procurement/purchases' && currentPath.startsWith('/procurement/suppliers'))
                                || (sub.path !== '/assets' && currentPath.startsWith(`${sub.path}/`)));

                          return (
                            <button
                              key={sub.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setHoveredNavId(null);
                                navigate(sub.path);
                              }}
                              className={`asset-flyout-item ${isSubActive ? 'active' : ''}`}
                              title={sub.label}
                            >
                              <span className="asset-flyout-label">{sub.label}</span>
                              {sub.badge && (
                                <span className={`asset-subitem-badge ${sub.badge === 'Admin' ? 'admin' : ''}`}>
                                  {sub.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            }

            const ItemIcon = item.icon;
            return (
              <React.Fragment key={item.id}>
                {item.section && (
                  <div className="asset-section-header">{item.section}</div>
                )}
                <button
                  onClick={() => navigate(item.path)}
                  className={`asset-nav-item ${isItemActive ? 'active' : ''}`}
                  id={`nav-${item.id}`}
                  title={item.label}
                >
                  {ItemIcon && <ItemIcon className="asset-nav-icon" />}
                  <span className="asset-nav-label">{item.label}</span>
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Compact User Footer */}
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

      {/* Main Content Area */}
      <div className="asset-main-wrapper">
        <main className="asset-content-body">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AssetLayout;
