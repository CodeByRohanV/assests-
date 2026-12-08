import React, { useState, useEffect } from 'react';
import api from '../../../api';
import { formatINR, formatDateIN, useProcurementPermissions } from '../../../utils/procurementV2';

export default function PurchaseDetailDrawer({ purchaseId, onClose, onRefresh }) {
  const { hasPermission, employeeId } = useProcurementPermissions();
  const [purchase, setPurchase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);

  useEffect(() => {
    if (purchaseId) {
      loadDetail();
    }
  }, [purchaseId]);

  const loadDetail = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await api.get(`/procurement-v2/purchases/${purchaseId}`);
      setPurchase(res.data);
    } catch (err) {
      console.error('Failed to load purchase details:', err);
      setError(err.response?.data?.message || 'Failed to load purchase details');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    try {
      setActionLoading(true);
      await api.post(`/procurement-v2/purchases/${purchaseId}/submit`);
      await loadDetail();
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit purchase order');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = async () => {
    try {
      setActionLoading(true);
      await api.post(`/procurement-v2/purchases/${purchaseId}/approve`, {
        comments: commentText || 'Approved via web portal'
      });
      await loadDetail();
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to approve purchase order');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!commentText.trim()) {
      alert('Please provide a reason for rejection');
      return;
    }
    try {
      setActionLoading(true);
      await api.post(`/procurement-v2/purchases/${purchaseId}/reject`, {
        reason: commentText
      });
      setShowRejectModal(false);
      await loadDetail();
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reject purchase order');
    } finally {
      setActionLoading(false);
    }
  };

  const handleIssue = async () => {
    try {
      setActionLoading(true);
      await api.post(`/procurement-v2/purchases/${purchaseId}/issue`);
      await loadDetail();
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to issue purchase order');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReceiveGoods = async () => {
    try {
      setActionLoading(true);
      const lines = (purchase?.lines || [])
        .map((l) => ({
          purchaseLineId: l.id,
          receivedQty: Math.max(0, (l.quantity || 0) - (l.receivedQuantity || 0)),
          acceptedQty: Math.max(0, (l.quantity || 0) - (l.receivedQuantity || 0)),
          rejectedQty: 0
        }))
        .filter((l) => l.receivedQty > 0);

      if (lines.length === 0) {
        alert('All items on this purchase order have already been received.');
        return;
      }

      await api.post('/procurement-v2/receiving/receipts', {
        purchaseId: purchase.id,
        receivedDate: new Date().toISOString().slice(0, 10),
        deliveryChallanNumber: `DC-${purchase.poNumber || purchase.id}`,
        notes: 'Received via Purchase Detail Drawer',
        lines
      });
      await loadDetail();
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to record goods receipt');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCapitalise = async () => {
    try {
      setActionLoading(true);
      const res = await api.post('/procurement-v2/receiving/capitalise', {
        purchaseId: purchase.id,
        putToUseDate: new Date().toISOString().slice(0, 10)
      });
      const count = res.data?.createdAssetIds?.length ?? res.data?.capitalisedCount ?? 0;
      alert(`Successfully capitalised ${count} asset(s) into the Asset Register.`);
      await loadDetail();
      if (onRefresh) onRefresh();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to capitalise assets');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    const s = (status || '').toUpperCase();
    if (s === 'RECEIVED' || s === 'APPROVED') return 'pv2-pill green';
    if (s === 'IN_PROGRESS' || s === 'ORDERED' || s === 'PARTIALLY_RECEIVED') return 'pv2-pill amber';
    if (s === 'PENDING_APPROVAL') return 'pv2-pill indigo';
    if (s === 'CAPITALISED') return 'pv2-pill teal';
    if (s === 'REJECTED') return 'pv2-pill red';
    return 'pv2-pill slate';
  };

  const deduplicatedAuditTrail = React.useMemo(() => {
    const list = purchase?.auditTrail || [];
    const seen = new Set();
    return list.filter((a) => {
      const key = `${a.actionType || ''}|${a.actorId || ''}|${a.notes || ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [purchase?.auditTrail]);

  if (!purchaseId) return null;

  return (
    <div className="pv2-drawer-backdrop" onClick={onClose}>
      <div className="pv2-drawer wide" onClick={(e) => e.stopPropagation()}>
        {/* Drawer Header */}
        <div className="pv2-drawer-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 className="pv2-drawer-title" style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>{purchase?.poNumber || 'Purchase Order'}</h2>
              {purchase?.status && (
                <span className={getStatusBadgeClass(purchase.status)}>
                  <span className="pv2-pill-dot" />
                  {purchase.status.replace(/_/g, ' ')}
                </span>
              )}
            </div>
            <p className="pv2-drawer-subtitle" style={{ fontSize: '13px', color: '#64748b', margin: '4px 0 0 0' }}>
              Requested {purchase?.requestDate ? formatDateIN(purchase.requestDate) : ''} · {purchase?.requesterName || purchase?.requesterId}
            </p>
          </div>
          <button className="pv2-btn-close" onClick={onClose} aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Action Toolbar */}
        <div style={{ padding: '12px 24px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {purchase?.status === 'DRAFT' && hasPermission('purchase:create') && (
              <button className="pv2-btn-primary" onClick={handleSubmit} disabled={actionLoading}>
                Submit for Approval
              </button>
            )}
            {purchase?.status === 'PENDING_APPROVAL' && hasPermission('purchase:approve') && (
              <>
                <button className="pv2-btn-primary" onClick={handleApprove} disabled={actionLoading}>
                  ✓ Approve
                </button>
                <button className="pv2-btn-danger" onClick={() => setShowRejectModal(true)} disabled={actionLoading}>
                  ✕ Reject
                </button>
              </>
            )}
            {purchase?.status === 'APPROVED' && hasPermission('purchase:issue') && (
              <button className="pv2-btn-primary" onClick={handleIssue} disabled={actionLoading}>
                Issue PO to Supplier
              </button>
            )}
            {(purchase?.status === 'ORDERED' || purchase?.status === 'PARTIALLY_RECEIVED') && hasPermission('purchase:receive') && (
              <button className="pv2-btn-primary" onClick={handleReceiveGoods} disabled={actionLoading}>
                Receive Goods (GRN)
              </button>
            )}
            {(purchase?.status === 'RECEIVED' || purchase?.status === 'PARTIALLY_RECEIVED') && (hasPermission('purchase:receive') || hasPermission('purchase:create')) && (
              <button className="pv2-btn-primary" onClick={handleCapitalise} disabled={actionLoading}>
                Capitalise Assets
              </button>
            )}
          </div>
        </div>

        {/* Drawer Body */}
        <div className="pv2-drawer-body">
          {loading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>Loading purchase order...</div>
          ) : error ? (
            <div style={{ padding: '24px', color: '#ef4444' }}>{error}</div>
          ) : (
            <>
              {/* Summary Overview Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600 }}>Supplier</div>
                  <div style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginTop: '4px' }}>{purchase.supplierName || 'N/A'}</div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>GSTIN: {purchase.supplierGstin || 'Not registered'}</div>
                  {purchase.supplierState && <div style={{ fontSize: '12px', color: '#64748b' }}>State: {purchase.supplierState}</div>}
                </div>

                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#64748b', fontWeight: 600 }}>Entity & Cost Centre</div>
                  <div style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginTop: '4px' }}>{purchase.legalEntityName || 'Orion Technologies'}</div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{purchase.costCentreName || 'IT'} ({purchase.costCentreCode || 'CC-IT'})</div>
                  {purchase.deliveryLocation && <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>Loc: {purchase.deliveryLocation}</div>}
                </div>

                <div style={{ background: '#f0fdfa', padding: '14px', borderRadius: '8px', border: '1px solid #99f6e4' }}>
                  <div style={{ fontSize: '11px', textTransform: 'uppercase', color: '#0d9488', fontWeight: 600 }}>Total Order Value</div>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f766e', marginTop: '4px' }}>{formatINR(purchase.totalAmount)}</div>
                  {Number(purchase.taxAmount) > 0 && (
                    <div style={{ fontSize: '12px', color: '#0f766e', marginTop: '2px' }}>
                      Subtotal: {formatINR(purchase.subtotalAmount)} + Tax: {formatINR(purchase.taxAmount)}
                    </div>
                  )}
                </div>
              </div>

              {/* Purpose & Justification */}
              {purchase.purpose && (
                <div style={{ marginBottom: '20px', padding: '12px 16px', background: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>Purpose / Notes</div>
                  <div style={{ fontSize: '13px', color: '#0f172a', marginTop: '4px' }}>{purchase.purpose}</div>
                  {purchase.justification && (
                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: '6px', fontStyle: 'italic' }}>
                      Justification: {purchase.justification}
                    </div>
                  )}
                </div>
              )}

              {/* Line Items Table */}
              <div style={{ marginBottom: '24px' }}>
                <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginBottom: '10px' }}>
                  Order Lines ({purchase.lines?.length || 0})
                </h3>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#64748b', textAlign: 'left' }}>
                        <th style={{ padding: '10px 12px' }}>#</th>
                        <th style={{ padding: '10px 12px' }}>Item & Specifications</th>
                        <th style={{ padding: '10px 12px', textAlign: 'center' }}>Qty</th>
                        <th style={{ padding: '10px 12px', textAlign: 'right' }}>Unit Price</th>
                        <th style={{ padding: '10px 12px', textAlign: 'right' }}>Total</th>
                        <th style={{ padding: '10px 12px', textAlign: 'center' }}>Progress</th>
                      </tr>
                    </thead>
                    <tbody>
                      {purchase.lines?.map((line) => (
                        <tr key={line.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '10px 12px', color: '#64748b' }}>{line.lineNo}</td>
                          <td style={{ padding: '10px 12px' }}>
                            <div style={{ fontWeight: 600, color: '#0f172a' }}>{line.itemName}</div>
                            {line.specification && <div style={{ fontSize: '11px', color: '#64748b' }}>{line.specification}</div>}
                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>Category: {line.categoryName}</div>
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 600 }}>{line.quantity}</td>
                          <td style={{ padding: '10px 12px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                            {formatINR(line.unitPrice)}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                            {formatINR(line.lineTotal)}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                            <div style={{ fontSize: '11px', color: '#475569' }}>
                              Rec: {line.quantityReceived}/{line.quantity}
                            </div>
                            {!line.isConsumable && (
                              <div style={{ fontSize: '11px', color: '#0d9488' }}>
                                Cap: {line.quantityCapitalised}/{line.quantityReceived}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Quotes Section */}
              {purchase.quotes && purchase.quotes.length > 0 && (
                <div style={{ marginBottom: '24px' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 600, color: '#0f172a', marginBottom: '10px' }}>
                    Competitive Quotes ({purchase.quotes.length})
                  </h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '12px' }}>
                    {purchase.quotes.map((q) => (
                      <div
                        key={q.id}
                        style={{
                          padding: '12px',
                          borderRadius: '6px',
                          border: q.isSelected ? '2px solid #0d9488' : '1px solid #e2e8f0',
                          background: q.isSelected ? '#f0fdfa' : '#ffffff'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 600, fontSize: '13px', color: '#0f172a' }}>{q.supplierName}</span>
                          {q.isSelected && (
                            <span style={{ fontSize: '11px', background: '#0d9488', color: '#fff', padding: '2px 6px', borderRadius: '4px' }}>
                              Selected
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', marginTop: '6px' }}>
                          {formatINR(q.quotedAmount)}
                        </div>
                        {q.quoteReference && <div style={{ fontSize: '11px', color: '#64748b' }}>Ref: {q.quoteReference}</div>}
                        {q.notes && <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>{q.notes}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Approval History / Status */}
              {purchase.approvalRequest && (
                <div style={{ marginBottom: '24px' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginBottom: '10px' }}>
                    Approval Status: {purchase.approvalRequest.status}
                  </h3>
                  <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '13px', color: '#475569' }}>
                      Request #{purchase.approvalRequest.id} · Submitted {purchase.approvalRequest.submittedAt ? formatDateIN(purchase.approvalRequest.submittedAt) : ''}
                    </div>
                  </div>
                </div>
              )}

              {/* Audit Trail */}
              {deduplicatedAuditTrail.length > 0 && (
                <div>
                  <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginBottom: '10px' }}>
                    Audit History
                  </h3>
                  <div style={{ fontSize: '13px', color: '#475569' }}>
                    {deduplicatedAuditTrail.map((a) => (
                      <div key={a.id} style={{ padding: '8px 0', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                        <div>
                          <strong style={{ color: '#0f172a', fontWeight: 600 }}>{a.actionType}</strong> by {a.actorId}
                          {a.notes && <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{a.notes}</div>}
                        </div>
                        <div style={{ fontSize: '12px', color: '#94a3b8', whiteSpace: 'nowrap' }}>{a.createdAt ? formatDateIN(a.createdAt) : ''}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Reject Reason Modal */}
      {showRejectModal && (
        <div className="pv2-modal-backdrop" onClick={() => setShowRejectModal(false)}>
          <div className="pv2-modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '440px' }}>
            <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', fontWeight: 600 }}>Reject Purchase Order</h3>
            <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 12px 0' }}>
              Please provide a reason for rejecting this purchase order. This will be recorded in the audit trail.
            </p>
            <textarea
              className="pv2-input"
              rows="3"
              placeholder="Rejection reason..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              style={{ width: '100%', marginBottom: '16px' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button className="pv2-btn-secondary" onClick={() => setShowRejectModal(false)}>
                Cancel
              </button>
              <button className="pv2-btn-danger" onClick={handleReject} disabled={actionLoading}>
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
