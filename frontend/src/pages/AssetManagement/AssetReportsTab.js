import React, { useState, useEffect } from 'react';
import api from "../../api";
import ToastNotification from "../../components/ToastNotification";
import './AssetManagement.css';
import InventoryReportFilterModal from './InventoryReportFilterModal';

const AssetReportsTab = () => {
    const [assets, setAssets] = useState([]);
    const [allocations, setAllocations] = useState([]);
    const [loading, setLoading] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [loadingExports, setLoadingExports] = useState({});
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [toast, setToast] = useState({ isOpen: false, message: '', type: 'success' });
    const token = sessionStorage.getItem("token");

    const showToast = (message, type = 'success') => {
        setToast({ isOpen: true, message, type });
    };

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        if (!token) return;
        setLoading(true);
        try {
            const [assetsRes, allocationsRes] = await Promise.all([
                api.get('/assets', { headers: { Authorization: `Bearer ${token}` } }),
                api.get('/assets/allocations', { headers: { Authorization: `Bearer ${token}` } })
            ]);
            setAssets(Array.isArray(assetsRes.data) ? assetsRes.data : []);
            setAllocations(Array.isArray(allocationsRes.data) ? allocationsRes.data : []);
        } catch (error) {
            console.error("Error fetching report data", error);
            showToast("Failed to fetch report data", 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleExportDeleted = async () => {
        if (!token) return;
        const loadingKey = 'deleted_csv';
        setLoadingExports(prev => ({ ...prev, [loadingKey]: true }));
        try {
            const res = await api.get('/assets/deleted', { headers: { Authorization: `Bearer ${token}` } });
            const list = Array.isArray(res.data) ? res.data : [];
            if (list.length === 0) {
                showToast("No deleted assets to export", 'warning');
                return;
            }
            const rows = list.map(asset => {
                const dv = asset.dynamicValues || {};
                return {
                    'Asset Model': asset.assetModelName || dv['Asset Model Name'] || dv['Model Name'] || asset.name || '-',
                    'Category': asset.category?.name || dv['Category'] || '-',
                    'Serial Number': asset.serialNumber || dv['Serial Number'] || '-',
                    'Location': asset.location || dv['Location'] || '-',
                    'Status': asset.status || dv['Status'] || dv['Asset Status'] || '-',
                    'Price': asset.price ?? dv['Price'] ?? ''
                };
            });
            downloadCSV('deleted_assets_report', rows);
            showToast("Deleted assets report exported successfully", 'success');
        } catch (error) {
            console.error("Error exporting deleted assets", error);
            showToast("Failed to export deleted assets", 'error');
        } finally {
            setLoadingExports(prev => ({ ...prev, [loadingKey]: false }));
        }
    };

    const downloadCSV = (filename, rows) => {
        if (!rows || !rows.length) {
            showToast("No data to export", 'warning');
            return;
        }

        let headersSet = new Set();
        rows.forEach(row => Object.keys(row).forEach(key => headersSet.add(key)));
        const headers = Array.from(headersSet);

        const formatValue = (val) => {
            if (val === null || val === undefined) return '';
            if (typeof val === 'object') {
                if (val.name) return val.name;
                if (val.firstName) return `${val.firstName} ${val.lastName || ''}`.trim();
                if (val.employeeId) return val.employeeId;
                return JSON.stringify(val).replace(/"/g, '""');
            }
            return String(val).replace(/"/g, '""');
        };

        const columnLabels = {
            assetTag: 'Asset Tag',
            name: 'Asset Name',
            category: 'Category',
            ownershipModel: 'Ownership Model',
            status: 'Status',
            assignedTo: 'Assigned To',
            price: 'Price'
        };

        const csvContent = [
            headers.map(h => columnLabels[h] || h).join(','),
            ...rows.map(row => 
                headers.map(header => {
                    const value = formatValue(row[header]);
                    return `"${value}"`;
                }).join(',')
            )
        ].join('\n');

        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `${filename}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const handleGenerateReport = async (payload) => {
        setIsGenerating(true);
        try {
            const res = await api.post('/v1/reports/inventory', payload, { headers: { Authorization: `Bearer ${token}` } });
            if (res.data && res.data.length > 0) {
                downloadCSV('Inventory_Utilization_Report', res.data);
                setIsModalOpen(false);
                showToast("Report generated successfully", 'success');
            } else {
                showToast("No records match the selected filters", 'warning');
            }
        } catch (error) {
            console.error("Error generating report", error);
            showToast("Failed to generate report", 'error');
        } finally {
            setIsGenerating(false);
        }
    };

    const handleExport = async (endpoint, defaultFilename, format = 'csv') => {
        const loadingKey = `${endpoint}_${format}`;
        setLoadingExports(prev => ({ ...prev, [loadingKey]: true }));
        try {
            const res = await api.get(`/v1/reports/${endpoint}/export?format=${format}`, { 
                headers: { Authorization: `Bearer ${token}` },
                responseType: 'blob' 
            });
            const filename = `${defaultFilename}.csv`;
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
            showToast("Report exported successfully", 'success');
        } catch (error) {
            console.error(`Error exporting ${endpoint}`, error);
            showToast("Failed to generate report", 'error');
        } finally {
            setLoadingExports(prev => ({ ...prev, [loadingKey]: false }));
        }
    };

    const uniqueCategories = [...new Set(assets.map(a => a.category?.name).filter(Boolean))];
    const uniqueStatuses = [...new Set(assets.map(a => a.status).filter(Boolean))];
    const uniqueOwnershipModels = [...new Set(assets.map(a => a.dynamicValues?.['Ownership Model']).filter(Boolean))];

    const reportsList = [
        {
            key: 'inventory',
            title: 'Asset Inventory & Utilization',
            icon: 'bi-box-seam',
            iconColor: '#3b82f6',
            description: 'Generate a dynamic report of assets including assignments, depreciation, and ownership models.',
            isModal: true
        },
        {
            key: 'issues',
            endpoint: 'issues',
            filename: 'missing_assets_report',
            title: 'Missing / Damaged Assets',
            icon: 'bi-exclamation-triangle',
            iconColor: '#ef4444',
            description: 'Report of all assets currently flagged as LOST, MISSING, DAMAGED, or UNDER_REPAIR.'
        },
        {
            key: 'allocations',
            endpoint: 'allocations',
            filename: 'allocation_history',
            title: 'Allocation History',
            icon: 'bi-clock-history',
            iconColor: '#8b5cf6',
            description: 'Historical log of all asset assignments and returns by employees.'
        },
        {
            key: 'deleted',
            title: 'Deleted Assets',
            icon: 'bi-trash',
            iconColor: '#dc2626',
            description: 'Audit report of all soft-deleted assets removed from active inventory.',
            isDeletedExport: true
        }
    ];

    return (
        <div className="ealm-tab-content" style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
            <ToastNotification 
                isOpen={toast.isOpen} 
                message={toast.message} 
                type={toast.type} 
                onClose={() => setToast({ ...toast, isOpen: false })} 
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexShrink: 0 }}>
                <div>
                    <h3 style={{ margin: 0, fontSize: '1.2rem', color: '#1e293b' }}>Report Generation Workspace</h3>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748b' }}>Configure and export enterprise compliance and financial reports</p>
                </div>
            </div>

            {loading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Loading report data...</div>
            ) : (
                <>
                    <InventoryReportFilterModal 
                        isOpen={isModalOpen}
                        onClose={() => setIsModalOpen(false)}
                        onGenerate={handleGenerateReport}
                        uniqueCategories={uniqueCategories}
                        uniqueStatuses={uniqueStatuses}
                        uniqueOwnershipModels={uniqueOwnershipModels}
                    />

                    <div className="enterprise-table-wrapper" style={{ marginTop: '4px', flex: 1, minHeight: 0, overflowY: 'auto' }}>
                        <table className="enterprise-table">
                            <thead>
                                <tr>
                                    <th style={{ width: '28%' }}>Report Type</th>
                                    <th style={{ width: '47%' }}>Description</th>
                                    <th style={{ width: '25%', textAlign: 'right' }}>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {reportsList.map(report => (
                                    <tr key={report.key}>
                                        <td>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                <i className={`bi ${report.icon}`} style={{ color: report.iconColor, fontSize: '1.2rem' }}></i>
                                                <span style={{ fontWeight: '500', color: '#1e293b' }}>{report.title}</span>
                                            </div>
                                        </td>
                                        <td style={{ color: '#64748b', fontSize: '0.9rem' }}>
                                            {report.description}
                                        </td>
                                        <td style={{ textAlign: 'right' }}>
                                            {report.isModal ? (
                                                <button 
                                                    className="ealm-btn ealm-btn-outline" 
                                                    style={{ padding: '6px 14px', fontSize: '0.85rem' }} 
                                                    onClick={() => setIsModalOpen(true)} 
                                                    disabled={isGenerating}
                                                >
                                                    {isGenerating ? '⏳ Generating...' : <><i className="bi bi-download me-1"></i> Export CSV</>}
                                                </button>
                                            ) : report.isDeletedExport ? (
                                                <button 
                                                    className="ealm-btn ealm-btn-outline" 
                                                    style={{ padding: '6px 14px', fontSize: '0.85rem' }} 
                                                    onClick={handleExportDeleted} 
                                                    disabled={loadingExports['deleted_csv']}
                                                >
                                                    {loadingExports['deleted_csv'] ? '⏳ Generating...' : <><i className="bi bi-download me-1"></i> Export CSV</>}
                                                </button>
                                            ) : (
                                                <button 
                                                    className="ealm-btn ealm-btn-outline" 
                                                    style={{ padding: '6px 14px', fontSize: '0.85rem' }} 
                                                    onClick={() => handleExport(report.endpoint, report.filename, 'csv')} 
                                                    disabled={loadingExports[`${report.endpoint}_csv`]}
                                                >
                                                    {loadingExports[`${report.endpoint}_csv`] ? '⏳ Generating...' : <><i className="bi bi-download me-1"></i> Export CSV</>}
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
};

export default AssetReportsTab;
