import React, { useState, useEffect } from 'react';
import Select from 'react-select';
import { FiX, FiCheck, FiAlertTriangle, FiShield } from 'react-icons/fi';
import api from '../../../api';
import { formatDateIN } from '../../../utils/procurementV2';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const GST_STATES = {
  '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh',
  '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh',
  '10': 'Bihar', '11': 'Sikkim', '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur',
  '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya', '18': 'Assam', '19': 'West Bengal',
  '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh', '24': 'Gujarat',
  '25': 'Daman & Diu', '26': 'Dadra & Nagar Haveli', '27': 'Maharashtra', '29': 'Karnataka',
  '30': 'Goa', '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry',
  '35': 'Andaman & Nicobar Islands', '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh'
};

const EMPTY_FORM = {
  vendorName: '',
  legalName: '',
  gstin: '',
  pan: '',
  stateCode: '',
  stateName: '',
  contactPerson: '',
  email: '',
  phone: '',
  paymentTermsDays: 30,
  paymentTermsLabel: 'Net 30',
  address: '',
  bankAccountHolder: '',
  bankName: '',
  bankAccountNumber: '',
  bankIfsc: '',
  notes: '',
};

const SupplierDrawer = ({
  open,
  supplierId,
  canManage,
  canApprove,
  currentActorId,
  onClose,
  onSaved,
}) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [duplicates, setDuplicates] = useState([]);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);

  const isEdit = Boolean(supplierId);

  useEffect(() => {
    if (!open) return;
    setError('');
    setDuplicates([]);
    setShowRejectBox(false);
    setRejectReason('');

    if (!supplierId) {
      setDetail(null);
      setForm(EMPTY_FORM);
      return;
    }

    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/procurement-v2/suppliers/${supplierId}`);
        if (cancelled) return;
        const d = res.data || {};
        setDetail(d);
        setForm({
          vendorName: d.vendorName || '',
          legalName: d.legalName || '',
          gstin: d.gstin || '',
          pan: d.pan || '',
          stateCode: d.stateCode || '',
          stateName: d.stateName || '',
          contactPerson: d.contactPerson || '',
          email: d.email || '',
          phone: d.phone || '',
          paymentTermsDays: d.paymentTermsDays ?? 30,
          paymentTermsLabel: d.paymentTermsLabel || 'Net 30',
          address: d.address || '',
          bankAccountHolder: d.bankAccountHolder || '',
          bankName: d.bankName || '',
          bankAccountNumber: '',
          bankIfsc: d.bankIfsc || '',
          notes: d.notes || '',
        });
      } catch (err) {
        if (!cancelled) {
          setError(err?.response?.data?.message || 'Failed to load supplier profile');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [open, supplierId]);

  if (!open) return null;

  const updateField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'gstin') {
        const up = String(value || '').toUpperCase().trim();
        next.gstin = up;
        if (GSTIN_REGEX.test(up)) {
          const sc = up.slice(0, 2);
          next.stateCode = sc;
          next.stateName = GST_STATES[sc] || prev.stateName;
          if (!prev.pan) {
            next.pan = up.slice(2, 12);
          }
        }
      } else if (key === 'pan' || key === 'bankIfsc') {
        next[key] = String(value || '').toUpperCase().trim();
      } else if (key === 'paymentTermsDays') {
        const days = Number(value || 0);
        next.paymentTermsDays = days;
        next.paymentTermsLabel = days === 0 ? 'Immediate' : `Net ${days}`;
      }
      return next;
    });
  };

  const runDuplicateCheck = async () => {
    if (!form.vendorName && !form.gstin && !form.pan) return;
    try {
      const res = await api.get('/procurement-v2/suppliers/duplicates', {
        params: {
          excludeId: supplierId || undefined,
          vendorName: form.vendorName || undefined,
          gstin: form.gstin || undefined,
          pan: form.pan || undefined,
        },
      });
      setDuplicates(res.data?.matches || []);
    } catch {
      // Non-blocking warning check
    }
  };

  const validateClient = () => {
    if (!form.vendorName.trim()) return 'Vendor display name is required.';
    if (form.gstin && !GSTIN_REGEX.test(form.gstin.trim())) {
      return 'Invalid Indian GSTIN (15 characters, e.g. 29AAACD1234E1Z5).';
    }
    if (form.pan && !PAN_REGEX.test(form.pan.trim())) {
      return 'Invalid Indian PAN (10 characters, e.g. AAACD1234E).';
    }
    if (form.gstin && form.pan && form.gstin.slice(2, 12) !== form.pan) {
      return 'PAN does not match digits 3–12 of GSTIN.';
    }
    if (form.bankIfsc && !IFSC_REGEX.test(form.bankIfsc.trim())) {
      return 'Invalid IFSC code (11 characters, e.g. HDFC0001234).';
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErr = validateClient();
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = { ...form };
      if (!payload.bankAccountNumber) {
        delete payload.bankAccountNumber;
      }
      if (isEdit) {
        await api.put(`/procurement-v2/suppliers/${supplierId}`, payload);
      } else {
        await api.post('/procurement-v2/suppliers', payload);
      }
      onSaved(isEdit ? 'Vendor updated' : 'Vendor submitted for Finance approval');
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || err?.response?.data?.error || 'Failed to save vendor');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async () => {
    setSaving(true);
    setError('');
    try {
      await api.post(`/procurement-v2/suppliers/${supplierId}/approve`, { comments: 'KYC and tax verified' });
      onSaved('Vendor approved and activated');
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || 'Approval failed');
    } finally {
      setSaving(false);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      setError('Please enter a mandatory rejection reason.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api.post(`/procurement-v2/suppliers/${supplierId}/reject`, { reason: rejectReason.trim() });
      onSaved('Vendor onboarding rejected');
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || 'Rejection failed');
    } finally {
      setSaving(false);
    }
  };

  const canActOnApproval =
    isEdit &&
    detail &&
    detail.approvalStatus === 'PENDING_APPROVAL' &&
    canApprove &&
    (!detail.createdBy || detail.createdBy.toLowerCase() !== (currentActorId || '').toLowerCase());

  return (
    <div className="pv2-drawer-backdrop" onClick={onClose}>
      <div className="pv2-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="pv2-drawer-header">
          <div>
            <h4 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0f172a' }}>
              {isEdit ? (detail?.vendorName || 'Vendor details') : 'New Vendor'}
            </h4>
            {isEdit && detail?.vendorId && (
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                {detail.vendorId}
              </div>
            )}
          </div>
          <button type="button" className="pv2-btn-secondary" onClick={onClose} style={{ height: 32, padding: '0 10px' }}>
            <FiX />
          </button>
        </div>

        <div className="pv2-drawer-body">
          {loading ? (
            <p style={{ color: '#64748b', fontSize: 13 }}>Loading vendor record...</p>
          ) : (
            <form id="supplier-v2-form" onSubmit={handleSubmit}>
              {error && <div className="pv2-banner-error">{error}</div>}

              {duplicates.length > 0 && (
                <div className="pv2-banner-warn">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, marginBottom: 4 }}>
                    <FiAlertTriangle /> Potential duplicate vendor detected
                  </div>
                  {duplicates.map((m) => (
                    <div key={m.id}>
                      {m.vendorId} · {m.vendorName} (matched on {m.matchedOn}{m.gstin ? `, GSTIN ${m.gstin}` : ''})
                    </div>
                  ))}
                </div>
              )}

              {detail?.approvalStatus && (
                <div className={detail.approvalStatus === 'REJECTED' ? 'pv2-banner-error' : 'pv2-banner-info'}>
                  <div>
                    Approval status: <strong>{detail.approvalStatus.replace('_', ' ')}</strong>
                    {detail.approvedBy ? ` · by ${detail.approvedBy}` : ''}
                    {detail.approvedAt ? ` on ${formatDateIN(detail.approvedAt)}` : ''}
                  </div>
                  {detail.approvalStatus === 'REJECTED' && detail.rejectionReason && (
                    <div style={{ marginTop: 4 }}>
                      Reason: {detail.rejectionReason}
                    </div>
                  )}
                </div>
              )}

              <div className="pv2-form-grid">
                <div className="pv2-field">
                  <label className="pv2-label">Vendor name *</label>
                  <input
                    className="pv2-input"
                    value={form.vendorName}
                    onChange={(e) => updateField('vendorName', e.target.value)}
                    onBlur={runDuplicateCheck}
                    placeholder="e.g. Dell India Pvt. Ltd. (Unit-2)"
                    disabled={!canManage}
                    required
                  />
                </div>

                <div className="pv2-field">
                  <label className="pv2-label">Legal entity name</label>
                  <input
                    className="pv2-input"
                    value={form.legalName}
                    onChange={(e) => updateField('legalName', e.target.value)}
                    placeholder="Registered legal name"
                    disabled={!canManage}
                  />
                </div>

                <div className="pv2-field">
                  <label className="pv2-label">GSTIN (15-digit)</label>
                  <input
                    className="pv2-input"
                    maxLength={15}
                    value={form.gstin}
                    onChange={(e) => updateField('gstin', e.target.value)}
                    onBlur={runDuplicateCheck}
                    placeholder="29AAACD1234E1Z5"
                    disabled={!canManage}
                  />
                </div>

                <div className="pv2-field">
                  <label className="pv2-label">PAN (10-char)</label>
                  <input
                    className="pv2-input"
                    maxLength={10}
                    value={form.pan}
                    onChange={(e) => updateField('pan', e.target.value)}
                    onBlur={runDuplicateCheck}
                    placeholder="AAACD1234E"
                    disabled={!canManage}
                  />
                </div>

                <div className="pv2-field">
                  <label className="pv2-label">State / GST state code</label>
                  <Select
                    options={Object.entries(GST_STATES).map(([code, name]) => ({
                      value: code,
                      label: `${code} — ${name}`,
                      stateName: name
                    }))}
                    value={form.stateCode ? {
                      value: form.stateCode,
                      label: `${form.stateCode} — ${GST_STATES[form.stateCode] || form.stateName || ''}`
                    } : null}
                    onChange={(selected) => {
                      const code = selected?.value || '';
                      setForm((prev) => ({
                        ...prev,
                        stateCode: code,
                        stateName: code ? (GST_STATES[code] || '') : '',
                      }));
                    }}
                    placeholder="Search state or code..."
                    isSearchable
                    isClearable
                    isDisabled={!canManage}
                    menuPortalTarget={document.body}
                    styles={{
                      menuPortal: (base) => ({ ...base, zIndex: 99999 }),
                      control: (base, state) => ({
                        ...base,
                        minHeight: '38px',
                        height: '38px',
                        borderRadius: '8px',
                        borderColor: state.isFocused ? '#1d6774' : '#e2e8f0',
                        fontSize: '13.5px',
                        lineHeight: '1.2',
                        boxShadow: 'none'
                      }),
                      valueContainer: (base) => ({ ...base, padding: '0 12px', height: '36px', fontSize: '13.5px' }),
                      input: (base) => ({ ...base, margin: 0, padding: 0, fontSize: '13.5px', color: '#0f172a' }),
                      placeholder: (base) => ({ ...base, fontSize: '13.5px', color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }),
                      singleValue: (base) => ({ ...base, fontSize: '13.5px', color: '#0f172a' }),
                      option: (base, state) => ({
                        ...base,
                        fontSize: '13.5px',
                        padding: '8px 12px',
                        backgroundColor: state.isSelected ? '#1d6774' : state.isFocused ? '#f0fdfa' : '#ffffff',
                        color: state.isSelected ? '#ffffff' : '#0f172a'
                      }),
                      indicatorsContainer: (base) => ({ ...base, height: '36px' }),
                      indicatorSeparator: () => ({ display: 'none' })
                    }}
                  />
                </div>

                <div className="pv2-field">
                  <label className="pv2-label">Payment terms (days)</label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    className="pv2-input"
                    value={form.paymentTermsDays}
                    onChange={(e) => updateField('paymentTermsDays', e.target.value)}
                    disabled={!canManage}
                  />
                </div>

                <div className="pv2-field">
                  <label className="pv2-label">Contact email</label>
                  <input
                    type="email"
                    className="pv2-input"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="accounts@supplier.in"
                    disabled={!canManage}
                  />
                </div>

                <div className="pv2-field">
                  <label className="pv2-label">Phone</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    className="pv2-input"
                    value={form.phone}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
                      updateField('phone', digits);
                    }}
                    placeholder="10-digit mobile number"
                    disabled={!canManage}
                  />
                </div>

                <div className="pv2-field">
                  <label className="pv2-label">Bank IFSC</label>
                  <input
                    className="pv2-input"
                    maxLength={11}
                    value={form.bankIfsc}
                    onChange={(e) => updateField('bankIfsc', e.target.value)}
                    placeholder="HDFC0001234"
                    disabled={!canManage}
                  />
                </div>

                <div className="pv2-field">
                  <label className="pv2-label">Bank name</label>
                  <input
                    className="pv2-input"
                    value={form.bankName}
                    onChange={(e) => updateField('bankName', e.target.value)}
                    placeholder="e.g. HDFC Bank"
                    disabled={!canManage}
                  />
                </div>

                <div className="pv2-field">
                  <label className="pv2-label">
                    Bank account number {detail?.bankAccountMasked ? `(current: ${detail.bankAccountMasked})` : ''}
                  </label>
                  <input
                    className="pv2-input"
                    value={form.bankAccountNumber}
                    onChange={(e) => updateField('bankAccountNumber', e.target.value)}
                    placeholder={detail?.bankAccountMasked ? 'Leave blank to keep masked account' : 'Enter account number'}
                    disabled={!canManage}
                  />
                </div>

                <div className="pv2-field full">
                  <label className="pv2-label">Registered address</label>
                  <textarea
                    className="pv2-textarea"
                    rows={2}
                    value={form.address}
                    onChange={(e) => updateField('address', e.target.value)}
                    disabled={!canManage}
                  />
                </div>

                <div className="pv2-field full">
                  <label className="pv2-label">Notes</label>
                  <textarea
                    className="pv2-textarea"
                    rows={2}
                    value={form.notes}
                    onChange={(e) => updateField('notes', e.target.value)}
                    placeholder="Optional onboarding or compliance notes"
                    disabled={!canManage}
                  />
                </div>
              </div>

              {showRejectBox && (
                <div style={{ marginTop: 14, padding: 12, background: '#fff5f5', borderRadius: 8, border: '1px solid #fecaca' }}>
                  <label className="pv2-label" style={{ color: '#991b1b' }}>Rejection reason (mandatory)</label>
                  <textarea
                    className="pv2-textarea"
                    rows={2}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="State reason for rejecting KYC or bank details..."
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                    <button type="button" className="pv2-btn-secondary" onClick={() => setShowRejectBox(false)}>Cancel</button>
                    <button type="button" className="pv2-btn-danger" onClick={handleReject} disabled={saving}>Confirm reject</button>
                  </div>
                </div>
              )}

              {detail?.auditTrail && detail.auditTrail.length > 0 && (
                <div style={{ marginTop: 18 }}>
                  <div className="pv2-label" style={{ marginBottom: 6 }}>Audit history</div>
                  <div style={{ border: '1px solid #e2ecee', borderRadius: 8, overflow: 'hidden' }}>
                    {detail.auditTrail.slice(0, 5).map((a) => (
                      <div key={a.id} style={{ padding: '8px 12px', borderBottom: '1px solid #eef4f5', fontSize: 12 }}>
                        <strong>{a.action}</strong> by {a.actorName || a.actorId} · {formatDateIN(a.createdAt)}
                        {a.reason ? <div style={{ color: '#64748b' }}>{a.reason}</div> : null}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>
          )}
        </div>

        <div className="pv2-drawer-footer">
          {canActOnApproval && !showRejectBox && (
            <>
              <button type="button" className="pv2-btn-danger" onClick={() => setShowRejectBox(true)} disabled={saving}>
                Reject
              </button>
              <button type="button" className="pv2-btn-primary" onClick={handleApprove} disabled={saving}>
                <FiCheck /> Finance approve
              </button>
            </>
          )}
          {detail?.approvalStatus === 'PENDING_APPROVAL' && canApprove && detail?.createdBy?.toLowerCase() === (currentActorId || '').toLowerCase() && (
            <span style={{ fontSize: 12, color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 'auto' }}>
              <FiShield /> Creator cannot self-approve
            </span>
          )}
          <button type="button" className="pv2-btn-secondary" onClick={onClose}>Close</button>
          {canManage && (
            <button type="submit" form="supplier-v2-form" className="pv2-btn-primary" disabled={saving || loading}>
              {saving ? 'Saving...' : (isEdit ? 'Save changes' : 'Submit vendor')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default SupplierDrawer;
