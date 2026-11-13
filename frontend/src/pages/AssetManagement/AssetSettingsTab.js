import React from 'react';
import AssetDropdownManagement from './AssetDropdownManagement';
import './AssetManagement.css';

const AssetSettingsTab = () => {

    return (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
            <div style={{ flexShrink: 0, marginBottom: '12px' }}>
                <h3 style={{ margin: 0, fontSize: '1.22rem', fontWeight: '700', color: '#0f172a', letterSpacing: '-0.01em' }}>System Configuration</h3>
                <p style={{ margin: '3px 0 0 0', fontSize: '0.84rem', color: '#64748b', fontWeight: '500' }}>Manage asset categories, dynamic fields, and global dropdown options</p>
            </div>

            <div style={{ display: 'flex', flex: 1, minHeight: 0, flexDirection: 'column', overflow: 'hidden' }}>
                <AssetDropdownManagement />
            </div>
        </div>
    );
};

export default AssetSettingsTab;
