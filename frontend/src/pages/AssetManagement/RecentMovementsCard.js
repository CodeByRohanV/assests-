import React from 'react';
import { useNavigate } from 'react-router-dom';

const getMovementVisual = (actionType) => {
    const a = String(actionType || '').toUpperCase();
    if (a.includes('ALLOCAT') || a.includes('ASSIGN') || a.includes('ISSUE')) {
        return { icon: 'bi-person-check', bg: '#ccfbf1', color: '#0f766e', verb: 'allocated' };
    }
    if (a.includes('RETURN')) {
        return { icon: 'bi-arrow-return-left', bg: '#fef3c7', color: '#b45309', verb: 'returned' };
    }
    if (a.includes('CREATE') || a.includes('ADD')) {
        return { icon: 'bi-plus-circle', bg: '#e0f2fe', color: '#0369a1', verb: 'created' };
    }
    if (a.includes('MAINTENANCE') || a.includes('REPAIR')) {
        return { icon: 'bi-tools', bg: '#ffedd5', color: '#c2410c', verb: 'sent to maintenance' };
    }
    if (a.includes('DELETE') || a.includes('REMOVE') || a.includes('DISPOS')) {
        return { icon: 'bi-trash3', bg: '#fee2e2', color: '#b91c1c', verb: 'retired / removed' };
    }
    return { icon: 'bi-arrow-left-right', bg: '#f1f5f9', color: '#475569', verb: 'updated' };
};

const formatRelativeTime = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '';
    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHrs = Math.floor(diffMins / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    const diffDays = Math.floor(diffHrs / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    return `${dd}-${mm}-${date.getFullYear()}`;
};

/**
 * Displays the latest asset audit log movements (allocations, returns, creations, status updates).
 */
const RecentMovementsCard = ({ activities = [] }) => {
    const navigate = useNavigate();
    const visibleItems = Array.isArray(activities) ? activities.slice(0, 5) : [];

    return (
        <div style={{
            background: '#ffffff',
            borderRadius: '8px',
            border: '1px solid #e2e8f0',
            padding: '16px 20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.02)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            height: '100%',
            boxSizing: 'border-box'
        }}>
            {/* Header */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                marginBottom: '12px'
            }}>
                <span style={{
                    fontWeight: 700,
                    color: '#0f172a',
                    fontSize: '0.88rem',
                    whiteSpace: 'nowrap'
                }}>
                    Recent asset movements & audit trail
                </span>

                <button
                    type="button"
                    onClick={() => navigate('/assets')}
                    style={{
                        border: 'none',
                        background: 'transparent',
                        color: '#1d6774',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: '2px 4px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                    }}
                >
                    View register <span aria-hidden="true">→</span>
                </button>
            </div>

            {/* Movements List */}
            {visibleItems.length === 0 ? (
                <div style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '180px',
                    color: '#64748b',
                    fontSize: '0.82rem'
                }}>
                    No recent asset movements recorded yet.
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                    {visibleItems.map((item, idx) => {
                        const visual = getMovementVisual(item.actionType);
                        const assetLabel = item.assetTag || (item.assetId ? `Asset #${item.assetId}` : 'Asset');
                        const actor = item.userId ? `By ${item.userId}` : 'System';
                        const detail = item.newValue && item.newValue.length <= 45
                            ? `${actor} · ${item.newValue}`
                            : actor;

                        return (
                            <div
                                key={item.id || `${assetLabel}-${idx}`}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '12px',
                                    padding: '9px 10px',
                                    borderRadius: '8px',
                                    border: '1px solid #f1f5f9',
                                    background: '#fafbfc'
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                                    <div style={{
                                        width: '32px',
                                        height: '32px',
                                        borderRadius: '8px',
                                        background: visual.bg,
                                        color: visual.color,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '0.88rem',
                                        flexShrink: 0
                                    }}>
                                        <i className={`bi ${visual.icon}`} />
                                    </div>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{
                                            fontSize: '0.81rem',
                                            fontWeight: 600,
                                            color: '#0f172a',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis'
                                        }}>
                                            {assetLabel} {visual.verb}
                                        </div>
                                        <div style={{
                                            fontSize: '0.72rem',
                                            color: '#64748b',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis'
                                        }} title={detail}>
                                            {detail}
                                        </div>
                                    </div>
                                </div>

                                <span style={{
                                    fontSize: '0.74rem',
                                    color: '#94a3b8',
                                    fontWeight: 500,
                                    whiteSpace: 'nowrap',
                                    flexShrink: 0
                                }}>
                                    {formatRelativeTime(item.timestamp)}
                                </span>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default RecentMovementsCard;
