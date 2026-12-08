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

  // Filters matching COO Screenshot
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState(
    activeTab === 'team' 
      ? 'PENDING_MANAGER_APPROVAL' 
      : (activeTab === 'all' ? 'PENDING_IT_ADMIN_REVIEW' : 'ALL')
  );
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [dateRangeFilter, setDateRangeFilter] = useState('90');
  const [teamMemberFilter, setTeamMemberFilter] = useState('ALL');

  useEffect(() => {
    if (activeTab === 'team') {
      setStatusFilter('PENDING_MANAGER_APPROVAL');
    } else if (activeTab === 'all') {
      setStatusFilter('PENDING_IT_ADMIN_REVIEW');
    } else {
      setStatusFilter('ALL');
    }
    setSearchTerm('');
    setCategoryFilter('ALL');
    setTeamMemberFilter('ALL');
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
      const data = Array.isArray(res.data) ? res.data : [];
      data.sort((a, b) => (b.id || 0) - (a.id || 0));
      setRequests(data);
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

  // Helper formatting functions matching COO Screenshot
  const formatRequiredBy = (req) => {
    const dVal = req.requiredByDate || req.fulfillmentTargetDate;
    if (dVal) {
      const d = new Date(dVal);
      if (!isNaN(d.getTime())) {
        const day = d.getDate();
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return `${day} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
      }
    }
    const base = req.createdAt ? new Date(req.createdAt) : new Date();
    base.setDate(base.getDate() + 7);
    const day = base.getDate();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${day} ${monthNames[base.getMonth()]} ${base.getFullYear()}`;
  };

  const formatUpdated = (req) => {
    const dVal = req.updatedAt || req.createdAt;
    if (!dVal) return 'Today';
    const d = new Date(dVal);
    if (isNaN(d.getTime())) return 'Today';

    const now = new Date();
    if (d.toDateString() === now.toDateString()) return 'Today';

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    if (d.getFullYear() === now.getFullYear()) {
      return `${d.getDate()} ${monthNames[d.getMonth()]}`;
    }
    return `${d.getDate()} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
  };

  const formatCategory = (cat) => {
    if (!cat) return 'Equipment';
    const c = cat.toLowerCase();
    if (c.includes('laptop')) return 'Laptop';
    if (c.includes('monitor') || c.includes('display')) return 'Monitor';
    if (c.includes('phone') || c.includes('mobile')) return 'Mobile phone';
    if (c.includes('desktop') || c.includes('pc')) return 'Desktop';
    if (c.includes('tablet') || c.includes('ipad')) return 'Tablet';
    if (c.includes('access') || c.includes('headset')) return 'Headset / Accessories';
    if (c.includes('soft') || c.includes('licens')) return 'Software / License';
    return cat;
  };

  const formatRequestType = (type) => {
    switch (type) {
      case 'NEW_ALLOCATION': return 'New allocation';
      case 'REPLACEMENT': return 'Replacement';
      case 'ADDITIONAL_ASSET':
      case 'NEW_ASSET': return 'Additional asset';
      case 'TEMPORARY_ALLOCATION': return 'Temporary allocation';
      default: return type ? type.replace(/_/g, ' ') : 'New allocation';
    }
  };

  const formatSubmittedDate = (req) => {
    const dVal = req.requestedDate || req.createdAt;
    if (!dVal) return 'Submitted today';
    const d = new Date(dVal);
    if (isNaN(d.getTime())) return 'Submitted today';

    const now = new Date();
    if (d.toDateString() === now.toDateString()) {
      return 'Submitted today';
    }
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) {
      return 'Submitted yesterday';
    }

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `Submitted ${d.getDate()} ${monthNames[d.getMonth()]}`;
  };

  // Distinct team members for Team Requests filter dropdown
  const teamMembers = useMemo(() => {
    const set = new Set();
    requests.forEach(r => {
      if (r.employeeName) set.add(r.employeeName.trim());
    });
    return Array.from(set).sort();
  }, [requests]);

  const getStatusInfo = (status) => {
    switch (status) {
      case 'PENDING':
      case 'PENDING_MANAGER_APPROVAL':
      case 'SUBMITTED':
        return {
          label: 'Pending manager',
          pillClass: 'arh-pill-amber',
          progressPct: 25,
          pendingWith: 'Manager'
        };
      case 'PENDING_IT_ADMIN_REVIEW':
      case 'APPROVED':
        return {
          label: 'Approved by Manager',
          pillClass: 'arh-pill-indigo',
          progressPct: 50,
          pendingWith: 'IT / Admin'
        };
      case 'AWAITING_PROCUREMENT':
        return {
          label: 'Procurement',
          pillClass: 'arh-pill-orange',
          progressPct: 60,
          pendingWith: 'Procurement'
        };
      case 'ASSET_RESERVED':
      case 'READY_FOR_COLLECTION':
        return {
          label: 'Asset reserved',
          pillClass: 'arh-pill-purple',
          progressPct: 75,
          pendingWith: 'IT / Admin'
        };
      case 'ALLOCATED':
        return {
          label: 'Allocated',
          pillClass: 'arh-pill-emerald',
          progressPct: 90,
          pendingWith: 'You'
        };
      case 'CLOSED':
        return {
          label: 'Fulfilled',
          pillClass: 'arh-pill-emerald',
          progressPct: 100,
          pendingWith: 'Completed'
        };
      case 'REJECTED':
        return {
          label: 'Rejected',
          pillClass: 'arh-pill-rose',
          progressPct: 100,
          pendingWith: 'Rejected'
        };
      case 'CANCELLED':
        return {
          label: 'Cancelled',
          pillClass: 'arh-pill-slate',
          progressPct: 0,
          pendingWith: 'Cancelled'
        };
      default:
        return {
          label: 'Pending manager',
          pillClass: 'arh-pill-amber',
          progressPct: 25,
          pendingWith: 'Manager'
        };
    }
  };

  // Filtered requests
  const filteredRequests = useMemo(() => {
    return requests.filter(r => {
      const reqNum = r.requestNumber || `REQ-${String(r.id).padStart(4, '0')}`;
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        reqNum.toLowerCase().includes(searchLower) ||
        (r.employeeName && r.employeeName.toLowerCase().includes(searchLower)) ||
        (r.department && r.department.toLowerCase().includes(searchLower)) ||
        (r.category && r.category.toLowerCase().includes(searchLower)) ||
        (r.reason && r.reason.toLowerCase().includes(searchLower));

      let matchesStatus = true;
      if (activeTab === 'team') {
        if (statusFilter === 'PENDING_MANAGER_APPROVAL') {
          matchesStatus = r.status === 'PENDING_MANAGER_APPROVAL' || r.status === 'SUBMITTED' || r.status === 'PENDING';
        } else if (statusFilter === 'APPROVED') {
          matchesStatus = r.status === 'APPROVED' || r.status === 'PENDING_IT_ADMIN_REVIEW' || r.status === 'ASSET_RESERVED' || r.status === 'ALLOCATED' || r.status === 'CLOSED';
        } else if (statusFilter === 'REJECTED') {
          matchesStatus = r.status === 'REJECTED';
        }
      } else if (activeTab === 'all') {
        if (statusFilter === 'PENDING_IT_ADMIN_REVIEW') {
          matchesStatus = r.status === 'PENDING_IT_ADMIN_REVIEW' || r.status === 'APPROVED';
        } else if (statusFilter === 'PENDING_MANAGER_APPROVAL') {
          matchesStatus = r.status === 'PENDING_MANAGER_APPROVAL' || r.status === 'SUBMITTED' || r.status === 'PENDING';
        } else if (statusFilter === 'ALLOCATED') {
          matchesStatus = r.status === 'ALLOCATED' || r.status === 'CLOSED';
        } else if (statusFilter === 'REJECTED') {
          matchesStatus = r.status === 'REJECTED';
        }
      } else {
        if (statusFilter !== 'ALL') {
          if (statusFilter === 'PENDING_MANAGER_APPROVAL') {
            matchesStatus = r.status === 'PENDING_MANAGER_APPROVAL' || r.status === 'SUBMITTED' || r.status === 'PENDING';
          } else if (statusFilter === 'PENDING_IT_ADMIN_REVIEW') {
            matchesStatus = r.status === 'PENDING_IT_ADMIN_REVIEW' || r.status === 'APPROVED';
          } else if (statusFilter === 'CLOSED') {
            matchesStatus = r.status === 'CLOSED' || r.status === 'ALLOCATED';
          } else {
            matchesStatus = r.status === statusFilter;
          }
        }
      }

      let matchesMember = true;
      if (activeTab === 'team' && teamMemberFilter !== 'ALL') {
        matchesMember = (r.employeeName || '').toLowerCase() === teamMemberFilter.toLowerCase();
      }

      let matchesCategory = true;
      if (categoryFilter !== 'ALL') {
        matchesCategory = (r.category || '').toLowerCase().includes(categoryFilter.toLowerCase());
      }

      let matchesDate = true;
      if (dateRangeFilter !== 'ALL' && r.createdAt) {
        const reqDate = new Date(r.createdAt);
        if (!isNaN(reqDate.getTime())) {
          const daysDiff = (Date.now() - reqDate.getTime()) / (1000 * 3600 * 24);
          matchesDate = daysDiff <= Number(dateRangeFilter);
        }
      }

      return matchesSearch && matchesStatus && matchesMember && matchesCategory && matchesDate;
    });
  }, [requests, searchTerm, statusFilter, teamMemberFilter, categoryFilter, dateRangeFilter, activeTab]);

  // Handlers for workflow actions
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

      showToast(`Request ${request.requestNumber || request.id} ${action === 'APPROVE' ? 'approved' : 'rejected'}.`);
      setReviewModal({ isOpen: false, request: null, action: 'APPROVE', comments: '', rejectionReason: '' });
      fetchRequests();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Action failed';
      showToast(msg);
    }
  };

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

      showToast(`Asset reserved for request ${request.requestNumber || request.id}.`);
      setReserveModal({ isOpen: false, request: null, selectedAssetId: '', targetDate: '', notes: '' });
      fetchRequests();
      fetchInventory();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Reservation failed';
      showToast(msg);
    }
  };

  const handleOpenAssignModal = (req) => {
    const reqCat = (req.category || '').toLowerCase();
    
    // Auto-match an available in-stock inventory asset matching the category if possible
    const matching = availableAssets.find(a => {
      const aCat = (a.subCategory?.name || a.category?.name || a.notes || '').toLowerCase();
      if (reqCat.includes('laptop')) {
        return aCat.includes('laptop') || aCat.includes('macbook') || aCat.includes('dell') || aCat.includes('latitude') || aCat.includes('thinkpad');
      }
      if (reqCat.includes('monitor') || reqCat.includes('display')) {
        return aCat.includes('monitor') || aCat.includes('display') || aCat.includes('ultrasharp');
      }
      if (reqCat.includes('phone') || reqCat.includes('mobile')) {
        return aCat.includes('phone') || aCat.includes('mobile') || aCat.includes('iphone');
      }
      return false;
    });

    const chosenAssetId = matching ? String(matching.id) : (availableAssets.length > 0 ? String(availableAssets[0].id) : '');

    // Default accessories based on category
    let defaultAccessories = 'Power adapter and standard cables';
    if (reqCat.includes('laptop')) {
      defaultAccessories = '65W USB-C Charger, Power Cable, Laptop Sleeve, USB-C Multiport Hub';
    } else if (reqCat.includes('monitor')) {
      defaultAccessories = 'HDMI Cable, DisplayPort Cable, Power Cord, Monitor Stand';
    } else if (reqCat.includes('phone') || reqCat.includes('mobile')) {
      defaultAccessories = 'USB-C Cable, Fast Charging Adapter, Protective Case';
    } else if (reqCat.includes('headset') || reqCat.includes('access')) {
      defaultAccessories = 'Audio Cable, Charging Cable, Carrying Case';
    }

    setAllocateModal({
      isOpen: true,
      request: req,
      selectedAssetId: chosenAssetId,
      condition: 'GOOD',
      accessories: defaultAccessories,
      returnDate: '',
      deliveryDetails: 'Direct handover at Bangalore IT Support Desk (Desk #12)',
    });
  };

  const handleAllocateSubmit = async () => {
    const { request, selectedAssetId, condition, accessories, returnDate, deliveryDetails } = allocateModal;
    if (!request) return;

    const targetAssetId = selectedAssetId || request.reservedAssetId;
    if (!targetAssetId) {
      showToast('Please select an in-stock asset from inventory to assign.');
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

      const assignedAsset = availableAssets.find(a => String(a.id) === String(targetAssetId));
      const assetTag = assignedAsset?.assetTag || assignedAsset?.assetId || 'Asset';
      const candidateName = request.employeeName || request.employeeId || 'Candidate';

      showToast(`Success: ${assetTag} successfully assigned to ${candidateName}!`);
      setAllocateModal({
        isOpen: false,
        request: null,
        selectedAssetId: '',
        condition: 'GOOD',
        accessories: '',
        returnDate: '',
        deliveryDetails: '',
      });
      fetchRequests();
      fetchInventory();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'Asset assignment failed';
      showToast(msg);
    }
  };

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
      showToast(`Request ${request.requestNumber || request.id} ${label}.`);
      setItReviewModal({ isOpen: false, request: null, decision: 'AWAITING_PROCUREMENT', notes: '' });
      fetchRequests();
      fetchInventory();
    } catch (err) {
      const msg = err.response?.data?.error || err.message || 'IT Review action failed';
      showToast(msg);
    }
  };

  return (
    <div className="arh-container">
      {/* Breadcrumb matching COO Screenshot */}
      <div className="arh-breadcrumb">
        Requests / {activeTab === 'my' ? 'My Requests' : (activeTab === 'team' ? 'Team Requests' : 'All Requests')}
      </div>

      {/* Header Row matching COO Screenshot */}
      <div className="arh-header-row">
        <div>
          <h1 className="arh-page-title">
            {activeTab === 'my' ? 'My Requests' : (activeTab === 'team' ? 'Team Requests' : 'All Requests')}
          </h1>
          <p className="arh-page-subtitle">
            {activeTab === 'my' 
              ? 'Track the status of every asset you have requested.' 
              : (activeTab === 'team' 
                  ? 'Review and approve asset requests from your team. Rejections need a reason.' 
                  : 'Manager-approved candidate requests ready for IT assignment. Select an in-stock asset and assign to candidate.')}
          </p>
        </div>
        {activeTab === 'my' && (
          <button
            className="arh-new-request-btn"
            onClick={() => { setActiveDraft(null); setDrawerOpen(true); }}
          >
            <span className="arh-plus-sign">+</span> New request
          </button>
        )}
      </div>

      {/* Filter Bar matching COO Screenshot */}
      {activeTab === 'team' ? (
        <div className="arh-filter-bar">
          <input
            type="text"
            className="arh-filter-search"
            style={{ minWidth: '280px', flex: '0 0 auto' }}
            placeholder="Search by name, request ID or category"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <select
            className="arh-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="PENDING_MANAGER_APPROVAL">Pending my approval</option>
            <option value="ALL">All statuses</option>
            <option value="APPROVED">Approved by me</option>
            <option value="REJECTED">Rejected by me</option>
          </select>
          <select
            className="arh-filter-select"
            value={teamMemberFilter}
            onChange={(e) => setTeamMemberFilter(e.target.value)}
          >
            <option value="ALL">Team member: All</option>
            {teamMembers.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          <select
            className="arh-filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="ALL">Category: All</option>
            <option value="Laptop">Laptop</option>
            <option value="Monitor">Monitor</option>
            <option value="Mobile phone">Mobile phone</option>
            <option value="Desktop">Desktop</option>
            <option value="Tablet">Tablet</option>
            <option value="Headset / Accessories">Headset / Accessories</option>
            <option value="Software / License">Software / License</option>
            <option value="Other">Other</option>
          </select>
        </div>
      ) : activeTab === 'all' ? (
        <div className="arh-filter-bar">
          <input
            type="text"
            className="arh-filter-search"
            style={{ minWidth: '280px', flex: '0 0 auto' }}
            placeholder="Search candidate name, ID or category"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <select
            className="arh-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="PENDING_IT_ADMIN_REVIEW">Approved by Manager (Ready to Assign)</option>
            <option value="ALL">All Requests (All Statuses)</option>
            <option value="PENDING_MANAGER_APPROVAL">Awaiting Manager Approval</option>
            <option value="ALLOCATED">Assigned / Allocated</option>
            <option value="REJECTED">Rejected by Manager</option>
          </select>
          <select
            className="arh-filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="ALL">Category: All</option>
            <option value="Laptop">Laptop</option>
            <option value="Monitor">Monitor</option>
            <option value="Mobile phone">Mobile phone</option>
            <option value="Desktop">Desktop</option>
            <option value="Tablet">Tablet</option>
            <option value="Headset / Accessories">Headset / Accessories</option>
            <option value="Software / License">Software / License</option>
            <option value="Other">Other</option>
          </select>
          <select
            className="arh-filter-select"
            value={dateRangeFilter}
            onChange={(e) => setDateRangeFilter(e.target.value)}
          >
            <option value="90">Last 90 days</option>
            <option value="30">Last 30 days</option>
            <option value="365">This year</option>
            <option value="ALL">All time</option>
          </select>
        </div>
      ) : (
        <div className="arh-filter-bar">
          <input
            type="text"
            className="arh-filter-search"
            placeholder="Search by request ID or category"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          <select
            className="arh-filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">Status: All</option>
            <option value="PENDING_MANAGER_APPROVAL">Pending manager</option>
            <option value="PENDING_IT_ADMIN_REVIEW">Approved by manager</option>
            <option value="ALLOCATED">Allocated</option>
            <option value="CLOSED">Fulfilled</option>
            <option value="REJECTED">Rejected</option>
          </select>
          <select
            className="arh-filter-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="ALL">Category: All</option>
            <option value="Laptop">Laptop</option>
            <option value="Monitor">Monitor</option>
            <option value="Mobile phone">Mobile phone</option>
            <option value="Desktop">Desktop</option>
            <option value="Tablet">Tablet</option>
            <option value="Headset / Accessories">Headset / Accessories</option>
            <option value="Software / License">Software / License</option>
            <option value="Other">Other</option>
          </select>
          <select
            className="arh-filter-select"
            value={dateRangeFilter}
            onChange={(e) => setDateRangeFilter(e.target.value)}
          >
            <option value="90">Last 90 days</option>
            <option value="30">Last 30 days</option>
            <option value="365">This year</option>
            <option value="ALL">All time</option>
          </select>
        </div>
      )}

      {/* Table Card matching COO Screenshot */}
      <div className="arh-table-card">
        {loading ? (
          <div className="arh-loading-state">
            <div className="spinner-border text-primary spinner-border-sm me-2" role="status" />
            Loading requests...
          </div>
        ) : filteredRequests.length > 0 ? (
          <>
            {activeTab === 'team' ? (
              <table className="arh-table">
                <thead>
                  <tr>
                    <th style={{ width: '20%' }}>REQUESTER</th>
                    <th style={{ width: '25%' }}>REQUEST</th>
                    <th style={{ width: '13%' }}>PRIORITY</th>
                    <th style={{ width: '15%' }}>REQUIRED BY</th>
                    <th style={{ width: '15%' }}>STATUS</th>
                    <th style={{ width: '12%', textAlign: 'right' }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.map(r => {
                    const reqNum = r.requestNumber || `REQ-${String(r.id).padStart(4, '0')}`;
                    const isPending = r.status === 'PENDING_MANAGER_APPROVAL' || r.status === 'SUBMITTED' || r.status === 'PENDING';
                    const isRejected = r.status === 'REJECTED';

                    return (
                      <tr key={r.id}>
                        {/* REQUESTER */}
                        <td>
                          <div className="arh-cell-bold">{r.employeeName || 'Team Member'}</div>
                          <div className="arh-cell-sub">{r.department || 'General'}</div>
                        </td>

                        {/* REQUEST */}
                        <td>
                          <div className="arh-cell-bold">{formatCategory(r.category)}</div>
                          <div className="arh-cell-sub">
                            {reqNum} &bull; {formatRequestType(r.requestType)}
                          </div>
                        </td>

                        {/* PRIORITY */}
                        <td className="arh-cell-priority-clean">
                          {r.priority ? (r.priority.charAt(0).toUpperCase() + r.priority.slice(1).toLowerCase()) : 'Normal'}
                        </td>

                        {/* REQUIRED BY */}
                        <td className="arh-cell-date">
                          {formatRequiredBy(r)}
                        </td>

                        {/* STATUS */}
                        <td>
                          <div className="arh-status-cell-wrap">
                            <span className={`arh-status-pill ${isPending ? 'arh-pill-awaiting-you' : (isRejected ? 'arh-pill-rose' : 'arh-pill-emerald')}`}>
                              {isPending ? 'Awaiting you' : (isRejected ? 'Rejected' : 'Approved')}
                            </span>
                            <div className="arh-status-subtext">
                              {formatSubmittedDate(r)}
                            </div>
                          </div>
                        </td>

                        {/* ACTION */}
                        <td style={{ textAlign: 'right' }}>
                          <div className="arh-team-actions-row">
                            {isPending ? (
                              <>
                                <button
                                  type="button"
                                  className="arh-btn-approve-teal"
                                  onClick={() => setReviewModal({ isOpen: true, request: r, action: 'APPROVE', comments: '', rejectionReason: '' })}
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  className="arh-btn-reject-outline"
                                  onClick={() => setReviewModal({ isOpen: true, request: r, action: 'REJECT', comments: '', rejectionReason: '' })}
                                >
                                  Reject
                                </button>
                              </>
                            ) : (
                              <span style={{ fontSize: '12px', color: '#64748B', fontWeight: 600 }}>
                                {isRejected ? 'Declined' : 'Approved'}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : activeTab === 'all' ? (
              <table className="arh-table">
                <thead>
                  <tr>
                    <th style={{ width: '22%' }}>CANDIDATE</th>
                    <th style={{ width: '24%' }}>REQUEST</th>
                    <th style={{ width: '18%' }}>APPROVAL</th>
                    <th style={{ width: '10%' }}>PRIORITY</th>
                    <th style={{ width: '12%' }}>REQUIRED BY</th>
                    <th style={{ width: '14%', textAlign: 'right' }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.map(r => {
                    const isManagerApproved = r.status === 'PENDING_IT_ADMIN_REVIEW' || r.status === 'APPROVED';
                    const isPendingManager = r.status === 'PENDING_MANAGER_APPROVAL' || r.status === 'SUBMITTED' || r.status === 'PENDING';
                    const isAllocated = r.status === 'ALLOCATED' || r.status === 'CLOSED';
                    const isRejected = r.status === 'REJECTED';
                    const reqNum = r.requestNumber || `REQ-${String(r.id).padStart(4, '0')}`;

                    return (
                      <tr key={r.id}>
                        {/* CANDIDATE */}
                        <td>
                          <div className="arh-cell-bold">{r.employeeName || 'Candidate'}</div>
                          <div className="arh-cell-sub">
                            {r.employeeId || 'EMP'} &bull; {r.department || 'General'}
                          </div>
                        </td>

                        {/* REQUEST */}
                        <td>
                          <div className="arh-cell-bold">{formatCategory(r.category)}</div>
                          <div className="arh-cell-sub">
                            {reqNum} &bull; {formatRequestType(r.requestType)}
                          </div>
                        </td>

                        {/* APPROVAL */}
                        <td>
                          {isManagerApproved ? (
                            <span className="arh-approval-stamp">
                              ✓ Approved by Manager
                            </span>
                          ) : isPendingManager ? (
                            <span className="arh-badge-awaiting-manager">
                              ⏳ Awaiting Manager
                            </span>
                          ) : isRejected ? (
                            <span className="arh-status-pill arh-pill-rose">
                              Rejected
                            </span>
                          ) : (
                            <span className="arh-approval-stamp">
                              ✓ Approved
                            </span>
                          )}
                        </td>

                        {/* PRIORITY */}
                        <td className="arh-cell-priority-clean">
                          {r.priority ? (r.priority.charAt(0).toUpperCase() + r.priority.slice(1).toLowerCase()) : 'Normal'}
                        </td>

                        {/* REQUIRED BY */}
                        <td className="arh-cell-date">
                          {formatRequiredBy(r)}
                        </td>

                        {/* ACTION */}
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center', justifyContent: 'flex-end' }}>
                            {r.status === 'AWAITING_PROCUREMENT' && process.env.REACT_APP_PROCUREMENT_V2 === 'true' && (
                              <button
                                type="button"
                                className="arh-btn-assign-asset"
                                style={{ background: '#0f766e', borderColor: '#0f766e', color: '#ffffff' }}
                                onClick={() => navigate('/procurement/purchases', { state: { prefillRequest: r } })}
                              >
                                Create purchase request
                              </button>
                            )}
                            {isManagerApproved ? (
                              <button
                                type="button"
                                className="arh-btn-assign-asset"
                                onClick={() => handleOpenAssignModal(r)}
                              >
                                Assign Asset
                              </button>
                            ) : isPendingManager ? (
                              <span style={{ fontSize: '11.5px', color: '#94A3B8', fontWeight: 500, fontStyle: 'italic' }}>
                                Awaiting Approval
                              </span>
                            ) : isAllocated ? (
                              <span className="arh-badge-allocated">
                                ✓ Assigned
                              </span>
                            ) : (
                              <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 500 }}>
                                Declined
                              </span>
                            )}

                            <button
                              type="button"
                              className="arh-view-btn"
                              onClick={() => setTimelineRequestId(r.id)}
                            >
                              View
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="arh-table">
                <thead>
                  <tr>
                    <th style={{ width: '32%' }}>REQUEST</th>
                    <th style={{ width: '10%' }}>PRIORITY</th>
                    <th style={{ width: '16%' }}>REQUIRED BY</th>
                    <th style={{ width: '16%' }}>STATUS</th>
                    <th style={{ width: '14%' }}>PENDING WITH</th>
                    <th style={{ width: '12%' }}>UPDATED</th>
                    <th style={{ width: '8%', textAlign: 'right' }}></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.map(r => {
                    const statusInfo = getStatusInfo(r.status);
                    const reqNum = r.requestNumber || `REQ-${String(r.id).padStart(4, '0')}`;

                    return (
                      <tr key={r.id}>
                        {/* REQUEST */}
                        <td>
                          <div className="arh-req-cell">
                            <span className="arh-req-category">{formatCategory(r.category)}</span>
                            <span className="arh-req-sub">
                              {reqNum} &bull; {formatRequestType(r.requestType)}
                            </span>
                          </div>
                        </td>

                        {/* PRIORITY */}
                        <td className="arh-cell-priority">
                          {r.priority ? r.priority.charAt(0).toUpperCase() + r.priority.slice(1).toLowerCase() : 'Normal'}
                        </td>

                        {/* REQUIRED BY */}
                        <td className="arh-cell-muted">
                          {formatRequiredBy(r)}
                        </td>

                        {/* STATUS (Clean Pill - No green line under status) */}
                        <td>
                          <span className={`arh-status-pill ${statusInfo.pillClass}`}>
                            {statusInfo.label}
                          </span>
                        </td>

                        {/* PENDING WITH */}
                        <td className="arh-cell-muted">
                          {statusInfo.pendingWith}
                        </td>

                        {/* UPDATED */}
                        <td className="arh-cell-muted">
                          {formatUpdated(r)}
                        </td>

                        {/* ACTIONS */}
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="arh-view-btn"
                            onClick={() => setTimelineRequestId(r.id)}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {/* Table Footer */}
            <div className="arh-table-footer">
              <span>Showing {filteredRequests.length} of {requests.length} requests</span>
              <span>Page 1 of 1</span>
            </div>
          </>
        ) : (
          <div className="arh-empty-state">
            <p style={{ margin: 0, color: '#64748B', fontSize: '13.5px' }}>No asset requests found matching your filters.</p>
          </div>
        )}
      </div>

      {/* Asset Request Drawer (COO Image 2 Wireframe Form) */}
      <AssetRequestDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSuccess={() => {
          fetchRequests();
          fetchInventory();
        }}
        initialDraft={activeDraft}
      />

      {/* Request Timeline Modal */}
      {timelineRequestId && (
        <RequestTimelineModal
          requestId={timelineRequestId}
          isOpen={Boolean(timelineRequestId)}
          onClose={() => setTimelineRequestId(null)}
        />
      )}

      {/* Manager Review Modal */}
      {reviewModal.isOpen && (
        <div className="arh-modal-backdrop" onClick={() => setReviewModal({ ...reviewModal, isOpen: false })}>
          <div className="arh-modal-box" onClick={e => e.stopPropagation()}>
            <div className="arh-modal-header">
              <h4 className="arh-modal-title">
                {reviewModal.action === 'APPROVE' ? 'Approve Asset Request' : 'Reject Asset Request'}
              </h4>
              <button className="ard-close-btn" onClick={() => setReviewModal({ ...reviewModal, isOpen: false })}>
                &times;
              </button>
            </div>
            <div className="arh-modal-body">
              <div>
                <strong>Request #{reviewModal.request?.requestNumber || reviewModal.request?.id}</strong>: {reviewModal.request?.category} for {reviewModal.request?.employeeName}
              </div>
              {reviewModal.action === 'APPROVE' ? (
                <div>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                    Manager Approval Comments (Optional):
                  </label>
                  <textarea
                    className="ard-textarea"
                    placeholder="e.g. Approved for upcoming Q4 project delivery requirements."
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
                    placeholder="Please provide justification for declining this request..."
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
                className="ard-btn ard-btn-submit"
                style={reviewModal.action === 'REJECT' ? { background: '#DC2626', borderColor: '#DC2626' } : {}}
                onClick={handleManagerReviewSubmit}
              >
                {reviewModal.action === 'APPROVE' ? 'Confirm Approval' : 'Decline Request'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IT Stock Reservation Modal */}
      {reserveModal.isOpen && (
        <div className="arh-modal-backdrop" onClick={() => setReserveModal({ ...reserveModal, isOpen: false })}>
          <div className="arh-modal-box" onClick={e => e.stopPropagation()}>
            <div className="arh-modal-header">
              <h4 className="arh-modal-title">
                Reserve In-Stock Asset for #{reserveModal.request?.requestNumber || reserveModal.request?.id}
              </h4>
              <button className="ard-close-btn" onClick={() => setReserveModal({ ...reserveModal, isOpen: false })}>
                &times;
              </button>
            </div>
            <div className="arh-modal-body">
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  Select Available In-Stock Asset *:
                </label>
                <select
                  className="ard-select"
                  value={reserveModal.selectedAssetId}
                  onChange={(e) => setReserveModal({ ...reserveModal, selectedAssetId: e.target.value })}
                >
                  <option value="">-- Choose matching equipment from inventory --</option>
                  {availableAssets.map(a => (
                    <option key={a.id} value={a.id}>
                      {a.assetTag || a.assetId} - {a.assetName || a.categoryName || 'Equipment'} ({a.serialNumber || 'SN: N/A'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  Fulfillment Target Date:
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
                  Staging / Readiness Notes:
                </label>
                <textarea
                  className="ard-textarea"
                  placeholder="e.g. Asset cleaned, imaged with macOS Sonoma, staged in Locker #4."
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
                Confirm Reservation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IT Candidate Asset Assignment Modal */}
      {allocateModal.isOpen && (
        <div className="arh-modal-backdrop" onClick={() => setAllocateModal({ ...allocateModal, isOpen: false })}>
          <div className="arh-modal-box" style={{ width: '560px' }} onClick={e => e.stopPropagation()}>
            <div className="arh-modal-header">
              <div>
                <h4 className="arh-modal-title">
                  Assign Asset to Candidate
                </h4>
                <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                  Request #{allocateModal.request?.requestNumber || allocateModal.request?.id} &bull; {allocateModal.request?.employeeName || 'Candidate'}
                </div>
              </div>
              <button className="ard-close-btn" onClick={() => setAllocateModal({ ...allocateModal, isOpen: false })}>
                &times;
              </button>
            </div>
            <div className="arh-modal-body">
              {/* Candidate & Request Overview Card */}
              <div className="arh-candidate-summary-box">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <span className="arh-meta-label">CANDIDATE: </span>
                    <span style={{ fontWeight: 700, color: '#0F172A', fontSize: '13px' }}>
                      {allocateModal.request?.employeeName || 'Candidate'}
                    </span>
                    <span style={{ fontSize: '12px', color: '#64748B', marginLeft: '6px' }}>
                      ({allocateModal.request?.employeeId}) &bull; {allocateModal.request?.department || 'General'}
                    </span>
                  </div>
                  <span className="arh-approval-stamp">
                    ✓ Approved by Manager
                  </span>
                </div>
                <div className="arh-candidate-meta-grid">
                  <div>
                    <div className="arh-meta-label">Requested Equipment</div>
                    <div className="arh-meta-value">
                      {formatCategory(allocateModal.request?.category)} &bull; {formatRequestType(allocateModal.request?.requestType)}
                    </div>
                  </div>
                  <div>
                    <div className="arh-meta-label">Required By Date</div>
                    <div className="arh-meta-value">
                      {formatRequiredBy(allocateModal.request)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Select Asset From Inventory */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', margin: 0 }}>
                    Select In-Stock Asset from Inventory *:
                  </label>
                  <span className="arh-stock-badge">
                    {availableAssets.length} available in stock
                  </span>
                </div>
                {availableAssets.length > 0 ? (
                  <select
                    className="ard-select"
                    value={allocateModal.selectedAssetId || ''}
                    onChange={(e) => setAllocateModal({ ...allocateModal, selectedAssetId: e.target.value })}
                  >
                    <option value="">-- Choose in-stock equipment from inventory --</option>
                    {availableAssets.map(a => {
                      const model = a.notes || a.assetName || a.subCategory?.name || a.category?.name || 'Equipment';
                      const tag = a.assetTag || a.assetId || `AST-${a.id}`;
                      const sn = a.serialNumber ? ` (SN: ${a.serialNumber})` : '';
                      const cond = a.conditionAtStock ? ` • ${a.conditionAtStock}` : '';
                      return (
                        <option key={a.id} value={a.id}>
                          {tag} - {model}{sn}{cond}
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <div style={{ padding: '10px 12px', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '6px', color: '#991B1B', fontSize: '12px' }}>
                    No in-stock assets available in inventory. Please add stock under All Assets or route to procurement.
                  </div>
                )}
              </div>

              {/* Issue Condition & Return Date */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                    Condition at Issue:
                  </label>
                  <select
                    className="ard-select"
                    value={allocateModal.condition}
                    onChange={(e) => setAllocateModal({ ...allocateModal, condition: e.target.value })}
                  >
                    <option value="GOOD">Good Working Condition</option>
                    <option value="BRAND_NEW">Brand New in Box</option>
                    <option value="LIKE_NEW">Like New / Mint</option>
                    <option value="FAIR">Fair / Minor Cosmetic Wear</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                    Expected Return Date (Optional):
                  </label>
                  <input
                    type="date"
                    className="ard-input"
                    value={allocateModal.returnDate}
                    min={new Date().toISOString().split('T')[0]}
                    onChange={(e) => setAllocateModal({ ...allocateModal, returnDate: e.target.value })}
                  />
                </div>
              </div>

              {/* Accessories Issued */}
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  Accessories Issued with Asset:
                </label>
                <input
                  type="text"
                  className="ard-input"
                  placeholder="e.g. 65W USB-C Charger, Power Cable, Laptop Sleeve, USB-C Multiport Hub"
                  value={allocateModal.accessories}
                  onChange={(e) => setAllocateModal({ ...allocateModal, accessories: e.target.value })}
                />
              </div>

              {/* Collection / Delivery Notes */}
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
                Confirm & Assign Asset to Candidate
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
                IT Review: #{itReviewModal.request?.requestNumber || itReviewModal.request?.id}
              </h4>
              <button className="ard-close-btn" onClick={() => setItReviewModal({ ...itReviewModal, isOpen: false })}>
                &times;
              </button>
            </div>
            <div className="arh-modal-body">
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
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    className={`arh-decision-card ${itReviewModal.decision === 'AWAITING_PROCUREMENT' ? 'active' : ''}`}
                    onClick={() => setItReviewModal({ ...itReviewModal, decision: 'AWAITING_PROCUREMENT' })}
                  >
                    <span>Procure</span>
                  </button>
                  <button
                    type="button"
                    className={`arh-decision-card ${itReviewModal.decision === 'REJECT' ? 'active' : ''}`}
                    onClick={() => setItReviewModal({ ...itReviewModal, decision: 'REJECT' })}
                  >
                    <span>Reject</span>
                  </button>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: itReviewModal.decision === 'REJECT' ? '#DC2626' : '#334155', display: 'block', marginBottom: '6px' }}>
                  {itReviewModal.decision === 'REJECT' ? 'Rejection Reason (Mandatory) *:' : 'IT Admin Notes:'}
                </label>
                <textarea
                  className="ard-textarea"
                  placeholder="Provide decision notes or sourcing information..."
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
