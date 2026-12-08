import React from 'react';
import { useNavigate } from 'react-router-dom';
import { FiUsers, FiSettings, FiLayers } from 'react-icons/fi';
import { useProcurementPermissions } from '../../../utils/procurementV2';
import './ProcurementV2.css';

const SUBMODULE_META = {
  purchases: {
    title: 'Purchases',
    subtitle: 'Purchase requests, orders, suppliers and receiving',
    stageNote: 'Stage 1 foundation active: Suppliers directory, Approvals, Role permissions, Number series, and Procurement & Finance settings are live. Full Purchases workflow unlocks in Stages 2–4.',
  },
  depreciation: {
    title: 'Depreciation and Book Value',
    subtitle: 'Automated depreciation runs, asset class schedules, and book value ledger',
    stageNote: 'Scheduled for Stage 5. Financial controls, pro-rata settings, and Scaloz Books outbox are active in Settings.',
  },
  leases: {
    title: 'Leases',
    subtitle: 'Leased buildings, equipment and vehicles',
    stageNote: 'Scheduled for Stage 6. Lessor compliance and approval workflows are initialized.',
  },
  disposal: {
    title: 'Disposal',
    subtitle: 'End-of-life write-off, certified data wipe, and sale proceeds workflow',
    stageNote: 'Scheduled for Stage 7. Multi-step Manager + Finance approval routing is configured.',
  },
};

const ProcurementStage1Placeholder = ({ section = 'purchases' }) => {
  const navigate = useNavigate();
  const { roles, legalEntities } = useProcurementPermissions();
  const meta = SUBMODULE_META[section] || SUBMODULE_META.purchases;

  return (
    <div className="pv2-page">
      <div className="pv2-breadcrumb">
        <span className="pv2-breadcrumb-link" onClick={() => navigate('/procurement/purchases')}>
          Procurement
        </span>
        <span>&rsaquo;</span>
        <span className="pv2-breadcrumb-current">{meta.title}</span>
      </div>

      <div className="pv2-header">
        <div>
          <div className="pv2-eyebrow">
            <span className="pv2-eyebrow-dot" />
            PROCUREMENT
          </div>
          <h2 className="pv2-title">{meta.title}</h2>
          <p className="pv2-subtitle">{meta.subtitle}</p>
        </div>

        <div className="pv2-header-actions">
          <button
            type="button"
            className="pv2-btn-secondary"
            onClick={() => navigate('/procurement/suppliers')}
          >
            <FiUsers /> Suppliers
          </button>
          <button
            type="button"
            className="pv2-btn-primary"
            onClick={() => navigate('/settings/procurement-finance')}
          >
            <FiSettings /> Procurement &amp; Finance Settings
          </button>
        </div>
      </div>

      <div className="pv2-card-padded">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <FiLayers style={{ color: '#1d6774', fontSize: 18 }} />
          <h4 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Stage 1 Platform Services Active</h4>
        </div>
        <p style={{ margin: '0 0 14px 0', color: '#475569', fontSize: 13.5 }}>{meta.stageNote}</p>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13, color: '#64748b' }}>
          <span>Active roles: <strong style={{ color: '#0f172a' }}>{roles.join(', ') || 'Loading...'}</strong></span>
          <span>Legal entities configured: <strong style={{ color: '#0f172a' }}>{legalEntities.length}</strong></span>
        </div>
      </div>
    </div>
  );
};

export default ProcurementStage1Placeholder;
