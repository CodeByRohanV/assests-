import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    FiClock,
    FiFileText,
    FiCheckCircle,
    FiAlertTriangle,
    FiXCircle,
    FiEye,
    FiDownload,
    FiRefreshCw,
    FiSearch,
    FiFilter,
    FiArrowLeft,
    FiUploadCloud
} from 'react-icons/fi';
import api from '../../../api';
import './AssetImport.css';
import '../CategoriesV2/CategoriesV2.css';

const AssetImportHistory = ({ onBackToImport }) => {
    const navigate = useNavigate();
    const [historyList, setHistoryList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');

    // Selected record for detail drawer
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [showDrawer, setShowDrawer] = useState(false);

    const fetchHistory = async () => {
        setLoading(true);
        try {
            const res = await api.get('/assets/import/history');
            setHistoryList(res.data || []);
        } catch (err) {
            console.error('Failed to fetch import history:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchHistory();
    }, []);

    const formatDate = (dateStr) => {
        if (!dateStr) return 'N/A';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            const dd = String(d.getDate()).padStart(2, '0');
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const hh = String(d.getHours()).padStart(2, '0');
            const min = String(d.getMinutes()).padStart(2, '0');
            return `${dd}-${mm}-${d.getFullYear()} ${hh}:${min}`;
        } catch {
            return dateStr;
        }
    };

    const formatFileSize = (bytes) => {
        if (!bytes || bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    const openDetails = (record) => {
        setSelectedRecord(record);
        setShowDrawer(true);
    };

    const downloadErrorsForRecord = (record) => {
        if (!record || !record.errorReportJson) return;
        try {
            const errorList = JSON.parse(record.errorReportJson);
            if (!errorList || errorList.length === 0) {
                alert('No error entries found for this batch.');
                return;
            }
            const csvRows = [];
            csvRows.push(['Row Number', 'Serial Number', 'Action Taken', 'Failure Reason']);
            errorList.forEach(err => {
                csvRows.push([
                    err.rowNumber || '',
                    `"${(err.serialNumber || '').replace(/"/g, '""')}"`,
                    err.action || '',
                    `"${(err.reason || '').replace(/"/g, '""')}"`
                ]);
            });
            const csvContent = "data:text/csv;charset=utf-8," + csvRows.map(e => e.join(",")).join("\n");
            const encodedUri = encodeURI(csvContent);
            const link = document.createElement("a");
            link.setAttribute("href", encodedUri);
            link.setAttribute("download", `import_errors_${record.batchId || 'batch'}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (err) {
            alert('Failed to generate error report: ' + err.message);
        }
    };

    const filteredRecords = historyList.filter(rec => {
        if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
        if (!searchTerm.trim()) return true;
        const term = searchTerm.toLowerCase();
        const batch = (rec.batchId || '').toLowerCase();
        const name = (rec.fileName || '').toLowerCase();
        const by = (rec.importedBy || '').toLowerCase();
        return batch.includes(term) || name.includes(term) || by.includes(term);
    });

    const handleNavigateToImport = onBackToImport || (() => navigate('/assets/import'));

    const totalBatches = historyList.length;
    const totalCreated = historyList.reduce((acc, h) => acc + (h.createdCount || 0), 0);
    const totalUpdated = historyList.reduce((acc, h) => acc + (h.updatedCount || 0), 0);
    const totalExceptions = historyList.reduce((acc, h) => acc + ((h.failedCount || 0) + (h.skippedCount || 0)), 0);

    return (
        <div className="asset-import-container">
            {/* Page Header */}
            <div className="asset-import-header">
                <div className="asset-import-title-group">
                    <h1>Asset Import History</h1>
                    <p>Audit trail of all spreadsheet imports, batch executions, and diagnostic logs</p>
                </div>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <button
                        type="button"
                        className="ealm-btn ealm-btn-primary"
                        onClick={handleNavigateToImport}
                    >
                        <FiUploadCloud /> New Import
                    </button>
                </div>
            </div>

            {/* KPI Stat Cards (Unified with Category KPI Card Style) */}
            <div className="catv2-kpi-grid" style={{ marginBottom: '14px' }}>
                <div
                    className="catv2-kpi-card"
                    onClick={() => setStatusFilter('ALL')}
                >
                    <div className="catv2-kpi-label">Total batches</div>
                    <div className="catv2-kpi-value">{totalBatches}</div>
                    <div className="catv2-kpi-subtext">Spreadsheet uploads executed</div>
                </div>

                <div
                    className={`catv2-kpi-card ${statusFilter === 'COMPLETED' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('COMPLETED')}
                >
                    <div className="catv2-kpi-label">Assets created</div>
                    <div className="catv2-kpi-value">{totalCreated}</div>
                    <div className="catv2-kpi-subtext">New inventory records</div>
                </div>

                <div className="catv2-kpi-card">
                    <div className="catv2-kpi-label">Assets updated</div>
                    <div className="catv2-kpi-value">{totalUpdated}</div>
                    <div className="catv2-kpi-subtext">Matched by unique serial number</div>
                </div>

                <div
                    className={`catv2-kpi-card ${totalExceptions > 0 ? 'warning' : ''} ${statusFilter === 'FAILED' ? 'active' : ''}`}
                    onClick={() => setStatusFilter(totalExceptions > 0 ? 'FAILED' : 'ALL')}
                >
                    <div className="catv2-kpi-label">Exceptions / failed</div>
                    <div className="catv2-kpi-value">{totalExceptions}</div>
                    <div className="catv2-kpi-subtext">Logged in batch error reports</div>
                </div>
            </div>

            {/* Main Content Card */}
            <div className="asset-import-card">
                <div className="asset-import-card-body" style={{ padding: 0 }}>
                    {/* Search & Filter Toolbar */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', gap: '14px', flexWrap: 'wrap', width: '100%' }}>
                        <div style={{ position: 'relative', width: '320px', maxWidth: '100%' }}>
                            <FiSearch style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                            <input
                                type="text"
                                className="form-control"
                                placeholder="Search by batch ID, file, or user..."
                                style={{ paddingLeft: '34px', height: '34px', fontSize: '0.84rem', width: '100%', boxSizing: 'border-box' }}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {[
                                { id: 'ALL', label: 'All Statuses' },
                                { id: 'COMPLETED', label: 'Completed' },
                                { id: 'COMPLETED_WITH_ERRORS', label: 'With Warnings/Errors' },
                                { id: 'FAILED', label: 'Failed' }
                            ].map(st => (
                                <button
                                    key={st.id}
                                    type="button"
                                    className={`ealm-btn ${statusFilter === st.id ? 'ealm-btn-primary' : 'ealm-btn-outline'}`}
                                    style={{ height: '34px', padding: '0 14px', fontSize: '13px' }}
                                    onClick={() => setStatusFilter(st.id)}
                                >
                                    {st.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Table */}
                    {loading ? (
                        <div style={{ textAlign: 'center', padding: '48px 0', color: '#64748b' }}>
                            <span className="spinner-border spinner-border-sm me-2" role="status" />
                            Loading import history records...
                        </div>
                    ) : filteredRecords.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '48px 0', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                            <FiClock style={{ fontSize: '2.5rem', color: '#94a3b8', marginBottom: '10px' }} />
                            <h4 style={{ color: '#0f172a', margin: '0 0 4px 0' }}>No Import Records Found</h4>
                            <p style={{ color: '#64748b', fontSize: '0.84rem', margin: '0 0 16px 0' }}>
                                {searchTerm || statusFilter !== 'ALL'
                                    ? 'No history matching your current filter criteria.'
                                    : 'You have not performed any spreadsheet imports yet.'}
                            </p>
                            {onBackToImport && (
                                <button
                                    type="button"
                                    className="ealm-btn ealm-btn-primary"
                                    style={{ height: '36px' }}
                                    onClick={onBackToImport}
                                >
                                    Start Your First Import
                                </button>
                            )}
                        </div>
                    ) : (
                        <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                            <table className="asset-history-table" style={{ width: '100%', tableLayout: 'fixed' }}>
                                <thead>
                                    <tr>
                                        <th style={{ width: '14%', textAlign: 'left' }}>Batch ID</th>
                                        <th style={{ width: '26%', textAlign: 'left' }}>File Name</th>
                                        <th style={{ width: '14%', textAlign: 'left' }}>Imported By</th>
                                        <th style={{ width: '16%', textAlign: 'left' }}>Date & Time</th>
                                        <th style={{ width: '9%', textAlign: 'center' }}>Total</th>
                                        <th style={{ width: '12%', textAlign: 'center' }}>Breakdown</th>
                                        <th style={{ width: '9%', textAlign: 'center' }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filteredRecords.map(rec => {
                                        const hasErrors = (rec.failedCount > 0 || rec.skippedCount > 0) && rec.errorReportJson;

                                        return (
                                            <tr key={rec.id}>
                                                <td style={{ verticalAlign: 'middle' }}>
                                                    <strong style={{ color: '#0f172a', fontSize: '0.86rem' }}>{rec.batchId}</strong>
                                                </td>
                                                <td>
                                                    <div style={{ fontWeight: 600, color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={rec.fileName}>{rec.fileName}</div>
                                                    <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                                                        {rec.fileType} &bull; {formatFileSize(rec.fileSize)}
                                                    </div>
                                                </td>
                                                <td>
                                                    <span style={{ fontSize: '0.84rem', color: '#334155' }}>{rec.importedBy || 'Admin'}</span>
                                                </td>
                                                <td>
                                                    <span style={{ fontSize: '0.82rem', color: '#475569' }}>{formatDate(rec.importedAt)}</span>
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <strong style={{ fontSize: '0.95rem' }}>{rec.totalRows}</strong>
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                                                        <span title="Created" style={{ padding: '2px 6px', background: '#dcfce7', color: '#15803d', borderRadius: '4px', fontSize: '0.74rem', fontWeight: 700 }}>
                                                            +{rec.createdCount}
                                                        </span>
                                                        {rec.updatedCount > 0 && (
                                                            <span title="Updated" style={{ padding: '2px 6px', background: '#e0f2fe', color: '#0369a1', borderRadius: '4px', fontSize: '0.74rem', fontWeight: 700 }}>
                                                                ~{rec.updatedCount}
                                                            </span>
                                                        )}
                                                        {(rec.skippedCount > 0 || rec.failedCount > 0) && (
                                                            <span title="Skipped/Failed" style={{ padding: '2px 6px', background: '#fee2e2', color: '#b91c1c', borderRadius: '4px', fontSize: '0.74rem', fontWeight: 700 }}>
                                                                !{rec.skippedCount + rec.failedCount}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td style={{ textAlign: 'center' }}>
                                                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                                                        <button
                                                            type="button"
                                                            className="ealm-btn ealm-btn-outline"
                                                            style={{ height: '30px', width: '30px', padding: 0 }}
                                                            title="View Details"
                                                            onClick={() => openDetails(rec)}
                                                        >
                                                            <FiEye />
                                                        </button>
                                                        {hasErrors && (
                                                            <button
                                                                type="button"
                                                                className="ealm-btn ealm-btn-outline"
                                                                style={{ height: '30px', width: '30px', padding: 0, color: '#dc2626', borderColor: '#fca5a5' }}
                                                                title="Download Error Report"
                                                                onClick={() => downloadErrorsForRecord(rec)}
                                                            >
                                                                <FiDownload />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Slide-In Details Drawer */}
                {showDrawer && selectedRecord && (
                    <div
                        className="ealm-modal-overlay"
                        onClick={(e) => { if (e.target === e.currentTarget) setShowDrawer(false); }}
                    >
                        <div className="ealm-modal" style={{ width: '640px', maxWidth: '95vw' }}>
                            <div className="ealm-modal-header" style={{ padding: '16px 22px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' }}>
                                        Import Batch Details - {selectedRecord.batchId}
                                    </h3>
                                    <p style={{ margin: '2px 0 0 0', fontSize: '0.78rem', color: '#64748b' }}>
                                        Executed on {formatDate(selectedRecord.importedAt)} by {selectedRecord.importedBy}
                                    </p>
                                </div>
                                <button className="ealm-modal-close" onClick={() => setShowDrawer(false)}>&times;</button>
                            </div>
                            <div className="ealm-modal-body" style={{ padding: '20px 22px', overflowY: 'auto' }}>
                                {/* Summary Cards */}
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '10px', marginBottom: '20px' }}>
                                    <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                                        <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>TOTAL</div>
                                        <h3 style={{ margin: '4px 0 0 0', fontSize: '1.25rem', color: '#0f172a' }}>{selectedRecord.totalRows}</h3>
                                    </div>
                                    <div style={{ background: '#f0fdf4', padding: '12px', borderRadius: '8px', border: '1px solid #bbf7d0', textAlign: 'center' }}>
                                        <div style={{ fontSize: '0.74rem', color: '#166534', fontWeight: 600 }}>CREATED</div>
                                        <h3 style={{ margin: '4px 0 0 0', fontSize: '1.25rem', color: '#15803d' }}>{selectedRecord.createdCount}</h3>
                                    </div>
                                    <div style={{ background: '#f0f9ff', padding: '12px', borderRadius: '8px', border: '1px solid #bae6fd', textAlign: 'center' }}>
                                        <div style={{ fontSize: '0.74rem', color: '#075985', fontWeight: 600 }}>UPDATED</div>
                                        <h3 style={{ margin: '4px 0 0 0', fontSize: '1.25rem', color: '#0284c7' }}>{selectedRecord.updatedCount}</h3>
                                    </div>
                                    <div style={{ background: '#fef2f2', padding: '12px', borderRadius: '8px', border: '1px solid #fecaca', textAlign: 'center' }}>
                                        <div style={{ fontSize: '0.74rem', color: '#991b1b', fontWeight: 600 }}>EXCEPTIONS</div>
                                        <h3 style={{ margin: '4px 0 0 0', fontSize: '1.25rem', color: '#dc2626' }}>{selectedRecord.skippedCount + selectedRecord.failedCount}</h3>
                                    </div>
                                </div>

                                {/* Batch Metadata */}
                                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '14px 18px', marginBottom: '20px' }}>
                                    <h4 style={{ margin: '0 0 10px 0', fontSize: '0.88rem', color: '#0f172a' }}>File Metadata</h4>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', fontSize: '0.82rem', color: '#475569' }}>
                                        <div><strong>File Name:</strong> {selectedRecord.fileName}</div>
                                        <div><strong>File Type:</strong> {selectedRecord.fileType}</div>
                                        <div><strong>File Size:</strong> {formatFileSize(selectedRecord.fileSize)}</div>
                                        <div><strong>Status:</strong> {selectedRecord.status}</div>
                                    </div>
                                </div>

                                {/* Created Asset Tags Chips */}
                                {selectedRecord.createdAssetTagsJson && (() => {
                                    try {
                                        const tags = JSON.parse(selectedRecord.createdAssetTagsJson);
                                        if (tags && tags.length > 0) {
                                            return (
                                                <div style={{ marginBottom: '20px' }}>
                                                    <h4 style={{ margin: '0 0 8px 0', fontSize: '0.88rem', color: '#0f172a' }}>
                                                        Created Asset Tags ({tags.length})
                                                    </h4>
                                                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', maxHeight: '120px', overflowY: 'auto', padding: '8px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                                        {tags.map((t, idx) => (
                                                            <span key={idx} style={{ background: '#dcfce7', color: '#15803d', fontSize: '0.74rem', padding: '2px 8px', borderRadius: '4px', fontWeight: 600 }}>
                                                                {t}
                                                            </span>
                                                        ))}
                                                    </div>
                                                </div>
                                            );
                                        }
                                    } catch { }
                                    return null;
                                })()}

                                {/* Error Details if any */}
                                {selectedRecord.errorReportJson && (() => {
                                    try {
                                        const errs = JSON.parse(selectedRecord.errorReportJson);
                                        if (errs && errs.length > 0) {
                                            return (
                                                <div>
                                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                                        <h4 style={{ margin: 0, fontSize: '0.88rem', color: '#dc2626' }}>
                                                            Exceptions & Failed Rows ({errs.length})
                                                        </h4>
                                                        <button
                                                            type="button"
                                                            className="ealm-btn ealm-btn-outline"
                                                            style={{ height: '28px', fontSize: '0.74rem', color: '#dc2626', borderColor: '#fca5a5' }}
                                                            onClick={() => downloadErrorsForRecord(selectedRecord)}
                                                        >
                                                            <FiDownload /> Download CSV
                                                        </button>
                                                    </div>
                                                    <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #fecaca', borderRadius: '8px' }}>
                                                        <table className="asset-val-table">
                                                            <thead>
                                                                <tr>
                                                                    <th style={{ width: '15%' }}>Row</th>
                                                                    <th style={{ width: '25%' }}>Serial</th>
                                                                    <th style={{ width: '20%' }}>Action</th>
                                                                    <th style={{ width: '40%' }}>Reason</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {errs.map((e, idx) => (
                                                                    <tr key={idx}>
                                                                        <td>#{e.rowNumber}</td>
                                                                        <td><code>{e.serialNumber}</code></td>
                                                                        <td><span className="asset-status-pill error">{e.action}</span></td>
                                                                        <td style={{ color: '#dc2626', fontSize: '0.78rem' }}>{e.reason}</td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </div>
                                            );
                                        }
                                    } catch { }
                                    return null;
                                })()}
                            </div>
                            <div className="ealm-modal-footer" style={{ padding: '14px 22px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '10px', background: '#ffffff' }}>
                                <button className="ealm-btn ealm-btn-primary" onClick={() => setShowDrawer(false)}>
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default AssetImportHistory;
