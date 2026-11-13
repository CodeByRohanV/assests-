import React, { useState, useEffect, useCallback } from 'react';
import api from "../../api";

const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    try {
        const d = new Date(dateStr.includes('T') ? dateStr : dateStr + 'T00:00:00');
        if (isNaN(d)) return dateStr;
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        return `${dd}-${mm}-${d.getFullYear()}`;
    } catch {
        return dateStr;
    }
};

const formatINR = (value) => {
    if (value === null || value === undefined || value === '') return '-';
    return `₹${Number(value).toLocaleString('en-IN')}`;
};

const AssetDetailModal = ({ asset, onClose }) => {
    const [activeDetailTab, setActiveDetailTab] = useState('overview');
    const [allocations, setAllocations] = useState([]);
    const [maintenanceHistory, setMaintenanceHistory] = useState([]);
    const [auditLogs, setAuditLogs] = useState([]);
    const [contractAssignments, setContractAssignments] = useState([]);
    const [warrantyClaims, setWarrantyClaims] = useState([]);
    const [loading, setLoading] = useState(false);
    const token = sessionStorage.getItem("token");

    const fetchDetails = useCallback(async () => {
        if (!token || !asset) return;
        setLoading(true);
        try {
            const [allocRes, mntRes, auditRes, assignmentRes, claimRes] = await Promise.all([
                api.get('/assets/dashboard-data', { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: {} })),
                api.get(`/assets/maintenance/asset/${asset.id}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })),
                api.get('/assets/audit-logs?limit=100', { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })),
                api.get(`/asset-contracts/assignments/asset/${asset.id}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })),
                api.get(`/assets/maintenance/claims/asset/${asset.id}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] }))
            ]);

            // Filter allocations for this asset
            const allAllocs = allocRes.data?.allocations || [];
            setAllocations(allAllocs.filter(a => a.asset?.id === asset.id));
            setMaintenanceHistory(Array.isArray(mntRes.data) ? mntRes.data : []);
            setContractAssignments(Array.isArray(assignmentRes.data) ? assignmentRes.data : []);
            setWarrantyClaims(Array.isArray(claimRes.data) ? claimRes.data : []);

            // Filter audit logs for this asset
            const allLogs = Array.isArray(auditRes.data) ? auditRes.data : [];
            setAuditLogs(allLogs.filter(l => l.assetTag === asset.assetTag || l.assetId === asset.id));
        } catch (err) {
            console.error("Error fetching asset details:", err);
        } finally {
            setLoading(false);
        }
    }, [token, asset]);

    useEffect(() => {
        fetchDetails();
    }, [fetchDetails]);

    if (!asset) return null;

    // Get dynamic values
    const dv = asset.dynamicValues || {};
    const getField = (key) => {
        if (!dv) return null;
        const match = Object.keys(dv).find(k => k.toLowerCase() === key.toLowerCase());
        return match ? dv[match] : null;
    };

    // Build overview fields
    const overviewFields = [
        { label: 'Asset ID', value: asset.assetId },
        { label: 'Serial Number', value: asset.serialNumber || getField('Serial Number') },
        { label: 'Category', value: asset.category?.name },
        { label: 'Sub Category', value: asset.subCategory?.name },
        { label: 'Status', value: asset.status || getField('Status'), isBadge: true },
        { label: 'Condition', value: asset.conditionAtStock || getField('Condition') },
        { label: 'Location', value: asset.location || getField('Location') },
        { label: 'Price', value: asset.price ? formatINR(asset.price) : getField('Price') ? formatINR(getField('Price')) : null },
        { label: 'Ownership Type', value: getField('Ownership Type') || getField('Ownership') },
        { label: 'Warranty Expiry', value: getField('Warranty Expiry') || getField('Warranty Expiry Date') ? formatDate(getField('Warranty Expiry') || getField('Warranty Expiry Date')) : null },
        { label: 'Vendor', value: getField('Vendor') || getField('Vendor Name') },
        { label: 'Purchase Date', value: getField('Purchase Date') ? formatDate(getField('Purchase Date')) : null },
        { label: 'Invoice Number', value: getField('Invoice Number') || getField('Invoice No') },
    ].filter(f => f.value);

    const getStatusBadge = (status) => {
        if (!status) return '';
        const s = status.toUpperCase().replace(/[_ ]/g, '');
        if (s.includes('INSTOCK') || s.includes('AVAILABLE')) return 'badge-success';
        if (s.includes('ALLOCATED') || s.includes('ASSIGNED')) return 'badge-info';
        if (s.includes('REPAIR') || s.includes('CLAIM')) return 'badge-warning';
        if (s.includes('DAMAGED') || s.includes('LOST')) return 'badge-danger';
        return 'badge-info';
    };

    const getTimelineDotColor = (action) => {
        if (!action) return '#94a3b8';
        const a = action.toUpperCase();
        if (a.includes('CREATE')) return '#10b981';
        if (a.includes('ALLOCAT') || a.includes('ISSUE')) return '#3b82f6';
        if (a.includes('RETURN')) return '#f59e0b';
        if (a.includes('DELETE')) return '#ef4444';
        if (a.includes('MAINTENANCE') || a.includes('CLAIM')) return '#14b8a6';
        if (a.includes('STATUS')) return '#8b5cf6';
        return '#94a3b8';
    };

    const detailTabs = [
        { key: 'overview', label: 'Overview', icon: 'bi-grid' },
        { key: 'allocations', label: `Allocations (${allocations.length})`, icon: 'bi-people' },
        { key: 'maintenance', label: `Maintenance (${maintenanceHistory.length})`, icon: 'bi-tools' },
        { key: 'contracts', label: `Contracts & Warranty (${contractAssignments.length})`, icon: 'bi-file-earmark-check' },
        { key: 'timeline', label: `Timeline (${auditLogs.length})`, icon: 'bi-clock-history' },
    ];

    return (
        <div className="ealm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="ealm-modal" style={{ maxWidth: 800 }}>
                {/* Header */}
                <div className="ealm-modal-header" style={{ background: '#f8fafc' }}>
                    <div>
                        <h3 style={{ marginBottom: 4 }}>
                            <i className="bi bi-box-seam" style={{ color: 'var(--color-cta)', marginRight: 8 }} />
                            {asset.assetTag || asset.assetId || 'Asset Details'}
                        </h3>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            {asset.category?.name && (
                                <span style={{ fontSize: '0.75rem', background: '#e0f2fe', color: '#0369a1', padding: '2px 10px', borderRadius: 8, fontWeight: 600 }}>
                                    {asset.category.name}
                                </span>
                            )}
                            {(asset.status || getField('Status')) && (
                                <span className={`badge ${getStatusBadge(asset.status || getField('Status'))}`}>
                                    {asset.status || getField('Status')}
                                </span>
                            )}
                        </div>
                    </div>
                    <button className="ealm-modal-close" onClick={onClose}>&times;</button>
                </div>

                {/* Detail Tabs */}
                <div style={{ padding: '0 24px' }}>
                    <div className="ealm-detail-tabs">
                        {detailTabs.map(tab => (
                            <button
                                key={tab.key}
                                className={`ealm-detail-tab ${activeDetailTab === tab.key ? 'active' : ''}`}
                                onClick={() => setActiveDetailTab(tab.key)}
                            >
                                <i className={`bi ${tab.icon}`} style={{ marginRight: 6 }} />
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Body */}
                <div className="ealm-modal-body" style={{ maxHeight: 'calc(85vh - 200px)', overflowY: 'auto' }}>
                    {loading && <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>Loading details...</div>}

                    {/* Overview Tab */}
                    {activeDetailTab === 'overview' && !loading && (
                        <div className="ealm-form-grid" style={{ gap: 12 }}>
                            {/* Procurement Origin added to Overview directly */}
                            <div style={{ gridColumn: '1 / -1', padding: '16px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: '8px' }}>
                                <h6 style={{ fontWeight: 600, color: '#334155', marginBottom: 12 }}>
                                    <i className="bi bi-cart3 me-2 text-primary"></i> Procurement Origin
                                </h6>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: '0.85rem' }}>
                                    <div><span style={{ color: '#64748b' }}>Source: </span> {asset.sourceSystem || 'N/A'}</div>
                                    <div><span style={{ color: '#64748b' }}>PO Number: </span> {getField('PO Number') || 'N/A'}</div>
                                    <div><span style={{ color: '#64748b' }}>Purchase Date: </span> {getField('Purchase Date') ? formatDate(getField('Purchase Date')) : 'N/A'}</div>
                                </div>
                            </div>
                            
                            {overviewFields.map((field, idx) => (
                                <div key={idx} style={{ padding: '10px 14px', background: '#f8fafc', borderRadius: 8 }}>
                                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 4 }}>
                                        {field.label}
                                    </div>
                                    {field.isBadge ? (
                                        <span className={`badge ${getStatusBadge(field.value)}`}>{field.value}</span>
                                    ) : (
                                        <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#1e293b' }}>{field.value}</div>
                                    )}
                                </div>
                            ))}
                            {asset.notes && (
                                <div style={{ gridColumn: '1 / -1', padding: '10px 14px', background: '#f8fafc', borderRadius: 8 }}>
                                    <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 4 }}>
                                        Notes
                                    </div>
                                    <div style={{ fontSize: '0.85rem', color: '#475569' }}>{asset.notes}</div>
                                </div>
                            )}

                            {/* Technical Specifications */}
                            {asset.technicalSpecs && Object.keys(asset.technicalSpecs).length > 0 && (
                                <div style={{ gridColumn: '1 / -1', padding: '16px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0', marginTop: '8px' }}>
                                    <h6 style={{ fontWeight: 600, color: '#334155', marginBottom: 12 }}>
                                        <i className="bi bi-cpu me-2 text-primary"></i> Technical Specifications
                                    </h6>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: '0.85rem' }}>
                                        {Object.entries(asset.technicalSpecs).map(([key, value]) => (
                                            <div key={key}>
                                                <span style={{ color: '#64748b' }}>{key}: </span> <span style={{ fontWeight: 500, color: '#1e293b' }}>{value}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Allocations Tab */}
                    {activeDetailTab === 'allocations' && !loading && (
                        <div>
                            {allocations.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                    {allocations.map((alloc, idx) => (
                                        <div key={idx} style={{
                                            padding: 16, background: '#f8fafc', borderRadius: 8,
                                            border: alloc.active ? '1px solid #bbf7d0' : '1px solid #e2e8f0'
                                        }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                                <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.9rem' }}>
                                                    {alloc.employee ? `${alloc.employee.firstName || ''} ${alloc.employee.lastName || ''}`.trim() : 'Unknown'}
                                                </div>
                                                <span className={`badge ${alloc.active ? 'badge-success' : 'badge-info'}`}>
                                                    {alloc.active ? 'Active' : 'Returned'}
                                                </span>
                                            </div>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8, fontSize: '0.8rem' }}>
                                                <div><span style={{ color: '#94a3b8' }}>ID: </span><span style={{ fontWeight: 600 }}>{alloc.allocationId}</span></div>
                                                <div><span style={{ color: '#94a3b8' }}>Issued: </span>{formatDate(alloc.allocationDate)}</div>
                                                <div><span style={{ color: '#94a3b8' }}>Condition: </span>{alloc.conditionAtIssue || '-'}</div>
                                                {alloc.returnDate && <div><span style={{ color: '#94a3b8' }}>Returned: </span>{formatDate(alloc.returnDate)}</div>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="ealm-empty-state">
                                    <i className="bi bi-people" />
                                    <h4>No Allocation History</h4>
                                    <p>This asset has not been allocated to anyone yet.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Maintenance Tab */}
                    {activeDetailTab === 'maintenance' && !loading && (
                        <div>
                            {/* Render Warranty Claims if any */}
                            {warrantyClaims.length > 0 && (
                                <div style={{ marginBottom: 20 }}>
                                    <h6 style={{ fontWeight: 600, color: '#1e293b', marginBottom: 12 }}>Warranty Claims</h6>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                        {warrantyClaims.map((claim, idx) => (
                                            <div key={idx} style={{ padding: 16, background: '#f0fdf4', borderRadius: 8, borderLeft: '4px solid #22c55e' }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                                    <div>
                                                        <span style={{ fontWeight: 700, color: '#166534', fontSize: '0.9rem' }}>{claim.claimNumber}</span>
                                                    </div>
                                                    <span className={`badge ${claim.status === 'RESOLVED' ? 'bg-success' : 'bg-warning text-dark'}`}>
                                                        {claim.status}
                                                    </span>
                                                </div>
                                                <p style={{ fontSize: '0.8rem', color: '#166534', margin: '0 0 8px 0' }}>{claim.issueDescription}</p>
                                                <div style={{ display: 'flex', gap: 16, fontSize: '0.8rem', color: '#15803d' }}>
                                                    <span>📅 Claimed: {formatDate(claim.claimDate)}</span>
                                                    {claim.resolutionDate && <span>✅ Resolved: {formatDate(claim.resolutionDate)}</span>}
                                                    {claim.vendorRmaNumber && <span>🔖 RMA: {claim.vendorRmaNumber}</span>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Render Internal Maintenance */}
                            <h6 style={{ fontWeight: 600, color: '#1e293b', marginBottom: 12 }}>Internal Maintenance</h6>
                            {maintenanceHistory.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                                    {maintenanceHistory.map((mnt, idx) => (
                                        <div key={idx} style={{ padding: 16, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                                <div>
                                                    <span style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.9rem' }}>{mnt.maintenanceId}</span>
                                                    <span style={{ margin: '0 8px', color: '#e2e8f0' }}>|</span>
                                                    <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{mnt.maintenanceType || mnt.type}</span>
                                                </div>
                                                <span className={`badge ${mnt.status === 'COMPLETED' ? 'bg-success' : 'bg-warning text-dark'}`}>
                                                    {mnt.status}
                                                </span>
                                            </div>
                                            {mnt.description && <p style={{ fontSize: '0.8rem', color: '#475569', margin: '0 0 8px 0' }}>{mnt.description}</p>}
                                            {mnt.notes && <p style={{ fontSize: '0.75rem', color: '#64748b', margin: '0 0 8px 0', fontStyle: 'italic' }}>{mnt.notes}</p>}
                                            <div style={{ display: 'flex', gap: 16, fontSize: '0.8rem', color: '#94a3b8' }}>
                                                <span>📅 {formatDate(mnt.scheduledDate)}</span>
                                                {mnt.vendor && <span>🏢 {mnt.vendor}</span>}
                                                {mnt.cost > 0 && <span>💰 {formatINR(mnt.cost)}</span>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="ealm-empty-state" style={{ padding: '20px' }}>
                                    <p>No internal maintenance records found.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Contracts Tab */}
                    {activeDetailTab === 'contracts' && !loading && (
                        <div>
                            {contractAssignments.length > 0 ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                                    {contractAssignments.map((assignment, idx) => {
                                        const contract = assignment.contract;
                                        if (!contract) return null;
                                        const isActive = assignment.status === 'ACTIVE' && new Date(assignment.effectiveTo) > new Date();
                                        
                                        return (
                                            <div key={idx} style={{ 
                                                padding: 16, 
                                                background: '#f8fafc', 
                                                borderRadius: 8, 
                                                borderLeft: `4px solid ${isActive ? '#22c55e' : '#94a3b8'}`
                                            }}>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                                    <h6 style={{ fontWeight: 600, color: '#334155', margin: 0 }}>
                                                        {assignment.relationshipType.replace('_', ' ')}
                                                    </h6>
                                                    <span className={`badge ${isActive ? 'bg-success' : 'bg-secondary'}`}>
                                                        {isActive ? 'ACTIVE' : 'EXPIRED'}
                                                    </span>
                                                </div>
                                                
                                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, fontSize: '0.85rem' }}>
                                                    <div><span style={{ color: '#64748b' }}>Contract No: </span> <b>{contract.contractNumber}</b></div>
                                                    <div><span style={{ color: '#64748b' }}>Name: </span> {contract.contractName}</div>
                                                    <div><span style={{ color: '#64748b' }}>Provider: </span> {contract.vendor?.vendorName || 'N/A'}</div>
                                                    <div><span style={{ color: '#64748b' }}>Valid: </span> {formatDate(assignment.effectiveFrom)} to <b>{formatDate(assignment.effectiveTo)}</b></div>
                                                </div>
                                                
                                                {isActive && (assignment.relationshipType.includes('WARRANTY') || assignment.relationshipType.includes('AMC')) && (
                                                    <div className="mt-3">
                                                        <button className="btn btn-sm btn-outline-success">
                                                            <i className="bi bi-wrench me-1"></i> Initiate Warranty Claim
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="ealm-empty-state">
                                    <i className="bi bi-file-earmark-x" />
                                    <h4>No Contracts Found</h4>
                                    <p>This asset is not linked to any Contracts or Warranties.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Timeline Tab */}
                    {activeDetailTab === 'timeline' && !loading && (
                        <div>
                            {auditLogs.length > 0 ? (
                                <div className="ealm-timeline">
                                    {auditLogs.map((log, idx) => (
                                        <div key={idx} className="ealm-timeline-item">
                                            <div className="ealm-timeline-dot" style={{ background: getTimelineDotColor(log.action || log.actionType) }} />
                                            <div className="ealm-timeline-content">
                                                <div className="ealm-timeline-title">
                                                    {log.action || log.actionType || 'Activity'}
                                                </div>
                                                <div className="ealm-timeline-date">
                                                    {formatDate(log.actionDate || log.timestamp)}
                                                    {(log.performedBy || log.userId) ? ` • ${log.performedBy || log.userId}` : ''}
                                                </div>
                                                {(log.oldStatus || log.newStatus || log.oldValue || log.newValue) && (
                                                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: 4 }}>
                                                        {log.oldStatus || log.oldValue ? <span>{log.oldStatus || log.oldValue}</span> : null}
                                                        {(log.oldStatus || log.oldValue) && (log.newStatus || log.newValue) ? ' → ' : ''}
                                                        {log.newStatus || log.newValue ? <span style={{ fontWeight: 600 }}>{log.newStatus || log.newValue}</span> : null}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="ealm-empty-state">
                                    <i className="bi bi-clock-history" />
                                    <h4>No Timeline Events</h4>
                                    <p>Audit trail will appear here as operations are performed on this asset.</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
                
                {/* Modal Footer with Smart Bridge Action */}
                <div className="ealm-modal-footer" style={{ padding: '16px 24px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', borderBottomLeftRadius: '16px', borderBottomRightRadius: '16px' }}>
                    <button className="ealm-btn ealm-btn-outline" onClick={onClose}>Close Passport</button>
                    <a href={`/support/new-ticket?assetId=${asset.id}`} className="ealm-btn ealm-btn-primary" style={{ textDecoration: 'none' }}>
                        <i className="bi bi-headset me-2"></i> Report an Issue
                    </a>
                </div>
            </div>
        </div>
    );
};

export default AssetDetailModal;
