import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api';

const ChevronRightSvg = ({ size = 16, color = '#8AA0A4' }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
    >
        <polyline points="9 18 15 12 9 6" />
    </svg>
);

const ROW_DEFINITIONS = [
    {
        key: 'warrantyExpired',
        label: 'Warranty expired',
        subtext: 'Nothing overdue',
        route: '/assets?warranty=expired',
    },
    {
        key: 'warranty0to30',
        label: 'Warranty expiring in 30 days',
        subtext: 'Renew or plan replacement',
        route: '/assets?warranty=0-30',
    },
    {
        key: 'noWarrantyDate',
        label: 'No warranty date',
        subtext: 'Add dates to track coverage',
        route: '/assets?warranty=none',
    },
    {
        key: 'inRepair',
        label: 'In repair',
        subtext: 'Nothing in the workshop',
        route: '/assets?status=in_repair',
    },
    {
        key: 'availableUnassigned',
        label: 'Available, not assigned',
        subtext: 'Ready to allocate',
        route: '/assets?status=available',
    },
];

const SEGMENT_DEFINITIONS = [
    { key: 'warranty0to30', label: 'Warranty expiring in 30 days', color: '#8FCBE0' },
    { key: 'noWarrantyDate', label: 'No warranty date', color: '#14606A' },
    { key: 'availableUnassigned', label: 'Available, not assigned', color: '#3BA3B0' },
];

const NeedsAttentionPanel = () => {
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const fetchNeedsAttention = useCallback(async () => {
        setLoading(true);
        setError(false);
        try {
            const token = localStorage.getItem('token');
            const headers = token ? { Authorization: `Bearer ${token}` } : {};
            const res = await api.get('/dashboard/needs-attention', { headers });
            setData(res.data || {});
        } catch (err) {
            console.error('Failed to fetch needs-attention counts:', err);
            setError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchNeedsAttention();
    }, [fetchNeedsAttention]);

    const totalActionCount = ROW_DEFINITIONS.reduce(
        (sum, row) => sum + Number(data?.[row.key] || 0),
        0
    );

    const visibleSegments = SEGMENT_DEFINITIONS.map((seg) => ({
        ...seg,
        count: Number(data?.[seg.key] || 0),
    })).filter((seg) => seg.count > 0);

    return (
        <div className="na-card">
            <style>{`
                .na-card {
                    background: #ffffff;
                    border: 1px solid #DCE8E8;
                    border-radius: 8px;
                    padding: 16px 20px;
                    height: 100%;
                    box-sizing: border-box;
                    display: flex;
                    flex-direction: column;
                    min-width: 0;
                }
                .na-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 10px;
                    flex-wrap: wrap;
                }
                .na-title {
                    margin: 0;
                    font-size: 0.88rem;
                    font-weight: 700;
                    color: #10292D;
                    line-height: 1.25;
                }
                .na-summary-pill {
                    padding: 4px 10px;
                    border-radius: 999px;
                    font-size: 11.5px;
                    font-weight: 600;
                    background: #DFF0EF;
                    color: #14606A;
                    line-height: 1.2;
                    white-space: nowrap;
                }
                .na-severity-bar {
                    margin: 12px 0 10px;
                    height: 6px;
                    border-radius: 999px;
                    overflow: hidden;
                    display: flex;
                    gap: 4px;
                    background: transparent;
                    flex-shrink: 0;
                }
                .na-rows {
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                }
                .na-row {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 12px;
                    width: 100%;
                    padding: 8px 10px;
                    border-radius: 8px;
                    border: none;
                    background: transparent;
                    cursor: pointer;
                    text-align: left;
                    transition: background-color 0.15s ease;
                    box-sizing: border-box;
                }
                .na-row:hover {
                    background: #F3F8F8;
                }
                .na-row:focus-visible,
                .na-retry-btn:focus-visible {
                    outline: 2px solid #14606A;
                    outline-offset: 2px;
                }
                .na-row-left {
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                    min-width: 0;
                    flex: 1;
                }
                .na-row-title {
                    font-size: 13px;
                    font-weight: 600;
                    color: #10292D;
                    line-height: 1.3;
                }
                .na-row-subtext {
                    font-size: 11.5px;
                    color: #5E767A;
                    line-height: 1.3;
                }
                .na-row-right {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    flex-shrink: 0;
                }
                .na-pill-active {
                    background: #DFF0EF;
                    color: #14606A;
                    font-size: 12px;
                    font-weight: 600;
                    min-width: 28px;
                    padding: 3px 9px;
                    border-radius: 999px;
                    text-align: center;
                    line-height: 1.2;
                    box-sizing: border-box;
                    font-variant-numeric: tabular-nums;
                }
                .na-pill-clear {
                    background: #EEF3F3;
                    color: #6B8185;
                    font-size: 11px;
                    font-weight: 600;
                    padding: 3px 9px;
                    border-radius: 999px;
                    text-align: center;
                    line-height: 1.2;
                    white-space: nowrap;
                }
                .na-error-box {
                    margin-top: 12px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    padding: 10px 12px;
                    border-radius: 8px;
                    background: #F3F8F8;
                    border: 1px solid #DCE8E8;
                    color: #10292D;
                    font-size: 12.5px;
                }
                .na-retry-btn {
                    padding: 5px 12px;
                    border-radius: 8px;
                    border: 1px solid #14606A;
                    background: transparent;
                    color: #14606A;
                    font-weight: 600;
                    font-size: 12px;
                    cursor: pointer;
                    flex-shrink: 0;
                }
                .na-retry-btn:hover {
                    background: #DFF0EF;
                }
                @media (max-width: 640px) {
                    .na-card {
                        padding: 14px 16px;
                    }
                }
            `}</style>

            <div className="na-header">
                <h2 className="na-title">Needs attention</h2>
                {!loading && !error && (
                    <span className="na-summary-pill">
                        {totalActionCount.toLocaleString('en-IN')}{' '}
                        {totalActionCount === 1 ? 'item' : 'items'} to action
                    </span>
                )}
            </div>

            {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '18px' }}>
                    <div className="ealm-shimmer" style={{ height: '8px', borderRadius: '999px', width: '100%', marginBottom: '6px' }} />
                    {[...Array(5)].map((_, idx) => (
                        <div
                            key={idx}
                            className="ealm-shimmer"
                            style={{ height: '56px', borderRadius: '8px', width: '100%' }}
                        />
                    ))}
                </div>
            ) : error ? (
                <div className="na-error-box">
                    <span>Unable to load needs-attention summary.</span>
                    <button type="button" className="na-retry-btn" onClick={fetchNeedsAttention}>
                        Retry
                    </button>
                </div>
            ) : (
                <>
                    {visibleSegments.length > 0 && (
                        <div className="na-severity-bar" role="presentation">
                            {visibleSegments.map((seg) => (
                                <div
                                    key={seg.key}
                                    title={`${seg.label}: ${seg.count.toLocaleString('en-IN')}`}
                                    style={{
                                        flexGrow: seg.count,
                                        flexBasis: 0,
                                        background: seg.color,
                                        height: '100%',
                                        borderRadius: '999px',
                                    }}
                                />
                            ))}
                        </div>
                    )}

                    <div
                        className="na-rows"
                        style={visibleSegments.length === 0 ? { marginTop: '18px' } : undefined}
                    >
                        {ROW_DEFINITIONS.map((row) => {
                            const count = Number(data?.[row.key] || 0);
                            const isZero = count === 0;

                            return (
                                <button
                                    key={row.key}
                                    type="button"
                                    className="na-row"
                                    onClick={() => navigate(row.route)}
                                    style={{ opacity: isZero ? 0.7 : 1 }}
                                >
                                    <div className="na-row-left">
                                        <span className="na-row-title">{row.label}</span>
                                        <span className="na-row-subtext">{row.subtext}</span>
                                    </div>

                                    <div className="na-row-right">
                                        {isZero ? (
                                            <span className="na-pill-clear">All clear</span>
                                        ) : (
                                            <span className="na-pill-active">
                                                {count.toLocaleString('en-IN')}
                                            </span>
                                        )}
                                        <ChevronRightSvg size={14} color="#8AA0A4" />
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );
};

export default NeedsAttentionPanel;
