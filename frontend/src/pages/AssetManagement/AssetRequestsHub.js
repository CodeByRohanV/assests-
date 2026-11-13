import React, { useState, useEffect, useMemo } from 'react';
import api from '../../api';
import { showToast } from '../../utils/toastHelper';
import AssetRequestDrawer from './AssetRequestDrawer';
import RequestTimelineModal from './RequestTimelineModal';
import './AssetRequestsHub.css';

const AssetRequestsHub = () => {
  const currentEmpId = sessionStorage.getItem('employeeId') || localStorage.getItem('employeeId') || 'rohan_EMP001';
  const currentRole = (sessionStorage.getItem('role') || localStorage.getItem('role') || 'ADMIN').toUpperCase();

  const isManagerOrAdmin = Boolean(
    currentRole === 'ADMIN' || 
    currentRole === 'MANAGER' || 
    currentRole === 'IT_ADMIN' || 
    currentRole === 'HR'
  );

  const isITAdmin = Boolean(
    currentRole === 'ADMIN' || 
    currentRole === 'IT_ADMIN' || 
    currentRole === 'ASSET_MANAGER'
  );

  // Active sub-tab: 'my' | 'team' | 'all'
  const [activeTab, setActiveTab] = useState(() => {
    return isITAdmin ? 'all' : (isManagerOrAdmin ? 'team' : 'my');
  });

  const [requests, setRequests] = useState([]);
  const [availableAssets, setAvailableAssets] = useState([]);
  const [loading, setLoading] = useState(true);

  // Drawer & Modal States
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeDraft, setActiveDraft] = useState(null);
  const [timelineRequestId, setTimelineRequestId] = useState(null);

  // Review Modal State (for Manager Approve / Reject)
  const [reviewModal, setReviewModal] = useState({
    isOpen: false,
    request: null,
    action: 'APPROVE', // 'APPROVE' | 'REJECT'
    comments: '',
    rejectionReason: '',
  });

  // Reserve Modal State (for IT/Admin)
  const [reserveModal, setReserveModal] = useState({
    isOpen: false,
    request: null,
    selectedAssetId: '',
    targetDate: '',
    notes: '',
  });

  // Allocate Modal State (for IT/Admin)
  const [allocateModal, setAllocateModal] = useState({
    isOpen: false,
    request: null,
    selectedAssetId: '',
    condition: 'GOOD',
    accessories: 'Charger, Laptop Bag',
    returnDate: '',
    deliveryDetails: 'Direct handover at Bangalore IT desk',
  });

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  useEffect(() => {
    fetchRequests();
    fetchInventory();
  }, [activeTab]);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      let url = '/assets/requests';
      if (activeTab === 'my') {
        url = `/assets/requests/my/${currentEmpId}`;
      } else if (activeTab === 'team') {
        url = `/assets/requests/team/${currentEmpId}`;
      } else {
        url = '/assets/requests';
      }

      const res = await api.get(url);
      setRequests(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to fetch requests:', err);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchInventory = async () => {
    try {
      const res = await api.get('/assets');
      const all = Array.isArray(res.data) ? res.data : (res.data?.content || []);
      // Filter for in-stock and non-allocated assets
      const stock = all.filter(a => {
        const s = (a.status || a.lifecycleState || '').toUpperCase();
        return (s === 'IN_STOCK' || s === 'INSTOCK' || s === 'AVAILABLE' || s === 'IN_INVENTORY') && 
               !a.assignedToEmployee && !a.reservedForRequestId;
      });
      setAvailableAssets(stock);
    } catch (err) {
      console.error('Failed to fetch stock inventory:', err);
    }
  };

  // KPI Calculations
  const kpis = useMemo(() => {
    const total = requests.length;
    const pendingMgr = requests.filter(r => r.status === 'PENDING_MANAGER_APPROVAL' || r.status === 'SUBMITTED').length;
    const pendingIT = requests.filter(r => r.status === 'PENDING_IT_ADMIN_REVIEW' || r.status === 'APPROVED').length;
    const reserved = requests.filter(r => r.status === 'ASSET_RESERVED').length;
    const allocated = requests.filter(r => r.status === 'ALLOCATED' || r.status === 'CLOSED').length;
    return { total, pendingMgr, pendingIT, reserved, allocated };
  }, [requests]);

  // Filtered requests
  const filteredRequests = useMemo(() => {
    return requests.filter(r => {
      const matchesSearch = 
        !searchTerm || 
        r.requestNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.employeeName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.category?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.reason?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = 
        statusFilter === 'ALL' || 
        r.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [requests, searchTerm, statusFilter]);

  // Handler: Manager Review Action
  const handleManagerReviewSubmit = async () => {
    const { request, action, comments, rejectionReason } = reviewModal;
    if (!request) return;

    if (action === 'REJECT' && !rejectionReason.trim()) {
      showToast('A rejection reason is mandatory.');
      return;
    }

    try {
      await api.put(`/assets/requests/${request.id}/manager-review`, {
        managerId: currentEmpId,
        approved: action === 'APPROVE',
        comments,
        rejectionReason,
      });

      showToast(`Request ${request.requestNumber} ${action === 'APPROVE' ? 'approved' : 'rejected'}.`);
      setReviewModal({ isOpen: false, request: null, action: 'APPROVE', comments: '', rejectionReason: '' });
      fetchRequests();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Action failed';
      showToast(msg);
    }
  };

  // Handler: Reserve Asset
  const handleReserveSubmit = async () => {
    const { request, selectedAssetId, targetDate, notes } = reserveModal;
    if (!request || !selectedAssetId) {
      showToast('Please select an in-stock asset to reserve.');
      return;
    }

    try {
      await api.put(`/assets/requests/${request.id}/reserve`, {
        assetId: Number(selectedAssetId),
        adminId: currentEmpId,
        fulfillmentTargetDate: targetDate || null,
        notes,
      });

      showToast(`Asset reserved for request ${request.requestNumber}.`);
      setReserveModal({ isOpen: false, request: null, selectedAssetId: '', targetDate: '', notes: '' });
      fetchRequests();
      fetchInventory();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Reservation failed';
      showToast(msg);
    }
  };

  // Handler: Complete Allocation
  const handleAllocateSubmit = async () => {
    const { request, selectedAssetId, condition, accessories, returnDate, deliveryDetails } = allocateModal;
    if (!request) return;

    const targetAssetId = selectedAssetId || request.reservedAssetId;
    if (!targetAssetId) {
      showToast('Please select or verify the asset being allocated.');
      return;
    }

    try {
      await api.put(`/assets/requests/${request.id}/allocate`, {
        assetId: Number(targetAssetId),
        conditionAtIssue: condition,
        accessories,
        expectedReturnDate: returnDate || null,
        deliveryDetails,
        adminId: currentEmpId,
      });

      showToast(`Asset allocated successfully for request ${request.requestNumber}!`);
      setAllocateModal({ isOpen: false, request: null, selectedAssetId: '', condition: 'GOOD', accessories: '', returnDate: '', deliveryDetails: '' });
      fetchRequests();
      fetchInventory();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Allocation failed';
      showToast(msg);
    }
  };

  // Handler: Requester Cancel
  const handleCancelRequest = async (req) => {
    if (!window.confirm(`Are you sure you want to cancel request ${req.requestNumber}?`)) return;

    try {
      await api.put(`/assets/requests/${req.id}/cancel`, {
        actorId: currentEmpId,
        reason: 'Cancelled by requester from portal',
      });
      showToast(`Request ${req.requestNumber} cancelled.`);
      fetchRequests();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Failed to cancel request';
      showToast(msg);
    }
  };

  // Handler: Requester Acknowledge
  const handleAcknowledge = async (req) => {
    try {
      await api.put(`/assets/requests/${req.id}/acknowledge`, {
        employeeId: currentEmpId,
        notes: 'Asset receipt acknowledged by requester',
      });
      showToast(`Receipt confirmed for request ${req.requestNumber}. Closed!`);
      fetchRequests();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Failed to acknowledge receipt';
      showToast(msg);
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'PENDING_MANAGER_APPROVAL':
      case 'SUBMITTED':
        return 'amber';
      case 'PENDING_IT_ADMIN_REVIEW':
      case 'APPROVED':
        return 'indigo';
      case 'ASSET_RESERVED':
        return 'purple';
      case 'ALLOCATED':
      case 'CLOSED':
        return 'emerald';
      case 'REJECTED':
        return 'rose';
      default:
        return 'slate';
    }
  };

  return (
    <div className="arh-container">
      {/* Top Header */}
      <div className="arh-header">
        <div>
          <h2 className="arh-title">Asset Requests & Allocation</h2>
          <p className="arh-subtitle">Streamlined, role-based requisition, manager review, and inventory reservation</p>
        </div>
        <button
          className="arh-new-btn"
          onClick={() => { setActiveDraft(null); setDrawerOpen(true); }}
        >
          <i className="bi bi-plus-lg" /> + New Asset Request
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="arh-kpi-grid">
        <div className="arh-kpi-card">
          <div>
            <div className="arh-kpi-label">Total Requests</div>
            <div className="arh-kpi-value">{kpis.total}</div>
          </div>
          <div className="arh-kpi-icon primary"><i className="bi bi-folder2-open" /></div>
        </div>
        <div className="arh-kpi-card">
          <div>
            <div className="arh-kpi-label">Pending Manager</div>
            <div className="arh-kpi-value">{kpis.pendingMgr}</div>
          </div>
          <div className="arh-kpi-icon amber"><i className="bi bi-person-exclamation" /></div>
        </div>
        <div className="arh-kpi-card">
          <div>
            <div className="arh-kpi-label">Pending IT Review</div>
            <div className="arh-kpi-value">{kpis.pendingIT}</div>
          </div>
          <div className="arh-kpi-icon indigo"><i className="bi bi-shield-check" /></div>
        </div>
        <div className="arh-kpi-card">
          <div>
            <div className="arh-kpi-label">Assets Reserved</div>
            <div className="arh-kpi-value">{kpis.reserved}</div>
          </div>
          <div className="arh-kpi-icon purple"><i className="bi bi-bookmark-check" /></div>
        </div>
        <div className="arh-kpi-card">
          <div>
            <div className="arh-kpi-label">Fulfilled & Closed</div>
            <div className="arh-kpi-value">{kpis.allocated}</div>
          </div>
          <div className="arh-kpi-icon emerald"><i className="bi bi-check2-circle" /></div>
        </div>
      </div>

      {/* Sub Navigation Tabs */}
      <div className="arh-tabs-container">
        <button
          className={`arh-sub-tab ${activeTab === 'my' ? 'active' : ''}`}
          onClick={() => setActiveTab('my')}
        >
          <i className="bi bi-person" /> My Requests
          {activeTab === 'my' && <span className="arh-tab-badge">{requests.length}</span>}
        </button>

        {isManagerOrAdmin && (
          <button
            className={`arh-sub-tab ${activeTab === 'team' ? 'active' : ''}`}
            onClick={() => setActiveTab('team')}
          >
            <i className="bi bi-people" /> Team Requests
            <span className="arh-tab-badge">{kpis.pendingMgr}</span>
          </button>
        )}

        {isITAdmin && (
          <button
            className={`arh-sub-tab ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            <i className="bi bi-buildings" /> All Requests (IT / Admin Queue)
            {activeTab === 'all' && <span className="arh-tab-badge">{requests.length}</span>}
          </button>
        )}
      </div>

      {/* Toolbar & Filters */}
      <div className="arh-toolbar">
        <div className="arh-search-box">
          <i className="bi bi-search text-muted" />
          <input
            type="text"
            placeholder="Search by Request #, Requester, or Category..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="arh-filter-pills">
          {['ALL', 'PENDING_MANAGER_APPROVAL', 'PENDING_IT_ADMIN_REVIEW', 'ASSET_RESERVED', 'ALLOCATED', 'REJECTED'].map(status => (
            <button
              key={status}
              type="button"
              className={`arh-filter-pill ${statusFilter === status ? 'active' : ''}`}
              onClick={() => setStatusFilter(status)}
            >
              {status.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Data Table */}
      <div className="arh-table-card">
        {loading ? (
          <div style={{ padding: '60px', textAlign: 'center', color: '#64748B' }}>
            <div className="spinner-border text-primary spinner-border-sm me-2" role="status" />
            Loading request registry...
          </div>
        ) : filteredRequests.length > 0 ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="arh-table">
              <thead>
                <tr>
                  <th>Request #</th>
                  {activeTab !== 'my' && <th>Requester</th>}
                  <th>Category & Type</th>
                  <th>Reason</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Pending With</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.map(r => {
                  const isPendingMgr = r.status === 'PENDING_MANAGER_APPROVAL' || r.status === 'SUBMITTED';
                  const isPendingIT = r.status === 'PENDING_IT_ADMIN_REVIEW' || r.status === 'APPROVED';
                  const isReserved = r.status === 'ASSET_RESERVED';
                  const isAllocated = r.status === 'ALLOCATED';

                  return (
                    <tr key={r.id}>
                      <td>
                        <span
                          className="arh-req-badge"
                          onClick={() => setTimelineRequestId(r.id)}
                          title="Click to view full workflow timeline"
                        >
                          {r.requestNumber || `REQ-${r.id}`}
                        </span>
                        <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>
                          {r.requestedDate ? new Date(r.requestedDate).toLocaleDateString() : '-'}
                        </div>
                      </td>

                      {activeTab !== 'my' && (
                        <td>
                          <div style={{ fontWeight: 600, color: '#0F172A' }}>{r.employeeName}</div>
                          <div style={{ fontSize: '11.5px', color: '#64748B' }}>{r.employeeId} • {r.department || 'General'}</div>
                        </td>
                      )}

                      <td>
                        <div style={{ fontWeight: 600 }}>{r.category}</div>
                        <div style={{ fontSize: '11.5px', color: '#64748B' }}>{r.requestType?.replace(/_/g, ' ')}</div>
                      </td>

                      <td>
                        <div style={{ maxWidth: '180px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {r.reason?.replace(/_/g, ' ')}
                        </div>
                      </td>

                      <td>
                        <span className={`arh-priority-tag ${r.priority === 'URGENT' ? 'urgent' : ''}`}>
                          {r.priority}
                        </span>
                      </td>

                      <td>
                        <span className={`arh-status-tag ${getStatusBadgeClass(r.status)}`}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor' }} />
                          {r.status.replace(/_/g, ' ')}
                        </span>
                      </td>

                      <td>
                        <div style={{ fontSize: '12.5px', color: '#475569' }}>
                          {isPendingMgr ? (
                            <span><i className="bi bi-person me-1" /> {r.reportingManagerName || 'Reporting Manager'}</span>
                          ) : isPendingIT ? (
                            <span style={{ color: '#4F46E5', fontWeight: 600 }}><i className="bi bi-shield me-1" /> IT / Admin Queue</span>
                          ) : isReserved ? (
                            <span style={{ color: '#7C3AED', fontWeight: 600 }}><i className="bi bi-box me-1" /> Ready for Handover</span>
                          ) : isAllocated ? (
                            <span style={{ color: '#059669', fontWeight: 600 }}><i className="bi bi-check me-1" /> Handed Over</span>
                          ) : (
                            <span>Workflow Complete</span>
                          )}
                        </div>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div className="arh-actions-cell" style={{ justifyContent: 'flex-end' }}>
                          {/* Timeline Drawer Button */}
                          <button
                            className="arh-action-btn"
                            onClick={() => setTimelineRequestId(r.id)}
                            title="View audit history"
                          >
                            <i className="bi bi-clock-history" /> Details
                          </button>

                          {/* My Requests Actions */}
                          {activeTab === 'my' && (
                            <>
                              {isPendingMgr && (
                                <button
                                  className="arh-action-btn reject"
                                  onClick={() => handleCancelRequest(r)}
                                  title="Cancel Request"
                                >
                                  Cancel
                                </button>
                              )}
                              {isAllocated && (
                                <button
                                  className="arh-action-btn approve"
                                  onClick={() => handleAcknowledge(r)}
                                  title="Confirm receipt of equipment"
                                >
                                  <i className="bi bi-check2" /> Acknowledge
                                </button>
                              )}
                            </>
                          )}

                          {/* Manager Team Actions */}
                          {activeTab === 'team' && isPendingMgr && (
                            <>
                              <button
                                className="arh-action-btn approve"
                                onClick={() => setReviewModal({ isOpen: true, request: r, action: 'APPROVE', comments: '', rejectionReason: '' })}
                              >
                                <i className="bi bi-check-lg" /> Approve
                              </button>
                              <button
                                className="arh-action-btn reject"
                                onClick={() => setReviewModal({ isOpen: true, request: r, action: 'REJECT', comments: '', rejectionReason: '' })}
                              >
                                <i className="bi bi-x-lg" /> Reject
                              </button>
                            </>
                          )}

                          {/* IT/Admin Actions */}
                          {activeTab === 'all' && (
                            <>
                              {isPendingIT && (
                                <button
                                  className="arh-action-btn reserve"
                                  onClick={() => setReserveModal({ isOpen: true, request: r, selectedAssetId: '', targetDate: '', notes: '' })}
                                >
                                  <i className="bi bi-bookmark-plus" /> Reserve Stock
                                </button>
                              )}

                              {(isReserved || isPendingIT) && (
                                <button
                                  className="arh-action-btn approve"
                                  onClick={() => setAllocateModal({
                                    isOpen: true,
                                    request: r,
                                    selectedAssetId: r.reservedAssetId ? String(r.reservedAssetId) : '',
                                    condition: 'GOOD',
                                    accessories: 'Charger, Bag',
                                    returnDate: '',
                                    deliveryDetails: 'Office Handover',
                                  })}
                                >
                                  <i className="bi bi-box-arrow-right" /> Handover
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: '#64748B' }}>
            <i className="bi bi-inbox" style={{ fontSize: '40px', color: '#CBD5E1', display: 'block', marginBottom: '12px' }} />
            <h4 style={{ margin: '0 0 6px', color: '#0F172A', fontWeight: 700 }}>No Requests Found</h4>
            <p style={{ margin: 0, fontSize: '13.5px' }}>There are currently no asset requests matching your active filter criteria.</p>
          </div>
        )}
      </div>

      {/* Shared Asset Request Drawer */}
      <AssetRequestDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        initialDraft={activeDraft}
        onSuccess={() => { fetchRequests(); fetchInventory(); }}
      />

      {/* Timeline Modal */}
      <RequestTimelineModal
        requestId={timelineRequestId}
        isOpen={Boolean(timelineRequestId)}
        onClose={() => setTimelineRequestId(null)}
      />

      {/* Manager Review Modal */}
      {reviewModal.isOpen && (
        <div className="arh-modal-backdrop" onClick={() => setReviewModal({ ...reviewModal, isOpen: false })}>
          <div className="arh-modal-box" onClick={e => e.stopPropagation()}>
            <div className="arh-modal-header">
              <h4 className="arh-modal-title">
                {reviewModal.action === 'APPROVE' ? 'Approve Asset Request' : 'Reject Asset Request'}
              </h4>
              <button className="ard-close-btn" onClick={() => setReviewModal({ ...reviewModal, isOpen: false })}>
                <i className="bi bi-x-lg" />
              </button>
            </div>
            <div className="arh-modal-body">
              <p style={{ margin: 0, fontSize: '13.5px', color: '#475569' }}>
                Request <strong>{reviewModal.request?.requestNumber}</strong> for {reviewModal.request?.employeeName} ({reviewModal.request?.category})
              </p>

              {reviewModal.action === 'APPROVE' ? (
                <div>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                    Approval Comments (Optional):
                  </label>
                  <textarea
                    className="ard-textarea"
                    placeholder="e.g. Approved. Employee requires standard development setup..."
                    value={reviewModal.comments}
                    onChange={(e) => setReviewModal({ ...reviewModal, comments: e.target.value })}
                  />
                </div>
              ) : (
                <div>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#DC2626', display: 'block', marginBottom: '6px' }}>
                    Rejection Reason (Mandatory) *:
                  </label>
                  <textarea
                    className="ard-textarea"
                    placeholder="Provide specific business justification for declining this request..."
                    value={reviewModal.rejectionReason}
                    onChange={(e) => setReviewModal({ ...reviewModal, rejectionReason: e.target.value })}
                  />
                </div>
              )}
            </div>
            <div className="arh-modal-footer">
              <button
                className="ard-btn ard-btn-cancel"
                onClick={() => setReviewModal({ ...reviewModal, isOpen: false })}
              >
                Cancel
              </button>
              <button
                className={`ard-btn ${reviewModal.action === 'APPROVE' ? 'ard-btn-submit' : 'ard-btn-cancel'}`}
                style={reviewModal.action === 'REJECT' ? { background: '#DC2626', color: '#FFFFFF', borderColor: '#DC2626' } : {}}
                onClick={handleManagerReviewSubmit}
              >
                {reviewModal.action === 'APPROVE' ? 'Confirm Approval' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IT/Admin Reserve Modal */}
      {reserveModal.isOpen && (
        <div className="arh-modal-backdrop" onClick={() => setReserveModal({ ...reserveModal, isOpen: false })}>
          <div className="arh-modal-box" onClick={e => e.stopPropagation()}>
            <div className="arh-modal-header">
              <h4 className="arh-modal-title">
                Reserve Equipment for Request {reserveModal.request?.requestNumber}
              </h4>
              <button className="ard-close-btn" onClick={() => setReserveModal({ ...reserveModal, isOpen: false })}>
                <i className="bi bi-x-lg" />
              </button>
            </div>
            <div className="arh-modal-body">
              <p style={{ margin: 0, fontSize: '13px', color: '#64748B' }}>
                Atomically locks the selected asset in stock, preventing duplicate allocation.
              </p>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  Select Available In-Stock Asset *:
                </label>
                {availableAssets.length > 0 ? (
                  <select
                    className="ard-select"
                    value={reserveModal.selectedAssetId}
                    onChange={(e) => setReserveModal({ ...reserveModal, selectedAssetId: e.target.value })}
                  >
                    <option value="">-- Choose available asset from inventory --</option>
                    {availableAssets.map(a => (
                      <option key={a.id} value={a.id}>
                        {a.assetTag || a.assetId} - {a.category?.name || 'Device'} ({a.serialNumber || 'SN N/A'})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div style={{ fontSize: '13px', color: '#DC2626', background: '#FEF2F2', padding: '10px 14px', borderRadius: '8px' }}>
                    No available matching assets in stock! Consider routing to procurement.
                  </div>
                )}
              </div>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  Target Fulfillment Date:
                </label>
                <input
                  type="date"
                  className="ard-input"
                  value={reserveModal.targetDate}
                  min={new Date().toISOString().split('T')[0]}
                  onChange={(e) => setReserveModal({ ...reserveModal, targetDate: e.target.value })}
                />
              </div>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  Admin Notes:
                </label>
                <input
                  type="text"
                  className="ard-input"
                  placeholder="e.g. Device pre-imaged with corporate tools, ready at IT room"
                  value={reserveModal.notes}
                  onChange={(e) => setReserveModal({ ...reserveModal, notes: e.target.value })}
                />
              </div>
            </div>
            <div className="arh-modal-footer">
              <button
                className="ard-btn ard-btn-cancel"
                onClick={() => setReserveModal({ ...reserveModal, isOpen: false })}
              >
                Cancel
              </button>
              <button
                className="ard-btn ard-btn-submit"
                onClick={handleReserveSubmit}
                disabled={!reserveModal.selectedAssetId}
              >
                Atomically Reserve Equipment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IT/Admin Complete Handover / Allocation Modal */}
      {allocateModal.isOpen && (
        <div className="arh-modal-backdrop" onClick={() => setAllocateModal({ ...allocateModal, isOpen: false })}>
          <div className="arh-modal-box" onClick={e => e.stopPropagation()}>
            <div className="arh-modal-header">
              <h4 className="arh-modal-title">
                Complete Handover & Allocation
              </h4>
              <button className="ard-close-btn" onClick={() => setAllocateModal({ ...allocateModal, isOpen: false })}>
                <i className="bi bi-x-lg" />
              </button>
            </div>
            <div className="arh-modal-body">
              <p style={{ margin: 0, fontSize: '13px', color: '#64748B' }}>
                Assigns asset to <strong>{allocateModal.request?.employeeName}</strong> and updates the permanent register.
              </p>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  Asset Tag / ID *:
                </label>
                <select
                  className="ard-select"
                  value={allocateModal.selectedAssetId}
                  onChange={(e) => setAllocateModal({ ...allocateModal, selectedAssetId: e.target.value })}
                >
                  <option value="">-- Select asset --</option>
                  {availableAssets.map(a => (
                    <option key={a.id} value={a.id}>
                      {a.assetTag || a.assetId} - {a.category?.name || 'Device'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="ard-row-2">
                <div>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                    Condition at Issue:
                  </label>
                  <select
                    className="ard-select"
                    value={allocateModal.condition}
                    onChange={(e) => setAllocateModal({ ...allocateModal, condition: e.target.value })}
                  >
                    <option value="NEW">Brand New / Boxed</option>
                    <option value="GOOD">Good Condition</option>
                    <option value="FAIR">Fair / Minor Scratches</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                    Expected Return Date:
                  </label>
                  <input
                    type="date"
                    className="ard-input"
                    value={allocateModal.returnDate}
                    onChange={(e) => setAllocateModal({ ...allocateModal, returnDate: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  Accessories Issued:
                </label>
                <input
                  type="text"
                  className="ard-input"
                  placeholder="e.g. 65W USB-C Charger, Sleeve, Magic Mouse"
                  value={allocateModal.accessories}
                  onChange={(e) => setAllocateModal({ ...allocateModal, accessories: e.target.value })}
                />
              </div>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  Collection / Delivery Notes:
                </label>
                <input
                  type="text"
                  className="ard-input"
                  value={allocateModal.deliveryDetails}
                  onChange={(e) => setAllocateModal({ ...allocateModal, deliveryDetails: e.target.value })}
                />
              </div>
            </div>
            <div className="arh-modal-footer">
              <button
                className="ard-btn ard-btn-cancel"
                onClick={() => setAllocateModal({ ...allocateModal, isOpen: false })}
              >
                Cancel
              </button>
              <button
                className="ard-btn ard-btn-submit"
                onClick={handleAllocateSubmit}
                disabled={!allocateModal.selectedAssetId}
              >
                Record Handover & Allocate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssetRequestsHub;
