import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api';

const formatINR = (value) => {
    if (value === null || value === undefined) return '₹0';
    const num = Number(value);
    if (isNaN(num) || num === 0) return '₹0';
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(1).replace(/\.0$/, '')}L`;
    if (num >= 1000) return `₹${(num / 1000).toFixed(1).replace(/\.0$/, '')}K`;
    return `₹${Math.round(num).toLocaleString('en-IN')}`;
};

const IdleStockWidget = () => {
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    const fetchIdleStock = useCallback(async () => {
        setLoading(true);
        setError(false);
        try {
            const token = localStorage.getItem('token');
            const headers = token ? { Authorization: `Bearer ${token}` } : {};
            const res = await api.get('/dashboard/idle-stock', { headers });
            setData(res.data || {});
        } catch (err) {
            console.error('Failed to fetch idle stock summary:', err);
            setError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchIdleStock();
    }, [fetchIdleStock]);

    const totalCount = Number(data?.totalIdleCount || 0);
    const totalValue = Number(data?.totalIdleValue || 0);
    const topLongest = Array.isArray(data?.topLongestIdle) ? data.topLongestIdle.slice(0, 5) : [];
    const maxIdleDays = topLongest.reduce((max, item) => Math.max(max, Number(item.daysIdle || 0)), 0);

    return (
        <div className="isw-card">
            <style>{`
                .isw-card {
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
                .isw-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    gap: 10px;
                    flex-wrap: wrap;
                }
                .isw-title {
                    margin: 0;
                    font-size: 0.88rem;
                    font-weight: 700;
                    color: #10292D;
                    line-height: 1.25;
                }
                .isw-view-all {
                    font-size: 12.5px;
                    font-weight: 600;
                    color: #14606A;
                    text-decoration: none;
                    white-space: nowrap;
                }
                .isw-view-all:hover {
                    text-decoration: none;
                    opacity: 0.85;
                }
                .isw-view-all:focus-visible,
                .isw-row:focus-visible,
                .isw-assign-btn:focus-visible,
                .isw-retry-btn:focus-visible {
                    outline: 2px solid #14606A;
                    outline-offset: 2px;
                }
                .isw-tiles {
                    margin: 12px 0 10px;
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 10px;
                }
                .isw-tile {
                    background: #F3F8F8;
                    border-radius: 8px;
                    padding: 10px 12px;
                    min-width: 0;
                }
                .isw-tile-label {
                    font-size: 11px;
                    color: #5E767A;
                    line-height: 1.3;
                }
                .isw-tile-value {
                    margin-top: 3px;
                    font-size: 18px;
                    font-weight: 700;
                    color: #10292D;
                    line-height: 1.15;
                    font-variant-numeric: tabular-nums;
                }
                .isw-rows {
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                }
                .isw-row {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    padding: 8px 10px;
                    border-radius: 8px;
                    cursor: pointer;
                    transition: background-color 0.15s ease;
                    min-width: 0;
                    box-sizing: border-box;
                }
                .isw-row:hover {
                    background: #F3F8F8;
                }
                .isw-asset-col {
                    flex: 1;
                    min-width: 0;
                    display: flex;
                    flex-direction: column;
                    gap: 2px;
                }
                .isw-asset-id {
                    font-size: 13px;
                    font-weight: 600;
                    color: #10292D;
                    line-height: 1.3;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .isw-asset-cat {
                    font-size: 11.5px;
                    color: #5E767A;
                    line-height: 1.3;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .isw-idle-col {
                    width: 110px;
                    flex-shrink: 0;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                .isw-idle-label {
                    font-size: 11px;
                    font-weight: 600;
                    color: #14606A;
                    line-height: 1.2;
                    white-space: nowrap;
                }
                .isw-track {
                    height: 5px;
                    background: #E8EFEF;
                    border-radius: 999px;
                    overflow: hidden;
                    width: 100%;
                }
                .isw-fill {
                    height: 100%;
                    background: #14606A;
                    border-radius: 999px;
                }
                .isw-val-col {
                    width: 56px;
                    flex-shrink: 0;
                    text-align: right;
                    font-size: 13px;
                    font-weight: 600;
                    color: #10292D;
                    font-variant-numeric: tabular-nums;
                    white-space: nowrap;
                }
                .isw-assign-btn {
                    padding: 5px 12px;
                    border-radius: 8px;
                    border: 1px solid #14606A;
                    background: transparent;
                    color: #14606A;
                    font-size: 12px;
                    font-weight: 600;
                    cursor: pointer;
                    flex-shrink: 0;
                    line-height: 1.2;
                    transition: background-color 0.15s ease;
                }
                .isw-assign-btn:hover {
                    background: #DFF0EF;
                }
                .isw-empty-box {
                    margin-top: 12px;
                    padding: 20px 14px;
                    border-radius: 8px;
                    background: #F3F8F8;
                    border: 1px solid #DCE8E8;
                    text-align: center;
                    color: #5E767A;
                    font-size: 13px;
                }
                .isw-error-box {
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
                .isw-retry-btn {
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
                .isw-retry-btn:hover {
                    background: #DFF0EF;
                }
                @media (max-width: 720px) {
                    .isw-idle-col {
                        display: none;
                    }
                }
                @media (max-width: 640px) {
                    .isw-card {
                        padding: 14px 16px;
                    }
                    .isw-tiles {
                        grid-template-columns: 1fr;
                    }
                    .isw-row {
                        gap: 8px;
                        padding: 8px 10px;
                    }
                    .isw-val-col {
                        width: auto;
                    }
                    .isw-assign-btn {
                        padding: 5px 10px;
                    }
                }
            `}</style>

            <div className="isw-header">
                <h2 className="isw-title">Idle stock</h2>
                <Link to="/assets?status=available" className="isw-view-all">
                    View all idle →
                </Link>
            </div>

            {loading ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '18px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '12px', marginBottom: '4px' }}>
                        {[...Array(3)].map((_, idx) => (
                            <div key={idx} className="ealm-shimmer" style={{ height: '72px', borderRadius: '8px' }} />
                        ))}
                    </div>
                    {[...Array(5)].map((_, idx) => (
                        <div key={idx} className="ealm-shimmer" style={{ height: '56px', borderRadius: '8px', width: '100%' }} />
                    ))}
                </div>
            ) : error ? (
                <div className="isw-error-box">
                    <span>Unable to load idle stock summary.</span>
                    <button type="button" className="isw-retry-btn" onClick={fetchIdleStock}>
                        Retry
                    </button>
                </div>
            ) : (
                <>
                    <div className="isw-tiles">
                        <div className="isw-tile">
                            <div className="isw-tile-label">Idle assets</div>
                            <div className="isw-tile-value">{totalCount.toLocaleString('en-IN')}</div>
                        </div>
                        <div className="isw-tile">
                            <div className="isw-tile-label">Value locked up</div>
                            <div className="isw-tile-value">{formatINR(totalValue)}</div>
                        </div>
                        <div className="isw-tile">
                            <div className="isw-tile-label">Longest idle</div>
                            <div className="isw-tile-value">
                                {maxIdleDays.toLocaleString('en-IN')} {maxIdleDays === 1 ? 'day' : 'days'}
                            </div>
                        </div>
                    </div>

                    {totalCount === 0 || topLongest.length === 0 ? (
                        <div className="isw-empty-box">No idle stock</div>
                    ) : (
                        <div className="isw-rows">
                            {topLongest.map((item) => {
                                const days = Number(item.daysIdle || 0);
                                const pct = maxIdleDays > 0
                                    ? Math.max(6, Math.round((days / maxIdleDays) * 100))
                                    : 6;
                                const rowDest = `/assets?assetId=${item.id}`;

                                return (
                                    <div
                                        key={item.id}
                                        role="button"
                                        tabIndex={0}
                                        className="isw-row"
                                        onClick={() => navigate(rowDest)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                                e.preventDefault();
                                                navigate(rowDest);
                                            }
                                        }}
                                    >
                                        <div className="isw-asset-col">
                                            <span className="isw-asset-id">
                                                {item.assetTag || `#${item.id}`}
                                            </span>
                                            <span className="isw-asset-cat">
                                                {[item.category, item.subCategory].filter(Boolean).join(' / ') || 'Uncategorized'}
                                            </span>
                                        </div>

                                        <div className="isw-idle-col">
                                            <span className="isw-idle-label">
                                                {days.toLocaleString('en-IN')} {days === 1 ? 'day' : 'days'} idle
                                            </span>
                                            <div className="isw-track" role="presentation">
                                                <div className="isw-fill" style={{ width: `${pct}%` }} />
                                            </div>
                                        </div>

                                        <div className="isw-val-col">
                                            {formatINR(item.price)}
                                        </div>

                                        <button
                                            type="button"
                                            className="isw-assign-btn"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                navigate(`/allocations?assetId=${item.id}`);
                                            }}
                                        >
                                            Assign
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default IdleStockWidget;
