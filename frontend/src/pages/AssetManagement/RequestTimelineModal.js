import React, { useState, useEffect } from 'react';
import api from '../../api';
import './RequestTimelineModal.css';

const RequestTimelineModal = ({ requestId, isOpen, onClose }) => {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!isOpen || !requestId) return;

    setLoading(true);
    api.get(`/assets/requests/${requestId}`)
      .then(res => {
        setData(res.data);
      })
      .catch(err => {
        console.error('Failed to fetch request details:', err);
      })
      .finally(() => setLoading(false));
  }, [isOpen, requestId]);

  if (!isOpen) return null;

  const req = data?.request;
  const timeline = data?.auditTimeline || [];

  const getStatusColor = (status) => {
    switch (status) {
      case 'PENDING_MANAGER_APPROVAL':
        return { bg: '#FEF3C7', color: '#B45309', border: '#FDE68A' };
      case 'PENDING_IT_ADMIN_REVIEW':
        return { bg: '#E0E7FF', color: '#3730A3', border: '#C7D2FE' };
      case 'APPROVED':
        return { bg: '#D1FAE5', color: '#065F46', border: '#A7F3D0' };
      case 'ASSET_RESERVED':
        return { bg: '#EDE9FE', color: '#5B21B6', border: '#DDD6FE' };
      case 'ALLOCATED':
      case 'CLOSED':
        return { bg: '#ECFDF5', color: '#047857', border: '#6EE7B7' };
      case 'REJECTED':
        return { bg: '#FEE2E2', color: '#B91C1C', border: '#FCA5A5' };
      case 'CANCELLED':
        return { bg: '#F1F5F9', color: '#475569', border: '#CBD5E1' };
      default:
        return { bg: '#F8FAFC', color: '#64748B', border: '#E2E8F0' };
    }
  };

  const formatTimestamp = (dateStr) => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const hh = String(d.getHours()).padStart(2, '0');
      const min = String(d.getMinutes()).padStart(2, '0');
      return `${dd}-${mm}-${d.getFullYear()} ${hh}:${min}`;
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="rtm-overlay" onClick={onClose}>
      <div className="rtm-modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="rtm-header">
          <div className="rtm-header-title">
            <i className="bi bi-clock-history text-primary" />
            <span>Request {req?.requestNumber || `#${requestId}`}</span>
            {req?.status && (
              <span
                className="rtm-status-pill"
                style={{
                  background: getStatusColor(req.status).bg,
                  color: getStatusColor(req.status).color,
                  border: `1px solid ${getStatusColor(req.status).border}`,
                }}
              >
                {req.status.replace(/_/g, ' ')}
              </span>
            )}
          </div>
          <button className="ard-close-btn" onClick={onClose}>
            <i className="bi bi-x-lg" />
          </button>
        </div>

        {/* Body */}
        <div className="rtm-body">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: '#64748B' }}>
              <div className="spinner-border text-primary spinner-border-sm me-2" role="status" />
              Loading workflow details...
            </div>
          ) : req ? (
            <>
              {/* Snapshot Summary */}
              <div className="rtm-summary-box">
                <div className="rtm-summary-item">
                  <span className="rtm-summary-label">Requester</span>
                  <span className="rtm-summary-val">{req.employeeName} ({req.employeeId})</span>
                </div>
                <div className="rtm-summary-item">
                  <span className="rtm-summary-label">Category & Type</span>
                  <span className="rtm-summary-val">{req.category} • {req.requestType?.replace(/_/g, ' ')}</span>
                </div>
                <div className="rtm-summary-item">
                  <span className="rtm-summary-label">Reporting Manager</span>
                  <span className="rtm-summary-val">{req.reportingManagerName || req.reportingManagerId || '-'}</span>
                </div>
                <div className="rtm-summary-item">
                  <span className="rtm-summary-label">Priority / Target Date</span>
                  <span className="rtm-summary-val">{req.priority} • {req.requiredByDate || 'Standard SLA'}</span>
                </div>
              </div>

              {/* Reserved Asset Card if present */}
              {data.reservedAsset && (
                <div style={{ background: '#F5F3FF', border: '1px solid #DDD6FE', borderRadius: '8px', padding: '12px 16px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#5B21B6', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <i className="bi bi-shield-check" /> Reserved Stock Equipment
                  </div>
                  <div style={{ fontSize: '13px', color: '#4C1D95', marginTop: '4px' }}>
                    Asset Tag: <strong>{data.reservedAsset.assetTag || data.reservedAsset.assetId}</strong> ({data.reservedAsset.categoryName})
                  </div>
                </div>
              )}

              {/* Allocated Asset Card if present */}
              {data.allocatedAsset && (
                <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '8px', padding: '12px 16px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#047857', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <i className="bi bi-check-circle-fill" /> Allocated Equipment Handover
                  </div>
                  <div style={{ fontSize: '13px', color: '#065F46', marginTop: '4px' }}>
                    Asset Tag: <strong>{data.allocatedAsset.assetTag || data.allocatedAsset.assetId}</strong> ({data.allocatedAsset.categoryName}) • Allocation ID: <strong>{req.allocationId}</strong>
                  </div>
                </div>
              )}

              {/* Business Justification */}
              {req.businessJustification && (
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                    Business Justification & Need:
                  </div>
                  <div style={{ fontSize: '13px', color: '#0F172A', background: '#F8FAFC', padding: '10px 14px', borderRadius: '8px', border: '1px solid #E2E8F0' }}>
                    {req.businessJustification}
                  </div>
                </div>
              )}

              {/* Audit Timeline */}
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
                  Approval & Fulfillment Audit Trail
                </div>
                <div className="rtm-timeline">
                  {timeline.length > 0 ? (
                    timeline.map((step, idx) => {
                      const isReject = step.toStatus === 'REJECTED';
                      const isCancel = step.toStatus === 'CANCELLED';
                      return (
                        <div key={idx} className="rtm-step">
                          <div className={`rtm-step-dot ${isReject ? 'rejected' : isCancel ? 'cancelled' : ''}`} />
                          <div className="rtm-step-content">
                            <div className="rtm-step-header">
                              <span className="rtm-step-action">{step.action.replace(/_/g, ' ')}</span>
                              <span className="rtm-step-time">{formatTimestamp(step.createdAt)}</span>
                            </div>
                            <div className="rtm-step-actor">
                              <i className="bi bi-person-circle" />
                              <span>{step.actorName || step.actorId} ({step.actorRole || 'Actor'})</span>
                            </div>
                            {step.comments && (
                              <div className={`rtm-step-comments ${isReject ? 'rejected' : ''}`}>
                                {step.comments}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ fontSize: '13px', color: '#64748B' }}>No historical events recorded yet.</div>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px', color: '#EF4444' }}>
              Request not found.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="rtm-footer">
          <button className="rtm-btn-close" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
};

export default RequestTimelineModal;
