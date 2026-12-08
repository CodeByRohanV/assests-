import React, { useMemo, useState } from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer
} from 'recharts';

const AVAILABILITY_SERIES = [
    { key: 'inUse', label: 'In use', color: '#135d66' },
    { key: 'available', label: 'Available', color: '#38a3b0' },
    { key: 'maintenanceOther', label: 'Maintenance / other', color: '#99d5de' }
];

const formatCompactINR = (value) => {
    const num = Number(value);
    if (isNaN(num) || num === 0) return '₹0';
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(1).replace(/\.0$/, '')}L`;
    if (num >= 1000) return `₹${(num / 1000).toFixed(1).replace(/\.0$/, '')}K`;
    return `₹${Math.round(num).toLocaleString('en-IN')}`;
};

const formatMetric = (value, mode) => {
    const num = Number(value) || 0;
    return mode === 'value' ? formatCompactINR(num) : num.toLocaleString('en-IN');
};

/**
 * Stacked bar chart showing asset availability (In use, Available, Maintenance / other)
 * across top categories, with a Count / Value toggle.
 */
const InventoryAvailabilityCard = ({ availabilityData = [] }) => {
    const [mode, setMode] = useState('count');

    const chartData = useMemo(() => {
        if (!Array.isArray(availabilityData) || availabilityData.length === 0) {
            return [];
        }

        const mapped = availabilityData.map(item => ({
            category: item.category || 'Uncategorized',
            inUse: mode === 'value' ? Number(item.inUseValue || 0) : Number(item.inUseCount || 0),
            available: mode === 'value' ? Number(item.availableValue || 0) : Number(item.availableCount || 0),
            maintenanceOther: mode === 'value' ? Number(item.maintenanceOtherValue || 0) : Number(item.maintenanceOtherCount || 0),
            total: mode === 'value' ? Number(item.totalValue || 0) : Number(item.totalCount || 0)
        }));

        return mapped
            .sort((a, b) => b.total - a.total)
            .slice(0, 6);
    }, [availabilityData, mode]);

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
                marginBottom: '12px',
                flexShrink: 0
            }}>
                <span style={{
                    fontWeight: 700,
                    color: '#0f172a',
                    fontSize: '0.88rem',
                    whiteSpace: 'nowrap'
                }}>
                    Inventory availability by category
                </span>

                <div style={{
                    display: 'inline-flex',
                    border: '1px solid #e2e8f0',
                    borderRadius: '6px',
                    overflow: 'hidden',
                    background: '#ffffff',
                    flexShrink: 0
                }}>
                    <button
                        type="button"
                        onClick={() => setMode('count')}
                        style={{
                            border: 'none',
                            padding: '4px 12px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            background: mode === 'count' ? '#135d66' : '#ffffff',
                            color: mode === 'count' ? '#ffffff' : '#64748b',
                            transition: 'background 0.15s ease, color 0.15s ease'
                        }}
                    >
                        Count
                    </button>
                    <button
                        type="button"
                        onClick={() => setMode('value')}
                        style={{
                            border: 'none',
                            borderLeft: '1px solid #e2e8f0',
                            padding: '4px 12px',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            background: mode === 'value' ? '#135d66' : '#ffffff',
                            color: mode === 'value' ? '#ffffff' : '#64748b',
                            transition: 'background 0.15s ease, color 0.15s ease'
                        }}
                    >
                        Value
                    </button>
                </div>
            </div>

            {/* Stacked Bar Chart */}
            {chartData.length === 0 ? (
                <div style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '170px',
                    color: '#64748b',
                    fontSize: '0.82rem'
                }}>
                    No assets available to display availability.
                </div>
            ) : (
                <div style={{ width: '100%', height: '185px', flex: 1, minHeight: '160px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis
                                dataKey="category"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fontSize: 11, fill: '#64748b' }}
                                interval={0}
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                allowDecimals={false}
                                tick={{ fontSize: 11, fill: '#94a3b8' }}
                                tickFormatter={(val) => formatMetric(val, mode)}
                            />
                            <Tooltip
                                cursor={{ fill: '#f8fafc' }}
                                formatter={(val, name) => [formatMetric(val, mode), name]}
                                contentStyle={{
                                    borderRadius: '8px',
                                    border: '1px solid #e2e8f0',
                                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.08)',
                                    fontSize: '0.78rem',
                                    padding: '8px 10px'
                                }}
                            />
                            <Bar dataKey="inUse" stackId="availability" fill="#135d66" name="In use" maxBarSize={36} />
                            <Bar dataKey="available" stackId="availability" fill="#38a3b0" name="Available" maxBarSize={36} />
                            <Bar
                                dataKey="maintenanceOther"
                                stackId="availability"
                                fill="#99d5de"
                                name="Maintenance / other"
                                radius={[3, 3, 0, 0]}
                                maxBarSize={36}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            )}

            {/* Legend */}
            <div style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '8px 18px',
                marginTop: '10px',
                paddingTop: '8px',
                fontSize: '0.75rem',
                color: '#64748b',
                flexShrink: 0
            }}>
                {AVAILABILITY_SERIES.map(series => (
                    <div key={series.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '2px',
                            background: series.color,
                            display: 'inline-block',
                            flexShrink: 0
                        }} />
                        <span>{series.label}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default InventoryAvailabilityCard;
