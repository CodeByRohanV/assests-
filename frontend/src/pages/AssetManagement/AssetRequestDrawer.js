import React, { useState, useEffect } from 'react';
import api from '../../api';
import { showToast } from '../../utils/toastHelper';
import './AssetRequestDrawer.css';

const CATEGORIES = [
  { id: 'Laptop', label: 'Laptop', icon: 'bi-laptop' },
  { id: 'Desktop', label: 'Desktop', icon: 'bi-pc-display' },
  { id: 'Monitor', label: 'Monitor', icon: 'bi-display' },
  { id: 'Mobile Phone', label: 'Mobile Phone', icon: 'bi-phone' },
  { id: 'Tablet', label: 'Tablet', icon: 'bi-tablet' },
  { id: 'Accessories', label: 'Accessories', icon: 'bi-keyboard', isLowCost: true },
  { id: 'Software/License', label: 'Software', icon: 'bi-key', isLowCost: true },
  { id: 'Other', label: 'Other', icon: 'bi-box-seam' },
];

const REQUEST_TYPES = [
  { id: 'NEW_ALLOCATION', label: 'New Allocation', sub: 'Standard provisioning for employee', icon: 'bi-plus-circle' },
  { id: 'REPLACEMENT', label: 'Replacement', sub: 'Swap damaged or outdated gear', icon: 'bi-arrow-repeat' },
  { id: 'ADDITIONAL_ASSET', label: 'Additional Asset', sub: 'Secondary monitor or peripheral', icon: 'bi-layers' },
  { id: 'TEMPORARY_ALLOCATION', label: 'Temporary Allocation', sub: 'Travel loan or sprint trial', icon: 'bi-clock-history' },
];

const REASONS = [
  { id: 'NEW_JOINER', label: 'New joiner' },
  { id: 'EXISTING_EMPLOYEE', label: 'Existing employee requirement' },
  { id: 'DAMAGED_FAULTY', label: 'Damaged or faulty asset' },
  { id: 'UPGRADE', label: 'Upgrade' },
  { id: 'LOST_STOLEN', label: 'Lost or stolen asset' },
  { id: 'OTHER', label: 'Other' },
];

// 1-Click Sample Request Presets (2x Better than COO "Copy sample request" button)
const SAMPLE_PRESETS = [
  {
    name: '🚀 Dev MacBook Pro',
    category: 'Laptop',
    requestType: 'NEW_ALLOCATION',
    reason: 'NEW_JOINER',
    priority: 'HIGH',
    specs: { os: 'macOS (Apple Silicon)', ram: '32GB', storage: '1TB SSD', model: 'MacBook Pro 16" M3 Pro' },
    justification: 'High-compute local Docker containers, IDE compilation, and microservice test suites.'
  },
  {
    name: '💼 Standard ThinkPad',
    category: 'Laptop',
    requestType: 'NEW_ALLOCATION',
    reason: 'EXISTING_EMPLOYEE',
    priority: 'NORMAL',
    specs: { os: 'Windows 11 Pro', ram: '16GB', storage: '512GB SSD', model: 'ThinkPad T14 Gen 4' },
    justification: 'Standard corporate workstation refresh.'
  },
  {
    name: '🖥️ 27" 4K Monitor',
    category: 'Monitor',
    requestType: 'ADDITIONAL_ASSET',
    reason: 'EXISTING_EMPLOYEE',
    priority: 'NORMAL',
    specs: { os: 'N/A', ram: 'N/A', storage: 'N/A', model: 'Dell UltraSharp 27" 4K (U2723QE)' },
    justification: 'Dual-display productivity boost for coding, UI inspection, and multitasking.'
  },
  {
    name: '🎧 Ergonomic Kit',
    category: 'Accessories',
    requestType: 'NEW_ALLOCATION',
    reason: 'EXISTING_EMPLOYEE',
    priority: 'NORMAL',
    specs: { os: 'N/A', ram: 'N/A', storage: 'N/A', model: 'Logitech MX Master 3S + Mechanical Keyboard' },
    justification: 'Ergonomic input peripheral setup.'
  }
];

const AssetRequestDrawer = ({ isOpen, onClose, onSuccess, initialDraft = null }) => {
  const currentEmpId = sessionStorage.getItem('employeeId') || localStorage.getItem('employeeId') || 'rohan_EMP001';
  const currentEmpName = sessionStorage.getItem('employeeName') || localStorage.getItem('employeeName') || 'Rohan Admin';
  const currentRole = (sessionStorage.getItem('role') || localStorage.getItem('role') || 'ADMIN').toUpperCase();
  const isHRorAdmin = currentRole === 'ADMIN' || currentRole === 'HR' || currentRole === 'MANAGER';

  // Requester Mode: 'MYSELF' vs 'ON_BEHALF_OF' (COO Image 2 feature)
  const [requestMode, setRequestMode] = useState('MYSELF');
  const [employeeDirectory, setEmployeeDirectory] = useState([]);

  // Target Employee Details
  const [targetEmp, setTargetEmp] = useState({
    employeeId: currentEmpId,
    employeeName: currentEmpName,
    department: 'Engineering',
    designation: 'Staff Software Engineer',
    workLocation: 'Bangalore HQ',
    reportingManagerId: 'MGR001',
    reportingManagerName: 'Sunil Rao',
  });

  // Assigned Assets of the target employee
  const [assignedAssets, setAssignedAssets] = useState([]);

  // Form Fields
  const [requestType, setRequestType] = useState('NEW_ALLOCATION');
  const [category, setCategory] = useState('Laptop');
  const [reason, setReason] = useState('NEW_JOINER');
  const [requiredByDate, setRequiredByDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [priority, setPriority] = useState('NORMAL');
  const [existingAssetId, setExistingAssetId] = useState('');
  const [businessJustification, setBusinessJustification] = useState('');
  const [specs, setSpecs] = useState({
    os: 'Windows 11 Pro',
    ram: '16GB',
    storage: '512GB SSD',
    model: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // Load employee directory for "On Behalf of" feature
  useEffect(() => {
    if (isOpen) {
      api.get('/employees').then(res => {
        const emps = Array.isArray(res.data) ? res.data : (res.data?.content || []);
        setEmployeeDirectory(emps);
      }).catch(() => {});
    }
  }, [isOpen]);

  // Load target employee details and assigned assets
  useEffect(() => {
    if (!isOpen) return;

    const empIdToFetch = targetEmp.employeeId;
    if (!empIdToFetch) return;

    api.get(`/employees/${empIdToFetch}`).then(res => {
      if (res?.data) {
        const d = res.data;
        const name = (d.firstName || '') + (d.lastName ? ' ' + d.lastName : '');
        setTargetEmp(prev => ({
          ...prev,
          employeeName: name.trim() || prev.employeeName,
          department: d.department || prev.department,
          designation: d.designation || prev.designation,
          workLocation: d.workLocation || prev.workLocation,
          reportingManagerId: d.assignedManagerId || prev.reportingManagerId,
        }));
      }
    }).catch(() => {});

    api.get(`/assets/employee/${empIdToFetch}`).then(res => {
      if (Array.isArray(res.data)) {
        setAssignedAssets(res.data);
      }
    }).catch(() => {});

    if (initialDraft) {
      setRequestType(initialDraft.requestType || 'NEW_ALLOCATION');
      setCategory(initialDraft.category || 'Laptop');
      setReason(initialDraft.reason || 'NEW_JOINER');
      if (initialDraft.requiredByDate) setRequiredByDate(initialDraft.requiredByDate);
      setPriority(initialDraft.priority || 'NORMAL');
      setExistingAssetId(initialDraft.existingAssetId || '');
      setBusinessJustification(initialDraft.businessJustification || '');
      try {
        if (initialDraft.preferredSpecifications) {
          const parsed = typeof initialDraft.preferredSpecifications === 'string' 
            ? JSON.parse(initialDraft.preferredSpecifications) 
            : initialDraft.preferredSpecifications;
          setSpecs(parsed);
        }
      } catch (e) {}
    }
  }, [isOpen, targetEmp.employeeId, initialDraft]);

  if (!isOpen) return null;

  // Apply Quick Preset
  const handleApplyPreset = (preset) => {
    setCategory(preset.category);
    setRequestType(preset.requestType);
    setReason(preset.reason);
    setPriority(preset.priority);
    setSpecs(preset.specs);
    setBusinessJustification(preset.justification);
    showToast(`Applied preset: ${preset.name}`);
  };

  // Determine low cost fast track
  const isLowCostAccessory = category === 'Accessories' || category === 'Software/License';
  const isUrgent = priority === 'URGENT';
  const requiresJustification = 
    isUrgent || 
    requestType === 'ADDITIONAL_ASSET' || 
    reason === 'UPGRADE' || 
    reason === 'OTHER';

  const requiresExistingAsset = 
    requestType === 'REPLACEMENT' || 
    reason === 'DAMAGED_FAULTY' || 
    reason === 'UPGRADE';

  const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const handleSubmit = async (asDraft = false) => {
    if (!asDraft) {
      if (!category) {
        showToast('Please select an asset category.');
        return;
      }
      if (!reason) {
        showToast('Please select a reason for the request.');
        return;
      }
      if (requiresJustification && !businessJustification.trim()) {
        showToast('Business justification is required for this request.');
        return;
      }
      if (requiresExistingAsset && !existingAssetId && assignedAssets.length > 0) {
        showToast('Please select the existing assigned equipment being replaced or upgraded.');
        return;
      }
    }

    const payload = {
      id: initialDraft?.id,
      employeeId: targetEmp.employeeId,
      employeeName: targetEmp.employeeName,
      department: targetEmp.department,
      designation: targetEmp.designation,
      workLocation: targetEmp.workLocation,
      reportingManagerId: targetEmp.reportingManagerId,
      reportingManagerName: targetEmp.reportingManagerName,
      isOnBehalfOf: requestMode === 'ON_BEHALF_OF',
      createdByUserId: currentEmpId,
      createdByUserName: currentEmpName,
      requestType,
      category,
      reason,
      requiredByDate,
      priority,
      existingAssetId: existingAssetId ? Number(existingAssetId) : null,
      businessJustification,
      preferredSpecifications: JSON.stringify(specs),
    };

    try {
      if (asDraft) {
        setSavingDraft(true);
        await api.post('/assets/requests/draft', payload);
        showToast('Request draft saved successfully.');
      } else {
        setSubmitting(true);
        const res = await api.post('/assets/requests', payload);
        showToast(`Request ${res.data?.requestNumber || ''} submitted successfully!`);
      }
      onClose();
      if (onSuccess) onSuccess();
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.message || err.message || 'Operation failed';
      showToast(msg);
    } finally {
      setSubmitting(false);
      setSavingDraft(false);
    }
  };

  return (
    <div className="ard-overlay" onClick={onClose}>
      <div className="ard-drawer" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="ard-header">
          <div className="ard-header-info">
            <div className="ard-header-icon">
              <i className="bi bi-box-seam" />
            </div>
            <div>
              <h3 className="ard-title">New Asset Request</h3>
              <p className="ard-subtitle">Submit a request for a new asset or additional equipment.</p>
            </div>
          </div>
          <button className="ard-close-btn" onClick={onClose} title="Close drawer">
            <i className="bi bi-x-lg" />
          </button>
        </div>

        {/* 1-Click Presets Strip (2x Better than COO Mockup Button) */}
        <div className="ard-presets-strip">
          <span className="ard-presets-label">
            <i className="bi bi-lightning-charge text-warning" /> Quick Presets:
          </span>
          {SAMPLE_PRESETS.map((p, idx) => (
            <button
              key={idx}
              type="button"
              className="ard-preset-chip"
              onClick={() => handleApplyPreset(p)}
              title="1-Click Auto-fill template"
            >
              {p.name}
            </button>
          ))}
        </div>

        {/* Scrollable Form Body */}
        <div className="ard-body">
          {/* HR / Manager On-Behalf-Of Toggle (COO Image 2 feature) */}
          {isHRorAdmin && (
            <div className="ard-requester-toggle">
              <button
                type="button"
                className={`ard-req-mode-btn ${requestMode === 'MYSELF' ? 'active' : ''}`}
                onClick={() => {
                  setRequestMode('MYSELF');
                  setTargetEmp({
                    employeeId: currentEmpId,
                    employeeName: currentEmpName,
                    department: 'Engineering',
                    designation: 'Staff Software Engineer',
                    workLocation: 'Bangalore HQ',
                    reportingManagerId: 'MGR001',
                    reportingManagerName: 'Sunil Rao',
                  });
                }}
              >
                <i className="bi bi-person-circle" /> Request for Myself
              </button>
              <button
                type="button"
                className={`ard-req-mode-btn ${requestMode === 'ON_BEHALF_OF' ? 'active' : ''}`}
                onClick={() => setRequestMode('ON_BEHALF_OF')}
              >
                <i className="bi bi-person-plus-fill text-primary" /> On Behalf of / New Joiner
              </button>
            </div>
          )}

          {/* On-Behalf-Of Employee Selector */}
          {requestMode === 'ON_BEHALF_OF' && (
            <div style={{ background: '#EFF6FF', border: '1.5px solid #BFDBFE', borderRadius: '10px', padding: '14px' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#1E40AF', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <i className="bi bi-info-circle-fill" /> Select Beneficiary / New Joiner Candidate
              </div>
              <select
                className="ard-select"
                value={targetEmp.employeeId}
                onChange={(e) => {
                  const selected = employeeDirectory.find(emp => emp.employeeId === e.target.value);
                  if (selected) {
                    const fullName = (selected.firstName || '') + (selected.lastName ? ' ' + selected.lastName : '');
                    setTargetEmp({
                      employeeId: selected.employeeId,
                      employeeName: fullName.trim(),
                      department: selected.department || 'General',
                      designation: selected.designation || 'Specialist',
                      workLocation: selected.workLocation || 'HQ',
                      reportingManagerId: selected.assignedManagerId || 'MGR001',
                      reportingManagerName: 'Assigned Manager',
                    });
                  }
                }}
              >
                <option value="">-- Choose employee from directory --</option>
                {employeeDirectory.map(emp => (
                  <option key={emp.employeeId} value={emp.employeeId}>
                    {emp.firstName} {emp.lastName} ({emp.employeeId}) - {emp.department}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Section 1: System-Generated Verified Identity Card (COO Image 2) */}
          <div className="ard-employee-card">
            <div className="ard-emp-avatar">{getInitials(targetEmp.employeeName)}</div>
            <div className="ard-emp-meta">
              <div className="ard-emp-name">
                {targetEmp.employeeName}
                <span className="ard-emp-badge">{targetEmp.employeeId}</span>
                <span className="ard-sync-tag">
                  <i className="bi bi-check-circle-fill" /> Scaloz People Verified
                </span>
              </div>
              <div className="ard-emp-details">
                <span><i className="bi bi-building" /> {targetEmp.department}</span>
                <span>•</span>
                <span><i className="bi bi-briefcase" /> {targetEmp.designation}</span>
                <span>•</span>
                <span><i className="bi bi-geo-alt" /> {targetEmp.workLocation}</span>
                <span>•</span>
                <span><i className="bi bi-person-badge" /> Manager: {targetEmp.reportingManagerName || 'Sunil Rao'}</span>
              </div>
            </div>
          </div>

          {/* Section 2: Request Type (4-Card Grid) */}
          <div className="ard-section">
            <div className="ard-section-label">
              <span>Request type <span className="ard-req-tag">*</span></span>
            </div>
            <div className="ard-pills-grid">
              {REQUEST_TYPES.map(type => (
                <button
                  key={type.id}
                  type="button"
                  className={`ard-pill-btn ${requestType === type.id ? 'active' : ''}`}
                  onClick={() => setRequestType(type.id)}
                >
                  <div className="ard-pill-icon">
                    <i className={`bi ${type.icon}`} />
                  </div>
                  <div className="ard-pill-text">
                    <span>{type.label}</span>
                    <span className="ard-pill-sub">{type.sub}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Section 3: Asset Category Grid */}
          <div className="ard-section">
            <div className="ard-section-label">
              <span>Asset category <span className="ard-req-tag">*</span></span>
            </div>
            <div className="ard-category-grid">
              {CATEGORIES.map(cat => (
                <div
                  key={cat.id}
                  className={`ard-category-card ${category === cat.id ? 'active' : ''}`}
                  onClick={() => setCategory(cat.id)}
                >
                  <i className={`bi ${cat.icon}`} />
                  <span>{cat.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Section 4: Live Approval Route Preview (COO Images 2 & 4) */}
          <div className="ard-workflow-preview">
            <div className="ard-wf-header">
              <span><i className="bi bi-diagram-3-fill text-primary me-1" /> Dynamic Approval Route</span>
              {isLowCostAccessory ? (
                <span style={{ fontSize: '11px', background: '#D1FAE5', color: '#065F46', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                  ⚡ Fast-Track: Auto-routes to IT
                </span>
              ) : (
                <span style={{ fontSize: '11px', background: '#E0E7FF', color: '#3730A3', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                  Standard Dual Approval
                </span>
              )}
            </div>
            <div className="ard-wf-steps">
              <div className="ard-wf-step">
                <div className="ard-wf-dot active"><i className="bi bi-send-fill" /></div>
                <div className="ard-wf-name">1. Submit</div>
                <div className="ard-wf-actor">Today</div>
              </div>

              {!isLowCostAccessory && (
                <div className="ard-wf-step">
                  <div className="ard-wf-dot"><i className="bi bi-person-check-fill" /></div>
                  <div className="ard-wf-name">2. Manager</div>
                  <div className="ard-wf-actor">{targetEmp.reportingManagerName || 'Sunil Rao'}</div>
                </div>
              )}

              <div className="ard-wf-step">
                <div className="ard-wf-dot"><i className="bi bi-shield-lock-fill" /></div>
                <div className="ard-wf-name">3. IT Review</div>
                <div className="ard-wf-actor">Stock Check</div>
              </div>

              <div className="ard-wf-step">
                <div className="ard-wf-dot"><i className="bi bi-box-seam-fill" /></div>
                <div className="ard-wf-name">4. Allocate</div>
                <div className="ard-wf-actor">Handover</div>
              </div>

              <div className="ard-wf-step">
                <div className="ard-wf-dot"><i className="bi bi-check-circle-fill" /></div>
                <div className="ard-wf-name">5. Receipt</div>
                <div className="ard-wf-actor">My Assets</div>
              </div>
            </div>
          </div>

          {/* Section 5: Reason for Request (COO Image 1) */}
          <div className="ard-section">
            <label className="ard-section-label">
              <span>Reason for request <span className="ard-req-tag">*</span></span>
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px' }}>
              {REASONS.map(r => (
                <div
                  key={r.id}
                  onClick={() => setReason(r.id)}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: `1.5px solid ${reason === r.id ? '#0B7F72' : '#E2E8F0'}`,
                    background: reason === r.id ? '#E8F5F2' : '#FFFFFF',
                    color: reason === r.id ? '#0B7F72' : '#334155',
                    fontWeight: reason === r.id ? 700 : 500,
                    fontSize: '12.5px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <span style={{
                    width: '14px',
                    height: '14px',
                    borderRadius: '50%',
                    border: `2px solid ${reason === r.id ? '#0B7F72' : '#CBD5E1'}`,
                    background: reason === r.id ? '#0B7F72' : 'transparent',
                    display: 'inline-block',
                    flexShrink: 0
                  }} />
                  {r.label}
                </div>
              ))}
            </div>
          </div>

          {/* Section 6: Existing Asset Picker (Conditional) */}
          {requiresExistingAsset && (
            <div className="ard-section">
              <div className="ard-section-label">
                <span>Existing assigned equipment <span className="ard-req-tag">*</span></span>
                <span className="ard-badge-required">Required for replacement / upgrade</span>
              </div>
              {assignedAssets.length > 0 ? (
                <select
                  className="ard-select"
                  value={existingAssetId}
                  onChange={(e) => setExistingAssetId(e.target.value)}
                >
                  <option value="">-- Select currently assigned asset to return/upgrade --</option>
                  {assignedAssets.map(a => (
                    <option key={a.id} value={a.id}>
                      {a.assetTag || a.assetId} - {a.assetName || a.categoryName || 'Equipment'} ({a.serialNumber || 'No SN'})
                    </option>
                  ))}
                </select>
              ) : (
                <div style={{ fontSize: '13px', color: '#64748B', background: '#F1F5F9', padding: '12px 14px', borderRadius: '8px' }}>
                  <i className="bi bi-info-circle me-1" /> No active hardware currently registered to this employee's profile.
                </div>
              )}
            </div>
          )}

          {/* Section 7: Required-by Date & Priority */}
          <div className="ard-row-2">
            <div className="ard-section">
              <label className="ard-section-label">
                <span>Required by date</span>
              </label>
              <input
                type="date"
                className="ard-input"
                value={requiredByDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={(e) => setRequiredByDate(e.target.value)}
              />
            </div>

            <div className="ard-section">
              <label className="ard-section-label">
                <span>Priority <span className="ard-req-tag">*</span></span>
              </label>
              <div className="ard-priority-selector">
                {['NORMAL', 'HIGH', 'URGENT'].map(p => (
                  <button
                    key={p}
                    type="button"
                    className={`ard-priority-btn ${p.toLowerCase()} ${priority === p ? 'active ' + p.toLowerCase() : ''}`}
                    onClick={() => setPriority(p)}
                  >
                    {p === 'URGENT' && <i className="bi bi-exclamation-circle-fill" />}
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Section 8: Preferred Specifications (Optional) */}
          <div className="ard-section">
            <label className="ard-section-label">
              <span>Preferred specifications (optional)</span>
            </label>
            <div className="ard-specs-box">
              {(category === 'Laptop' || category === 'Desktop') && (
                <>
                  <div>
                    <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Operating System</span>
                    <div className="ard-spec-chips mt-1">
                      {['Windows 11 Pro', 'macOS (Apple Silicon)', 'Ubuntu Linux LTS'].map(os => (
                        <button
                          key={os}
                          type="button"
                          className={`ard-spec-chip ${specs.os === os ? 'active' : ''}`}
                          onClick={() => setSpecs({ ...specs, os })}
                        >
                          {os}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="ard-row-2">
                    <div>
                      <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Memory (RAM)</span>
                      <div className="ard-spec-chips mt-1">
                        {['16GB', '32GB', '64GB'].map(ram => (
                          <button
                            key={ram}
                            type="button"
                            className={`ard-spec-chip ${specs.ram === ram ? 'active' : ''}`}
                            onClick={() => setSpecs({ ...specs, ram })}
                          >
                            {ram}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Storage</span>
                      <div className="ard-spec-chips mt-1">
                        {['512GB SSD', '1TB SSD', '2TB SSD'].map(storage => (
                          <button
                            key={storage}
                            type="button"
                            className={`ard-spec-chip ${specs.storage === storage ? 'active' : ''}`}
                            onClick={() => setSpecs({ ...specs, storage })}
                          >
                            {storage}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div>
                <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 700, textTransform: 'uppercase' }}>Model or Custom Specs</span>
                <input
                  type="text"
                  className="ard-input mt-1"
                  placeholder="E.g., 16 GB RAM, 512 GB SSD, Windows laptop, or Dell UltraSharp 4K"
                  value={specs.model}
                  onChange={(e) => setSpecs({ ...specs, model: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Section 9: Additional Comments & Business Justification */}
          <div className="ard-section">
            <div className="ard-section-label">
              <span>
                Additional comments & business justification
                {requiresJustification && <span className="ard-req-tag">*</span>}
              </span>
              {requiresJustification && (
                <span className="ard-badge-required">Mandatory for urgent/upgrade/other</span>
              )}
            </div>
            <textarea
              className="ard-textarea"
              placeholder={requiresJustification ? "Provide business justification or other details..." : "Provide business justification or other details (optional)..."}
              value={businessJustification}
              onChange={(e) => setBusinessJustification(e.target.value)}
            />
          </div>

          {/* COO Image 1 Quick Demo Sample Request Bar (2x Better) */}
          <div style={{
            background: '#F8FAFC',
            border: '1.5px dashed #CBD5E1',
            borderRadius: '10px',
            padding: '14px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px'
          }}>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#0F172A', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <i className="bi bi-magic text-primary" /> COO Standard Template
              </div>
              <div style={{ fontSize: '11.5px', color: '#64748B', marginTop: '2px' }}>
                Pre-populates standard engineering workstation specifications in 1-click
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                handleApplyPreset(SAMPLE_PRESETS[0]);
                showToast('Loaded COO Engineering Laptop sample request!');
              }}
              style={{
                padding: '7px 14px',
                borderRadius: '7px',
                background: '#0F172A',
                color: '#FFFFFF',
                fontSize: '12.5px',
                fontWeight: 600,
                border: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.15s ease'
              }}
            >
              <i className="bi bi-clipboard2-check" /> Copy sample request
            </button>
          </div>
        </div>

        {/* Sticky Actions Footer */}
        <div className="ard-footer">
          <button
            type="button"
            className="ard-btn ard-btn-cancel"
            onClick={onClose}
            disabled={submitting || savingDraft}
          >
            Cancel
          </button>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              className="ard-btn ard-btn-draft"
              onClick={() => handleSubmit(true)}
              disabled={submitting || savingDraft}
            >
              <i className="bi bi-save" /> {savingDraft ? 'Saving...' : 'Save as Draft'}
            </button>
            <button
              type="button"
              className="ard-btn ard-btn-submit"
              onClick={() => handleSubmit(false)}
              disabled={submitting || savingDraft}
            >
              <i className="bi bi-send" /> {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AssetRequestDrawer;
