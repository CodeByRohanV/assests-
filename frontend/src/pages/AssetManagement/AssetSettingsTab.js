import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AssetDropdownManagement from './AssetDropdownManagement';
import AssetCategoryManagement from './AssetCategoryManagement';
import CategoriesV2Page from './CategoriesV2/CategoriesV2Page';
import ProcurementFinanceSettingsPage from './ProcurementV2/ProcurementFinanceSettingsPage';
import './AssetManagement.css';

const AssetSettingsTab = ({ activeSubTab }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const queryParams = new URLSearchParams(location.search);

    let activeTab = activeSubTab;
    if (!activeTab) {
        if (location.pathname.includes('/procurement-finance') || queryParams.get('tab') === 'procurement-finance') {
            activeTab = 'procurement-finance';
        } else if (location.pathname.includes('/dropdowns') || queryParams.get('tab') === 'dropdowns') {
            activeTab = 'dropdowns';
        } else {
            activeTab = 'categories';
        }
    }

    const headerTitle = activeTab === 'categories'
        ? 'Categories & Sub-Categories'
        : (activeTab === 'procurement-finance'
            ? 'Procurement Configuration'
            : 'Dropdown Options & Columns');

    const headerDesc = activeTab === 'categories'
        ? 'Configure asset categories, sub-categories, dynamic specifications, and depreciation rules'
        : (activeTab === 'procurement-finance'
            ? 'Configure procurement limits, cost centres, legal entities, approval routing, roles, and Scaloz Books sync'
            : 'Configure global dropdown options, statuses, vendors, and custom columns');

    return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
            <div style={{ flexShrink: 0, marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                    <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '700', color: '#0f172a', letterSpacing: '-0.01em' }}>
                        {headerTitle}
                    </h3>
                    <p style={{ margin: '4px 0 0 0', fontSize: '0.84rem', color: '#64748b', fontWeight: '500' }}>
                        {headerDesc}
                    </p>
                </div>

                {activeTab !== 'categories' && (
                    <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: '4px', borderRadius: '8px', gap: '4px' }}>
                        <button
                            type="button"
                            onClick={() => navigate('/settings/dropdowns')}
                            style={{
                                border: 'none',
                                borderRadius: '6px',
                                padding: '6px 12px',
                                fontSize: '12.5px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                background: activeTab === 'dropdowns' ? '#1d6774' : 'transparent',
                                color: activeTab === 'dropdowns' ? '#ffffff' : '#475569',
                            }}
                        >
                            Dropdown Options &amp; Columns
                        </button>
                        {/* <button
                            type="button"
                            onClick={() => navigate('/settings/procurement-finance')}
                            style={{
                                border: 'none',
                                borderRadius: '6px',
                                padding: '6px 12px',
                                fontSize: '12.5px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                background: activeTab === 'procurement-finance' ? '#1d6774' : 'transparent',
                                color: activeTab === 'procurement-finance' ? '#ffffff' : '#475569',
                            }}
                        >
                            Procurement
                        </button> */}
                    </div>
                )}
            </div>

            <div style={{ display: 'flex', flex: 1, minHeight: 0, flexDirection: 'column', overflow: 'auto' }}>
                {activeTab === 'categories' ? (
                    process.env.REACT_APP_CATEGORIES_V2 !== 'false' ? (
                        <CategoriesV2Page />
                    ) : (
                        <AssetCategoryManagement />
                    )
                ) : activeTab === 'procurement-finance' ? (
                    <ProcurementFinanceSettingsPage />
                ) : (
                    <AssetDropdownManagement />
                )}
            </div>
        </div>
    );
};

export default AssetSettingsTab;
