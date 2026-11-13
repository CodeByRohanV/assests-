import React, { useState, useEffect } from 'react';
import api from '../../api';
import { showToast } from '../../utils/toastHelper';
import './AssetRequestDrawer.css';

const REQUEST_TYPES = [
  { id: 'NEW_ALLOCATION', label: 'New allocation' },
  { id: 'REPLACEMENT', label: 'Replacement' },
  { id: 'ADDITIONAL_ASSET', label: 'Additional asset' },
  { id: 'TEMPORARY_ALLOCATION', label: 'Temporary allocation' },
];

const CATEGORIES = [
  'Laptop',
  'Desktop',
  'Monitor',
  'Mobile phone',
  'Tablet',
  'Headset / Accessories',
  'Software / License',
  'Other',
];

const REASONS = [
  { id: 'NEW_JOINER', label: 'New joiner' },
  { id: 'EXISTING_EMPLOYEE', label: 'Existing employee requirement' },
  { id: 'DAMAGED_FAULTY', label: 'Damaged or faulty asset' },
  { id: 'UPGRADE', label: 'Upgrade' },
  { id: 'LOST_STOLEN', label: 'Lost or stolen asset' },
  { id: 'OTHER', label: 'Other' },
];

const PRIORITIES = [
  { id: 'NORMAL', label: 'Normal' },
  { id: 'HIGH', label: 'High' },
  { id: 'URGENT', label: 'Urgent' },
];

const AssetRequestDrawer = ({ isOpen, onClose, onSuccess, initialDraft = null }) => {
  const currentEmpId = sessionStorage.getItem('employeeId') || localStorage.getItem('employeeId') || 'rohan_EMP001';
  const currentEmpName = sessionStorage.getItem('employeeName') || localStorage.getItem('employeeName') || 'Rohan Admin';
  const currentRole = (sessionStorage.getItem('role') || localStorage.getItem('role') || 'ADMIN').toUpperCase();
  const isHRorAdmin = currentRole === 'ADMIN' || currentRole === 'HR' || currentRole === 'MANAGER';

  // Employee details from Scaloz People
  const [employeeDirectory, setEmployeeDirectory] = useState([]);
  const [showEmpPicker, setShowEmpPicker] = useState(false);
  const [targetEmp, setTargetEmp] = useState({
    employeeId: currentEmpId,
    employeeName: currentEmpName,
    department: 'Engineering',
    designation: 'Staff Software Engineer',
    workLocation: 'Bangalore HQ',
    reportingManagerId: 'MGR001',
    reportingManagerName: 'Sunil Rao',
  });

  // Assigned assets of this employee (for replacement/upgrade)
  const [assignedAssets, setAssignedAssets] = useState([]);

  // Form Fields matching COO Image 2 exactly
  const [requestType, setRequestType] = useState('NEW_ALLOCATION');
  const [category, setCategory] = useState('Laptop');
  const [reason, setReason] = useState('NEW_JOINER');
  const [requiredByDate, setRequiredByDate] = useState('');
  const [priority, setPriority] = useState('NORMAL');
  const [preferredSpecs, setPreferredSpecs] = useState('');
  const [comments, setComments] = useState('');
  const [existingAssetId, setExistingAssetId] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // Load employee directory for On-Behalf-Of
  useEffect(() => {
    if (isOpen) {
      api.get('/employees').then(res => {
        const emps = Array.isArray(res.data) ? res.data : (res.data?.content || []);
        setEmployeeDirectory(emps);
      }).catch(() => {});
    }
  }, [isOpen]);

  // Load employee details and assigned hardware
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
          reportingManagerName: d.assignedManagerName || prev.reportingManagerName,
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
      setComments(initialDraft.businessJustification || '');
      try {
        if (initialDraft.preferredSpecifications) {
          const parsed = typeof initialDraft.preferredSpecifications === 'string'
            ? JSON.parse(initialDraft.preferredSpecifications)
            : initialDraft.preferredSpecifications;
          setPreferredSpecs(parsed.details || parsed.model || (typeof parsed === 'string' ? parsed : ''));
        }
      } catch (e) {
        setPreferredSpecs(initialDraft.preferredSpecifications || '');
      }
    }
  }, [isOpen, targetEmp.employeeId, initialDraft]);

  if (!isOpen) return null;

  // Exact COO Button Action: "Copy sample request"
  const handleCopySampleRequest = () => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    const formattedDate = d.toISOString().split('T')[0];

    setRequestType('NEW_ALLOCATION');
    setCategory('Laptop');
    setReason('NEW_JOINER');
    setRequiredByDate(formattedDate);
    setPriority('NORMAL');
    setPreferredSpecs('16 GB RAM, 512 GB SSD, Windows laptop');
    setComments('Standard developer workstation onboarding setup.');
    showToast('Sample request copied into form!');
  };

  const isReplacementOrUpgrade =
    requestType === 'REPLACEMENT' ||
    reason === 'DAMAGED_FAULTY' ||
    reason === 'UPGRADE';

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
    }

    const specsJson = JSON.stringify({
      details: preferredSpecs.trim() || 'Standard enterprise specification',
      model: preferredSpecs.trim(),
    });

    const payload = {
      id: initialDraft?.id,
      employeeId: targetEmp.employeeId,
      employeeName: targetEmp.employeeName,
      department: targetEmp.department || 'Engineering',
      designation: targetEmp.designation || 'Specialist',
      workLocation: targetEmp.workLocation || 'Bangalore HQ',
      reportingManagerId: targetEmp.reportingManagerId || 'MGR001',
      reportingManagerName: targetEmp.reportingManagerName || 'Sunil Rao',
      isOnBehalfOf: targetEmp.employeeId !== currentEmpId,
      createdByUserId: currentEmpId,
      createdByUserName: currentEmpName,
      requestType,
      category,
      reason,
      requiredByDate: requiredByDate || null,
      priority,
      existingAssetId: existingAssetId ? Number(existingAssetId) : null,
      businessJustification: comments.trim() || preferredSpecs.trim() || 'Asset request',
      preferredSpecifications: specsJson,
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
        {/* Top Close Icon */}
        <button className="ard-close-icon-btn" onClick={onClose} title="Close">
          &times;
        </button>

        {/* Form Container matching COO Image 2 */}
        <div className="ard-form-card">
          {/* Header */}
          <div className="ard-header-block">
            <h2 className="ard-main-title">New Asset Request</h2>
            <p className="ard-main-subtitle">
              Submit a request for a new asset or additional equipment.
            </p>
          </div>

          <div className="ard-divider" />

          {/* Section: Request details */}
          <h3 className="ard-section-title">Request details</h3>

          {/* Request type * */}
          <div className="ard-field-group">
            <label className="ard-field-label">
              Request type <span className="ard-required">*</span>
            </label>
            <div className="ard-radio-list">
              {REQUEST_TYPES.map((rt) => (
                <label key={rt.id} className="ard-radio-item">
                  <input
                    type="radio"
                    name="requestType"
                    value={rt.id}
                    checked={requestType === rt.id}
                    onChange={() => setRequestType(rt.id)}
                    className="ard-radio-input"
                  />
                  <span className="ard-radio-text">{rt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Asset category * */}
          <div className="ard-field-group">
            <label className="ard-field-label">
              Asset category <span className="ard-required">*</span>
            </label>
            <div className="ard-select-wrapper">
              <select
                className="ard-select-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Reason for request * */}
          <div className="ard-field-group">
            <label className="ard-field-label">
              Reason for request <span className="ard-required">*</span>
            </label>
            <div className="ard-radio-list">
              {REASONS.map((r) => (
                <label key={r.id} className="ard-radio-item">
                  <input
                    type="radio"
                    name="reason"
                    value={r.id}
                    checked={reason === r.id}
                    onChange={() => setReason(r.id)}
                    className="ard-radio-input"
                  />
                  <span className="ard-radio-text">{r.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Conditional: Existing Assigned Asset (for replacement/upgrade) */}
          {isReplacementOrUpgrade && assignedAssets.length > 0 && (
            <div className="ard-field-group">
              <label className="ard-field-label">
                Assigned asset being replaced or upgraded
              </label>
              <div className="ard-select-wrapper">
                <select
                  className="ard-select-input"
                  value={existingAssetId}
                  onChange={(e) => setExistingAssetId(e.target.value)}
                >
                  <option value="">-- Select currently assigned asset (optional) --</option>
                  {assignedAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.assetTag || a.assetId} - {a.assetName || a.categoryName || 'Equipment'}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* Required by date */}
          <div className="ard-field-group">
            <label className="ard-field-label">Required by date</label>
            <div className="ard-date-wrapper">
              <input
                type="date"
                className="ard-date-input"
                value={requiredByDate}
                min={new Date().toISOString().split('T')[0]}
                onChange={(e) => setRequiredByDate(e.target.value)}
              />
            </div>
          </div>

          {/* Priority */}
          <div className="ard-field-group">
            <label className="ard-field-label">Priority</label>
            <div className="ard-radio-list">
              {PRIORITIES.map((p) => (
                <label key={p.id} className="ard-radio-item">
                  <input
                    type="radio"
                    name="priority"
                    value={p.id}
                    checked={priority === p.id}
                    onChange={() => setPriority(p.id)}
                    className="ard-radio-input"
                  />
                  <span className="ard-radio-text">{p.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Preferred specifications (optional) */}
          <div className="ard-field-group">
            <label className="ard-field-label">
              Preferred specifications (optional)
            </label>
            <input
              type="text"
              className="ard-text-input"
              placeholder="E.g., 16 GB RAM, 512 GB SSD, Windows laptop"
              value={preferredSpecs}
              onChange={(e) => setPreferredSpecs(e.target.value)}
            />
          </div>

          {/* Additional comments */}
          <div className="ard-field-group">
            <label className="ard-field-label">Additional comments</label>
            <textarea
              className="ard-textarea-input"
              rows={3}
              placeholder="Provide business justification or other details"
              value={comments}
              onChange={(e) => setComments(e.target.value)}
            />
          </div>

          {/* Auto-population note matching COO Image 2 */}
          <div className="ard-auto-note">
            Employee name, employee ID, department, reporting manager and location
            should be populated automatically from Scaloz People.
          </div>

          {/* Populated identity summary banner */}
          <div className="ard-populated-summary">
            <div className="ard-populated-text">
              <span className="ard-check-badge">✓</span>
              <span>
                <strong>{targetEmp.employeeName}</strong> ({targetEmp.employeeId}) &bull;{' '}
                {targetEmp.department} &bull; Mgr: {targetEmp.reportingManagerName || 'Sunil Rao'}
              </span>
            </div>
            {isHRorAdmin && (
              <button
                type="button"
                className="ard-change-link"
                onClick={() => setShowEmpPicker(!showEmpPicker)}
              >
                {showEmpPicker ? 'Done' : 'Change Employee'}
              </button>
            )}
          </div>

          {/* Optional beneficiary selection for HR/Admin */}
          {showEmpPicker && (
            <div className="ard-emp-picker-box">
              <label className="ard-emp-picker-label">Select Employee / New Joiner:</label>
              <select
                className="ard-select-input"
                value={targetEmp.employeeId}
                onChange={(e) => {
                  const sel = employeeDirectory.find((emp) => emp.employeeId === e.target.value);
                  if (sel) {
                    const fullName = (sel.firstName || '') + (sel.lastName ? ' ' + sel.lastName : '');
                    setTargetEmp({
                      employeeId: sel.employeeId,
                      employeeName: fullName.trim() || sel.employeeId,
                      department: sel.department || 'General',
                      designation: sel.designation || 'Specialist',
                      workLocation: sel.workLocation || 'HQ',
                      reportingManagerId: sel.assignedManagerId || 'MGR001',
                      reportingManagerName: 'Assigned Manager',
                    });
                  }
                }}
              >
                <option value="">-- Choose employee from directory --</option>
                {employeeDirectory.map((emp) => (
                  <option key={emp.employeeId} value={emp.employeeId}>
                    {emp.firstName} {emp.lastName} ({emp.employeeId}) - {emp.department}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* COO Image 2 Solid Black Button: "Copy sample request" */}
          <button
            type="button"
            className="ard-copy-sample-btn"
            onClick={handleCopySampleRequest}
          >
            Copy sample request
          </button>

          {/* COO Concept Disclaimer Text */}
          <p className="ard-concept-text">
            This is an interactive form concept to demonstrate the proposed fields. It does not submit a request to your Scaloz system.
          </p>

          {/* Real Portal Submission Controls */}
          <div className="ard-action-row">
            <button
              type="button"
              className="ard-btn-cancel"
              onClick={onClose}
              disabled={submitting || savingDraft}
            >
              Cancel
            </button>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="ard-btn-draft"
                onClick={() => handleSubmit(true)}
                disabled={submitting || savingDraft}
              >
                {savingDraft ? 'Saving...' : 'Save Draft'}
              </button>
              <button
                type="button"
                className="ard-btn-submit"
                onClick={() => handleSubmit(false)}
                disabled={submitting || savingDraft}
              >
                {submitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AssetRequestDrawer;
