import React from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Displays live actionable alerts & exceptions (maintenance due, warranty expiry,
 * contract renewals, and damaged/lost assets) with one-click drill-down.
 */
const ActionCentreCard = ({
    summary = {},
    maintenanceCounts = { scheduled: 0, inProgress: 0, total: 0 }
}) => {
    const navigate = useNavigate();

    const maintenanceDueCount = Math.max(
        Number(maintenanceCounts?.scheduled || 0) + Number(maintenanceCounts?.inProgress || 0),
        Number(summary?.underRepair || 0)
    );
    const warrantyExpiringCount = Number(summary?.warrantyExpiring || 0);
    const contractRenewalsCount = Number(summary?.upcomingRenewals || 0);
    const damagedLostCount = Number(summary?.damaged || 0) + Number(summary?.lost || 0);

    const totalAlerts =
        maintenanceDueCount + warrantyExpiringCount + contractRenewalsCount + damagedLostCount;

    const items = [
        {
            key: 'maintenance',
            title: 'Maintenance due / in repair',
            subtitle: maintenanceDueCount === 1
                ? '1 asset needs service or is in repair'
                : `${maintenanceDueCount.toLocaleString('en-IN')} assets need service or are in repair`,
            count: maintenanceDueCount,
            icon: 'bi-wrench-adjustable',
            iconBg: '#fef3c7',
            iconColor: '#b45309',
            route: '/maintenance'
        },
        {
            key: 'warranty',
            title: 'Warranty expiring (30 days)',
            subtitle: warrantyExpiringCount === 1
                ? '1 asset warranty expiring within 30 days'
                : `${warrantyExpiringCount.toLocaleString('en-IN')} records expiring within 30 days`,
            count: warrantyExpiringCount,
            icon: 'bi-shield-exclamation',
            iconBg: '#fee2e2',
            iconColor: '#b91c1c',
            route: '/assets'
        },
        {
            key: 'contracts',
            title: 'Contract renewals due',
            subtitle: contractRenewalsCount === 1
                ? '1 contract renewing within 30 days'
                : `${contractRenewalsCount.toLocaleString('en-IN')} contracts expiring within 30 days`,
            count: contractRenewalsCount,
            icon: 'bi-file-earmark-text',
            iconBg: '#e0f2fe',
            iconColor: '#0369a1',
            route: '/contracts'
        },
        {
            key: 'exceptions',
            title: 'Damaged / lost assets',
            subtitle: damagedLostCount === 1
                ? '1 asset flagged as damaged or lost'
                : `${damagedLostCount.toLocaleString('en-IN')} assets flagged as damaged or lost`,
            count: damagedLostCount,
            icon: 'bi-exclamation-triangle',
            iconBg: '#f1f5f9',
            iconColor: '#475569',
            route: '/assets'
        }
    ];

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
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{
                        fontWeight: 700,
                        color: '#0f172a',
                        fontSize: '0.88rem',
                        whiteSpace: 'nowrap'
                    }}>
                        Action centre
                    </span>
                    <span style={{
                        fontSize: '0.74rem',
                        fontWeight: 600,
                        color: totalAlerts > 0 ? '#b45309' : '#0f766e',
                        background: totalAlerts > 0 ? '#fef3c7' : '#ccfbf1',
                        padding: '2px 8px',
                        borderRadius: '999px'
                    }}>
                        {totalAlerts > 0 ? `${totalAlerts.toLocaleString('en-IN')} items` : 'All clear'}
                    </span>
                </div>

                <button
                    type="button"
                    onClick={() => navigate('/maintenance')}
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
                    Drill down <span aria-hidden="true">→</span>
                </button>
            </div>

            {/* Actionable Rows */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                {items.map(item => (
                    <button
                        key={item.key}
                        type="button"
                        onClick={() => navigate(item.route)}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px',
                            width: '100%',
                            padding: '9px 10px',
                            borderRadius: '8px',
                            border: '1px solid #f1f5f9',
                            background: '#fafbfc',
                            cursor: 'pointer',
                            textAlign: 'left',
                            transition: 'background 0.15s ease, border-color 0.15s ease'
                        }}
                        onMouseEnter={e => {
                            e.currentTarget.style.background = '#f1f5f9';
                            e.currentTarget.style.borderColor = '#e2e8f0';
                        }}
                        onMouseLeave={e => {
                            e.currentTarget.style.background = '#fafbfc';
                            e.currentTarget.style.borderColor = '#f1f5f9';
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                            <div style={{
                                width: '32px',
                                height: '32px',
                                borderRadius: '8px',
                                background: item.iconBg,
                                color: item.iconColor,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: '0.88rem',
                                flexShrink: 0
                            }}>
                                <i className={`bi ${item.icon}`} />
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
                                    {item.title}
                                </div>
                                <div style={{
                                    fontSize: '0.72rem',
                                    color: '#64748b',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis'
                                }}>
                                    {item.subtitle}
                                </div>
                            </div>
                        </div>

                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            flexShrink: 0
                        }}>
                            <span style={{
                                fontSize: '0.9rem',
                                fontWeight: 700,
                                color: '#0f172a',
                                fontVariantNumeric: 'tabular-nums'
                            }}>
                                {item.count.toLocaleString('en-IN')}
                            </span>
                            <i className="bi bi-chevron-right" style={{ fontSize: '0.72rem', color: '#94a3b8' }} />
                        </div>
                    </button>
                ))}
            </div>
        </div>
    );
};

export default ActionCentreCard;
