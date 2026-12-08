import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiSearch, FiUsers, FiPlus, FiFileText, FiClock, FiBox, FiCreditCard } from 'react-icons/fi';
import api from '../../../api';
import { formatINR, formatINRCompact, formatDateIN, useProcurementPermissions } from '../../../utils/procurementV2';
import PurchaseDetailDrawer from './PurchaseDetailDrawer';
import PurchaseRequestModal from './PurchaseRequestModal';
import './ProcurementV2.css';

export default function PurchasesPage() {
  const navigate = useNavigate();
  const { hasPermission } = useProcurementPermissions();

  const [kpis, setKpis] = useState(null);
  const [kpiError, setKpiError] = useState(null);
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(0);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [activeTab, setActiveTab] = useState('ALL'); // ALL, OPEN, RECEIVED
  const [activeKpiFilter, setActiveKpiFilter] = useState(null);

  // Modals & Drawers
  const [selectedPurchaseId, setSelectedPurchaseId] = useState(null);
  const [showNewRequestModal, setShowNewRequestModal] = useState(false);

  useEffect(() => {
    loadKpis();
    loadDropdowns();
  }, []);

  useEffect(() => {
    loadPurchases();
  }, [searchTerm, selectedSupplier, selectedCategory, activeTab, currentPage]);

  const loadKpis = async () => {
    try {
      setKpiError(null);
      const res = await api.get('/procurement-v2/purchases/kpis');
      setKpis(res.data);
    } catch (err) {
      console.error('Failed to load purchase KPIs:', err);
      setKpiError('Unable to load live KPIs');
    }
  };

  const loadDropdowns = async () => {
    try {
      const [supRes, catRes] = await Promise.all([
        api.get('/procurement-v2/suppliers/dropdown').catch(() => ({ data: [] })),
        api.get('/assets/categories').catch(() => ({ data: [] }))
      ]);
      const vendorList = Array.isArray(supRes.data) ? supRes.data : [];
      const catList = (Array.isArray(catRes.data) ? catRes.data : []).filter((c) => c.active !== false);
      setSuppliers(vendorList);
      setCategories(catList);
    } catch (err) {
      console.error('Failed to load dropdown filters:', err);
    }
  };

  const loadPurchases = async () => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        size: 8,
        tab: activeTab
      };
      if (searchTerm.trim()) params.search = searchTerm.trim();
      if (selectedSupplier) params.supplierId = selectedSupplier;
      if (selectedCategory) params.categoryId = selectedCategory;

      const res = await api.get('/procurement-v2/purchases', { params });
      setOrders(res.data.content || []);
      setTotalElements(res.data.totalElements || 0);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      console.error('Failed to load purchases:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleKpiCardClick = (kpiType) => {
    setActiveKpiFilter(kpiType);
    setCurrentPage(0);
    setSearchTerm('');
    if (kpiType === 'open') {
      setActiveTab('OPEN');
    } else if (kpiType === 'approval') {
      setActiveTab('PENDING_APPROVAL');
    } else if (kpiType === 'received') {
      setActiveTab('RECEIVED');
    } else if (kpiType === 'spend') {
      setActiveTab('ALL');
    }
  };

  const getStatusBadge = (status) => {
    const s = (status || '').toLowerCase();
    let cls = 'slate';
    let label = status;

    if (s.includes('received')) {
      cls = 'green';
      label = 'Received';
    } else if (s.includes('progress') || s.includes('ordered') || s.includes('partially')) {
      cls = 'amber';
      label = 'In progress';
    } else if (s.includes('pending') || s.includes('approval')) {
      cls = 'indigo';
      label = 'Pending approval';
    } else if (s.includes('approved')) {
      cls = 'green';
      label = 'Approved';
    } else if (s.includes('capitalised') || s.includes('capitalized')) {
      cls = 'teal';
      label = 'Capitalised';
    } else if (s.includes('rejected')) {
      cls = 'red';
      label = 'Rejected';
    }

    return (
      <span className={`pv2-pill ${cls}`}>
        <span className="pv2-pill-dot" />
        {label}
      </span>
    );
  };

  return (
    <div className="pv2-page">
      {/* Breadcrumb */}
      <div className="pv2-breadcrumb">
        <span className="pv2-breadcrumb-link" onClick={() => navigate('/procurement/purchases')}>
          Procurement
        </span>
        <span>&gt;</span>
        <span className="pv2-breadcrumb-current">Purchases</span>
      </div>

      {/* Header */}
      <div className="pv2-header">
        <div>
          <h1 className="pv2-title">Purchases</h1>
          <p className="pv2-subtitle">Purchase requests, orders, vendors and receiving</p>
        </div>
        <div className="pv2-header-actions">
          <button className="pv2-btn-secondary" onClick={() => navigate('/procurement/suppliers')}>
            <FiUsers style={{ marginRight: '6px', fontSize: '14px' }} />
            Vendors
          </button>
          <button className="pv2-btn-primary" onClick={() => setShowNewRequestModal(true)}>
            <FiPlus style={{ marginRight: '6px', fontSize: '15px' }} />
            New Purchase Request
          </button>
        </div>
      </div>

      {/* 4 KPI Cards Row */}
      <div className="pv2-kpi-grid">
        {/* Card 1: Open purchase orders */}
        <div
          className={`pv2-kpi-card clickable ${activeKpiFilter === 'open' ? 'active' : ''}`}
          onClick={() => handleKpiCardClick('open')}
        >
          <div className="pv2-kpi-label">
            <FiFileText style={{ fontSize: '14px', color: '#64748b' }} />
            <span>Open purchase orders</span>
          </div>
          <div className="pv2-kpi-value">{kpis ? kpis.openOrdersCount : 0}</div>
          <div className="pv2-kpi-note">{kpis ? kpis.committedAmountFormatted : (kpiError || '₹0 committed')}</div>
        </div>

        {/* Card 2: Awaiting approval */}
        <div
          className={`pv2-kpi-card clickable ${activeKpiFilter === 'approval' ? 'active' : ''}`}
          onClick={() => handleKpiCardClick('approval')}
        >
          <div className="pv2-kpi-label">
            <FiClock style={{ fontSize: '14px', color: '#64748b' }} />
            <span>Awaiting approval</span>
          </div>
          <div className="pv2-kpi-value">{kpis ? kpis.awaitingApprovalCount : 0}</div>
          <div className="pv2-kpi-note">{kpis ? kpis.awaitingApprovalNote : (kpiError || 'None pending')}</div>
        </div>

        {/* Card 3: Received, to capitalise */}
        <div
          className={`pv2-kpi-card clickable ${activeKpiFilter === 'received' ? 'active' : ''}`}
          onClick={() => handleKpiCardClick('received')}
        >
          <div className="pv2-kpi-label">
            <FiBox style={{ fontSize: '14px', color: '#64748b' }} />
            <span>Received, to capitalise</span>
          </div>
          <div className="pv2-kpi-value">{kpis ? kpis.receivedToCapitaliseCount : 0}</div>
          <div className="pv2-kpi-note">{kpis ? kpis.receivedToCapitaliseNote : (kpiError || 'All capitalised')}</div>
        </div>

        {/* Card 4: Spend this quarter */}
        <div
          className={`pv2-kpi-card clickable ${activeKpiFilter === 'spend' ? 'active' : ''}`}
          onClick={() => handleKpiCardClick('spend')}
        >
          <div className="pv2-kpi-label">
            <FiCreditCard style={{ fontSize: '14px', color: '#64748b' }} />
            <span>Spend this quarter</span>
          </div>
          <div className="pv2-kpi-value">{kpis ? kpis.spendThisQuarterFormatted : '₹0'}</div>
          <div className="pv2-kpi-note">{kpis ? kpis.spendBudgetNote : (kpiError || 'Current quarter')}</div>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="pv2-card">
        {/* Filters Toolbar */}
        <div className="pv2-toolbar">
          <div className="pv2-toolbar-left">
            <div className="pv2-search-wrap">
              <FiSearch className="pv2-search-icon" />
              <input
                type="text"
                className="pv2-input with-icon"
                placeholder="Search PO, item or vendor"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(0);
                }}
              />
            </div>

            <select
              className="pv2-select"
              value={selectedSupplier}
              onChange={(e) => {
                setSelectedSupplier(e.target.value);
                setCurrentPage(0);
              }}
              style={{ minWidth: '150px' }}
            >
              <option value="">All vendors</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.vendorName || s.legalName}
                </option>
              ))}
            </select>

            <select
              className="pv2-select"
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setCurrentPage(0);
              }}
              style={{ minWidth: '150px' }}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="pv2-segmented">
            <button
              type="button"
              className={`pv2-seg-btn ${activeTab === 'ALL' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('ALL');
                setActiveKpiFilter(null);
                setCurrentPage(0);
              }}
            >
              All
            </button>
            <button
              type="button"
              className={`pv2-seg-btn ${activeTab === 'OPEN' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('OPEN');
                setActiveKpiFilter('open');
                setCurrentPage(0);
              }}
            >
              Open
            </button>
            <button
              type="button"
              className={`pv2-seg-btn ${activeTab === 'RECEIVED' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('RECEIVED');
                setActiveKpiFilter('received');
                setCurrentPage(0);
              }}
            >
              Received
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="pv2-table-wrap">
          <table className="pv2-table">
            <thead>
              <tr>
                <th style={{ width: '15%' }}>Purchase order</th>
                <th style={{ width: '27%' }}>Item</th>
                <th style={{ width: '18%' }}>Vendor</th>
                <th style={{ width: '15%' }}>Requested by</th>
                <th style={{ width: '11%' }}>Date</th>
                <th style={{ width: '10%' }} className="num">Amount</th>
                <th style={{ width: '4%' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    Loading purchase orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '36px', color: '#64748b' }}>
                    No purchase orders found matching your criteria.
                  </td>
                </tr>
              ) : (
                orders.map((po) => (
                  <tr key={po.id}>
                    <td>
                      <button
                        type="button"
                        className="pv2-link-id"
                        onClick={() => setSelectedPurchaseId(po.id)}
                      >
                        {po.poNumber}
                      </button>
                    </td>
                    <td>
                      <div style={{ color: '#0f172a', fontWeight: 500 }}>
                        {po.firstItemName} {po.firstItemQty ? `× ${po.firstItemQty}` : ''}
                        {po.additionalLinesCount > 0 && (
                          <span style={{ color: '#64748b', fontSize: '11px', marginLeft: '6px' }}>
                            +{po.additionalLinesCount} more
                          </span>
                        )}
                      </div>
                    </td>
                    <td>{po.supplierName}</td>
                    <td>{po.requestedBy}</td>
                    <td style={{ color: '#475569', fontSize: '13px' }}>{formatDateIN(po.date)}</td>
                    <td className="num" style={{ fontWeight: 600, color: '#0f172a' }}>
                      {formatINR(po.amount)}
                    </td>
                    <td>{getStatusBadge(po.status)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="pv2-footer">
          <div className="pv2-footer-info">
            Showing {orders.length > 0 ? currentPage * 8 + 1 : 0} to{' '}
            {Math.min((currentPage + 1) * 8, totalElements)} of {totalElements} orders
          </div>

          <div className="pv2-pagination">
            <button
              type="button"
              className="pv2-page-btn"
              onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
              disabled={currentPage === 0}
            >
              Previous
            </button>
            <span className="pv2-page-num">
              {currentPage + 1} / {totalPages || 1}
            </span>
            <button
              type="button"
              className="pv2-page-btn"
              onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={currentPage >= totalPages - 1}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* PO Detail Drawer */}
      {selectedPurchaseId && (
        <PurchaseDetailDrawer
          purchaseId={selectedPurchaseId}
          onClose={() => setSelectedPurchaseId(null)}
          onRefresh={() => {
            loadPurchases();
            loadKpis();
          }}
        />
      )}

      {/* New PR Modal */}
      {showNewRequestModal && (
        <PurchaseRequestModal
          isOpen={showNewRequestModal}
          onClose={() => setShowNewRequestModal(false)}
          onSuccess={() => {
            loadPurchases();
            loadKpis();
          }}
        />
      )}
    </div>
  );
}
