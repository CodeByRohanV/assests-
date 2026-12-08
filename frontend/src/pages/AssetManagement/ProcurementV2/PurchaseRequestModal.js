import React, { useState, useEffect } from 'react';
import api from '../../../api';
import { formatINR } from '../../../utils/procurementV2';

export default function PurchaseRequestModal({ isOpen, onClose, onSuccess, initialRequest = null }) {
  const [costCentres, setCostCentres] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const [formData, setFormData] = useState({
    costCentreId: '',
    supplierId: '',
    purpose: '',
    deliveryLocation: '',
    neededByDate: '',
    justification: '',
    soleSourceJustification: '',
    lines: [
      {
        itemName: '',
        categoryId: '',
        quantity: 1,
        unitPrice: '',
        isConsumable: false
      }
    ],
    quotes: []
  });

  useEffect(() => {
    if (isOpen) {
      setError(null);
      loadDropdowns();
      if (initialRequest) {
        setFormData((prev) => ({
          ...prev,
          sourceAssetRequestId: initialRequest.id || null,
          purpose: initialRequest.purpose || `Procurement for Request ${initialRequest.requestNumber || `#${initialRequest.id}`}`,
          justification: initialRequest.justification || prev.justification,
          lines: [
            {
              itemName: initialRequest.itemName || initialRequest.assetName || '',
              categoryId: initialRequest.categoryId || '',
              quantity: initialRequest.quantity || 1,
              unitPrice: '',
              isConsumable: false
            }
          ]
        }));
      } else {
        setFormData({
          costCentreId: '',
          supplierId: '',
          purpose: '',
          deliveryLocation: '',
          neededByDate: '',
          justification: '',
          soleSourceJustification: '',
          lines: [
            {
              itemName: '',
              categoryId: '',
              quantity: 1,
              unitPrice: '',
              isConsumable: false
            }
          ],
          quotes: []
        });
      }
    }
  }, [isOpen, initialRequest]);

  const loadDropdowns = async () => {
    try {
      setLoading(true);
      const [ccRes, supRes, catRes] = await Promise.all([
        api.get('/procurement-v2/settings/cost-centres').catch(() => ({ data: [] })),
        api.get('/procurement-v2/suppliers/dropdown').catch(() => ({ data: [] })),
        api.get('/assets/categories').catch(() => ({ data: [] }))
      ]);
      const vendorList = Array.isArray(supRes.data) ? supRes.data : [];
      const catList = (Array.isArray(catRes.data) ? catRes.data : []).filter(
        (c) =>
          c.active !== false &&
          (!c.parentCategory || (typeof c.parentCategory === 'object' && Object.keys(c.parentCategory).length === 0))
      );
      setCostCentres(ccRes.data || []);
      setSuppliers(vendorList);
      setCategories(catList);
    } catch (err) {
      console.error('Failed to load dropdowns:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLineChange = (index, field, value) => {
    setFormData((prev) => {
      const updatedLines = [...prev.lines];
      updatedLines[index] = { ...updatedLines[index], [field]: value };
      return { ...prev, lines: updatedLines };
    });
  };

  const addLine = () => {
    setFormData((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        {
          itemName: '',
          categoryId: prev.lines[0]?.categoryId || '',
          quantity: 1,
          unitPrice: '',
          isConsumable: false
        }
      ]
    }));
  };

  const removeLine = (index) => {
    if (formData.lines.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      lines: prev.lines.filter((_, i) => i !== index)
    }));
  };

  const addQuote = () => {
    setFormData((prev) => ({
      ...prev,
      quotes: [
        ...prev.quotes,
        {
          supplierName: '',
          quotedAmount: '',
          quoteReference: '',
          isSelected: prev.quotes.length === 0
        }
      ]
    }));
  };

  const removeQuote = (index) => {
    setFormData((prev) => ({
      ...prev,
      quotes: prev.quotes.filter((_, i) => i !== index)
    }));
  };

  const calculateTotals = () => {
    let subtotal = 0;
    formData.lines.forEach((l) => {
      const qty = parseFloat(l.quantity) || 0;
      const price = parseFloat(l.unitPrice) || 0;
      subtotal += qty * price;
    });
    return { subtotal, total: subtotal };
  };

  const { subtotal, total } = calculateTotals();
  const requiresQuotes = total > 50000;

  const handleSubmit = async (submitForApproval) => {
    if (!formData.purpose.trim()) {
      setError('Please provide a purpose / description');
      return;
    }
    if (!formData.supplierId) {
      setError('Please select a vendor');
      return;
    }
    const hasEmptyLines = formData.lines.some((l) => !l.itemName.trim() || l.unitPrice === '' || parseFloat(l.unitPrice) <= 0);
    if (hasEmptyLines) {
      setError('Please fill in Item Description and a valid Unit Price for all lines');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const payload = {
        sourceAssetRequestId: formData.sourceAssetRequestId || null,
        costCentreId: formData.costCentreId ? parseInt(formData.costCentreId) : null,
        supplierId: parseInt(formData.supplierId),
        purpose: formData.purpose,
        deliveryLocation: formData.deliveryLocation,
        neededByDate: formData.neededByDate || null,
        justification: formData.justification,
        soleSourceJustification: formData.soleSourceJustification,
        submitForApproval: submitForApproval,
        lines: formData.lines.map((l) => ({
          itemName: l.itemName,
          categoryId: l.categoryId ? parseInt(l.categoryId) : null,
          quantity: parseInt(l.quantity) || 1,
          unitPrice: parseFloat(l.unitPrice) || 0,
          gstRate: 0,
          isConsumable: Boolean(l.isConsumable)
        })),
        quotes: formData.quotes.map((q) => ({
          supplierName: q.supplierName,
          quotedAmount: parseFloat(q.quotedAmount) || 0,
          quoteReference: q.quoteReference,
          isSelected: Boolean(q.isSelected)
        }))
      };

      await api.post('/procurement-v2/purchases', payload);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to create purchase request:', err);
      setError(err.response?.data?.message || 'Failed to create purchase request');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const fieldStyle = { display: 'flex', flexDirection: 'column', gap: '6px' };
  const inputStyle = { width: '100%', boxSizing: 'border-box', height: '38px' };

  return (
    <div
      className="pv2-drawer-backdrop"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.45)',
        zIndex: 1040,
        display: 'flex',
        justifyContent: 'flex-end'
      }}
    >
      <div
        className="pv2-drawer-panel"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '780px',
          maxWidth: '100vw',
          height: '100vh',
          background: '#ffffff',
          boxShadow: '-8px 0 30px rgba(15, 23, 42, 0.16)',
          display: 'flex',
          flexDirection: 'column',
          zIndex: 1050
        }}
      >
        <div className="pv2-drawer-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '20px 24px', borderBottom: '1px solid #e2e8f0' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
              New Purchase Request Form
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: '#64748b' }}>
              Create an order request for assets, equipment or consumables
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              background: 'transparent',
              border: 'none',
              borderRadius: '6px',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#64748b',
              cursor: 'pointer'
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="pv2-drawer-body" style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '20px 24px' }}>
          {error && (
            <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', color: '#b91c1c', fontSize: '13px', marginBottom: '16px' }}>
              {error}
            </div>
          )}

          {/* Header Info */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: '20px' }}>
            <div style={fieldStyle}>
              <label className="pv2-label" style={{ margin: 0 }}>Purpose *</label>
              <input
                type="text"
                className="pv2-input"
                style={inputStyle}
                placeholder="e.g. Dell Latitude 5450 laptops for engineering"
                value={formData.purpose}
                onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
              />
            </div>
            <div style={fieldStyle}>
              <label className="pv2-label" style={{ margin: 0 }}>Vendor *</label>
              <select
                className="pv2-select"
                style={inputStyle}
                value={formData.supplierId}
                onChange={(e) => setFormData({ ...formData, supplierId: e.target.value })}
              >
                <option value="">Select an approved vendor</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.vendorName || s.legalName} ({s.vendorId})
                  </option>
                ))}
              </select>
            </div>
            <div style={fieldStyle}>
              <label className="pv2-label" style={{ margin: 0 }}>Delivery Location</label>
              <input
                type="text"
                className="pv2-input"
                style={inputStyle}
                placeholder="Enter delivery location"
                value={formData.deliveryLocation}
                onChange={(e) => setFormData({ ...formData, deliveryLocation: e.target.value })}
              />
            </div>
            <div style={fieldStyle}>
              <label className="pv2-label" style={{ margin: 0 }}>Needed By Date</label>
              <input
                type="date"
                className="pv2-input"
                style={inputStyle}
                value={formData.neededByDate}
                onChange={(e) => setFormData({ ...formData, neededByDate: e.target.value })}
              />
            </div>
          </div>

          {/* Line Items Table */}
          <div style={{ marginBottom: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <label className="pv2-label" style={{ margin: 0, fontSize: '14px' }}>
                Order Line Items
              </label>
              <button type="button" className="pv2-btn-secondary" onClick={addLine} style={{ height: '30px', fontSize: '12px' }}>
                + Add Item Line
              </button>
            </div>

            <table style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', textAlign: 'left' }}>
                  <th style={{ padding: '8px', width: '42%' }}>Item Description *</th>
                  <th style={{ padding: '8px', width: '24%' }}>Category</th>
                  <th style={{ padding: '8px', width: '12%', textAlign: 'center' }}>Qty</th>
                  <th style={{ padding: '8px', width: '16%', textAlign: 'right' }}>Unit Price (₹)</th>
                  <th style={{ padding: '8px', width: '6%', textAlign: 'center' }}></th>
                </tr>
              </thead>
              <tbody>
                {formData.lines.map((line, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '6px 4px' }}>
                      <input
                        type="text"
                        className="pv2-input"
                        placeholder="Item name / spec"
                        value={line.itemName}
                        onChange={(e) => handleLineChange(idx, 'itemName', e.target.value)}
                        style={{ width: '100%', boxSizing: 'border-box', minWidth: 0, height: '34px', fontSize: '13px' }}
                      />
                    </td>
                    <td style={{ padding: '6px 4px' }}>
                      <select
                        className="pv2-select"
                        value={line.categoryId}
                        onChange={(e) => handleLineChange(idx, 'categoryId', e.target.value)}
                        style={{ width: '100%', boxSizing: 'border-box', minWidth: 0, height: '34px', fontSize: '12px' }}
                      >
                        <option value="">General</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td style={{ padding: '6px 4px' }}>
                      <input
                        type="number"
                        min="1"
                        className="pv2-input"
                        value={line.quantity}
                        onChange={(e) => handleLineChange(idx, 'quantity', e.target.value)}
                        style={{ width: '100%', boxSizing: 'border-box', minWidth: 0, height: '34px', textAlign: 'center', fontSize: '13px' }}
                      />
                    </td>
                    <td style={{ padding: '6px 4px' }}>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        className="pv2-input"
                        placeholder="0.00"
                        value={line.unitPrice}
                        onChange={(e) => handleLineChange(idx, 'unitPrice', e.target.value)}
                        style={{ width: '100%', boxSizing: 'border-box', minWidth: 0, height: '34px', textAlign: 'right', fontSize: '13px' }}
                      />
                    </td>
                    <td style={{ padding: '6px 8px', textAlign: 'center' }}>
                      {formData.lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLine(idx)}
                          style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '16px' }}
                        >
                          ✕
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Banner */}
          <div style={{ background: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: '8px', padding: '12px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div style={{ fontSize: '13px', color: '#0f766e' }}>
              Line Items: <strong>{formData.lines.length}</strong> &nbsp;|&nbsp; Subtotal: <strong>{formatINR(subtotal)}</strong>
            </div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f766e' }}>
              Total: {formatINR(total)}
            </div>
          </div>

          {/* Multi-Quote Section if total > ₹50,000 */}
          {requiresQuotes && (
            <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '14px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#92400e' }}>
                  Competitive Quotes (Order &gt; ₹50,000 policy requires comparative quotes or sole source)
                </span>
                <button type="button" className="pv2-btn-secondary" onClick={addQuote} style={{ height: '28px', fontSize: '11px' }}>
                  + Add Quote
                </button>
              </div>

              {formData.quotes.map((q, qIdx) => (
                <div key={qIdx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '8px', alignItems: 'center', marginBottom: '6px' }}>
                  <input
                    type="text"
                    className="pv2-input"
                    placeholder="Vendor Name"
                    value={q.supplierName}
                    onChange={(e) => {
                      const updated = [...formData.quotes];
                      updated[qIdx].supplierName = e.target.value;
                      setFormData({ ...formData, quotes: updated });
                    }}
                    style={{ height: '30px', fontSize: '12px' }}
                  />
                  <input
                    type="number"
                    className="pv2-input"
                    placeholder="Quoted ₹"
                    value={q.quotedAmount}
                    onChange={(e) => {
                      const updated = [...formData.quotes];
                      updated[qIdx].quotedAmount = e.target.value;
                      setFormData({ ...formData, quotes: updated });
                    }}
                    style={{ height: '30px', fontSize: '12px', textAlign: 'right' }}
                  />
                  <input
                    type="text"
                    className="pv2-input"
                    placeholder="Ref / Quotation #"
                    value={q.quoteReference}
                    onChange={(e) => {
                      const updated = [...formData.quotes];
                      updated[qIdx].quoteReference = e.target.value;
                      setFormData({ ...formData, quotes: updated });
                    }}
                    style={{ height: '30px', fontSize: '12px' }}
                  />
                  <button
                    type="button"
                    onClick={() => removeQuote(qIdx)}
                    style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
                  >
                    ✕
                  </button>
                </div>
              ))}

              <div style={{ marginTop: '8px' }}>
                <label className="pv2-label" style={{ fontSize: '11px', color: '#92400e' }}>
                  Sole Source Justification (if quotes cannot be obtained):
                </label>
                <input
                  type="text"
                  className="pv2-input"
                  placeholder="e.g. OEM proprietary equipment / approved standard vendor"
                  value={formData.soleSourceJustification}
                  onChange={(e) => setFormData({ ...formData, soleSourceJustification: e.target.value })}
                  style={{ height: '30px', fontSize: '12px' }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Drawer Actions Footer */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '16px 24px', borderTop: '1px solid #e2e8f0', background: '#ffffff' }}>
          <button type="button" className="pv2-btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button
            type="button"
            className="pv2-btn-secondary"
            onClick={() => handleSubmit(false)}
            disabled={submitting}
          >
            Save as Draft
          </button>
          <button
            type="button"
            className="pv2-btn-primary"
            onClick={() => handleSubmit(true)}
            disabled={submitting}
          >
            {submitting ? 'Submitting...' : 'Submit for Approval'}
          </button>
        </div>
      </div>
    </div>
  );
}
