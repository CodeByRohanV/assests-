import React, { useState, useEffect, useCallback } from 'react';
import { FiSave, FiPlus, FiRefreshCw, FiTrash2, FiCheckCircle, FiShield } from 'react-icons/fi';
import api from '../../../api';
import {
  formatINR,
  formatDateIN,
  getCurrentFinancialYear,
  useProcurementPermissions,
} from '../../../utils/procurementV2';
import './ProcurementV2.css';

const TABS = [
  { id: 'policies', label: 'Policies & Limits' },
  { id: 'masters', label: 'Cost Centres & Entities' },
  { id: 'approvals', label: 'Approval Rules & Delegations' },
  { id: 'series', label: 'Number Series' },
  { id: 'roles', label: 'Permissions & Roles' },
  { id: 'books', label: 'Scaloz Books & Audit Log' },
];

const ProcurementFinanceSettingsPage = () => {
  const { hasPermission, roleCatalog, refreshPermissions } = useProcurementPermissions();
  const canEditSettings = hasPermission('finance:settings');
  const canRetryBooks = hasPermission('books:retry');

  const [activeTab, setActiveTab] = useState('policies');
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  // Policies
  const [settings, setSettings] = useState(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Cost Centres & Legal Entities & Budgets
  const [entities, setEntities] = useState([]);
  const [costCentres, setCostCentres] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [newEntity, setNewEntity] = useState({ code: '', name: '', gstin: '', stateName: '', isDefault: false });
  const [newCc, setNewCc] = useState({ code: '', name: '', department: '', budgetOwnerId: '', budgetOwnerName: '' });
  const [newBudget, setNewBudget] = useState({
    costCentreId: '',
    financialYear: getCurrentFinancialYear(),
    quarter: 0,
    allocatedAmount: '',
    notes: '',
  });

  // Approval Rules & Delegations
  const [rules, setRules] = useState([]);
  const [delegations, setDelegations] = useState([]);
  const [newRule, setNewRule] = useState({
    documentType: 'PURCHASE',
    ruleName: '',
    stepOrder: 1,
    minAmount: '0',
    approverType: 'ROLE',
    approverValue: 'FINANCE_CONTROLLER',
    slaHours: 48,
  });
  const [newDelegation, setNewDelegation] = useState({
    delegatorId: '',
    delegateId: '',
    documentType: '',
    validFrom: '',
    validTo: '',
    reason: '',
  });

  // Number Series
  const [seriesList, setSeriesList] = useState([]);

  // Roles
  const [roleAssignments, setRoleAssignments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [newRoleAssign, setNewRoleAssign] = useState({ employeeId: '', roleCode: 'PROCUREMENT_OFFICER' });

  // Books & Audit
  const [booksEvents, setBooksEvents] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadTab = useCallback(async (tab) => {
    setError('');
    try {
      if (tab === 'policies') {
        const res = await api.get('/procurement-v2/settings');
        setSettings(res.data || {});
      } else if (tab === 'masters') {
        const [leRes, ccRes, bRes, empRes] = await Promise.all([
          api.get('/procurement-v2/settings/legal-entities'),
          api.get('/procurement-v2/settings/cost-centres'),
          api.get('/procurement-v2/settings/budgets'),
          api.get('/procurement-v2/settings/employees'),
        ]);
        setEntities(leRes.data || []);
        setCostCentres(ccRes.data || []);
        setBudgets(bRes.data || []);
        setEmployees(empRes.data || []);
      } else if (tab === 'approvals') {
        const [rRes, dRes, empRes] = await Promise.all([
          api.get('/procurement-v2/approvals/rules'),
          api.get('/procurement-v2/approvals/delegations'),
          api.get('/procurement-v2/settings/employees'),
        ]);
        setRules(rRes.data || []);
        setDelegations(dRes.data || []);
        setEmployees(empRes.data || []);
      } else if (tab === 'series') {
        const res = await api.get('/procurement-v2/settings/number-series');
        setSeriesList(res.data || []);
      } else if (tab === 'roles') {
        const [rRes, empRes] = await Promise.all([
          api.get('/procurement-v2/settings/roles'),
          api.get('/procurement-v2/settings/employees'),
        ]);
        setRoleAssignments(rRes.data || []);
        setEmployees(empRes.data || []);
      } else if (tab === 'books') {
        const [bRes, aRes] = await Promise.all([
          api.get('/procurement-v2/accounting-events', { params: { page: 0, size: 20 } }),
          api.get('/procurement-v2/audit', { params: { page: 0, size: 20 } }),
        ]);
        setBooksEvents(bRes.data?.content || []);
        setAuditLogs(aRes.data?.content || []);
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Permission required or failed to load settings data');
    }
  }, []);

  useEffect(() => {
    loadTab(activeTab);
  }, [activeTab, loadTab]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    setError('');
    try {
      const res = await api.put('/procurement-v2/settings', settings);
      setSettings(res.data);
      showToast('Procurement policies saved');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save policies');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddLegalEntity = async (e) => {
    e.preventDefault();
    try {
      await api.post('/procurement-v2/settings/legal-entities', newEntity);
      setNewEntity({ code: '', name: '', gstin: '', stateName: '', isDefault: false });
      showToast('Legal entity saved');
      loadTab('masters');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to add legal entity');
    }
  };

  const handleAddCostCentre = async (e) => {
    e.preventDefault();
    try {
      await api.post('/procurement-v2/settings/cost-centres', newCc);
      setNewCc({ code: '', name: '', department: '', budgetOwnerId: '', budgetOwnerName: '' });
      showToast('Cost centre created');
      loadTab('masters');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to add cost centre');
    }
  };

  const handleSaveBudget = async (e) => {
    e.preventDefault();
    try {
      await api.put('/procurement-v2/settings/budgets', {
        ...newBudget,
        costCentreId: Number(newBudget.costCentreId),
        quarter: Number(newBudget.quarter),
      });
      setNewBudget({ ...newBudget, allocatedAmount: '', notes: '' });
      showToast('Budget allocation saved');
      loadTab('masters');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save budget');
    }
  };

  const handleAddRule = async (e) => {
    e.preventDefault();
    try {
      await api.post('/procurement-v2/approvals/rules', newRule);
      setNewRule({ ...newRule, ruleName: '' });
      showToast('Approval rule saved');
      loadTab('approvals');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save approval rule');
    }
  };

  const handleDeactivateRule = async (id) => {
    try {
      await api.delete(`/procurement-v2/approvals/rules/${id}`);
      showToast('Rule deactivated');
      loadTab('approvals');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to deactivate rule');
    }
  };

  const handleCreateDelegation = async (e) => {
    e.preventDefault();
    try {
      await api.post('/procurement-v2/approvals/delegations', newDelegation);
      setNewDelegation({ delegatorId: '', delegateId: '', documentType: '', validFrom: '', validTo: '', reason: '' });
      showToast('Delegation created');
      loadTab('approvals');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to create delegation');
    }
  };

  const handleUpdateSeries = async (s) => {
    try {
      await api.put(`/procurement-v2/settings/number-series/${s.id}`, {
        prefix: s.prefix,
        nextSeq: Number(s.nextSeq),
        padLength: Number(s.padLength),
      });
      showToast(`Updated series ${s.seriesType}`);
      loadTab('series');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update number series');
    }
  };

  const handleAssignRole = async (e) => {
    e.preventDefault();
    try {
      await api.post('/procurement-v2/settings/roles', newRoleAssign);
      showToast('Role assigned');
      loadTab('roles');
      refreshPermissions();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to assign role');
    }
  };

  const handleRevokeRole = async (id) => {
    try {
      await api.delete(`/procurement-v2/settings/roles/${id}`);
      showToast('Role revoked');
      loadTab('roles');
      refreshPermissions();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to revoke role');
    }
  };

  const handleRetryBooksEvent = async (id) => {
    try {
      await api.post(`/procurement-v2/accounting-events/${id}/retry`);
      showToast('Accounting event dispatch attempted');
      loadTab('books');
    } catch (err) {
      setError(err?.response?.data?.message || 'Retry failed');
    }
  };

  if (!canEditSettings) {
    return (
      <div className="pv2-banner-error">
        <FiShield /> You need the <strong>finance:settings</strong> permission to manage Procurement configuration.
      </div>
    );
  }

  return (
    <div className="pv2-page">
      <div className="pv2-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`pv2-tab-btn ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {toast && <div className="pv2-banner-info"><FiCheckCircle /> {toast}</div>}
      {error && <div className="pv2-banner-error">{error}</div>}

      {activeTab === 'policies' && settings && (
        <form className="pv2-card-padded" onSubmit={handleSaveSettings}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <div>
              <h4 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Financial &amp; Procurement Controls</h4>
              <p style={{ margin: '2px 0 0 0', fontSize: 12.5, color: '#64748b' }}>
                Thresholds in INR, 3-way matching tolerances, segregation of duties, and Scaloz Books adapter mode
              </p>
            </div>
            <button type="submit" className="pv2-btn-primary" disabled={savingSettings}>
              <FiSave /> {savingSettings ? 'Saving...' : 'Save policies'}
            </button>
          </div>

          <div className="pv2-form-grid">
            <div className="pv2-field">
              <label className="pv2-label">Mandatory multi-quote threshold (₹)</label>
              <input className="pv2-input" type="number" step="0.01" value={settings.quoteMandatoryThreshold ?? ''}
                onChange={(e) => setSettings({ ...settings, quoteMandatoryThreshold: e.target.value })} />
            </div>
            <div className="pv2-field">
              <label className="pv2-label">Minimum quotes required above threshold</label>
              <input className="pv2-input" type="number" min={1} max={10} value={settings.minQuotesRequired ?? 3}
                onChange={(e) => setSettings({ ...settings, minQuotesRequired: e.target.value })} />
            </div>
            <div className="pv2-field">
              <label className="pv2-label">Capitalisation threshold (₹)</label>
              <input className="pv2-input" type="number" step="0.01" value={settings.capitalisationThreshold ?? ''}
                onChange={(e) => setSettings({ ...settings, capitalisationThreshold: e.target.value })} />
            </div>
            <div className="pv2-field">
              <label className="pv2-label">3-Way invoice price variance tolerance (%)</label>
              <input className="pv2-input" type="number" step="0.01" value={settings.invoiceMatchTolerancePct ?? ''}
                onChange={(e) => setSettings({ ...settings, invoiceMatchTolerancePct: e.target.value })} />
            </div>
            <div className="pv2-field">
              <label className="pv2-label">Over-receipt tolerance (%)</label>
              <input className="pv2-input" type="number" step="0.01" value={settings.overReceiptTolerancePct ?? ''}
                onChange={(e) => setSettings({ ...settings, overReceiptTolerancePct: e.target.value })} />
            </div>
            <div className="pv2-field">
              <label className="pv2-label">Default residual / salvage value (%)</label>
              <input className="pv2-input" type="number" step="0.01" value={settings.defaultResidualPct ?? ''}
                onChange={(e) => setSettings({ ...settings, defaultResidualPct: e.target.value })} />
            </div>
            <div className="pv2-field">
              <label className="pv2-label">Budget owner approval threshold (₹)</label>
              <input className="pv2-input" type="number" step="0.01" value={settings.poApprovalBudgetOwnerLimit ?? ''}
                onChange={(e) => setSettings({ ...settings, poApprovalBudgetOwnerLimit: e.target.value })} />
            </div>
            <div className="pv2-field">
              <label className="pv2-label">Finance Controller approval threshold (₹)</label>
              <input className="pv2-input" type="number" step="0.01" value={settings.poApprovalFinanceControllerLimit ?? ''}
                onChange={(e) => setSettings({ ...settings, poApprovalFinanceControllerLimit: e.target.value })} />
            </div>
            <div className="pv2-field">
              <label className="pv2-label">Scaloz Books integration mode</label>
              <select className="pv2-select" value={settings.booksAdapterMode || 'CSV_FALLBACK'}
                onChange={(e) => setSettings({ ...settings, booksAdapterMode: e.target.value })}>
                <option value="CSV_FALLBACK">CSV_FALLBACK (Local CSV Journal Batch)</option>
                <option value="HTTP">HTTP (Live Scaloz Books API)</option>
              </select>
            </div>
            <div className="pv2-field">
              <label className="pv2-label">CSV export directory / API URL</label>
              <input className="pv2-input"
                value={settings.booksAdapterMode === 'HTTP' ? (settings.booksApiUrl || '') : (settings.booksCsvExportDir || '')}
                onChange={(e) => setSettings(settings.booksAdapterMode === 'HTTP'
                  ? { ...settings, booksApiUrl: e.target.value }
                  : { ...settings, booksCsvExportDir: e.target.value })} />
            </div>
            <div className="pv2-field full" style={{ flexDirection: 'row', gap: 22, flexWrap: 'wrap', paddingTop: 6 }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input type="checkbox" checked={Boolean(settings.budgetBlockOnExceed)}
                  onChange={(e) => setSettings({ ...settings, budgetBlockOnExceed: e.target.checked })} />
                Hard-block POs exceeding cost centre budget (uncheck = warn &amp; escalate)
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input type="checkbox" checked={Boolean(settings.separationOfDutiesEnabled)}
                  onChange={(e) => setSettings({ ...settings, separationOfDutiesEnabled: e.target.checked })} />
                Enforce requester/receiver/approver separation of duties
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input type="checkbox" checked={Boolean(settings.disposalWipeBeforeSale)}
                  onChange={(e) => setSettings({ ...settings, disposalWipeBeforeSale: e.target.checked })} />
                Require IT wipe certificate before recording sale proceeds
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input type="checkbox" checked={Boolean(settings.prorataFirstMonthDepreciation)}
                  onChange={(e) => setSettings({ ...settings, prorataFirstMonthDepreciation: e.target.checked })} />
                Pro-rata depreciation in first month of put-to-use date
              </label>
            </div>
          </div>
        </form>
      )}

      {activeTab === 'masters' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="pv2-card-padded">
            <h4 style={{ margin: '0 0 12px 0', fontSize: 15, fontWeight: 700 }}>Legal Entities</h4>
            <form onSubmit={handleAddLegalEntity} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <input className="pv2-input" placeholder="Code (e.g. ORION-BLR)" value={newEntity.code}
                onChange={(e) => setNewEntity({ ...newEntity, code: e.target.value })} required />
              <input className="pv2-input" placeholder="Entity name" style={{ minWidth: 220 }} value={newEntity.name}
                onChange={(e) => setNewEntity({ ...newEntity, name: e.target.value })} required />
              <input className="pv2-input" placeholder="GSTIN (optional)" maxLength={15} value={newEntity.gstin}
                onChange={(e) => setNewEntity({ ...newEntity, gstin: e.target.value })} />
              <button type="submit" className="pv2-btn-primary"><FiPlus /> Add entity</button>
            </form>
            <table className="pv2-table">
              <thead><tr><th>Code</th><th>Legal entity</th><th>GSTIN</th><th>State</th><th>Default</th></tr></thead>
              <tbody>
                {entities.map((le) => (
                  <tr key={le.id}>
                    <td><strong>{le.code}</strong></td>
                    <td>{le.name}</td>
                    <td>{le.gstin || '—'}</td>
                    <td>{le.stateName || '—'}</td>
                    <td>{le.isDefault ? <span className="pv2-pill teal"><span className="pv2-pill-dot" />Default</span> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pv2-card-padded">
            <h4 style={{ margin: '0 0 12px 0', fontSize: 15, fontWeight: 700 }}>Cost Centres &amp; Budget Owners</h4>
            <form onSubmit={handleAddCostCentre} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <input className="pv2-input" placeholder="Code (e.g. CC-MKT)" value={newCc.code}
                onChange={(e) => setNewCc({ ...newCc, code: e.target.value })} required />
              <input className="pv2-input" placeholder="Cost centre name" value={newCc.name}
                onChange={(e) => setNewCc({ ...newCc, name: e.target.value })} required />
              <input className="pv2-input" placeholder="Department" value={newCc.department}
                onChange={(e) => setNewCc({ ...newCc, department: e.target.value })} />
              <select className="pv2-select" value={newCc.budgetOwnerId}
                onChange={(e) => setNewCc({ ...newCc, budgetOwnerId: e.target.value })}>
                <option value="">Select budget owner</option>
                {employees.map((emp) => (
                  <option key={emp.employeeId} value={emp.employeeId}>
                    {emp.firstName} {emp.lastName} ({emp.employeeId})
                  </option>
                ))}
              </select>
              <button type="submit" className="pv2-btn-primary"><FiPlus /> Add cost centre</button>
            </form>
            <table className="pv2-table">
              <thead><tr><th>Code</th><th>Name</th><th>Department</th><th>Budget owner</th><th>Status</th></tr></thead>
              <tbody>
                {costCentres.map((cc) => (
                  <tr key={cc.id}>
                    <td><strong>{cc.code}</strong></td>
                    <td>{cc.name}</td>
                    <td>{cc.department || '—'}</td>
                    <td>{cc.budgetOwnerName || cc.budgetOwnerId || '—'}</td>
                    <td><span className="pv2-pill green"><span className="pv2-pill-dot" />{cc.active ? 'Active' : 'Inactive'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pv2-card-padded">
            <h4 style={{ margin: '0 0 12px 0', fontSize: 15, fontWeight: 700 }}>Cost Centre Budgets (INR · FY Apr–Mar)</h4>
            <form onSubmit={handleSaveBudget} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <select className="pv2-select" value={newBudget.costCentreId}
                onChange={(e) => setNewBudget({ ...newBudget, costCentreId: e.target.value })} required>
                <option value="">Select cost centre</option>
                {costCentres.map((cc) => <option key={cc.id} value={cc.id}>{cc.code} · {cc.name}</option>)}
              </select>
              <input className="pv2-input" style={{ width: 110 }} value={newBudget.financialYear}
                onChange={(e) => setNewBudget({ ...newBudget, financialYear: e.target.value })} placeholder="2026-27" required />
              <select className="pv2-select" value={newBudget.quarter}
                onChange={(e) => setNewBudget({ ...newBudget, quarter: Number(e.target.value) })}>
                <option value={0}>Annual (FY)</option>
                <option value={1}>Q1 (Apr–Jun)</option>
                <option value={2}>Q2 (Jul–Sep)</option>
                <option value={3}>Q3 (Oct–Dec)</option>
                <option value={4}>Q4 (Jan–Mar)</option>
              </select>
              <input className="pv2-input" type="number" step="0.01" placeholder="Allocated (₹)" value={newBudget.allocatedAmount}
                onChange={(e) => setNewBudget({ ...newBudget, allocatedAmount: e.target.value })} required />
              <button type="submit" className="pv2-btn-primary"><FiSave /> Save budget</button>
            </form>
            <table className="pv2-table">
              <thead>
                <tr>
                  <th>Cost centre</th><th>FY</th><th>Period</th>
                  <th className="num">Allocated</th><th className="num">Committed</th><th className="num">Spent</th>
                </tr>
              </thead>
              <tbody>
                {budgets.length === 0 ? (
                  <tr><td colSpan={6} style={{ color: '#64748b', textAlign: 'center' }}>No budgets configured yet.</td></tr>
                ) : budgets.map((b) => {
                  const cc = costCentres.find((c) => c.id === b.costCentreId);
                  return (
                    <tr key={b.id}>
                      <td>{cc ? `${cc.code} · ${cc.name}` : b.costCentreId}</td>
                      <td>{b.financialYear}</td>
                      <td>{b.quarter === 0 ? 'Annual' : `Q${b.quarter}`}</td>
                      <td className="num">{formatINR(b.allocatedAmount)}</td>
                      <td className="num">{formatINR(b.committedAmount)}</td>
                      <td className="num">{formatINR(b.spentAmount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'approvals' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="pv2-card-padded">
            <h4 style={{ margin: '0 0 12px 0', fontSize: 15, fontWeight: 700 }}>Approval Routing Rules</h4>
            <form onSubmit={handleAddRule} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <select className="pv2-select" value={newRule.documentType}
                onChange={(e) => setNewRule({ ...newRule, documentType: e.target.value })}>
                <option value="PURCHASE">PURCHASE</option>
                <option value="SUPPLIER">SUPPLIER</option>
                <option value="LEASE">LEASE</option>
                <option value="DISPOSAL">DISPOSAL</option>
                <option value="DEPRECIATION_ADJ">DEPRECIATION_ADJ</option>
              </select>
              <input className="pv2-input" placeholder="Step label" value={newRule.ruleName}
                onChange={(e) => setNewRule({ ...newRule, ruleName: e.target.value })} required />
              <input className="pv2-input" type="number" style={{ width: 80 }} min={1} value={newRule.stepOrder}
                onChange={(e) => setNewRule({ ...newRule, stepOrder: Number(e.target.value) })} title="Step Order" />
              <input className="pv2-input" type="number" style={{ width: 130 }} step="0.01" placeholder="Min ₹"
                value={newRule.minAmount} onChange={(e) => setNewRule({ ...newRule, minAmount: e.target.value })} />
              <select className="pv2-select" value={newRule.approverType}
                onChange={(e) => setNewRule({ ...newRule, approverType: e.target.value })}>
                <option value="REPORTING_MANAGER">REPORTING_MANAGER</option>
                <option value="COST_CENTRE_OWNER">COST_CENTRE_OWNER</option>
                <option value="ROLE">ROLE</option>
                <option value="NAMED_USER">NAMED_USER</option>
              </select>
              <input className="pv2-input" placeholder="Role / User ID" value={newRule.approverValue}
                onChange={(e) => setNewRule({ ...newRule, approverValue: e.target.value })} />
              <button type="submit" className="pv2-btn-primary"><FiPlus /> Add rule</button>
            </form>
            <table className="pv2-table">
              <thead>
                <tr><th>Document</th><th>Step</th><th>Rule name</th><th className="num">Min amount</th><th>Approver target</th><th>SLA</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {rules.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.documentType}</strong></td>
                    <td>Step {r.stepOrder}</td>
                    <td>{r.ruleName}</td>
                    <td className="num">{formatINR(r.minAmount)}</td>
                    <td>{r.approverType}{r.approverValue ? ` · ${r.approverValue}` : ''}</td>
                    <td>{r.slaHours}h</td>
                    <td><span className={`pv2-pill ${r.active ? 'green' : 'slate'}`}><span className="pv2-pill-dot" />{r.active ? 'Active' : 'Inactive'}</span></td>
                    <td>{r.active && <button type="button" className="pv2-btn-danger" onClick={() => handleDeactivateRule(r.id)}><FiTrash2 /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pv2-card-padded">
            <h4 style={{ margin: '0 0 12px 0', fontSize: 15, fontWeight: 700 }}>Approval Delegations</h4>
            <form onSubmit={handleCreateDelegation} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <select className="pv2-select" value={newDelegation.delegatorId}
                onChange={(e) => setNewDelegation({ ...newDelegation, delegatorId: e.target.value })} required>
                <option value="">Delegator</option>
                {employees.map((e) => <option key={e.employeeId} value={e.employeeId}>{e.firstName} {e.lastName} ({e.employeeId})</option>)}
              </select>
              <select className="pv2-select" value={newDelegation.delegateId}
                onChange={(e) => setNewDelegation({ ...newDelegation, delegateId: e.target.value })} required>
                <option value="">Delegate to</option>
                {employees.map((e) => <option key={e.employeeId} value={e.employeeId}>{e.firstName} {e.lastName} ({e.employeeId})</option>)}
              </select>
              <input className="pv2-input" type="date" value={newDelegation.validFrom}
                onChange={(e) => setNewDelegation({ ...newDelegation, validFrom: e.target.value })} required />
              <input className="pv2-input" type="date" value={newDelegation.validTo}
                onChange={(e) => setNewDelegation({ ...newDelegation, validTo: e.target.value })} required />
              <input className="pv2-input" placeholder="Reason" value={newDelegation.reason}
                onChange={(e) => setNewDelegation({ ...newDelegation, reason: e.target.value })} />
              <button type="submit" className="pv2-btn-primary"><FiPlus /> Delegate</button>
            </form>
            <table className="pv2-table">
              <thead><tr><th>Delegator</th><th>Delegate</th><th>Scope</th><th>Valid window</th><th>Reason</th><th>Status</th></tr></thead>
              <tbody>
                {delegations.length === 0 ? (
                  <tr><td colSpan={6} style={{ color: '#64748b', textAlign: 'center' }}>No active delegations.</td></tr>
                ) : delegations.map((d) => (
                  <tr key={d.id}>
                    <td>{d.delegatorId}</td>
                    <td>{d.delegateId}</td>
                    <td>{d.documentType || 'All workflows'}</td>
                    <td>{formatDateIN(d.validFrom)} – {formatDateIN(d.validTo)}</td>
                    <td>{d.reason || '—'}</td>
                    <td><span className={`pv2-pill ${d.active ? 'green' : 'slate'}`}><span className="pv2-pill-dot" />{d.active ? 'Active' : 'Inactive'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'series' && (
        <div className="pv2-card-padded">
          <h4 style={{ margin: '0 0 12px 0', fontSize: 15, fontWeight: 700 }}>Concurrency-Safe Number Series</h4>
          <table className="pv2-table">
            <thead><tr><th>Series type</th><th>Financial year</th><th>Prefix</th><th>Year code</th><th>Next sequence</th><th>Zero pad</th><th /></tr></thead>
            <tbody>
              {seriesList.map((s, idx) => (
                <tr key={s.id}>
                  <td><strong>{s.seriesType}</strong></td>
                  <td>{s.financialYear}</td>
                  <td>
                    <input className="pv2-input" style={{ width: 90 }} value={s.prefix}
                      onChange={(e) => {
                        const copy = [...seriesList];
                        copy[idx] = { ...s, prefix: e.target.value };
                        setSeriesList(copy);
                      }} />
                  </td>
                  <td>{s.yearCode || '—'}</td>
                  <td>
                    <input className="pv2-input" type="number" style={{ width: 100 }} value={s.nextSeq}
                      onChange={(e) => {
                        const copy = [...seriesList];
                        copy[idx] = { ...s, nextSeq: e.target.value };
                        setSeriesList(copy);
                      }} />
                  </td>
                  <td>{s.padLength} digits</td>
                  <td style={{ textAlign: 'right' }}>
                    <button type="button" className="pv2-btn-secondary" onClick={() => handleUpdateSeries(s)}>
                      <FiSave /> Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'roles' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="pv2-card-padded">
            <h4 style={{ margin: '0 0 12px 0', fontSize: 15, fontWeight: 700 }}>Tenant Role Assignments</h4>
            <form onSubmit={handleAssignRole} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <select className="pv2-select" value={newRoleAssign.employeeId}
                onChange={(e) => setNewRoleAssign({ ...newRoleAssign, employeeId: e.target.value })} required>
                <option value="">Select employee</option>
                {employees.map((e) => (
                  <option key={e.employeeId} value={e.employeeId}>
                    {e.firstName} {e.lastName} ({e.employeeId})
                  </option>
                ))}
              </select>
              <select className="pv2-select" value={newRoleAssign.roleCode}
                onChange={(e) => setNewRoleAssign({ ...newRoleAssign, roleCode: e.target.value })}>
                {['ASSET_MANAGER', 'PROCUREMENT_OFFICER', 'RECEIVER', 'FINANCE_AP', 'FINANCE_CONTROLLER', 'AUDITOR', 'ADMIN', 'MANAGER', 'EMPLOYEE'].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <button type="submit" className="pv2-btn-primary"><FiPlus /> Assign role</button>
            </form>

            <table className="pv2-table">
              <thead><tr><th>Employee ID</th><th>Assigned role</th><th>Assigned by</th><th>Status</th><th /></tr></thead>
              <tbody>
                {roleAssignments.filter((ra) => ra.active).length === 0 ? (
                  <tr><td colSpan={5} style={{ color: '#64748b', textAlign: 'center' }}>Only token default role mappings active; add role overrides above.</td></tr>
                ) : roleAssignments.filter((ra) => ra.active).map((ra) => (
                  <tr key={ra.id}>
                    <td><strong>{ra.employeeId}</strong></td>
                    <td><span className="pv2-pill teal"><span className="pv2-pill-dot" />{ra.roleCode}</span></td>
                    <td>{ra.assignedBy || '—'}</td>
                    <td><span className="pv2-pill green"><span className="pv2-pill-dot" />Active</span></td>
                    <td style={{ textAlign: 'right' }}>
                      <button type="button" className="pv2-btn-danger" onClick={() => handleRevokeRole(ra.id)}><FiTrash2 /> Revoke</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pv2-card-padded">
            <h4 style={{ margin: '0 0 12px 0', fontSize: 15, fontWeight: 700 }}>Role Permission Matrix</h4>
            <table className="pv2-table">
              <thead><tr><th>Role</th><th>Granted permissions</th></tr></thead>
              <tbody>
                {roleCatalog.map((rc) => (
                  <tr key={rc.code}>
                    <td><strong>{rc.code}</strong></td>
                    <td style={{ fontSize: 12, color: '#475569' }}>{(rc.permissions || []).join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'books' && (
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="pv2-card-padded">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Scaloz Books Accounting Outbox</h4>
              <button type="button" className="pv2-btn-secondary" onClick={() => loadTab('books')}>
                <FiRefreshCw /> Refresh
              </button>
            </div>
            <table className="pv2-table">
              <thead><tr><th>Event type</th><th>Document</th><th>Idempotency key</th><th>Attempts</th><th>External ref</th><th>Status</th><th /></tr></thead>
              <tbody>
                {booksEvents.length === 0 ? (
                  <tr><td colSpan={7} style={{ color: '#64748b', textAlign: 'center' }}>No accounting events posted yet.</td></tr>
                ) : booksEvents.map((ev) => (
                  <tr key={ev.id}>
                    <td><strong>{ev.eventType}</strong></td>
                    <td>{ev.documentNumber || ev.documentType}</td>
                    <td style={{ fontSize: 12 }}>{ev.idempotencyKey}</td>
                    <td>{ev.attempts}</td>
                    <td>{ev.externalReference || ev.lastError || '—'}</td>
                    <td>
                      <span className={`pv2-pill ${ev.status === 'POSTED' ? 'green' : ev.status === 'FAILED' ? 'red' : 'amber'}`}>
                        <span className="pv2-pill-dot" />{ev.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {ev.status !== 'POSTED' && canRetryBooks && (
                        <button type="button" className="pv2-btn-secondary" onClick={() => handleRetryBooksEvent(ev.id)}>
                          <FiRefreshCw /> Retry
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pv2-card-padded">
            <h4 style={{ margin: '0 0 12px 0', fontSize: 15, fontWeight: 700 }}>Immutable Procurement Audit Ledger</h4>
            <table className="pv2-table">
              <thead><tr><th>Document</th><th>Action</th><th>Actor</th><th>Detail</th><th>Timestamp</th></tr></thead>
              <tbody>
                {auditLogs.map((a) => (
                  <tr key={a.id}>
                    <td><strong>{a.documentType}</strong> {a.documentNumber ? `· ${a.documentNumber}` : ''}</td>
                    <td>{a.action}</td>
                    <td>{a.actorName || a.actorId}</td>
                    <td style={{ fontSize: 12, color: '#64748b' }}>{a.reason || (a.afterValue ? `${a.fieldName}: ${a.afterValue}` : '—')}</td>
                    <td>{formatDateIN(a.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProcurementFinanceSettingsPage;
