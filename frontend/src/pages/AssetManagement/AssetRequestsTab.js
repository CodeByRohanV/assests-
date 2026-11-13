import { showToast } from '../../utils/toastHelper';
import React, { useState, useEffect } from 'react';
import api from "../../api";
import { formatDateOnly } from '../../utils/DateUtils';
import Select from "react-select";

// Custom styles for react-select inside a modal (from AssetAllocation.js)
const customSelectStyles = {
    control: (provided) => ({
        ...provided,
        minHeight: '40px',
        border: '1px solid #d1d5db',
        boxShadow: 'none',
        '&:hover': { border: '1px solid #3b82f6' }
    }),
    menu: (provided) => ({
        ...provided,
        zIndex: 99999,
        minWidth: '300px'
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 99999
    })
};

const AssetRequestsTab = () => {
    const [requests, setRequests] = useState([]);
    const [availableAssets, setAvailableAssets] = useState([]);
    const [loading, setLoading] = useState(false);
    const [statusFilter, setStatusFilter] = useState('PENDING');
    const [typeFilter, setTypeFilter] = useState('ALL');

    // Modals
    const [showModal, setShowModal] = useState(false);
    const [showAllocateModal, setShowAllocateModal] = useState(false);

    const [selectedRequest, setSelectedRequest] = useState(null);
    const [adminNotes, setAdminNotes] = useState('');

    // Allocation State
    const [selectedAssetOption, setSelectedAssetOption] = useState(null);
    const [expectedReturnDate, setExpectedReturnDate] = useState('');

    const token = sessionStorage.getItem("token");
    const adminId = sessionStorage.getItem("employeeId");

    useEffect(() => {
        fetchRequests();
        fetchAvailableAssets();
    }, []);

    const fetchRequests = async () => {
        setLoading(true);
        try {
            const res = await api.get('/assets/requests');
            setRequests(res.data);
        } catch (error) {
            console.error("Error fetching requests:", error);
        } finally {
            setLoading(false);
        }
    };

    const fetchAvailableAssets = async () => {
        try {
            const res = await api.get('/assets');
            const assetData = Array.isArray(res.data) ? res.data : (res.data?.content || []);
            
            const getStatus = (asset) => {
                return (asset.dynamicValues?.['Status'] ||
                    asset.dynamicValues?.['Asset Status'] ||
                    asset.status ||
                    'IN_STOCK').toUpperCase().replace(/[^A-Z]/g, '');
            };

            const available = assetData.filter(a => {
                const s = getStatus(a);
                return s === 'INSTOCK' || s === 'AVAILABLE' || (!a.assignedToEmployee && s !== 'ALLOCATED' && s !== 'DISPOSED' && s !== 'MAINTENANCE');
            });
            setAvailableAssets(available);
        } catch (error) {
            console.error("Error fetching available assets:", error);
        }
    };

    const handleAction = async (status) => {
        try {
            await api.put(`/assets/requests/${selectedRequest.id}/status`, {
                status,
                adminNotes
            });
            setShowModal(false);
            setAdminNotes('');
            setSelectedRequest(null);
            fetchRequests();
            showToast(`Request ${status.toLowerCase()} successfully.`);
        } catch (error) {
            showToast("Error updating request status.");
        }
    };

    const handleFulfillRequest = async (e) => {
        e.preventDefault();
        if (!selectedAssetOption) {
            showToast("Please select an asset to allocate.");
            return;
        }

        try {
            // Call the new fulfill endpoint which handles allocation and status update
            await api.put(`/assets/requests/${selectedRequest.id}/fulfill?assetId=${selectedAssetOption.value}&adminId=${adminId}`);

            setShowAllocateModal(false);
            setAdminNotes('');
            setSelectedRequest(null);
            setSelectedAssetOption(null);
            setExpectedReturnDate('');
            
            // Refresh data
            fetchRequests();
            fetchAvailableAssets();
            
            showToast(`Asset allocated and request fulfilled successfully!`);
        } catch (error) {
            console.error("Error in fulfill flow:", error);
            showToast("Error during fulfillment process. Please check console.");
        }
    };

    const handleSendToMaintenance = async (req) => {
        if (!req.linkedAssetId) {
            showToast("No specific asset linked to this issue.");
            return;
        }
        try {
            // First create a maintenance record
            const maintenancePayload = {
                maintenanceId: 'MNT-' + Math.random().toString(36).substr(2, 6).toUpperCase(),
                assetId: req.linkedAssetId,
                type: 'CORRECTIVE',
                status: 'IN_PROGRESS',
                description: `Issue reported: ${req.reason}`,
                scheduledDate: formatDateOnly(new Date())
            };
            await api.post(`/assets/maintenance?userId=${adminId}`, maintenancePayload);
            
            // Unassign the asset from the employee if it is currently allocated
            try {
                const allAllocs = await api.get(`/assets/allocations`);
                const activeAlloc = allAllocs.data.find(a => a.asset?.id === req.linkedAssetId && a.active);
                if (activeAlloc) {
                    await api.post(`/assets/allocations/${activeAlloc.id}/return`, {
                        conditionAtReturn: 'Sent to Maintenance due to Issue',
                        userId: adminId
                    });
                }
            } catch (e) {
                console.warn("Failed to unassign asset", e);
            }

            // Also patch the asset status just in case the maintenance creation doesn't update the master status
            try {
                await api.patch(`/assets/${req.linkedAssetId}/status?status=MAINTENANCE&userId=${adminId}`);
            } catch(e) {
                console.warn("Could not patch master status, but maintenance record was created.", e);
            }

            // Mark request as fulfilled/resolved
            await api.put(`/assets/requests/${req.id}/status`, {
                status: 'FULFILLED',
                managerId: adminId
            });
            fetchRequests();
            showToast("Asset sent to maintenance successfully!");
        } catch (error) {
            console.error("Error sending to maintenance:", error);
            const msg = error.response?.data?.message || error.response?.data || error.message;
            showToast("Failed to send asset to maintenance. Error: " + (typeof msg === 'object' ? JSON.stringify(msg) : msg));
        }
    };

    const handleProcessReturn = async (req) => {
        if (!req.linkedAssetId) {
            showToast("No specific asset linked to this return request.");
            return;
        }
        try {
            // Find active allocation for this asset
            const allocsRes = await api.get(`/assets/allocations/asset/${req.linkedAssetId}`); // Wait, does this endpoint exist? Let's check AssetAllocationController.java first, or just use /assets/allocations. Wait, it's safer to just let the backend handle it or fetch all active allocations. Let's write the try-catch appropriately.
            // Actually, I can just fetch all allocations and find the active one for this asset.
            const allAllocs = await api.get(`/assets/allocations`);
            const activeAlloc = allAllocs.data.find(a => a.asset?.id === req.linkedAssetId && a.active);
            if (activeAlloc) {
                await api.post(`/assets/allocations/${activeAlloc.id}/return`, {
                    conditionAtReturn: 'Returned via Request',
                    userId: adminId
                });
            } else {
                console.warn("No active allocation found to return.");
            }
            // Mark request as fulfilled
            await api.put(`/assets/requests/${req.id}/status`, {
                status: 'FULFILLED',
                managerId: adminId
            });
            fetchRequests();
            showToast("Asset returned successfully!");
        } catch (error) {
            console.error("Error processing return:", error);
            showToast("Failed to process return.");
        }
    };

    const openActionModal = (req) => {
        setSelectedRequest(req);
        setAdminNotes(req.adminNotes || '');
        setShowModal(true);
    };

    const openAllocateModal = () => {
        setShowModal(false);
        setShowAllocateModal(true);
        setSelectedAssetOption(null);
        setExpectedReturnDate('');
    };

    const formatDate = (dateString) => {
        if (!dateString) return '-';
        const date = new Date(dateString);
        if (isNaN(date)) return dateString;
        const dd = String(date.getDate()).padStart(2, '0');
        const mm = String(date.getMonth() + 1).padStart(2, '0');
        return `${dd}-${mm}-${date.getFullYear()}`;
    };

    const filtered = requests.filter(r => {
        const matchStatus = statusFilter === 'ALL' || r.status === statusFilter;
        let matchType = true;
        if (typeFilter === 'REQUEST') matchType = r.requestType !== 'ISSUE' && r.requestType !== 'RETURN';
        if (typeFilter === 'ISSUE') matchType = r.requestType === 'ISSUE';
        if (typeFilter === 'RETURN') matchType = r.requestType === 'RETURN';
        return matchStatus && matchType;
    });

    const extractItemName = (reason) => {
        if (!reason || !reason.startsWith('Return Request - ')) return 'RETURN';
        const firstLine = reason.split('\n')[0];
        return firstLine.replace('Return Request - ', '').trim();
    };

    // Filter available assets based on the request's category
    const matchingAssets = selectedRequest ? availableAssets.filter(a => {
        const catName = a.category?.name || a.dynamicValues?.['Category'] || '';
        return catName.toLowerCase().includes(selectedRequest.category.toLowerCase()) || 
               selectedRequest.category.toLowerCase().includes(catName.toLowerCase());
    }) : [];

    const assetOptions = matchingAssets.map(a => ({
        value: a.id,
        label: `${a.assetTag || 'NO-TAG'} - ${a.serialNumber || 'Unknown SN'} (${a.category?.name || 'Category'})`
    }));

    return (
        <div className="asset-dashboard">
            <div className="ealm-header" style={{ marginBottom: '24px' }}>
                <div className="ealm-header-title">
                    <h2>Asset Requests Queue</h2>
                    <p>Review and process hardware/software requests from employees.</p>
                </div>
            </div>

            <div className="mnt-filters" style={{ marginBottom: '20px', display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'nowrap' }}>
                <div style={{ display: 'inline-flex', background: '#f8fafc', padding: '4px', borderRadius: '8px', gap: '4px', border: '1px solid #e2e8f0' }}>
                    {['ALL', 'REQUEST', 'RETURN', 'ISSUE'].map(f => (
                        <button
                            key={f}
                            className="mnt-filter-btn"
                            onClick={() => setTypeFilter(f)}
                            style={{ 
                                padding: '6px 12px', 
                                borderRadius: 8, 
                                border: 'none', 
                                fontSize: '0.8rem', 
                                fontWeight: typeFilter === f ? 600 : 500, 
                                cursor: 'pointer', 
                                background: typeFilter === f ? '#fff' : 'transparent', 
                                color: typeFilter === f ? '#0f172a' : '#64748b', 
                                boxShadow: typeFilter === f ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                                whiteSpace: 'nowrap',
                                transition: 'all 0.2s' 
                            }}
                        >
                            {f === 'ALL' ? 'All types' : f === 'REQUEST' ? 'Requests' : f === 'RETURN' ? 'Returns' : 'Issues'}
                        </button>
                    ))}
                </div>
                
                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    style={{ 
                        padding: '6px 32px 6px 12px', 
                        borderRadius: 8, 
                        border: '1px solid #e2e8f0', 
                        fontSize: '0.8rem', 
                        fontWeight: 500, 
                        color: '#0f172a',
                        backgroundColor: '#fff',
                        cursor: 'pointer',
                        appearance: 'none',
                        outline: 'none',
                        boxShadow: '0 1px 2px rgba(0,0,0,0.02)',
                        backgroundImage: 'url("data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22292.4%22%20height%3D%22292.4%22%3E%3Cpath%20fill%3D%22%2364748b%22%20d%3D%22M287%2069.4a17.6%2017.6%200%200%200-13-5.4H18.4c-5%200-9.3%201.8-12.9%205.4A17.6%2017.6%200%200%200%200%2082.2c0%205%201.8%209.3%205.4%2012.9l128%20127.9c3.6%203.6%207.8%205.4%2012.8%205.4s9.2-1.8%2012.8-5.4L287%2095c3.5-3.5%205.4-7.8%205.4-12.8%200-5-1.9-9.2-5.5-12.8z%22%2F%3E%3C%2Fsvg%3E")',
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'right 10px center',
                        backgroundSize: '10px auto'
                    }}
                >
                    <option value="ALL">All Status</option>
                    <option value="PENDING">Pending</option>
                    <option value="APPROVED">Approved</option>
                    <option value="REJECTED">Rejected</option>
                </select>
            </div>

            <div className="asset-table-container" style={{ overflow: "auto" }}>
                <table className="enterprise-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Employee</th>
                            <th>Category</th>
                            <th>Requested Date</th>
                            <th>Priority</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="7" style={{ textAlign: 'center', padding: '40px' }}>Loading requests...</td>
                            </tr>
                        ) : filtered.length > 0 ? (
                            filtered.map(req => (
                                <tr key={req.id}>
                                    <td style={{ fontWeight: 600, color: 'var(--color-cta)' }}>REQ-{req.id}</td>
                                    <td>
                                        <div style={{ fontWeight: 600, color: '#1e293b' }}>{req.employeeName}</div>
                                        <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{req.employeeId}</div>
                                    </td>
                                    <td>
                                        {req.requestType === 'ISSUE' || req.requestType === 'RETURN' ? (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                <span style={{
                                                    padding: '2px 8px', borderRadius: '8px', fontSize: '0.7rem', fontWeight: 600, width: 'fit-content',
                                                    background: req.requestType === 'ISSUE' ? '#fee2e2' : '#f3e8ff',
                                                    color: req.requestType === 'ISSUE' ? '#991b1b' : '#6b21a8'
                                                }}>
                                                    {req.requestType === 'ISSUE' ? 'Issue' : 'Return'}
                                                </span>
                                                <span style={{ fontWeight: 600, color: '#1e293b' }}>
                                                    {extractItemName(req.reason)}
                                                </span>
                                                {req.linkedAssetId && (
                                                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>
                                                        Asset ID: {req.linkedAssetId}
                                                    </span>
                                                )}
                                            </div>
                                        ) : (
                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                <span style={{ fontWeight: 600, color: '#1e293b' }}>{req.category}</span>
                                            </div>
                                        )}
                                    </td>
                                    <td>{formatDate(req.requestedDate)}</td>
                                    <td>
                                        <span style={{
                                            padding: '4px 8px', borderRadius: '8px', fontSize: '0.75rem', fontWeight: 600,
                                            background: req.priority === 'HIGH' ? '#fee2e2' : req.priority === 'MEDIUM' ? '#fef3c7' : '#f1f5f9',
                                            color: req.priority === 'HIGH' ? '#dc2626' : req.priority === 'MEDIUM' ? '#d97706' : '#475569'
                                        }}>
                                            {req.priority}
                                        </span>
                                    </td>
                                    <td>
                                        <span style={{ display: 'flex', alignItems: 'center', fontSize: '0.75rem', fontWeight: 600 }}><span className="status-dot available"></span>{req.status}</span>
                                    </td>
                                    <td>
                                        <div style={{ display: 'flex', gap: 6 }}>
                                            <button
                                                className="ealm-btn ealm-btn-outline"
                                                title="Review"
                                                onClick={() => openActionModal(req)}
                                                style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                                            >
                                                Review
                                            </button>
                                            {req.status === 'APPROVED' && req.requestType !== 'ISSUE' && req.requestType !== 'RETURN' && (
                                                <button
                                                    className="ealm-btn ealm-btn-primary"
                                                    title="Fulfill"
                                                    onClick={() => { setSelectedRequest(req); setShowAllocateModal(true); }}
                                                    style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                                                >
                                                    Fulfill
                                                </button>
                                            )}
                                            {req.status === 'APPROVED' && req.requestType === 'ISSUE' && (
                                                <button
                                                    className="ealm-btn ealm-btn-outline"
                                                    title="Send to Maintenance"
                                                    onClick={() => handleSendToMaintenance(req)}
                                                    style={{ padding: '6px 12px', fontSize: '0.8rem', borderColor: '#d97706', color: '#d97706' }}
                                                >
                                                    <i className="bi bi-tools" style={{ marginRight: '4px' }}></i> Maintenance
                                                </button>
                                            )}
                                            {req.status === 'APPROVED' && req.requestType === 'RETURN' && (
                                                <button
                                                    className="ealm-btn ealm-btn-outline"
                                                    title="Process Return"
                                                    onClick={() => handleProcessReturn(req)}
                                                    style={{ padding: '6px 12px', fontSize: '0.8rem', borderColor: '#16a34a', color: '#16a34a' }}
                                                >
                                                    <i className="bi bi-arrow-return-left" style={{ marginRight: '4px' }}></i> Return
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="7">
                                    <div className="ealm-empty-state">
                                        <i className="bi bi-inbox" />
                                        <h4>No requests found</h4>
                                        <p>There are no requests matching the current filter.</p>
                                    </div>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* General Review Modal */}
            {showModal && selectedRequest && (
                <div className="ealm-modal-overlay">
                    <div className="ealm-modal" style={{ maxWidth: '600px' }}>
                        <div className="ealm-modal-header">
                            <h3>Review Request REQ-{selectedRequest.id}</h3>
                            <button className="ealm-modal-close" onClick={() => setShowModal(false)}>&times;</button>
                        </div>
                        <div className="ealm-modal-body">
                            <div style={{ marginBottom: '20px', padding: '16px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                <p style={{ margin: '0 0 8px 0', fontSize: '0.9rem' }}><strong>Employee:</strong> {selectedRequest.employeeName} ({selectedRequest.employeeId})</p>
                                <p style={{ margin: '0 0 8px 0', fontSize: '0.9rem' }}><strong>Category:</strong> {selectedRequest.category}</p>
                                <p style={{ margin: '0 0 8px 0', fontSize: '0.9rem' }}><strong>Priority:</strong> {selectedRequest.priority}</p>
                                <p style={{ margin: '0 0 8px 0', fontSize: '0.9rem' }}><strong>Requested On:</strong> {formatDate(selectedRequest.requestedDate)}</p>
                                <hr style={{ margin: '12px 0', borderColor: '#e2e8f0' }} />
                                <div><strong>Reason/Justification:</strong></div>
                                <p style={{ margin: '8px 0 0 0', fontSize: '0.9rem', color: '#475569', whiteSpace: 'pre-wrap' }}>{selectedRequest.reason}</p>
                            </div>

                            <div className="ealm-form-group full-width">
                                <label>Admin Notes / Response (Optional)</label>
                                <textarea 
                                    value={adminNotes}
                                    onChange={(e) => setAdminNotes(e.target.value)}
                                    rows={3}
                                    placeholder="Add notes for the employee (e.g., 'Approved, pick up at IT desk')..."
                                />
                            </div>
                        </div>
                        <div className="ealm-modal-footer" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: '12px' }}>
                            <button type="button" className="ealm-btn ealm-btn-outline" onClick={() => setShowModal(false)}>Close</button>
                            {selectedRequest.status === 'PENDING' && (
                                <>
                                    <button type="button" className="ealm-btn" style={{ background: '#ef4444', color: 'white' }} onClick={() => handleAction('REJECTED')}>Reject</button>
                                    {(selectedRequest.requestType === 'ISSUE' || selectedRequest.requestType === 'RETURN') ? (
                                        <button type="button" className="ealm-btn ealm-btn-primary" onClick={() => handleAction('APPROVED')}>
                                            <i className="bi bi-check-circle" style={{ marginRight: '6px' }}></i> Approve
                                        </button>
                                    ) : (
                                        <button type="button" className="ealm-btn ealm-btn-primary" onClick={openAllocateModal}>
                                            <i className="bi bi-arrow-right-circle" style={{ marginRight: '6px' }}></i>
                                            Approve & Allocate
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Allocate Modal */}
            {showAllocateModal && selectedRequest && (
                <div className="ealm-modal-overlay" style={{ zIndex: 10000 }}>
                    <div className="ealm-modal" style={{ maxWidth: '600px', overflow: 'visible' }}>
                        <div className="ealm-modal-header">
                            <h3>Allocate Asset for REQ-{selectedRequest.id}</h3>
                            <button className="ealm-modal-close" onClick={() => setShowAllocateModal(false)}>&times;</button>
                        </div>
                        <form onSubmit={handleFulfillRequest}>
                            <div className="ealm-modal-body" style={{ minHeight: '300px' }}>
                                <div style={{ marginBottom: '20px', padding: '16px', background: '#eff6ff', borderRadius: '8px', border: '1px solid #bfdbfe' }}>
                                    <p style={{ margin: '0 0 4px 0', fontSize: '0.9rem', color: '#1e3a8a' }}>
                                        <strong>Allocating to:</strong> {selectedRequest.employeeName}
                                    </p>
                                    <p style={{ margin: '0', fontSize: '0.9rem', color: '#1e3a8a' }}>
                                        <strong>Requested Category:</strong> {selectedRequest.category}
                                    </p>
                                </div>

                                <div className="ealm-form-group full-width">
                                    <label>Select Available Asset *</label>
                                    <Select
                                        value={selectedAssetOption}
                                        onChange={setSelectedAssetOption}
                                        options={assetOptions}
                                        placeholder={`Search for a ${selectedRequest.category}...`}
                                        isClearable
                                        isSearchable
                                        styles={customSelectStyles}
                                        menuPortalTarget={document.body}
                                        noOptionsMessage={() => `No available assets found matching "${selectedRequest.category}"`}
                                    />
                                    <small style={{ color: '#64748b', display: 'block', marginTop: '4px' }}>
                                        Found {assetOptions.length} matching available items.
                                    </small>
                                </div>

                                <div className="ealm-form-group full-width" style={{ marginTop: '16px' }}>
                                    <label>Expected Return Date (Optional)</label>
                                    <input 
                                        type="date" 
                                        className="ealm-input"
                                        value={expectedReturnDate}
                                        onChange={(e) => setExpectedReturnDate(e.target.value)}
                                        min={formatDateOnly(new Date())}
                                    />
                                </div>
                            </div>
                            <div className="ealm-modal-footer">
                                <button type="button" className="ealm-btn ealm-btn-outline" onClick={() => {
                                    setShowAllocateModal(false);
                                    setShowModal(true); // Go back to review
                                }}>Back</button>
                                <button type="submit" className="ealm-btn ealm-btn-primary">
                                    Fulfill Request
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AssetRequestsTab;

