import { showToast } from '../../utils/toastHelper';
import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

import api from "../../api";
import "./AssetManagement.css";
import EmployeeAssetModal from './EmployeeAssetModal';

const MyAssetRequests = () => {
    const [myAssets, setMyAssets] = useState([]);
    const [loading, setLoading] = useState(false);
    const [assetsLoading, setAssetsLoading] = useState(false);
    const [categories, setCategories] = useState([]);
    
    // New modal states
    const [showDetailsModal, setShowDetailsModal] = useState(false);
    const [activeAsset, setActiveAsset] = useState(null);

    const token = sessionStorage.getItem("token");
    const employeeId = sessionStorage.getItem("employeeId");
    const employeeName = sessionStorage.getItem("employeeName");

    useEffect(() => {
        fetchMyAssets();
        fetchCategories();
    }, []);

    const fetchMyAssets = async () => {
        if (!token || !employeeId) return;
        setAssetsLoading(true);
        try {
            const res = await api.get(`/assets/employee/${employeeId}`);
            setMyAssets(res.data);
        } catch (error) {
            console.error("Error fetching my assets:", error);
            setMyAssets([]);
        } finally {
            setAssetsLoading(false);
        }
    };

    const fetchCategories = async () => {
        try {
            const res = await api.get('/assets/categories');
            setCategories(res.data);
        } catch (error) {
            console.error("Error fetching categories:", error);
        }
    };

    const handleAcknowledge = async (assetId) => {
        try {
            await api.put(`/assets/allocations/${assetId}/acknowledge`);
            // Refresh assets to reflect acknowledgment
            fetchMyAssets();
            showToast("Receipt acknowledged successfully.");
        } catch (error) {
            console.error("Error acknowledging receipt:", error);
            showToast("Failed to acknowledge receipt.");
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        let date;
        if (Array.isArray(dateString) && dateString.length >= 3) {
            date = new Date(dateString[0], dateString[1] - 1, dateString[2]);
        } else {
            date = new Date(dateString);
        }
        if (isNaN(date)) return dateString;
        const dd = String(date.getDate()).padStart(2, '0');
        const mm = String(date.getMonth() + 1).padStart(2, '0');
        return `${dd}-${mm}-${date.getFullYear()}`;
    };

    const getIconForCategory = (categoryName) => {
        const name = (categoryName || '').toLowerCase();
        if (name.includes('laptop') || name.includes('macbook')) return 'bi-laptop';
        if (name.includes('monitor') || name.includes('display')) return 'bi-display';
        if (name.includes('phone') || name.includes('mobile')) return 'bi-phone';
        if (name.includes('keyboard') || name.includes('mouse')) return 'bi-mouse';
        return 'bi-pc-display'; // default
    };

    const getConditionBadge = (asset) => {
        const text = asset.condition || 'Good condition';
        const lower = text.toLowerCase();
        if (lower.includes('repair') || lower.includes('attention')) return { class: 'warning', text: 'Under repair' };
        if (lower.includes('broken') || lower.includes('bad')) return { class: 'danger', text: 'Needs attention' };
        return { class: 'good', text: 'Good condition' };
    };

    const extractSpecs = (asset) => {
        if (!asset || !asset.dynamicValues) return null;
        const specs = [];
        
        const cpuKey = Object.keys(asset.dynamicValues).find(k => k.toLowerCase().includes('processor') || k.toLowerCase().includes('cpu'));
        if (cpuKey && asset.dynamicValues[cpuKey]) specs.push(asset.dynamicValues[cpuKey]);
        
        const ramKey = Object.keys(asset.dynamicValues).find(k => k.toLowerCase().includes('ram') || k.toLowerCase().includes('memory'));
        if (ramKey && asset.dynamicValues[ramKey]) specs.push(asset.dynamicValues[ramKey]);
        
        const storageKey = Object.keys(asset.dynamicValues).find(k => k.toLowerCase().includes('storage') || k.toLowerCase().includes('disk') || k.toLowerCase().includes('ssd'));
        if (storageKey && asset.dynamicValues[storageKey]) specs.push(asset.dynamicValues[storageKey]);
        
        if (specs.length > 0) return specs.join(' • ');
        return null;
    };

    const getWarrantyInfo = (asset) => {
        let warrantyDate = asset?.warrantyTill;
        if (!warrantyDate && asset?.dynamicValues) {
            const wKey = Object.keys(asset.dynamicValues).find(k => k.toLowerCase().includes('warranty') || k.toLowerCase().includes('warranty end'));
            if (wKey) warrantyDate = asset.dynamicValues[wKey];
        }
        if (!warrantyDate) return null;
        
        let dateObj;
        if (Array.isArray(warrantyDate) && warrantyDate.length >= 3) {
            dateObj = new Date(warrantyDate[0], warrantyDate[1] - 1, warrantyDate[2]);
        } else {
            dateObj = new Date(warrantyDate);
        }
        
        if (isNaN(dateObj)) return { text: `Warranty: ${warrantyDate}`, active: true };
        
        const now = new Date();
        const formatDateObj = (d) => {
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            return `${dd}-${mm}-${d.getFullYear()}`;
        };
        const isActive = dateObj >= now;
        return { 
            text: isActive ? `Covered (Expires ${formatDateObj(dateObj)})` : `Out of Warranty (Expired ${formatDateObj(dateObj)})`, 
            active: isActive 
        };
    };

    return (
        <>

            <div className="ealm-content-wrapper">

                {/* Currently Assigned Assets Section */}
                        {/* Currently Assigned Assets Section */}
                        {assetsLoading ? (
                            <div style={{ textAlign: 'center', padding: '40px', color: '#64748b' }}>Loading assets...</div>
                        ) : myAssets.length > 0 ? (
                    <>
                        <div className="ealm-asset-cards-grid">
                            {myAssets.map(asset => {
                                const conditionInfo = getConditionBadge(asset);
                                return (
                                    <div className="ealm-asset-card" key={asset.id}>
                                        <div className="ealm-asset-card-header">
                                            <div className="ealm-asset-card-info">
                                                <div className="ealm-asset-icon-circle">
                                                    <i className={`bi ${getIconForCategory(asset.categoryName)}`}></i>
                                                </div>
                                                <div>
                                                    <div className="ealm-asset-title">
                                                        {asset.assetName || 
                                                         (asset.dynamicValues && (asset.dynamicValues['Asset Model Name'] || asset.dynamicValues['Model'] || asset.dynamicValues['Item Name'] || asset.dynamicValues['Asset Name'])) || 
                                                         (asset.categoryName && asset.categoryName !== 'Uncategorized' ? asset.categoryName : 'Uncategorized Asset')}
                                                    </div>
                                                    <div className="ealm-asset-subtitle">Assigned {formatDate(asset.assignedDate)}</div>
                                                </div>
                                            </div>
                                            <div className={`ealm-asset-condition ${conditionInfo.class}`}>
                                                {conditionInfo.text}
                                            </div>
                                        </div>

                                        <div className="ealm-asset-card-divider"></div>

                                        <div className="ealm-asset-card-actions">
                                            <button className="ealm-btn ealm-btn-outline" onClick={() => { setActiveAsset(asset); setShowDetailsModal(true); }} style={{ width: '100%' }}>
                                                <i className="bi bi-info-circle"></i> View details
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                ) : (
                    <div className="ealm-empty-state" style={{ marginBottom: '48px' }}>
                        <i className="bi bi-pc-display" />
                        <h4>No Assets Assigned</h4>
                        <p>You currently do not have any IT assets assigned to you.</p>
                    </div>
                )}







                {/* Asset Details Modal */}
                {showDetailsModal && activeAsset && (
                    <EmployeeAssetModal
                        asset={activeAsset}
                        onClose={() => setShowDetailsModal(false)}
                    />
                )}
            </div>
        </>
    );
};

export default MyAssetRequests;

