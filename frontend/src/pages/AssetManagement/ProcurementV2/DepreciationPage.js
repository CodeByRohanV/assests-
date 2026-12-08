import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiDownload,
  FiRefreshCw,
  FiBox,
  FiTrendingDown,
  FiShield,
  FiDatabase,
  FiCheckCircle
} from 'react-icons/fi';
import api from '../../../api';
import { formatINR, formatINRCompact, formatDateIN } from '../../../utils/procurementV2';
import './ProcurementV2.css';

export default function DepreciationPage() {
  const navigate = useNavigate();

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showRunModal, setShowRunModal] = useState(false);
  const [running, setRunning] = useState(false);
  const [runSuccess, setRunSuccess] = useState(null);
  const [periodMonth, setPeriodMonth] = useState(10);
  const [periodYear, setPeriodYear] = useState(2026);

  useEffect(() => {
    loadOverview();
  }, []);

  const loadOverview = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get('/procurement-v2/depreciation/overview');
      setOverview(res.data);
    } catch (err) {
      console.error('Failed to load depreciation overview:', err);
      setError(err.response?.data?.message || 'Failed to load depreciation overview');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    window.open('/api/procurement-v2/depreciation/export', '_blank');
  };

  const handleRunDepreciation = async () => {
    try {
      setRunning(true);
      const res = await api.post('/procurement-v2/depreciation/run', {
        periodMonth,
        periodYear,
        financialYear: '2026-27'
      });
      setRunSuccess(res.data);
      setShowRunModal(false);
      await loadOverview();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to run depreciation');
    } finally {
      setRunning(false);
    }
  };

  // Chart coordinate calculation for the Book value trend chart
  const renderTrendChart = (trends) => {
    if (!trends || trends.length === 0) return null;

    // Y scale: ₹0 Cr to ₹40 Cr (0 to 400,000,000)
    const maxY = 400000000;
    const minY = 0;
    const svgWidth = 460;
    const svgHeight = 240;
    const padLeft = 55;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 35;

    const plotW = svgWidth - padLeft - padRight;
    const plotH = svgHeight - padTop - padBottom;

    const points = trends.map((t, idx) => {
      const x = padLeft + (idx / (trends.length - 1)) * plotW;
      const numVal = Number(t.netBookValue) || 0;
      const y = padTop + plotH - ((numVal - minY) / (maxY - minY)) * plotH;
      return { x, y, month: t.month, val: numVal };
    });

    // Build SVG path string
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

    const yTicks = [
      { label: '₹40 Cr', val: 400000000 },
      { label: '₹30 Cr', val: 300000000 },
      { label: '₹20 Cr', val: 200000000 },
      { label: '₹10 Cr', val: 100000000 },
      { label: '₹0 Cr', val: 0 }
    ];

    return (
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        style={{ width: '100%', height: 'auto', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1d6774" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#1d6774" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines and Y-axis labels */}
        {yTicks.map((tick) => {
          const y = padTop + plotH - ((tick.val - minY) / (maxY - minY)) * plotH;
          return (
            <g key={tick.label}>
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#94a3b8"
                fontFamily="inherit"
              >
                {tick.label}
              </text>
              <line
                x1={padLeft}
                y1={y}
                x2={svgWidth - padRight}
                y2={y}
                stroke="#e2ecee"
                strokeDasharray={tick.val === 0 ? 'none' : '3 3'}
                strokeWidth="1"
              />
            </g>
          );
        })}

        {/* Area fill */}
        <path d={areaPath} fill="url(#trendAreaGrad)" />

        {/* Main trend line */}
        <path d={linePath} fill="none" stroke="#1d6774" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {/* Month labels and markers */}
        {points.map((p) => (
          <g key={p.month}>
            <text
              x={p.x}
              y={svgHeight - 10}
              textAnchor="middle"
              fontSize="11.5"
              fill="#64748b"
              fontFamily="inherit"
            >
              {p.month}
            </text>
            <circle
              cx={p.x}
              cy={p.y}
              r="4.5"
              fill="#ffffff"
              stroke="#1d6774"
              strokeWidth="2.5"
            />
          </g>
        ))}
      </svg>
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
        <span className="pv2-breadcrumb-current">Depreciation</span>
      </div>

      {/* Header */}
      <div className="pv2-header">
        <div>
          <div className="pv2-eyebrow">
            <span className="pv2-eyebrow-dot" />
            PROCUREMENT
          </div>
          <h1 className="pv2-title">Depreciation and Book Value</h1>
          <p className="pv2-subtitle">
            Financial year {overview?.financialYear || '2026–27'} · {overview?.legalEntityName || 'Orion Technologies Pvt Ltd'}
          </p>
        </div>
        <div className="pv2-header-actions">
          <button className="pv2-btn-secondary" onClick={handleExport}>
            <FiDownload style={{ marginRight: '6px', fontSize: '14px' }} />
            Export schedule
          </button>
          <button className="pv2-btn-primary" onClick={() => setShowRunModal(true)}>
            <FiRefreshCw style={{ marginRight: '6px', fontSize: '14px' }} />
            Run Depreciation
          </button>
        </div>
      </div>

      {/* 4 KPI Cards Row */}
      <div className="pv2-kpi-grid">
        {/* Card 1: Acquisition cost */}
        <div className="pv2-kpi-card">
          <div className="pv2-kpi-label">
            <FiBox style={{ fontSize: '14px', color: '#64748b' }} />
            <span>Acquisition cost</span>
          </div>
          <div className="pv2-kpi-value">
            {overview ? formatINRCompact(overview.acquisitionCost) : '₹42.80 Cr'}
          </div>
          <div className="pv2-kpi-note">
            {overview ? `${overview.assetCount.toLocaleString('en-IN')} assets` : '2,486 assets'}
          </div>
        </div>

        {/* Card 2: Accumulated depreciation */}
        <div className="pv2-kpi-card">
          <div className="pv2-kpi-label">
            <FiTrendingDown style={{ fontSize: '14px', color: '#64748b' }} />
            <span>Accumulated depreciation</span>
          </div>
          <div className="pv2-kpi-value">
            {overview ? formatINRCompact(overview.accumulatedDepreciation) : '₹15.45 Cr'}
          </div>
          <div className="pv2-kpi-note">
            {overview ? `${overview.accumulatedDepreciationPct}% of cost` : '36% of cost'}
          </div>
        </div>

        {/* Card 3: Net book value */}
        <div className="pv2-kpi-card">
          <div className="pv2-kpi-label">
            <FiShield style={{ fontSize: '14px', color: '#64748b' }} />
            <span>Net book value</span>
          </div>
          <div className="pv2-kpi-value">
            {overview ? formatINRCompact(overview.netBookValue) : '₹27.35 Cr'}
          </div>
          <div className="pv2-kpi-note">
            As on {overview?.asOnDate ? formatDateIN(overview.asOnDate) : '22 Oct 2026'}
          </div>
        </div>

        {/* Card 4: Depreciation this year */}
        <div className="pv2-kpi-card">
          <div className="pv2-kpi-label">
            <FiDatabase style={{ fontSize: '14px', color: '#64748b' }} />
            <span>Depreciation this year</span>
          </div>
          <div className="pv2-kpi-value">
            {overview ? formatINRCompact(overview.depreciationThisYear) : '₹5.12 Cr'}
          </div>
          <div className="pv2-kpi-note">
            {overview?.depreciationStatusNote || 'Posted to Scaloz Books'}
          </div>
        </div>
      </div>

      {/* Main Grid: Left Table & Right Trend Chart */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.45fr 1fr', gap: '16px', alignItems: 'stretch' }}>
        {/* Left Card: Depreciation by asset class */}
        <div className="pv2-card" style={{ padding: '20px 22px' }}>
          <h2 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 600, color: '#0f172a' }}>
            Depreciation by asset class
          </h2>
          <div className="pv2-table-wrap">
            <table className="pv2-table">
              <thead>
                <tr>
                  <th style={{ width: '22%' }}>Asset class</th>
                  <th style={{ width: '26%' }}>Method</th>
                  <th className="num" style={{ width: '18%' }}>Cost</th>
                  <th className="num" style={{ width: '17%' }}>Depreciation FY</th>
                  <th className="num" style={{ width: '17%' }}>Net book value</th>
                </tr>
              </thead>
              <tbody>
                {overview?.classes?.map((row) => (
                  <tr key={row.assetClass}>
                    <td style={{ fontWeight: 600, color: '#0f172a' }}>{row.assetClass}</td>
                    <td style={{ color: '#475569', fontSize: '12.5px' }}>{row.method}</td>
                    <td className="num" style={{ fontWeight: 500 }}>{formatINR(row.cost)}</td>
                    <td className="num" style={{ fontWeight: 500 }}>{formatINR(row.depreciationFy)}</td>
                    <td className="num" style={{ fontWeight: 600, color: '#0f172a' }}>{formatINR(row.netBookValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Card: Book value trend */}
        <div className="pv2-card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column' }}>
          <h2 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: 600, color: '#0f172a' }}>
            Book value trend
          </h2>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {renderTrendChart(overview?.trends)}
          </div>
        </div>
      </div>

      {/* Run Depreciation Modal */}
      {showRunModal && (
        <div className="pv2-modal-backdrop" onClick={() => setShowRunModal(false)}>
          <div className="pv2-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <h3 style={{ margin: '0 0 8px 0', fontSize: '17px', fontWeight: 600, color: '#0f172a' }}>
              Run Depreciation
            </h3>
            <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 16px 0' }}>
              Execute monthly depreciation calculation per Indian Companies Act 2013 rules for {overview?.legalEntityName}.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' }}>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  Period Month
                </label>
                <select
                  className="pv2-select"
                  style={{ width: '100%' }}
                  value={periodMonth}
                  onChange={(e) => setPeriodMonth(Number(e.target.value))}
                >
                  <option value={1}>January</option>
                  <option value={2}>February</option>
                  <option value={3}>March</option>
                  <option value={4}>April</option>
                  <option value={5}>May</option>
                  <option value={6}>June</option>
                  <option value={7}>July</option>
                  <option value={8}>August</option>
                  <option value={9}>September</option>
                  <option value={10}>October</option>
                  <option value={11}>November</option>
                  <option value={12}>December</option>
                </select>
              </div>
              <div>
                <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '4px' }}>
                  Period Year
                </label>
                <input
                  type="number"
                  className="pv2-input"
                  style={{ width: '100%' }}
                  value={periodYear}
                  onChange={(e) => setPeriodYear(Number(e.target.value))}
                />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button className="pv2-btn-secondary" onClick={() => setShowRunModal(false)}>
                Cancel
              </button>
              <button className="pv2-btn-primary" onClick={handleRunDepreciation} disabled={running}>
                {running ? 'Running...' : 'Execute Run'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Success Banner */}
      {runSuccess && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          background: '#065f46',
          color: '#ffffff',
          padding: '12px 18px',
          borderRadius: '8px',
          boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '13px',
          zIndex: 1000
        }}>
          <FiCheckCircle style={{ fontSize: '16px' }} />
          Depreciation run {runSuccess.runNumber} posted successfully ({formatINR(runSuccess.totalCharge)})!
        </div>
      )}
    </div>
  );
}
