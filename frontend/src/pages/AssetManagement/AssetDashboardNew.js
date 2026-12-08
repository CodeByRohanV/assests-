import React, { useEffect, useState, useCallback } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api from "../../api";
import AssetDistributionCard from './AssetDistributionCard';
import InventoryAvailabilityCard from './InventoryAvailabilityCard';
import NeedsAttentionPanel from './NeedsAttentionPanel';
import IdleStockWidget from './IdleStockWidget';
const CHART_COLORS = ['#135d66', '#1d6774', '#38a3b0', '#5ec2cc', '#8ecae6', '#1e293b', '#475569', '#64748b', '#94a3b8', '#cbd5e1'];
const formatINR = (value) => {
    if (value === null || value === undefined) return '₹0';
    const num = Number(value);
    if (isNaN(num) || num === 0) return '₹0';
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(1).replace(/\.0$/, '')}Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(1).replace(/\.0$/, '')}L`;
    if (num >= 1000) return `₹${(num / 1000).toFixed(1).replace(/\.0$/, '')}K`;
    return `₹${Math.round(num).toLocaleString('en-IN')}`;
};
 
const formatTimeAgo = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now - date;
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
 
const getActivityDot = (action) => {
    if (!action) return 'dot-status';
    const a = action.toUpperCase();
    if (a.includes('CREATE') || a.includes('ADD')) return 'dot-create';
    if (a.includes('ALLOCAT') || a.includes('ASSIGN') || a.includes('ISSUE')) return 'dot-allocate';
    if (a.includes('RETURN')) return 'dot-return';
    if (a.includes('DELETE') || a.includes('REMOVE')) return 'dot-delete';
    if (a.includes('MAINTENANCE') || a.includes('REPAIR')) return 'dot-maintenance';
    return 'dot-status';
};
 
const SimpleCalendar = ({ allocations = [] }) => {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [hoveredDay, setHoveredDay] = useState(null);
    const [selectedDayData, setSelectedDayData] = useState(null);
 
    const getDaysInMonth = (date) => {
        const year = date.getFullYear();
        const month = date.getMonth();
        const days = new Date(year, month + 1, 0).getDate();
        const firstDay = new Date(year, month, 1).getDay();
        return { days, firstDay };
    };
 
    const { days, firstDay } = getDaysInMonth(currentDate);
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const weekDays = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
 
    const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
 
    const getEventsForDay = (dayNum) => {
        const events = [];
        const targetYear = currentDate.getFullYear();
        const targetMonth = currentDate.getMonth() + 1;
        allocations.forEach(alloc => {
            if (!alloc.allocationDate) return;
            const datePart = String(alloc.allocationDate).split('T')[0];
            const parts = datePart.split('-').map(Number);
            if (parts.length !== 3 || parts.some(isNaN)) return;
            const [y, m, d] = parts;
            if (d === dayNum && m === targetMonth && y === targetYear) {
                const empName = alloc.employee ? `${alloc.employee.firstName || ''} ${alloc.employee.lastName || ''}`.trim() || 'Unknown' : 'Unknown';
                const assetCat = alloc.asset?.category?.name
                    || alloc.asset?.dynamicValues?.['Asset Category']
                    || alloc.asset?.dynamicValues?.Category
                    || 'Uncategorized';
                const assetModel = alloc.asset?.assetModelName
                    || alloc.asset?.dynamicValues?.['Asset Model']
                    || alloc.asset?.dynamicValues?.['Asset Model Name']
                    || alloc.asset?.dynamicValues?.Model
                    || alloc.asset?.serialNumber
                    || '';
                const modelStr = assetModel ? ` (${assetModel})` : '';
                events.push({ type: 'asset', label: `${empName} - ${assetCat}${modelStr}`, category: assetCat, employee: empName, model: assetModel, fullDate: datePart });
            }
        });
        return events;
    };
 
    const getHeatmapColor = (count) => {
        if (count === 0) return '#fff';
        if (count <= 2) return '#e0f2fe';
        if (count <= 5) return '#bae6fd';
        if (count <= 10) return '#7dd3fc';
        if (count <= 20) return '#38bdf8';
        return '#0284c7';
    };
 
    const downloadCSV = (events, dateLabel) => {
        const headers = ["Employee", "Category", "Asset", "Allocation Date"];
        const rows = events.map(e => [e.employee, e.category, e.model, e.fullDate]);
        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `Allocations_${dateLabel.replace(/ /g, '_')}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexShrink: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.88rem', whiteSpace: 'nowrap' }}>Asset Allocation Calendar</span>
                </div>
               
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600, color: '#0f172a', fontSize: '0.82rem' }}>
                    <button onClick={prevMonth} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', padding: '2px 5px', borderRadius: '4px' }} title="Previous Month"><i className="bi bi-chevron-left"></i></button>
                    <span style={{ minWidth: '95px', textAlign: 'center', fontWeight: 700, fontSize: '0.82rem', whiteSpace: 'nowrap' }}>{monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}</span>
                    <button onClick={nextMonth} style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', padding: '2px 5px', borderRadius: '4px' }} title="Next Month"><i className="bi bi-chevron-right"></i></button>
                </div>
            </div>

            <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'visible', background: '#fff', flexShrink: 0 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', borderTopLeftRadius: '7px', borderTopRightRadius: '7px' }}>
                    {weekDays.map(day => (
                        <div key={day} style={{ padding: '5px 2px', textAlign: 'center', fontSize: '0.65rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.5px' }}>
                            {day}
                        </div>
                    ))}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gridAutoRows: '34px' }}>
                    {[...Array(firstDay)].map((_, i) => (
                        <div key={`empty-${i}`} style={{ borderRight: '1px solid #f1f5f9', borderBottom: '1px solid #f1f5f9', background: '#fafbfc' }}></div>
                    ))}
                    {[...Array(days)].map((_, i) => {
                        const dayNum = i + 1;
                        const cellIndex = firstDay + i;
                        const rowIndex = Math.floor(cellIndex / 7);
                        const colIndex = cellIndex % 7;
                        const showBelow = rowIndex === 0;
                        const tooltipHorizontal = colIndex === 0
                            ? { left: '0px', transform: 'none' }
                            : colIndex === 6
                                ? { right: '0px', left: 'auto', transform: 'none' }
                                : { left: '50%', transform: 'translateX(-50%)' };
                        const arrowHorizontal = colIndex === 0
                            ? { left: '14px', transform: 'none' }
                            : colIndex === 6
                                ? { right: '14px', left: 'auto', transform: 'none' }
                                : { left: '50%', transform: 'translateX(-50%)' };

                        const events = getEventsForDay(dayNum);
                        const isToday = dayNum === new Date().getDate() && currentDate.getMonth() === new Date().getMonth() && currentDate.getFullYear() === new Date().getFullYear();
                        const heatmapColor = getHeatmapColor(events.length);
                        const hasEvents = events.length > 0;
                       
                        const categoryCounts = {};
                        events.forEach(e => { categoryCounts[e.category] = (categoryCounts[e.category] || 0) + 1; });
                        const aggTooltip = Object.entries(categoryCounts).map(([cat, count]) => ({ cat, count }));
                        const dateLabel = `${dayNum} ${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
                       
                        return (
                            <div
                                key={dayNum}
                                onMouseEnter={() => setHoveredDay(dayNum)}
                                onMouseLeave={() => setHoveredDay(null)}
                                onClick={() => hasEvents && setSelectedDayData({ dateLabel, events })}
                                style={{
                                    position: 'relative',
                                    borderRight: '1px solid #f1f5f9',
                                    borderBottom: '1px solid #f1f5f9',
                                    height: '34px',
                                    background: heatmapColor,
                                    cursor: hasEvents ? 'pointer' : 'default',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    transition: 'background-color 0.15s ease',
                                    zIndex: hoveredDay === dayNum ? 30 : 1
                                }}
                            >
                                <div style={{
                                    fontSize: '0.78rem',
                                    color: isToday ? '#ffffff' : (hasEvents ? '#0369a1' : '#334155'),
                                    fontWeight: 400,
                                    width: '24px',
                                    height: '24px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    borderRadius: '6px',
                                    background: isToday ? '#0B7F72' : (hasEvents ? '#dbeafe' : 'transparent'),
                                    boxShadow: isToday ? '0 1px 3px rgba(11,127,114,0.3)' : 'none'
                                }}>
                                    {dayNum}
                                </div>

                                {/* Hover Tooltip (Scaloz Light Theme) */}
                                {hoveredDay === dayNum && hasEvents && (
                                    <div style={{
                                        position: 'absolute',
                                        ...(showBelow
                                            ? { top: '100%', marginTop: '6px' }
                                            : { bottom: '100%', marginBottom: '6px' }),
                                        ...tooltipHorizontal,
                                        background: '#fff',
                                        border: '1px solid #e2e8f0',
                                        color: '#1e293b',
                                        padding: '10px 12px',
                                        borderRadius: '8px',
                                        fontSize: '0.75rem',
                                        fontWeight: 500,
                                        whiteSpace: 'nowrap',
                                        zIndex: 50,
                                        pointerEvents: 'none',
                                        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
                                        minWidth: '165px'
                                    }}>
                                        <div style={{ marginBottom: '6px', paddingBottom: '6px', borderBottom: '1px solid #f1f5f9', color: '#0f172a', fontSize: '0.75rem', fontWeight: 700 }}>
                                            {events.length} {events.length === 1 ? 'Item' : 'Items'} Allocated
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                            {aggTooltip.map((item, idx) => (
                                                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#0284c7' }}></span>
                                                        <span style={{ fontWeight: 600, color: '#334155' }}>{item.cat}</span>
                                                    </div>
                                                    <span style={{ fontWeight: 700, color: '#0f172a', background: '#f1f5f9', padding: '1px 5px', borderRadius: '4px', fontSize: '0.7rem' }}>{item.count}</span>
                                                </div>
                                            ))}
                                        </div>
                                        {/* Tooltip pointer */}
                                        {showBelow ? (
                                            <>
                                                <div style={{ position: 'absolute', bottom: '100%', ...arrowHorizontal, borderWidth: '6px', borderStyle: 'solid', borderColor: 'transparent transparent #fff transparent', zIndex: 2 }}></div>
                                                <div style={{ position: 'absolute', bottom: '100%', ...arrowHorizontal, borderWidth: '7px', borderStyle: 'solid', borderColor: 'transparent transparent #e2e8f0 transparent', zIndex: 1, marginBottom: '1px' }}></div>
                                            </>
                                        ) : (
                                            <>
                                                <div style={{ position: 'absolute', top: '100%', ...arrowHorizontal, borderWidth: '6px', borderStyle: 'solid', borderColor: '#fff transparent transparent transparent', zIndex: 2 }}></div>
                                                <div style={{ position: 'absolute', top: '100%', ...arrowHorizontal, borderWidth: '7px', borderStyle: 'solid', borderColor: '#e2e8f0 transparent transparent transparent', zIndex: 1, marginTop: '1px' }}></div>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', marginTop: '10px', fontSize: '0.68rem', color: '#64748b', fontWeight: 600, flexShrink: 0 }}>
                <span>Less</span>
                <div style={{ display: 'flex', gap: '4px' }}>
                    {['#fff', '#e0f2fe', '#bae6fd', '#7dd3fc', '#38bdf8', '#0284c7'].map((c, i) => (
                        <div key={i} style={{ width: '9px', height: '9px', background: c, border: c === '#fff' ? '1px solid #e2e8f0' : 'none', borderRadius: '2px' }}></div>
                    ))}
                </div>
                <span>More</span>
            </div>

            {selectedDayData && (
                <div
                    onClick={() => setSelectedDayData(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.35)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000,
                        padding: '16px'
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            background: '#ffffff',
                            border: '1px solid #e2e8f0',
                            borderRadius: '8px',
                            width: '100%',
                            maxWidth: '420px',
                            padding: '16px 18px',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', paddingBottom: '10px', borderBottom: '1px solid #f1f5f9' }}>
                            <div>
                                <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f172a' }}>Allocations on {selectedDayData.dateLabel}</div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '2px' }}>{selectedDayData.events.length} {selectedDayData.events.length === 1 ? 'asset' : 'assets'} allocated</div>
                            </div>
                            <button
                                onClick={() => setSelectedDayData(null)}
                                style={{ border: 'none', background: '#f1f5f9', color: '#475569', borderRadius: '6px', width: '28px', height: '28px', cursor: 'pointer', fontWeight: 700 }}
                                aria-label="Close"
                            >
                                ×
                            </button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '240px', overflowY: 'auto', marginBottom: '14px' }}>
                            {selectedDayData.events.map((ev, idx) => (
                                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '6px', background: '#f8fafc', border: '1px solid #f1f5f9', gap: '10px' }}>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ev.employee}</div>
                                        <div style={{ fontSize: '0.72rem', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ev.model || ev.category}</div>
                                    </div>
                                    <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#135d66', background: '#f0fdfa', border: '1px solid #ccfbf1', padding: '2px 8px', borderRadius: '999px', flexShrink: 0 }}>
                                        {ev.category}
                                    </span>
                                </div>
                            ))}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                            <button
                                onClick={() => downloadCSV(selectedDayData.events, selectedDayData.dateLabel)}
                                style={{ border: '1px solid #e2e8f0', background: '#ffffff', color: '#334155', borderRadius: '6px', padding: '6px 12px', fontSize: '0.76rem', fontWeight: 600, cursor: 'pointer' }}
                            >
                                Export CSV
                            </button>
                            <button
                                onClick={() => setSelectedDayData(null)}
                                style={{ border: 'none', background: '#135d66', color: '#ffffff', borderRadius: '6px', padding: '6px 14px', fontSize: '0.76rem', fontWeight: 600, cursor: 'pointer' }}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
 
const AssetDashboardNew = () => {
    const [summary, setSummary] = useState(null);
    const [activities, setActivities] = useState([]);
    const [maintenanceCounts, setMaintenanceCounts] = useState({ scheduled: 0, inProgress: 0, total: 0 });
    const [allocationCount, setAllocationCount] = useState(0);
    const [allocationsList, setAllocationsList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isLoadingKpis, setIsLoadingKpis] = useState(true);
    const [dashboardKpis, setDashboardKpis] = useState(null);
    const [allAssets, setAllAssets] = useState([]);
    const [chartType, setChartType] = useState('donut');
    const [groupBy, setGroupBy] = useState('category');
    const token = sessionStorage.getItem("token");
 
    const fetchDashboardData = useCallback(async () => {
        if (!token) return;
        setLoading(true);
        try {
            const [summaryRes, activityRes, maintenanceRes, dashboardRes, assetsRes, kpiRes] = await Promise.all([
                api.get('/assets/enhanced-summary', { headers: { Authorization: `Bearer ${token}` } }),
                api.get('/assets/audit-logs?limit=8', { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })),
                api.get('/assets/maintenance/counts', { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: { scheduled: 0, inProgress: 0, total: 0 } })),
                api.get('/assets/dashboard-data', { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: {} })),
                api.get('/assets', { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })),
                api.get('/v1/dashboard/kpis', { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: null }))
            ]);
 
            setSummary(summaryRes.data);
            setActivities(Array.isArray(activityRes.data) ? activityRes.data : []);
            setMaintenanceCounts(maintenanceRes.data || { scheduled: 0, inProgress: 0, total: 0 });
            setAllAssets(Array.isArray(assetsRes.data) ? assetsRes.data : []);
            if (kpiRes.data) setDashboardKpis(kpiRes.data);
 
            // Count active allocations from dashboard data
            const allocations = dashboardRes.data?.allocations || [];
            setAllocationCount(allocations.filter(a => a.active).length);
            setAllocationsList(allocations);
        } catch (err) {
            console.error("Error fetching dashboard data:", err);
        } finally {
            setLoading(false);
            setIsLoadingKpis(false);
        }
    }, [token]);
 
    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);
 
    const chartData = React.useMemo(() => {
        if (!allAssets || allAssets.length === 0) return [];
       
        const counts = {};
        allAssets.forEach(a => {
            let key = 'Unknown';
            if (groupBy === 'category') {
                // Group by the main standard category (parent) if it exists, otherwise use the sub-category
                key = a.category?.parentCategory?.name || a.category?.name || 'Uncategorized';
            } else if (groupBy === 'location') {
                key = a.dynamicValues?.['Location'] || a.location || 'Unassigned';
            } else if (groupBy === 'status') {
                key = a.status || 'Unknown';
            }
 
            if (key) {
                key = key.trim();
                if (key) {
                    key = key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();
                } else {
                    key = 'Unknown';
                }
            } else {
                key = 'Unknown';
            }
 
            counts[key] = (counts[key] || 0) + 1;
        });
 
        let data = Object.keys(counts).map(key => ({
            name: key,
            value: counts[key]
        })).sort((a, b) => b.value - a.value);
 
        // Group into "Others" if there are too many categories (prevent legend overflow)
        if (data.length > 8) {
            const topData = data.slice(0, 8);
            const othersValue = data.slice(8).reduce((sum, item) => sum + item.value, 0);
            if (othersValue > 0) {
                topData.push({ name: 'Others', value: othersValue });
            }
            return topData;
        }
       
        return data;
    }, [allAssets, groupBy]);
 
    const totalChartAssets = React.useMemo(() => {
        return chartData.reduce((sum, item) => sum + item.value, 0);
    }, [chartData]);

    const { distributionCategories, distributionSites } = React.useMemo(() => {
        const hasSummaryCats = summary?.parentCategoryDistribution && Object.keys(summary.parentCategoryDistribution).length > 0;
        const hasSummarySites = summary?.siteDistribution && Object.keys(summary.siteDistribution).length > 0;

        if (hasSummaryCats && hasSummarySites) {
            return {
                distributionCategories: summary.parentCategoryDistribution,
                distributionSites: summary.siteDistribution
            };
        }

        const catMap = {};
        const siteMap = {};
        (allAssets || []).forEach(a => {
            const catName = (a.category?.parentCategory?.name || a.category?.name || 'Uncategorized').trim() || 'Uncategorized';
            catMap[catName] = (catMap[catName] || 0) + 1;

            const siteName = (a.dynamicValues?.['Location'] || a.location || 'Unassigned').trim() || 'Unassigned';
            siteMap[siteName] = (siteMap[siteName] || 0) + 1;
        });

        return {
            distributionCategories: hasSummaryCats ? summary.parentCategoryDistribution : catMap,
            distributionSites: hasSummarySites ? summary.siteDistribution : siteMap
        };
    }, [summary, allAssets]);

    const availabilityByCategory = React.useMemo(() => {
        if (Array.isArray(summary?.inventoryAvailabilityByCategory) && summary.inventoryAvailabilityByCategory.length > 0) {
            return summary.inventoryAvailabilityByCategory;
        }

        const map = {};
        (allAssets || []).forEach(a => {
            const catName = (a.category?.parentCategory?.name || a.category?.name || 'Uncategorized').trim() || 'Uncategorized';
            if (!map[catName]) {
                map[catName] = {
                    category: catName,
                    inUseCount: 0,
                    availableCount: 0,
                    maintenanceOtherCount: 0,
                    totalCount: 0,
                    inUseValue: 0,
                    availableValue: 0,
                    maintenanceOtherValue: 0,
                    totalValue: 0
                };
            }
            const rawPrice = a.price ?? a.acquisitionCost ?? a.dynamicValues?.['Price'] ?? a.dynamicValues?.['Cost'] ?? 0;
            const numPrice = parseFloat(String(rawPrice).replace(/[^0-9.]/g, '')) || 0;
            const statusStr = String(a.lifecycleState || a.status || a.dynamicValues?.['Status'] || '').toUpperCase();
            const entry = map[catName];

            if (statusStr.includes('REPAIR') || statusStr.includes('MAINTEN') || statusStr.includes('DAMAG') || statusStr.includes('LOST')) {
                entry.maintenanceOtherCount += 1;
                entry.maintenanceOtherValue += numPrice;
            } else if (statusStr.includes('ALLOCAT') || statusStr.includes('ASSIGN') || statusStr.includes('IN_USE') || statusStr.includes('INUSE') || Boolean(a.assignedToEmployee)) {
                entry.inUseCount += 1;
                entry.inUseValue += numPrice;
            } else {
                entry.availableCount += 1;
                entry.availableValue += numPrice;
            }
            entry.totalCount += 1;
            entry.totalValue += numPrice;
        });

        return Object.values(map).sort((a, b) => b.totalCount - a.totalCount);
    }, [summary, allAssets]);
 
    // Calculate new metrics from allAssets if summary doesn't have them
    const rentalCount = allAssets ? allAssets.filter(a => {
        const pt = a.dynamicValues?.['Ownership Model'] || a.dynamicValues?.['Purchase Type'] || a.purchaseType || '';
        return pt.toLowerCase().includes('rental');
    }).length : 0;
 
    const leaseCount = allAssets ? allAssets.filter(a => {
        const pt = a.dynamicValues?.['Ownership Model'] || a.dynamicValues?.['Purchase Type'] || a.purchaseType || '';
        return pt.toLowerCase().includes('lease');
    }).length : 0;

    // Fallback metrics from active assets list
    const assignedFromAssets = allAssets.filter(a => {
        const s = String(a.lifecycleState || a.status || a.dynamicValues?.['Status'] || '').toUpperCase();
        return s.includes('ALLOCAT') || s.includes('ASSIGN') || s.includes('IN_USE') || s.includes('INUSE') || Boolean(a.assignedToEmployee);
    }).length;

    const availableFromAssets = allAssets.filter(a => {
        const s = String(a.lifecycleState || a.status || a.dynamicValues?.['Status'] || '').toUpperCase();
        return s.includes('STOCK') || s.includes('AVAIL') || s.includes('ACTIVE') || s === 'AVAILABLE';
    }).length;

    const repairFromAssets = allAssets.filter(a => {
        const s = String(a.lifecycleState || a.status || a.dynamicValues?.['Status'] || '').toUpperCase();
        return s.includes('REPAIR') || s.includes('MAINTEN');
    }).length;

    const calculatedTotalValue = allAssets.reduce((sum, a) => {
        const raw = a.price || a.dynamicValues?.['Price'] || a.dynamicValues?.['Cost'] || 0;
        const num = parseFloat(String(raw).replace(/[^0-9.]/g, ''));
        return sum + (isNaN(num) ? 0 : num);
    }, 0);

    // 5 KPI cards strictly matching user UI specification:
    // 1. Total assets
    // 2. Assigned
    // 3. Available
    // 4. In repair
    // 5. Asset value
    const totalAssets = (summary?.total !== undefined && summary?.total !== null && summary?.total > 0)
        ? summary.total
        : (dashboardKpis?.totalAssets || allAssets.length || summary?.total || 0);

    const assignedAssets = (summary?.allocated !== undefined && summary?.allocated !== null && summary?.allocated > 0)
        ? summary.allocated
        : (dashboardKpis?.assignedAssets || (allocationCount > 0 ? allocationCount : null) || assignedFromAssets || summary?.allocated || 0);

    const availableAssets = (summary?.inStock !== undefined && summary?.inStock !== null && summary?.inStock > 0)
        ? summary.inStock
        : (dashboardKpis?.availableAssets || availableFromAssets || summary?.inStock || 0);

    const inRepairAssets = (summary?.underRepair !== undefined && summary?.underRepair !== null && summary?.underRepair > 0)
        ? summary.underRepair
        : (dashboardKpis?.repairAssets || (maintenanceCounts?.inProgress > 0 ? maintenanceCounts.inProgress : null) || repairFromAssets || summary?.underRepair || 0);

    const totalAssetValue = (summary?.totalValue !== undefined && summary?.totalValue !== null && summary?.totalValue > 0)
        ? summary.totalValue
        : (dashboardKpis?.totalAssetValue || calculatedTotalValue || 0);

    const kpiCards = [
        { key: 'total', label: 'Total assets', value: typeof totalAssets === 'number' ? totalAssets.toLocaleString('en-IN') : totalAssets },
        { key: 'assigned', label: 'Assigned', value: typeof assignedAssets === 'number' ? assignedAssets.toLocaleString('en-IN') : assignedAssets },
        { key: 'available', label: 'Available', value: typeof availableAssets === 'number' ? availableAssets.toLocaleString('en-IN') : availableAssets },
        { key: 'repair', label: 'In repair', value: typeof inRepairAssets === 'number' ? inRepairAssets.toLocaleString('en-IN') : inRepairAssets },
        { key: 'value', label: 'Assets Value', value: formatINR(totalAssetValue) },
    ];

    if (isLoadingKpis || loading) {
        return (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(5, 1fr)',
                    gap: '14px', marginBottom: '22px', flexShrink: 0
                }}>
                    {[...Array(5)].map((_, i) => (
                        <div key={i} style={{
                            background: '#ffffff',
                            borderRadius: '8px',
                            border: '1px solid #e2e8f0',
                            padding: '16px 20px',
                            height: '84px',
                            boxSizing: 'border-box',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center'
                        }}>
                            <div className="ealm-shimmer" style={{ width: '45%', height: 14, marginBottom: 8, borderRadius: 4 }} />
                            <div className="ealm-shimmer" style={{ width: '60%', height: 26, borderRadius: 4 }} />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="asset-dashboard-scroll" style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, overflowY: 'auto', overflowX: 'hidden', paddingBottom: '16px' }}>
            {/* ── Top 5 KPI Cards Row (Exact Match with Target UI) ─── */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(5, 1fr)',
                gap: '14px',
                marginBottom: '32px',
                flexShrink: 0
            }}>
                {kpiCards.map(kpi => (
                    <div
                        key={kpi.key}
                        style={{
                            background: '#ffffff',
                            borderRadius: '8px',
                            border: '1px solid #e2e8f0',
                            padding: '16px 20px',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.02)',
                            transition: 'transform 0.15s ease, box-shadow 0.15s ease'
                        }}
                        onMouseEnter={e => {
                            e.currentTarget.style.transform = 'translateY(-2px)';
                            e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.05)';
                        }}
                        onMouseLeave={e => {
                            e.currentTarget.style.transform = 'translateY(0)';
                            e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.02)';
                        }}
                    >
                        <div style={{
                            fontSize: '0.8rem',
                            color: '#64748b',
                            fontWeight: 500,
                            marginBottom: '6px',
                            letterSpacing: '-0.01em'
                        }}>
                            {kpi.label}
                        </div>
                        <div style={{
                            fontSize: '2rem', fontWeight: 400,
                            color: '#0f172a',
                            lineHeight: 1.1,
                            margin: 0,
                            letterSpacing: '-0.02em'
                        }}>
                            {kpi.value}
                        </div>
                    </div>
                ))}
            </div>
            {/* ── Asset Distribution & Inventory Availability Row (2nd Row) ──── */}
            {!loading && (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '16px',
                    alignItems: 'stretch',
                    marginBottom: '16px',
                    flexShrink: 0
                }}>
                    <AssetDistributionCard
                        categoryDistribution={distributionCategories}
                        siteDistribution={distributionSites}
                        totalAssets={typeof totalAssets === 'number' ? totalAssets : allAssets.length}
                    />
                    <InventoryAvailabilityCard availabilityData={availabilityByCategory} />
                </div>
            )}

            {/* ── Two Column Layout for Calendar and Assets By Chart (3rd Row) ──── */}
            {!loading && (
                <div style={{
                    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', alignItems: 'start', marginBottom: '8px'
                }}>
                   
                    {/* Calendar Column */}
                    <div style={{
                        background: '#fff',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        padding: '16px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', display: 'flex', flexDirection: 'column', height: '350px',
                        boxSizing: 'border-box',
                        overflow: 'visible'
                    }}>
                        <SimpleCalendar allocations={allocationsList} />
                    </div>

                    {/* Chart Column */}
                    <div style={{
                        background: '#fff',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                        padding: '16px 20px', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', display: 'flex', flexDirection: 'column', height: '350px',
                        boxSizing: 'border-box',
                        overflow: 'hidden'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexShrink: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <span style={{ fontWeight: 700, color: '#0f172a', fontSize: '0.88rem', whiteSpace: 'nowrap' }}>Assets By</span>
                                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                                    <select
                                        value={groupBy}
                                        onChange={e => setGroupBy(e.target.value)}
                                        style={{
                                            appearance: 'none',
                                            border: '1px solid #e2e8f0',
                                            background: '#f8fafc',
                                            fontWeight: 600,
                                            color: '#334155',
                                            fontSize: '0.8rem',
                                            outline: 'none',
                                            cursor: 'pointer',
                                            padding: '0 24px 0 10px',
                                            height: '28px',
                                            boxSizing: 'border-box',
                                            borderRadius: 6,
                                            width: 'auto'
                                        }}
                                    >
                                        <option value="category">Category</option>
                                        <option value="location">Location</option>
                                        <option value="status">Status</option>
                                    </select>
                                    <i className="bi bi-chevron-down" style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', fontSize: '0.65rem', color: '#64748b', pointerEvents: 'none' }}></i>
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: '2px', background: '#f1f5f9', padding: '2px', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                                <button onClick={() => setChartType('donut')} style={{ border: 'none', background: chartType === 'donut' ? '#fff' : 'transparent', color: chartType === 'donut' ? '#0f172a' : '#64748b', borderRadius: '4px', padding: '3px 7px', cursor: 'pointer', boxShadow: chartType === 'donut' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none', fontSize: '0.82rem', display: 'flex', alignItems: 'center' }} title="Donut Chart"><i className="bi bi-pie-chart"></i></button>
                                <button onClick={() => setChartType('pie')} style={{ border: 'none', background: chartType === 'pie' ? '#fff' : 'transparent', color: chartType === 'pie' ? '#0f172a' : '#64748b', borderRadius: '4px', padding: '3px 7px', cursor: 'pointer', boxShadow: chartType === 'pie' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none', fontSize: '0.82rem', display: 'flex', alignItems: 'center' }} title="Pie Chart"><i className="bi bi-pie-chart-fill"></i></button>
                                <button onClick={() => setChartType('bar')} style={{ border: 'none', background: chartType === 'bar' ? '#fff' : 'transparent', color: chartType === 'bar' ? '#0f172a' : '#64748b', borderRadius: '4px', padding: '3px 7px', cursor: 'pointer', boxShadow: chartType === 'bar' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none', fontSize: '0.82rem', display: 'flex', alignItems: 'center' }} title="Bar Chart"><i className="bi bi-bar-chart"></i></button>
                                <button onClick={() => setChartType('h-bar')} style={{ border: 'none', background: chartType === 'h-bar' ? '#fff' : 'transparent', color: chartType === 'h-bar' ? '#0f172a' : '#64748b', borderRadius: '4px', padding: '3px 7px', cursor: 'pointer', boxShadow: chartType === 'h-bar' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none', fontSize: '0.82rem', display: 'flex', alignItems: 'center' }} title="Horizontal Bar Chart"><i className="bi bi-layout-text-sidebar-reverse"></i></button>
                            </div>
                        </div>
                       
                        {chartType === 'donut' || chartType === 'pie' ? (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1, minHeight: 0 }}>
                                {/* Centered Donut/Pie Chart */}
                                <div style={{ width: '100%', height: '190px', position: 'relative' }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                                            <Pie
                                                data={chartData}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={chartType === 'donut' ? 52 : 0}
                                                outerRadius={78}
                                                paddingAngle={chartType === 'donut' ? 2 : 0}
                                                dataKey="value"
                                                stroke="none"
                                            >
                                                {chartData.map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                formatter={(value) => [value, 'Assets']}
                                                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '0.78rem', padding: '6px 10px' }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    {/* Center Total for Donut */}
                                    {chartType === 'donut' && (
                                        <div style={{
                                            position: 'absolute',
                                            top: '50%',
                                            left: '50%',
                                            transform: 'translate(-50%, -50%)',
                                            textAlign: 'center',
                                            pointerEvents: 'none'
                                        }}>
                                            <div style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 600, letterSpacing: '0.5px', textTransform: 'uppercase' }}>TOTAL</div>
                                            <div style={{ fontSize: '1.35rem', color: '#0f172a', fontWeight: 700, lineHeight: 1.1, marginTop: '2px' }}>{totalChartAssets}</div>
                                        </div>
                                    )}
                                </div>

                                {/* Bottom Centered Legend */}
                                <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '8px 18px', marginTop: '12px', paddingBottom: '2px', maxWidth: '500px' }}>
                                    {chartData.map((entry, index) => (
                                        <div key={index} style={{ display: 'flex', alignItems: 'center', fontSize: '0.78rem', gap: '6px', color: '#475569', fontWeight: 500 }}>
                                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: CHART_COLORS[index % CHART_COLORS.length], flexShrink: 0 }}></div>
                                            <span style={{ whiteSpace: 'nowrap' }} title={entry.name}>
                                                {entry.name} <span style={{ color: '#0f172a', fontWeight: 600, marginLeft: '3px' }}>{entry.value}</span>
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ) : chartType === 'bar' ? (
                            <div style={{ flex: 1, width: '100%', minHeight: 0, height: '240px' }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} angle={-25} textAnchor="end" height={35} />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                                        <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '0.78rem', padding: '6px 10px' }} />
                                        <Bar dataKey="value" radius={[3, 3, 0, 0]} maxBarSize={28}>
                                            {chartData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            <div style={{ flex: 1, width: '100%', minHeight: 0, height: '240px' }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 15, left: 10, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                                        <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                                        <YAxis dataKey="name" type="category" width={85} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                                        <Tooltip cursor={{ fill: '#f8fafc' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', fontSize: '0.78rem', padding: '6px 10px' }} />
                                        <Bar dataKey="value" radius={[0, 3, 3, 0]} maxBarSize={18}>
                                            {chartData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        )}
                    </div>
                </div>
            )}
            {/* ── Needs Attention & Idle Stock Row (Last Row, 50% / 50%) ──── */}
            <div className="dashboard-bottom-split-row">
                <NeedsAttentionPanel />
                <IdleStockWidget />
            </div>
        </div>
    );
};
 
export default AssetDashboardNew;
 
 