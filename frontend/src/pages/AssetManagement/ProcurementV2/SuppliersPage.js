import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiPlus, FiSearch, FiArrowLeft } from 'react-icons/fi';
import api from '../../../api';
import { useProcurementPermissions } from '../../../utils/procurementV2';
import SupplierDrawer from './SupplierDrawer';
import './ProcurementV2.css';

const PAGE_SIZE = 8;

const approvalPill = (status) => {
  const s = (status || 'APPROVED').toUpperCase();
  if (s === 'APPROVED') return { label: 'Approved', cls: 'green' };
  if (s === 'PENDING_APPROVAL') return { label: 'Pending approval', cls: 'indigo' };
  if (s === 'REJECTED') return { label: 'Rejected', cls: 'red' };
  return { label: s, cls: 'slate' };
};

const SuppliersPage = () => {
  const navigate = useNavigate();
  const { hasPermission, actorId } = useProcurementPermissions();
  const canManage = hasPermission('supplier:manage');
  const canApprove = hasPermission('supplier:approve');

  const [rows, setRows] = useState([]);
  const [totalElements, setTotalElements] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(0);
  const [q, setQ] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const [stats, setStats] = useState({ total: 0, approved: 0, pending: 0, rejected: 0 });

  const loadStats = useCallback(async () => {
    try {
      const [allRes, appRes, pendRes, rejRes] = await Promise.all([
        api.get('/procurement-v2/suppliers', { params: { page: 0, size: 1 } }),
        api.get('/procurement-v2/suppliers', { params: { page: 0, size: 1, approvalStatus: 'APPROVED' } }),
        api.get('/procurement-v2/suppliers', { params: { page: 0, size: 1, approvalStatus: 'PENDING_APPROVAL' } }),
        api.get('/procurement-v2/suppliers', { params: { page: 0, size: 1, approvalStatus: 'REJECTED' } }),
      ]);
      setStats({
        total: allRes.data?.totalElements || 0,
        approved: appRes.data?.totalElements || 0,
        pending: pendRes.data?.totalElements || 0,
        rejected: rejRes.data?.totalElements || 0,
      });
    } catch {
      // ignore summary metric error if unauthorized
    }
  }, []);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, size: PAGE_SIZE };
      if (q.trim()) params.q = q.trim();
      if (approvalFilter !== 'ALL') params.approvalStatus = approvalFilter;

      const res = await api.get('/procurement-v2/suppliers', { params });
      const data = res.data || {};
      setRows(data.content || []);
      setTotalElements(data.totalElements || 0);
      setTotalPages(Math.max(1, data.totalPages || 1));
    } catch (err) {
      const serverMsg = err?.response?.data?.message || err?.response?.data?.error;
      setError(serverMsg || (err?.message ? `Unable to load vendors (${err.message})` : 'Unable to load vendors'));
    } finally {
      setLoading(false);
    }
  }, [page, q, approvalFilter]);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleSaved = (msg) => {
    setToast(msg);
    loadSuppliers();
    loadStats();
    setTimeout(() => setToast(''), 4000);
  };

  const startRow = totalElements === 0 ? 0 : page * PAGE_SIZE + 1;
  const endRow = Math.min(totalElements, (page + 1) * PAGE_SIZE);

  return (
    <div className="pv2-page">
      <div className="pv2-breadcrumb">
        <span className="pv2-breadcrumb-link" onClick={() => navigate('/procurement/purchases')}>
          Procurement
        </span>
        <span>&rsaquo;</span>
        <span className="pv2-breadcrumb-link" onClick={() => navigate('/procurement/purchases')}>
          Purchases
        </span>
        <span>&rsaquo;</span>
        <span className="pv2-breadcrumb-current">Vendors</span>
      </div>

      <div className="pv2-header">
        <div>
          <h1 className="pv2-title">Vendors</h1>
          <p className="pv2-subtitle">Vendor onboarding, GSTIN/PAN compliance, masked banking and Finance approval</p>
        </div>

        <div className="pv2-header-actions">
          <button
            type="button"
            className="pv2-btn-secondary"
            onClick={() => navigate('/procurement/purchases')}
          >
            <FiArrowLeft /> Purchases
          </button>
          {canManage && (
            <button
              type="button"
              className="pv2-btn-primary"
              onClick={() => { setSelectedId(null); setDrawerOpen(true); }}
            >
              <FiPlus /> New Vendor
            </button>
          )}
        </div>
      </div>

      {toast && <div className="pv2-banner-info">{toast}</div>}
      {error && (
        <div className="pv2-banner-error" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{error}</span>
          <button
            type="button"
            className="pv2-btn-secondary"
            style={{ height: 28, padding: '0 10px', fontSize: 12 }}
            onClick={() => { loadSuppliers(); loadStats(); }}
          >
            Retry
          </button>
        </div>
      )}

      <div className="pv2-kpi-grid">
        <button
          type="button"
          className={`pv2-kpi-card clickable ${approvalFilter === 'ALL' ? 'active' : ''}`}
          onClick={() => { setPage(0); setApprovalFilter('ALL'); }}
        >
          <div className="pv2-kpi-label">Total vendors</div>
          <div className="pv2-kpi-value">{stats.total}</div>
          <div className="pv2-kpi-note">Tenant vendor directory</div>
        </button>

        <button
          type="button"
          className={`pv2-kpi-card clickable ${approvalFilter === 'APPROVED' ? 'active' : ''}`}
          onClick={() => { setPage(0); setApprovalFilter('APPROVED'); }}
        >
          <div className="pv2-kpi-label">Approved &amp; active</div>
          <div className="pv2-kpi-value">{stats.approved}</div>
          <div className="pv2-kpi-note">Eligible for PO issuance</div>
        </button>

        <button
          type="button"
          className={`pv2-kpi-card clickable ${approvalFilter === 'PENDING_APPROVAL' ? 'active' : ''}`}
          onClick={() => { setPage(0); setApprovalFilter('PENDING_APPROVAL'); }}
        >
          <div className="pv2-kpi-label">Pending approval</div>
          <div className="pv2-kpi-value">{stats.pending}</div>
          <div className="pv2-kpi-note">Awaiting Finance KYC sign-off</div>
        </button>

        <button
          type="button"
          className={`pv2-kpi-card clickable ${stats.rejected > 0 ? 'alert' : ''} ${approvalFilter === 'REJECTED' ? 'active' : ''}`}
          onClick={() => { setPage(0); setApprovalFilter('REJECTED'); }}
        >
          <div className="pv2-kpi-label">Rejected / on hold</div>
          <div className="pv2-kpi-value">{stats.rejected}</div>
          <div className="pv2-kpi-note">Requires vendor correction</div>
        </button>
      </div>

      <div className="pv2-card">
        <div className="pv2-toolbar">
          <div className="pv2-toolbar-left">
            <div className="pv2-search-wrap">
              <FiSearch className="pv2-search-icon" />
              <input
                className="pv2-input with-icon"
                value={q}
                onChange={(e) => { setPage(0); setQ(e.target.value); }}
                placeholder="Search code, vendor name, GSTIN or PAN"
              />
            </div>
          </div>

          <div className="pv2-segmented">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'APPROVED', label: 'Approved' },
              { id: 'PENDING_APPROVAL', label: 'Pending' },
              { id: 'REJECTED', label: 'Rejected' },
            ].map((seg) => (
              <button
                key={seg.id}
                type="button"
                className={`pv2-seg-btn ${approvalFilter === seg.id ? 'active' : ''}`}
                onClick={() => { setPage(0); setApprovalFilter(seg.id); }}
              >
                {seg.label}
              </button>
            ))}
          </div>
        </div>

        <div className="pv2-table-wrap">
          <table className="pv2-table">
            <thead>
              <tr>
                <th>Vendor ID</th>
                <th>Vendor name</th>
                <th>GSTIN / PAN</th>
                <th>State</th>
                <th>Payment terms</th>
                <th>Bank account</th>
                <th>Approval status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: '#64748b', padding: 28 }}>
                    Loading vendors...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', color: '#64748b', padding: 28 }}>
                    No vendors match the current filters.
                  </td>
                </tr>
              ) : (
                rows.map((s) => {
                  const pill = approvalPill(s.approvalStatus);
                  return (
                    <tr key={s.id} style={{ cursor: 'pointer' }} onClick={() => { setSelectedId(s.id); setDrawerOpen(true); }}>
                      <td>
                        <button
                          type="button"
                          className="pv2-link-id"
                          onClick={(e) => { e.stopPropagation(); setSelectedId(s.id); setDrawerOpen(true); }}
                        >
                          {s.vendorId}
                        </button>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{s.vendorName}</div>
                        {s.contactPerson && (
                          <div style={{ fontSize: 12, color: '#64748b' }}>{s.contactPerson}</div>
                        )}
                      </td>
                      <td>
                        <div>{s.gstin || '—'}</div>
                        {s.pan && <div style={{ fontSize: 12, color: '#64748b' }}>PAN: {s.pan}</div>}
                      </td>
                      <td>{s.stateName || (s.stateCode ? `Code ${s.stateCode}` : '—')}</td>
                      <td>{s.paymentTermsLabel || 'Net 30'}</td>
                      <td>{s.bankAccountMasked || 'Not set'}</td>
                      <td>
                        <span className={`pv2-pill ${pill.cls}`}>
                          <span className="pv2-pill-dot" />
                          {pill.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="pv2-footer">
          <span>Showing {startRow} to {endRow} of {totalElements} vendors</span>
          <div className="pv2-pagination">
            <button
              type="button"
              className="pv2-page-btn"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Previous
            </button>
            <span>{page + 1} / {totalPages}</span>
            <button
              type="button"
              className="pv2-page-btn"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <SupplierDrawer
        open={drawerOpen}
        supplierId={selectedId}
        canManage={canManage}
        canApprove={canApprove}
        currentActorId={actorId}
        onClose={() => setDrawerOpen(false)}
        onSaved={handleSaved}
      />
    </div>
  );
};

export default SuppliersPage;
