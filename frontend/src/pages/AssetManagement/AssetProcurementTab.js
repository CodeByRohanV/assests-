import React, { useState } from 'react';
import AssetVendorsList from './AssetVendorsList';
import AssetPurchaseOrdersList from './AssetPurchaseOrdersList';
import AssetContractsList from './AssetContractsList';
import AssetGoodsReceiptsList from './AssetGoodsReceiptsList';
import AssetPendingRegistrationsList from './AssetPendingRegistrationsList';

const AssetProcurementTab = () => {
    const [activeSubTab, setActiveSubTab] = useState('vendors');

    const renderContent = () => {
        switch (activeSubTab) {
            case 'vendors':
                return <AssetVendorsList />;
            case 'purchase_orders':
                return <AssetPurchaseOrdersList />;
            case 'contracts':
                return <AssetContractsList />;
            case 'goods_receipts':
                return <AssetGoodsReceiptsList />;
            case 'pending_registrations':
                return <AssetPendingRegistrationsList />;
            default:
                return <AssetVendorsList />;
        }
    };

    return (
        <div className="procurement-tab-container" style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
            <div className="ealm-tabs-wrapper" style={{ marginBottom: '10px', display: 'flex', flexWrap: 'nowrap', justifyContent: 'space-between', gap: '4px', width: '100%', boxSizing: 'border-box', overflow: 'visible', flexShrink: 0 }}>
                <button
                    className={`ealm-tab ${activeSubTab === 'vendors' ? 'active' : ''}`}
                    onClick={() => setActiveSubTab('vendors')}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', padding: '8px 6px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                >
                    <i className="bi bi-shop"></i> Vendor Directory
                </button>
                <button
                    className={`ealm-tab ${activeSubTab === 'purchase_orders' ? 'active' : ''}`}
                    onClick={() => setActiveSubTab('purchase_orders')}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', padding: '8px 6px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                >
                    <i className="bi bi-file-earmark-text"></i> Purchase Orders
                </button>
                <button
                    className={`ealm-tab ${activeSubTab === 'contracts' ? 'active' : ''}`}
                    onClick={() => setActiveSubTab('contracts')}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', padding: '8px 6px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                >
                    <i className="bi bi-file-earmark-check"></i> Contracts
                </button>
                <button
                    className={`ealm-tab ${activeSubTab === 'goods_receipts' ? 'active' : ''}`}
                    onClick={() => setActiveSubTab('goods_receipts')}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', padding: '8px 6px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                >
                    <i className="bi bi-box-arrow-in-down"></i> Goods Receipts
                </button>
                <button
                    className={`ealm-tab ${activeSubTab === 'pending_registrations' ? 'active' : ''}`}
                    onClick={() => setActiveSubTab('pending_registrations')}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px', padding: '8px 6px', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                >
                    <i className="bi bi-clipboard-check"></i> Pending Registration
                </button>
            </div>
            
            <div className="procurement-content-wrapper" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                {renderContent()}
            </div>
        </div>
    );
};

export default AssetProcurementTab;
