import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiDownload,
  FiPlus,
  FiFileText,
  FiCreditCard,
  FiClock,
  FiShield,
  FiAlertTriangle,
  FiCalendar
} from 'react-icons/fi';
import api from '../../../api';
import { formatINR, formatINRCompact, formatDateIN } from '../../../utils/procurementV2';
import './ProcurementV2.css';

export default function LeasesPage() {
  const navigate = useNavigate();

  const [kpis, setKpis] = useState(null);
  const [leases, setLeases] = useState([]);
  const [events, setEvents] = useState([]);
  const [totalElements, setTotalElements] = useState(18);
  const [totalPages, setTotalPages] = useState(3);
  const [currentPage, setCurrentPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showNewModal, setShowNewModal] = useState(false);
  const [selectedLease, setSelectedLease] = useState(null);

  // New Lease Form
  const [newForm, setNewForm] = useState({
    assetSummary: '',
    assetCategory: 'IT Equipment',
    lessorName: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 3 * 365 * 86400000).toISOString().split('T')[0],
    monthlyRent: '',
    escalationPct: '5.00',
    atEndOption: 'Renew'
  });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const init = async () => {
      await loadKpisAndEvents();
      await loadLeases();
    };
    init();
  }, []);

  useEffect(() => {
    if (currentPage > 0) {
      loadLeases();
    }
  }, [currentPage]);

  const loadKpisAndEvents = async () => {
    try {
      const [kpiRes, evtRes] = await Promise.all([
        api.get('/procurement-v2/leases/kpis'),
        api.get('/procurement-v2/leases/events')
      ]);
      setKpis(kpiRes.data);
      setEvents(evtRes.data || []);
    } catch (err) {
      console.error('Failed to load lease KPIs and events:', err);
    }
  };

  const loadLeases = async () => {
    try {
      setLoading(true);
      const res = await api.get('/procurement-v2/leases', {
        params: { page: currentPage, size: 6 }
      });
      setLeases(res.data?.content || []);
      setTotalElements(res.data?.totalElements || 18);
      setTotalPages(res.data?.totalPages || 3);
    } catch (err) {
      console.error('Failed to load leases:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    window.open('/api/procurement-v2/leases/export', '_blank');
  };

  const handleCreateLease = async (e) => {
    e.preventDefault();
    try {
      setCreating(true);
      await api.post('/procurement-v2/leases', {
        ...newForm,
        monthlyRent: Number(newForm.monthlyRent) || 0,
        escalationPct: Number(newForm.escalationPct) || 0
      });
      setShowNewModal(false);
      setNewForm({
        assetSummary: '',
        assetCategory: 'IT Equipment',
        lessorName: '',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 3 * 365 * 86400000).toISOString().split('T')[0],
        monthlyRent: '',
        escalationPct: '5.00',
        atEndOption: 'Renew'
      });
      await Promise.all([loadKpisAndEvents(), loadLeases()]);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create lease');
    } finally {
      setCreating(false);
    }
  };

  const getStatusPill = (status) => {
    const s = (status || '').toLowerCase();
    if (s.includes('active')) {
      return (
        <span className="pv2-pill green">
          <span className="pv2-pill-dot" />
          Active
        </span>
      );
    }
    if (s.includes('expir')) {
      return (
        <span className="pv2-pill amber">
          <span className="pv2-pill-dot" />
          Expiring
        </span>
      );
    }
    return (
      <span className="pv2-pill slate">
        <span className="pv2-pill-dot" />
        {status}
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
        <span className="pv2-breadcrumb-current">Leases</span>
      </div>

      {/* Header */}
      <div className="pv2-header">
        <div>
          <div className="pv2-eyebrow">
            <span className="pv2-eyebrow-dot" />
            PROCUREMENT
          </div>
          <h1 className="pv2-title">Leases</h1>
          <p className="pv2-subtitle">Leased buildings, equipment and vehicles</p>
        </div>
        <div className="pv2-header-actions">
          <button className="pv2-btn-secondary" onClick={handleExport}>
            <FiDownload style={{ marginRight: '6px', fontSize: '14px' }} />
            Export
          </button>
          <button className="pv2-btn-primary" onClick={() => setShowNewModal(true)}>
            <FiPlus style={{ marginRight: '6px', fontSize: '15px' }} />
            New Lease
          </button>
        </div>
      </div>

      {/* 4 KPI Cards Row */}
      <div className="pv2-kpi-grid">
        {/* Card 1: Active leases */}
        <div className="pv2-kpi-card">
          <div className="pv2-kpi-label">
            <FiFileText style={{ fontSize: '14px', color: '#64748b' }} />
            <span>Active leases</span>
          </div>
          <div className="pv2-kpi-value">{kpis?.activeLeasesCount ?? 18}</div>
          <div className="pv2-kpi-note">{kpis?.activeLeasesNote || 'Buildings, IT and vehicles'}</div>
        </div>

        {/* Card 2: Monthly lease outflow */}
        <div className="pv2-kpi-card">
          <div className="pv2-kpi-label">
            <FiCreditCard style={{ fontSize: '14px', color: '#64748b' }} />
            <span>Monthly lease outflow</span>
          </div>
          <div className="pv2-kpi-value">
            {kpis ? formatINRCompact(kpis.monthlyOutflow) : '₹28.6 L'}
          </div>
          <div className="pv2-kpi-note">{kpis?.monthlyOutflowNote || 'Across 18 leases'}</div>
        </div>

        {/* Card 3: Ending in 90 days (Alert Red-tinted card) */}
        <div className="pv2-kpi-card alert">
          <div className="pv2-kpi-label">
            <FiClock style={{ fontSize: '14px', color: '#b91c1c' }} />
            <span>Ending in 90 days</span>
          </div>
          <div className="pv2-kpi-value" style={{ color: '#b91c1c' }}>
            {kpis?.endingIn90DaysCount ?? 2}
          </div>
          <div className="pv2-kpi-note" style={{ color: '#b91c1c' }}>
            {kpis?.endingIn90DaysNote || 'Renew or return'}
          </div>
        </div>

        {/* Card 4: Lease liability */}
        <div className="pv2-kpi-card">
          <div className="pv2-kpi-label">
            <FiShield style={{ fontSize: '14px', color: '#64748b' }} />
            <span>Lease liability</span>
          </div>
          <div className="pv2-kpi-value">
            {kpis ? formatINRCompact(kpis.leaseLiability) : '₹9.82 Cr'}
          </div>
          <div className="pv2-kpi-note">
            As on {kpis?.liabilityAsOnDate ? formatDateIN(kpis.liabilityAsOnDate) : '22 Oct 2026'}
          </div>
        </div>
      </div>

      {/* Main Grid: Left Table (~72%) & Right Upcoming Events (~28%) */}
      <div style={{ display: 'grid', gridTemplateColumns: '2.5fr 1fr', gap: '16px', alignItems: 'stretch' }}>
        {/* Left Card: Leases Table */}
        <div className="pv2-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="pv2-table-wrap" style={{ flex: 1 }}>
            <table className="pv2-table">
              <thead>
                <tr>
                  <th style={{ width: '13%' }}>Lease</th>
                  <th style={{ width: '22%' }}>Asset</th>
                  <th style={{ width: '18%' }}>Lessor</th>
                  <th style={{ width: '21%' }}>Term</th>
                  <th className="num" style={{ width: '12%' }}>Monthly rent</th>
                  <th style={{ width: '14%' }}>At end</th>
                  <th style={{ width: '10%' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {leases.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="pv2-link-id" onClick={() => setSelectedLease(row)}>
                        {row.leaseNumber}
                      </span>
                    </td>
                    <td style={{ fontWeight: 500, color: '#0f172a' }}>{row.assetSummary}</td>
                    <td style={{ color: '#475569' }}>{row.lessorName}</td>
                    <td style={{ color: '#64748b', fontSize: '12.5px', whiteSpace: 'nowrap' }}>
                      {row.term}
                    </td>
                    <td className="num" style={{ fontWeight: 500 }}>
                      {formatINR(row.monthlyRent)}
                    </td>
                    <td style={{ color: '#475569', fontSize: '12.5px' }}>{row.atEndOption}</td>
                    <td>{getStatusPill(row.status)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Footer */}
          <div className="pv2-footer">
            <div className="pv2-footer-info">
              Showing {currentPage * 6 + 1} to {Math.min((currentPage + 1) * 6, totalElements)} of {totalElements} leases
            </div>
            <div className="pv2-pagination">
              <button
                className="pv2-page-btn"
                onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                disabled={currentPage === 0}
              >
                Previous
              </button>
              <span className="pv2-page-indicator">
                {currentPage + 1} / {totalPages}
              </span>
              <button
                className="pv2-page-btn"
                onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={currentPage >= totalPages - 1}
              >
                Next
              </button>
            </div>
          </div>
        </div>

        {/* Right Card: Upcoming lease events */}
        <div className="pv2-card" style={{ padding: '20px 22px' }}>
          <h2 style={{ margin: '0 0 16px 0', fontSize: '15.5px', fontWeight: 600, color: '#0f172a' }}>
            Upcoming lease events
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {events.map((evt) => (
              <div
                key={evt.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 14px',
                  background: '#f8fbfc',
                  border: '1px solid #edf4f5',
                  borderRadius: '8px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: evt.eventType === 'EXPIRING' ? '#fef3c7' : '#eff6ff',
                      color: evt.eventType === 'EXPIRING' ? '#d97706' : '#3b82f6',
                      fontSize: '15px'
                    }}
                  >
                    {evt.eventType === 'EXPIRING' ? <FiAlertTriangle /> : <FiCalendar />}
                  </div>
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>
                      {evt.title}
                    </div>
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                      {evt.subtitle}
                    </div>
                  </div>
                </div>
                <div>
                  {evt.badgeText ? (
                    <span className="pv2-pill amber" style={{ fontSize: '11px', padding: '2px 8px' }}>
                      <span className="pv2-pill-dot" />
                      {evt.badgeText}
                    </span>
                  ) : evt.highlightValue ? (
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#475569' }}>
                      {evt.highlightValue}
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* New Lease Modal */}
      {showNewModal && (
        <div className="pv2-modal-backdrop" onClick={() => setShowNewModal(false)}>
          <div className="pv2-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '17px', fontWeight: 600, color: '#0f172a' }}>
              Create New Lease
            </h3>
            <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 16px 0' }}>
              Record a new property, vehicle, or equipment lease agreement under Ind AS 116.
            </p>

            <form onSubmit={handleCreateLease}>
              <div style={{ marginBottom: '12px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  Asset Description *
                </label>
                <input
                  type="text"
                  required
                  className="pv2-input"
                  style={{ width: '100%' }}
                  placeholder="e.g. Hyderabad Office · Floor 3"
                  value={newForm.assetSummary}
                  onChange={(e) => setNewForm({ ...newForm, assetSummary: e.target.value })}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    Asset Category
                  </label>
                  <select
                    className="pv2-select"
                    style={{ width: '100%' }}
                    value={newForm.assetCategory}
                    onChange={(e) => setNewForm({ ...newForm, assetCategory: e.target.value })}
                  >
                    <option value="Real Estate">Real Estate</option>
                    <option value="IT Equipment">IT Equipment</option>
                    <option value="Office Equipment">Office Equipment</option>
                    <option value="Vehicles">Vehicles</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    Lessor / Landlord *
                  </label>
                  <input
                    type="text"
                    required
                    className="pv2-input"
                    style={{ width: '100%' }}
                    placeholder="e.g. DLF Cybercity"
                    value={newForm.lessorName}
                    onChange={(e) => setNewForm({ ...newForm, lessorName: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    Start Date
                  </label>
                  <input
                    type="date"
                    required
                    className="pv2-input"
                    style={{ width: '100%' }}
                    value={newForm.startDate}
                    onChange={(e) => setNewForm({ ...newForm, startDate: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    End Date
                  </label>
                  <input
                    type="date"
                    required
                    className="pv2-input"
                    style={{ width: '100%' }}
                    value={newForm.endDate}
                    onChange={(e) => setNewForm({ ...newForm, endDate: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '18px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    Monthly Rent (INR) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="1"
                    className="pv2-input"
                    style={{ width: '100%' }}
                    placeholder="250000"
                    value={newForm.monthlyRent}
                    onChange={(e) => setNewForm({ ...newForm, monthlyRent: e.target.value })}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                    At End Option
                  </label>
                  <select
                    className="pv2-select"
                    style={{ width: '100%' }}
                    value={newForm.atEndOption}
                    onChange={(e) => setNewForm({ ...newForm, atEndOption: e.target.value })}
                  >
                    <option value="Renew">Renew</option>
                    <option value="Return">Return</option>
                    <option value="Return or buy">Return or buy</option>
                    <option value="Buy-out option">Buy-out option</option>
                    <option value="Renewal under review">Renewal under review</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="pv2-btn-secondary" onClick={() => setShowNewModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="pv2-btn-primary" disabled={creating}>
                  {creating ? 'Saving...' : 'Create Lease'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
