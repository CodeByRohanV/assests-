import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

const DISTRIBUTION_COLORS = ['#135d66', '#38a3b0', '#8ecae6', '#1e293b', '#94a3b8'];

/**
 * Displays live asset distribution across top categories (with horizontal progress bars)
 * and a compact site/location breakdown footer.
 */
const AssetDistributionCard = ({
    categoryDistribution = {},
    siteDistribution = {},
    totalAssets = 0
}) => {
    const navigate = useNavigate();

    const { categoryRows, totalCount } = useMemo(() => {
        const entries = Object.entries(categoryDistribution || {})
            .map(([name, count]) => ({ name, count: Number(count) || 0 }))
            .filter(item => item.count > 0)
            .sort((a, b) => b.count - a.count);

        const computedTotal = totalAssets > 0
            ? totalAssets
            : entries.reduce((sum, item) => sum + item.count, 0);

        if (entries.length <= 4) {
            return {
                categoryRows: entries.map(item => ({ ...item, isOtherBucket: false })),
                totalCount: computedTotal
            };
        }

        const topFour = entries.slice(0, 4).map(item => ({ ...item, isOtherBucket: false }));
        const otherSum = entries.slice(4).reduce((sum, item) => sum + item.count, 0);
        if (otherSum > 0) {
            topFour.push({ name: 'Other', count: otherSum, isOtherBucket: true });
        }

        return { categoryRows: topFour, totalCount: computedTotal };
    }, [categoryDistribution, totalAssets]);

    const { topSites, remainingSiteCount } = useMemo(() => {
        const entries = Object.entries(siteDistribution || {})
            .map(([name, count]) => ({ name, count: Number(count) || 0 }))
            .filter(item => item.count > 0)
            .sort((a, b) => b.count - a.count);

        return {
            topSites: entries.slice(0, 5),
            remainingSiteCount: Math.max(0, entries.length - 5)
        };
    }, [siteDistribution]);

    const handleCategoryClick = (item) => {
        if (item.isOtherBucket) {
            navigate('/assets');
            return;
        }
        navigate(`/assets?category=${encodeURIComponent(item.name)}`);
    };

    return (
        <div style={{
            background: '#ffffff',
            borderRadius: '8px',
            border: '1px solid #e2e8f0',
            padding: '16px 20px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.02)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-start',
            height: '100%',
            boxSizing: 'border-box'
        }}>
            {/* Header */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '14px'
            }}>
                <span style={{
                    fontWeight: 700,
                    color: '#0f172a',
                    fontSize: '0.88rem',
                    whiteSpace: 'nowrap'
                }}>
                    Asset distribution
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

            {/* Category Distribution Bars */}
            {categoryRows.length === 0 || totalCount === 0 ? (
                <div style={{
                    padding: '28px 12px',
                    textAlign: 'center',
                    color: '#64748b',
                    fontSize: '0.82rem'
                }}>
                    No assets available to display distribution.
                </div>
            ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '11px' }}>
                    {categoryRows.map((item, idx) => {
                        const pct = Math.round((item.count / totalCount) * 100);
                        const barColor = DISTRIBUTION_COLORS[idx % DISTRIBUTION_COLORS.length];
                        const barWidth = Math.max(pct, item.count > 0 ? 3 : 0);

                        return (
                            <button
                                key={item.name}
                                type="button"
                                onClick={() => handleCategoryClick(item)}
                                title={`${item.name}: ${item.count.toLocaleString('en-IN')} assets (${pct}%)`}
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'minmax(110px, 160px) 1fr 42px',
                                    alignItems: 'center',
                                    gap: '12px',
                                    border: 'none',
                                    background: 'transparent',
                                    padding: '2px 0',
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                    width: '100%'
                                }}
                            >
                                <span style={{
                                    fontSize: '0.8rem',
                                    color: '#334155',
                                    fontWeight: 500,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    whiteSpace: 'nowrap'
                                }}>
                                    {item.name}
                                </span>

                                <div style={{
                                    height: '8px',
                                    width: '100%',
                                    background: '#f1f5f9',
                                    borderRadius: '999px',
                                    overflow: 'hidden'
                                }}>
                                    <div style={{
                                        height: '100%',
                                        width: `${barWidth}%`,
                                        background: barColor,
                                        borderRadius: '999px',
                                        transition: 'width 0.25s ease'
                                    }} />
                                </div>

                                <span style={{
                                    fontSize: '0.8rem',
                                    fontWeight: 600,
                                    color: '#0f172a',
                                    textAlign: 'right',
                                    fontVariantNumeric: 'tabular-nums'
                                }}>
                                    {pct}%
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default AssetDistributionCard;
