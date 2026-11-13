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
  { id: 'Accessories', label: 'Accessories', icon: 'bi-keyboard' },
  { id: 'Software/License', label: 'Software', icon: 'bi-key' },
  { id: 'Other', label: 'Other', icon: 'bi-box-seam' },
];

const REQUEST_TYPES = [
  { id: 'NEW_ALLOCATION', label: 'New Allocation', icon: 'bi-plus-circle' },
  { id: 'REPLACEMENT', label: 'Replacement', icon: 'bi-arrow-repeat' },
  { id: 'ADDITIONAL_ASSET', label: 'Additional Asset', icon: 'bi-layers' },
  { id: 'TEMPORARY_ALLOCATION', label: 'Temporary Allocation', icon: 'bi-clock-history' },
];

const REASONS = [
  { id: 'NEW_JOINER', label: 'New Joiner Onboarding' },
  { id: 'EXISTING_EMPLOYEE', label: 'Existing Employee Requirement' },
  { id: 'DAMAGED_FAULTY', label: 'Damaged / Faulty Equipment' },
  { id: 'UPGRADE', label: 'Hardware / Spec Upgrade' },
  { id: 'LOST_STOLEN', label: 'Lost / Stolen Asset' },
  { id: 'OTHER', label: 'Other Business Need' },
];

const AssetRequestDrawer = ({ isOpen, onClose, onSuccess, initialDraft = null }) => {
  const currentEmpId = sessionStorage.getItem('employeeId') || localStorage.getItem('employeeId') || 'rohan_EMP001';
  const currentEmpName = sessionStorage.getItem('employeeName') || localStorage.getItem('employeeName') || 'Rohan Admin';

  // Employee details snapshot
  const [empProfile, setEmpProfile] = useState({
    employeeId: currentEmpId,
    employeeName: currentEmpName,
    department: 'Engineering',
    designation: 'Staff Software Engineer',
    workLocation: 'Bangalore HQ',
    reportingManagerId: 'MGR001',
    reportingManagerName: 'Sunil Rao',
  });

  // Assigned assets (for replacement / upgrade selection)
  const [assignedAssets, setAssignedAssets] = useState([]);

  // Form Fields
  const [requestType, setRequestType] = useState('NEW_ALLOCATION');
  const [category, setCategory] = useState('Laptop');
  const [reason, setReason] = useState('EXISTING_EMPLOYEE');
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

  // Fetch employee details and assigned assets on open
  useEffect(() => {
    if (!isOpen) return;

    // Fetch employee details if available
    api.get(`/employees/${currentEmpId}`).then(res => {
      if (res?.data) {
        const d = res.data;
        const name = (d.firstName || '') + (d.lastName ? ' ' + d.lastName : '');
        setEmpProfile(prev => ({
          ...prev,
          employeeName: name.trim() || prev.employeeName,
          department: d.department || prev.department,
          designation: d.designation || prev.designation,
          workLocation: d.workLocation || prev.workLocation,
          reportingManagerId: d.assignedManagerId || prev.reportingManagerId,
        }));
      }
    }).catch(() => {});

    // Fetch assigned assets for replacement/upgrade linkage
    api.get(`/assets/employee/${currentEmpId}`).then(res => {
      if (Array.isArray(res.data)) {
        setAssignedAssets(res.data);
      }
    }).catch(() => {});

    if (initialDraft) {
      setRequestType(initialDraft.requestType || 'NEW_ALLOCATION');
      setCategory(initialDraft.category || 'Laptop');
      setReason(initialDraft.reason || 'EXISTING_EMPLOYEE');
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
  }, [isOpen, currentEmpId, initialDraft]);

  if (!isOpen) return null;

  // Determine if justification is strictly required
  const isUrgent = priority === 'URGENT';
  const requiresJustification = 
    isUrgent || 
    requestType === 'ADDITIONAL_ASSET' || 
    reason === 'UPGRADE' || 
    reason === 'OTHER';

  // Determine if existing asset dropdown is needed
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
      employeeId: empProfile.employeeId,
      employeeName: empProfile.employeeName,
      department: empProfile.department,
      designation: empProfile.designation,
      workLocation: empProfile.workLocation,
      reportingManagerId: empProfile.reportingManagerId,
      reportingManagerName: empProfile.reportingManagerName,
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
              <h3 className="ard-title">Request an Asset</h3>
              <p className="ard-subtitle">Submit requirement for manager review & inventory fulfillment</p>
            </div>
          </div>
          <button className="ard-close-btn" onClick={onClose} title="Close drawer">
            <i className="bi bi-x-lg" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="ard-body">
          {/* Section 1: Employee Identity Snapshot (Readonly) */}
          <div className="ard-employee-card">
            <div className="ard-emp-avatar">{getInitials(empProfile.employeeName)}</div>
            <div className="ard-emp-meta">
              <div className="ard-emp-name">
                {empProfile.employeeName}
                <span className="ard-emp-badge">{empProfile.employeeId}</span>
              </div>
              <div className="ard-emp-details">
                <span><i className="bi bi-building" /> {empProfile.department}</span>
                <span>•</span>
                <span><i className="bi bi-briefcase" /> {empProfile.designation}</span>
                <span>•</span>
                <span><i className="bi bi-geo-alt" /> {empProfile.workLocation}</span>
              </div>
            </div>
          </div>

          {/* Section 2: Request Type */}
          <div className="ard-section">
            <div className="ard-section-label">
              <span>Request Type <span className="ard-req-tag">*</span></span>
            </div>
            <div className="ard-pills-grid">
              {REQUEST_TYPES.map(type => (
                <button
                  key={type.id}
                  type="button"
                  className={`ard-pill-btn ${requestType === type.id ? 'active' : ''}`}
                  onClick={() => setRequestType(type.id)}
                >
                  <i className={`bi ${type.icon}`} />
                  <span>{type.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Section 3: Asset Category Grid */}
          <div className="ard-section">
            <div className="ard-section-label">
              <span>Asset Category <span className="ard-req-tag">*</span></span>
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

          {/* Section 4: Existing Asset Picker (Conditional) */}
          {requiresExistingAsset && (
            <div className="ard-section">
              <div className="ard-section-label">
                <span>Existing Assigned Equipment <span className="ard-req-tag">*</span></span>
                <span className="ard-badge-required">Required for replacement/upgrade</span>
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
                <div style={{ fontSize: '13px', color: '#64748B', background: '#F1F5F9', padding: '10px 14px', borderRadius: '8px' }}>
                  <i className="bi bi-info-circle me-1" /> No active assets currently assigned to your profile.
                </div>
              )}
            </div>
          )}

          {/* Section 5: Reason & Priority */}
          <div className="ard-row-2">
            <div className="ard-section">
              <label className="ard-section-label">
                <span>Reason <span className="ard-req-tag">*</span></span>
              </label>
              <select
                className="ard-select"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              >
                {REASONS.map(r => (
                  <option key={r.id} value={r.id}>{r.label}</option>
                ))}
              </select>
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
                    {p === 'URGENT' && <i className="bi bi-exclamation-circle me-1" />}
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Section 6: Required-by Date */}
          <div className="ard-section">
            <label className="ard-section-label">
              <span>Required-By Date</span>
              <span style={{ fontSize: '11px', color: '#64748B' }}>Fulfillment SLA target</span>
            </label>
            <input
              type="date"
              className="ard-input"
              value={requiredByDate}
              min={new Date().toISOString().split('T')[0]}
              onChange={(e) => setRequiredByDate(e.target.value)}
            />
          </div>

          {/* Section 7: Preferred Specifications */}
          <div className="ard-section">
            <label className="ard-section-label">
              <span>Preferred Specifications (Optional)</span>
            </label>
            <div className="ard-specs-box">
              {(category === 'Laptop' || category === 'Desktop') && (
                <>
                  <div className="ard-row-2">
                    <div>
                      <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>Operating System</span>
                      <select
                        className="ard-select mt-1"
                        value={specs.os}
                        onChange={(e) => setSpecs({ ...specs, os: e.target.value })}
                      >
                        <option value="Windows 11 Pro">Windows 11 Pro</option>
                        <option value="macOS (Apple Silicon)">macOS (Apple Silicon)</option>
                        <option value="Ubuntu Linux LTS">Ubuntu Linux LTS</option>
                      </select>
                    </div>
                    <div>
                      <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>Memory (RAM)</span>
                      <select
                        className="ard-select mt-1"
                        value={specs.ram}
                        onChange={(e) => setSpecs({ ...specs, ram: e.target.value })}
                      >
                        <option value="16GB">16 GB Unified/DDR5</option>
                        <option value="32GB">32 GB Performance</option>
                        <option value="64GB">64 GB Workstation</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>Storage</span>
                    <select
                      className="ard-select mt-1"
                      value={specs.storage}
                      onChange={(e) => setSpecs({ ...specs, storage: e.target.value })}
                    >
                      <option value="512GB SSD">512 GB NVMe SSD</option>
                      <option value="1TB SSD">1 TB NVMe SSD</option>
                      <option value="2TB SSD">2 TB High Capacity</option>
                    </select>
                  </div>
                </>
              )}
              <div>
                <span style={{ fontSize: '11.5px', color: '#64748B', fontWeight: 600 }}>Preferred Model or Notes</span>
                <input
                  type="text"
                  className="ard-input mt-1"
                  placeholder="e.g. ThinkPad T14s, MacBook Pro M3, Dell UltraSharp"
                  value={specs.model}
                  onChange={(e) => setSpecs({ ...specs, model: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* Section 8: Business Justification (Conditional) */}
          <div className="ard-section">
            <div className="ard-section-label">
              <span>
                Business Justification & Comments 
                {requiresJustification && <span className="ard-req-tag">*</span>}
              </span>
              {requiresJustification && (
                <span className="ard-badge-required">Mandatory for this request</span>
              )}
            </div>
            <textarea
              className="ard-textarea"
              placeholder={requiresJustification ? "Explain the project requirement, urgency, or need for this asset..." : "Additional comments or special delivery requests (optional)..."}
              value={businessJustification}
              onChange={(e) => setBusinessJustification(e.target.value)}
            />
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
