import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import api from '../../api';
import { showToast } from '../../utils/toastHelper';
import AssetRequestDrawer from './AssetRequestDrawer';
import RequestTimelineModal from './RequestTimelineModal';
import './AssetRequestsHub.css';

const AssetRequestsHub = ({ initialTab }) => {
  const location = useLocation();
  const navigate = useNavigate();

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

  const resolveTab = () => {
    const params = new URLSearchParams(location.search);
    const tabParam = params.get('tab');
    if (tabParam) return tabParam;
    if (initialTab) return initialTab;
    if (location.pathname === '/requests/my') return 'my';
    if (location.pathname === '/requests/team') return 'team';
    if (location.pathname === '/requests/all') return 'all';
    return isITAdmin ? 'all' : (isManagerOrAdmin ? 'team' : 'my');
  };

  // Active sub-tab: 'my' | 'team' | 'all'
  const [activeTab, setActiveTab] = useState(resolveTab);

  useEffect(() => {
    const resolved = resolveTab();
    if (resolved && resolved !== activeTab) {
      setActiveTab(resolved);
    }
  }, [location.search, location.pathname, initialTab]);

  const handleTabChange = (newTab) => {
    setActiveTab(newTab);
    navigate(`/requests?tab=${newTab}`, { replace: true });
  };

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

  // IT Review Modal State (for IT to approve, route to procurement, or reject)
  const [itReviewModal, setItReviewModal] = useState({
    isOpen: false,
    request: null,
    decision: 'AWAITING_PROCUREMENT', // 'APPROVED' | 'AWAITING_PROCUREMENT' | 'REJECT'
    notes: '',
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
    const pendingMgr = requests.filter(r => r.status === 'PENDING_MANAGER_APPROVAL' || r.status === 'SUBMITTED' || r.status === 'PENDING').length;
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
        r.status === statusFilter ||
        (statusFilter === 'PENDING_MANAGER_APPROVAL' && (r.status === 'PENDING' || r.status === 'SUBMITTED'));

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

  // Handler: IT Review (Approve, Route to Procurement, or Reject)
  const handleItReviewSubmit = async () => {
    const { request, decision, notes } = itReviewModal;
    if (!request) return;

    if (decision === 'REJECT' && !notes.trim()) {
      showToast('Rejection reason / notes are mandatory when declining.');
      return;
    }

    try {
      await api.put(`/assets/requests/${request.id}/it-review`, {
        adminId: currentEmpId,
        decision,
        notes,
      });

      const label = decision === 'AWAITING_PROCUREMENT' ? 'routed to Procurement' : (decision === 'REJECT' ? 'rejected' : 'approved');
      showToast(`Request ${request.requestNumber} ${label}.`);
      setItReviewModal({ isOpen: false, request: null, decision: 'AWAITING_PROCUREMENT', notes: '' });
      fetchRequests();
      fetchInventory();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'IT Review action failed';
      showToast(msg);
    }
  };

  // Helper: Next Action resolution matching COO Image 3 & 5
  const getNextActionInfo = (r) => {
    switch (r.status) {
      case 'DRAFT':
        return {
          action: 'Requester to complete & submit',
          sub: 'Draft saved in workspace',
          icon: 'bi-pencil-square',
          tone: 'slate'
        };
      case 'PENDING':
      case 'SUBMITTED':
      case 'PENDING_MANAGER_APPROVAL':
        return {
          action: 'Manager to review',
          sub: `Pending review by ${r.reportingManagerName || 'Reporting Manager'}`,
          icon: 'bi-person-check',
          tone: 'amber'
        };
      case 'PENDING_IT_ADMIN_REVIEW':
        return {
          action: 'IT to check stock',
          sub: 'Validate inventory, specs & budget',
          icon: 'bi-shield-check',
          tone: 'indigo'
        };
      case 'APPROVED':
        return {
          action: 'Awaiting allocation',
          sub: 'Approved; awaiting inventory reservation',
          icon: 'bi-box-seam',
          tone: 'teal'
        };
      case 'AWAITING_PROCUREMENT':
        return {
          action: 'IT procuring stock',
          sub: 'Out of stock; purchase order initiated',
          icon: 'bi-cart-check',
          tone: 'orange'
        };
      case 'ASSET_RESERVED':
        return {
          action: 'Ready for collection / dispatch',
          sub: r.reservedAssetId ? `Asset #${r.reservedAssetId} staged in IT room` : 'Asset locked in inventory',
          icon: 'bi-bookmark-check',
          tone: 'purple'
        };
      case 'READY_FOR_COLLECTION':
        return {
          action: 'Ready for collection',
          sub: 'Staged at IT desk for employee pickup',
          icon: 'bi-box-arrow-up-right',
          tone: 'cyan'
        };
      case 'ALLOCATED':
        return {
          action: 'Employee acknowledgement pending',
          sub: 'Awaiting requester receipt confirmation',
          icon: 'bi-pen',
          tone: 'emerald'
        };
      case 'CLOSED':
        return {
          action: 'Workflow complete',
          sub: 'Receipt confirmed; active in My Assets',
          icon: 'bi-check-all',
          tone: 'emerald'
        };
      case 'REJECTED':
        return {
          action: 'Reason provided',
          sub: r.rejectionReason || 'Declined during review',
          icon: 'bi-x-circle',
          tone: 'rose'
        };
      case 'CANCELLED':
        return {
          action: 'Cancelled',
          sub: 'Withdrawn by requester',
          icon: 'bi-slash-circle',
          tone: 'slate'
        };
      default:
        return {
          action: 'In Progress',
          sub: r.status,
          icon: 'bi-clock',
          tone: 'slate'
        };
    }
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const getCategoryIcon = (cat) => {
    const c = (cat || '').toLowerCase();
    if (c.includes('laptop') || c.includes('macbook')) return 'bi-laptop';
    if (c.includes('desktop') || c.includes('pc')) return 'bi-pc-display';
    if (c.includes('monitor') || c.includes('display')) return 'bi-display';
    if (c.includes('phone') || c.includes('mobile')) return 'bi-phone';
    if (c.includes('tablet') || c.includes('ipad')) return 'bi-tablet';
    if (c.includes('access') || c.includes('headset') || c.includes('mouse') || c.includes('key')) return 'bi-headphones';
    if (c.includes('soft') || c.includes('license')) return 'bi-key';
    return 'bi-box-seam';
  };

  // 5-Stage Mini Stepper (Submit -> Manager -> IT Review -> Allocation -> Acknowledgement)
  const renderWorkflowStepper = (r) => {
    const isLowCost = r.category === 'Accessories' || r.category === 'Software/License';
    const steps = isLowCost ? [
      { id: 1, label: 'Req' },
      { id: 2, label: 'IT' },
      { id: 3, label: 'Alloc' },
      { id: 4, label: 'Ack' }
    ] : [
      { id: 1, label: 'Req' },
      { id: 2, label: 'Mgr' },
      { id: 3, label: 'IT' },
      { id: 4, label: 'Alloc' },
      { id: 5, label: 'Ack' }
    ];

    let currentStep = 1;
    let isCompleted = false;
    let isRejected = r.status === 'REJECTED';
    let isCancelled = r.status === 'CANCELLED';

    if (r.status === 'SUBMITTED' || r.status === 'PENDING_MANAGER_APPROVAL' || r.status === 'PENDING') {
      currentStep = isLowCost ? 2 : 2;
    } else if (r.status === 'PENDING_IT_ADMIN_REVIEW') {
      currentStep = isLowCost ? 2 : 3;
    } else if (r.status === 'APPROVED' || r.status === 'AWAITING_PROCUREMENT' || r.status === 'ASSET_RESERVED' || r.status === 'READY_FOR_COLLECTION') {
      currentStep = isLowCost ? 3 : 4;
    } else if (r.status === 'ALLOCATED') {
      currentStep = isLowCost ? 4 : 5;
    } else if (r.status === 'CLOSED') {
      currentStep = steps.length;
      isCompleted = true;
    }

    return (
      <div className="arh-mini-stepper">
        {steps.map((st, idx) => {
          const stepNum = idx + 1;
          const done = isCompleted || stepNum < currentStep;
          const active = !isCompleted && !isRejected && !isCancelled && stepNum === currentStep;
          const failed = isRejected && stepNum === currentStep;

          return (
            <div 
              key={st.id} 
              className={`arh-mini-step ${done ? 'done' : ''} ${active ? 'active' : ''} ${failed ? 'failed' : ''}`}
              title={`Stage ${stepNum}: ${st.label}`}
            >
              <div className="arh-mini-dot">
                {done ? <i className="bi bi-check" /> : (failed ? <i className="bi bi-x" /> : stepNum)}
              </div>
              <span className="arh-mini-label">{st.label}</span>
            </div>
          );
        })}
      </div>
    );
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'PENDING':
      case 'PENDING_MANAGER_APPROVAL':
      case 'SUBMITTED':
        return 'amber';
      case 'PENDING_IT_ADMIN_REVIEW':
      case 'APPROVED':
        return 'indigo';
      case 'AWAITING_PROCUREMENT':
        return 'orange';
      case 'ASSET_RESERVED':
      case 'READY_FOR_COLLECTION':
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
          onClick={() => handleTabChange('my')}
        >
          <i className="bi bi-person" /> My Requests
          {activeTab === 'my' && <span className="arh-tab-badge">{requests.length}</span>}
        </button>

        {isManagerOrAdmin && (
          <button
            className={`arh-sub-tab ${activeTab === 'team' ? 'active' : ''}`}
            onClick={() => handleTabChange('team')}
          >
            <i className="bi bi-people" /> Team Requests
            <span className="arh-tab-badge">{kpis.pendingMgr}</span>
          </button>
        )}

        {isITAdmin && (
          <button
            className={`arh-sub-tab ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => handleTabChange('all')}
          >
            <i className="bi bi-shield-check" /> All Requests · Admin/IT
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
                  <th style={{ minWidth: '220px' }}>Request Item</th>
                  {activeTab !== 'my' && <th style={{ minWidth: '170px' }}>Requester</th>}
                  <th style={{ minWidth: '110px' }}>Priority & Date</th>
                  <th style={{ minWidth: '140px' }}>Status</th>
                  <th style={{ minWidth: '220px' }}>Next Action</th>
                  <th style={{ minWidth: '180px' }}>Workflow Progress</th>
                  <th style={{ textAlign: 'right', minWidth: '150px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.map(r => {
                  const isPendingMgr = r.status === 'PENDING_MANAGER_APPROVAL' || r.status === 'SUBMITTED' || r.status === 'PENDING';
                  const isPendingIT = r.status === 'PENDING_IT_ADMIN_REVIEW' || r.status === 'APPROVED';
                  const isReserved = r.status === 'ASSET_RESERVED';
                  const isAllocated = r.status === 'ALLOCATED';
                  const nextAction = getNextActionInfo(r);

                  return (
                    <tr key={r.id}>
                      {/* Request Item */}
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div className="arh-cat-icon">
                            <i className={`bi ${getCategoryIcon(r.category)}`} />
                          </div>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ fontWeight: 700, color: '#0F172A', fontSize: '13.5px' }}>{r.category}</span>
                              <span className="arh-req-type-pill">{r.requestType?.replace(/_/g, ' ')}</span>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '2px' }}>
                              <span
                                className="arh-req-badge"
                                onClick={() => setTimelineRequestId(r.id)}
                                title="Click to view full workflow timeline"
                              >
                                {r.requestNumber || `REQ-${r.id}`}
                              </span>
                              <span style={{ fontSize: '11px', color: '#CBD5E1' }}>•</span>
                              <span style={{ fontSize: '11.5px', color: '#64748B', maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.reason}>
                                {r.reason?.replace(/_/g, ' ')}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Requester Column (if activeTab !== 'my') */}
                      {activeTab !== 'my' && (
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <div className="arh-avatar">{getInitials(r.employeeName)}</div>
                            <div>
                              <div style={{ fontWeight: 600, color: '#0F172A', fontSize: '13px' }}>{r.employeeName}</div>
                              <div style={{ fontSize: '11px', color: '#64748B' }}>{r.employeeId} • {r.department || 'General'}</div>
                              {r.isOnBehalfOf && (
                                <span className="arh-behalf-pill">
                                  <i className="bi bi-people me-1" /> On behalf of
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                      )}

                      {/* Priority & Date */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                          <span className={`arh-priority-tag ${r.priority === 'URGENT' ? 'urgent' : (r.priority === 'HIGH' ? 'high' : '')}`}>
                            {r.priority}
                          </span>
                          <span style={{ fontSize: '11px', color: '#64748B' }}>
                            <i className="bi bi-calendar3 me-1" />
                            {r.requiredByDate ? new Date(r.requiredByDate).toLocaleDateString() : 'ASAP'}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-start' }}>
                          <span className={`arh-status-tag ${getStatusBadgeClass(r.status)}`}>
                            <span className="arh-status-dot" />
                            {r.status.replace(/_/g, ' ')}
                          </span>
                          {r.reservedAssetId && (
                            <span style={{ fontSize: '11px', color: '#7C3AED', fontWeight: 600 }}>
                              <i className="bi bi-lock me-1" /> Asset #{r.reservedAssetId}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Next Action (COO Image 3 Feature) */}
                      <td>
                        <div className={`arh-next-action-card ${nextAction.tone}`}>
                          <div className="arh-na-icon">
                            <i className={`bi ${nextAction.icon}`} />
                          </div>
                          <div className="arh-na-content">
                            <div className="arh-na-title">{nextAction.action}</div>
                            <div className="arh-na-sub" title={nextAction.sub}>{nextAction.sub}</div>
                          </div>
                        </div>
                      </td>

                      {/* Workflow Progress (5-step pipeline) */}
                      <td>
                        {renderWorkflowStepper(r)}
                      </td>

                      {/* Actions */}
                      <td style={{ textAlign: 'right' }}>
                        <div className="arh-actions-cell" style={{ justifyContent: 'flex-end' }}>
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
                                  className="arh-action-btn"
                                  style={{ background: '#EEF2FF', borderColor: '#C7D2FE', color: '#4338CA' }}
                                  onClick={() => setItReviewModal({ isOpen: true, request: r, decision: 'APPROVED', notes: '' })}
                                  title="Review & Route (Stock Check / Procurement)"
                                >
                                  <i className="bi bi-sliders" /> IT Review
                                </button>
                              )}

                              {isPendingIT && (
                                <button
                                  className="arh-action-btn reserve"
                                  onClick={() => setReserveModal({ isOpen: true, request: r, selectedAssetId: '', targetDate: '', notes: '' })}
                                >
                                  <i className="bi bi-bookmark-plus" /> Reserve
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

      {/* IT Admin Review & Procurement Routing Modal */}
      {itReviewModal.isOpen && (
        <div className="arh-modal-backdrop" onClick={() => setItReviewModal({ ...itReviewModal, isOpen: false })}>
          <div className="arh-modal-box" onClick={e => e.stopPropagation()}>
            <div className="arh-modal-header">
              <h4 className="arh-modal-title">
                <i className="bi bi-shield-check text-primary me-2" />
                IT / Admin Review: {itReviewModal.request?.requestNumber}
              </h4>
              <button className="ard-close-btn" onClick={() => setItReviewModal({ ...itReviewModal, isOpen: false })}>
                <i className="bi bi-x-lg" />
              </button>
            </div>
            <div className="arh-modal-body">
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px' }}>
                <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '13.5px' }}>
                  {itReviewModal.request?.category} • {itReviewModal.request?.requestType?.replace(/_/g, ' ')}
                </div>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                  Requester: <strong>{itReviewModal.request?.employeeName}</strong> ({itReviewModal.request?.department}) • Priority: <span style={{ fontWeight: 700, color: itReviewModal.request?.priority === 'URGENT' ? '#DC2626' : '#2563EB' }}>{itReviewModal.request?.priority}</span>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '8px' }}>
                  Review Decision:
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  <button
                    type="button"
                    className={`arh-decision-card ${itReviewModal.decision === 'APPROVED' ? 'active' : ''}`}
                    onClick={() => setItReviewModal({ ...itReviewModal, decision: 'APPROVED' })}
                  >
                    <i className="bi bi-check-circle-fill text-success" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    className={`arh-decision-card ${itReviewModal.decision === 'AWAITING_PROCUREMENT' ? 'active' : ''}`}
                    onClick={() => setItReviewModal({ ...itReviewModal, decision: 'AWAITING_PROCUREMENT' })}
                  >
                    <i className="bi bi-cart-check-fill text-warning" />
                    <span>Procure</span>
                  </button>
                  <button
                    type="button"
                    className={`arh-decision-card ${itReviewModal.decision === 'REJECT' ? 'active' : ''}`}
                    onClick={() => setItReviewModal({ ...itReviewModal, decision: 'REJECT' })}
                  >
                    <i className="bi bi-x-circle-fill text-danger" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: itReviewModal.decision === 'REJECT' ? '#DC2626' : '#334155', display: 'block', marginBottom: '6px' }}>
                  {itReviewModal.decision === 'REJECT' ? 'Rejection Reason (Mandatory) *:' : 'IT Admin Notes / Procurement Sourcing Plan:'}
                </label>
                <textarea
                  className="ard-textarea"
                  placeholder={itReviewModal.decision === 'REJECT' 
                    ? "Provide detailed business reason for declining..." 
                    : "e.g. Sourcing PO #8892 from Dell vendor or asset staged in locker..."}
                  value={itReviewModal.notes}
                  onChange={(e) => setItReviewModal({ ...itReviewModal, notes: e.target.value })}
                />
              </div>
            </div>
            <div className="arh-modal-footer">
              <button
                className="ard-btn ard-btn-cancel"
                onClick={() => setItReviewModal({ ...itReviewModal, isOpen: false })}
              >
                Cancel
              </button>
              <button
                className="ard-btn ard-btn-submit"
                style={itReviewModal.decision === 'REJECT' ? { background: '#DC2626', borderColor: '#DC2626' } : {}}
                onClick={handleItReviewSubmit}
              >
                Confirm Decision
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AssetRequestsHub;
