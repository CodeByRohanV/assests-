import React, { useState, useEffect, useMemo } from 'react';
import api from '../../api';
import { showToast } from '../../utils/toastHelper';

// Category icon mapper helper
const getCategoryIcon = (category) => {
    const c = (category || '').toLowerCase();
    if (c.includes('laptop') || c.includes('macbook')) return 'bi-laptop';
    if (c.includes('monitor') || c.includes('display')) return 'bi-display';
    if (c.includes('mobile') || c.includes('phone')) return 'bi-phone';
    if (c.includes('tablet') || c.includes('ipad')) return 'bi-tablet';
    if (c.includes('keyboard') || c.includes('mouse') || c.includes('accessory')) return 'bi-keyboard';
    return 'bi-box-seam';
};

// Date formatter helper: "12 Mar 2025"
const formatAssignedDate = (dateVal) => {
    if (!dateVal) return '-';
    try {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        let d;
        if (typeof dateVal === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateVal)) {
            const [y, m, day] = dateVal.split('T')[0].split('-');
            d = new Date(parseInt(y), parseInt(m) - 1, parseInt(day));
        } else {
            d = new Date(dateVal);
        }
        if (isNaN(d.getTime())) return String(dateVal);
        const day = String(d.getDate()).padStart(2, '0');
        return `${day} ${months[d.getMonth()]} ${d.getFullYear()}`;
    } catch {
        return String(dateVal);
    }
};

// Initials extractor helper: "Aarav Menon" -> "AM"
const getInitials = (name) => {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const TeamAssetRequests = () => {
    // Role check
    const [roles, setRoles] = useState(() => {
        try {
            return JSON.parse(sessionStorage.getItem('sidebar_roles') || '{}');
        } catch {
            return {};
        }
    });

    useEffect(() => {
        const empId = sessionStorage.getItem("employeeId") || localStorage.getItem("employeeId");
        const token = sessionStorage.getItem("token") || localStorage.getItem("token");
        if (empId && token) {
            api.get(`/access/assigned-ids/${empId}`, {
                headers: { "Authorization": `Bearer ${token}` }
            }).then(res => {
                if (res?.data) {
                    setRoles(prev => ({ ...prev, ...res.data }));
                    sessionStorage.setItem("sidebar_roles", JSON.stringify(res.data));
                }
            }).catch(() => {});
        }
    }, []);
    const userRole = (sessionStorage.getItem('role') || '').toUpperCase();
    const isManagerRole = Boolean(
        roles.manager ||
        roles.hasReports ||
        userRole === 'MANAGER' ||
        userRole === 'ADMIN' ||
        userRole === 'IT_ADMIN' ||
        userRole === 'HR' ||
        roles.hr ||
        roles.admin
    );

    // State
    const [teamData, setTeamData] = useState([]);
    const [loading, setLoading] = useState(true);
    const [apiError, setApiError] = useState(null);
    const [isForbidden, setIsForbidden] = useState(false);

    // Toolbar filters
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('ALL');
    const [viewMode, setViewMode] = useState('person'); // 'person' | 'asset'

    // Selection
    const [selectedMemberId, setSelectedMemberId] = useState(null);

    // Return request confirmation modal
    const [confirmModal, setConfirmModal] = useState({ isOpen: false, asset: null, person: null });
    const [submittingReturn, setSubmittingReturn] = useState(false);
    const [requestedAssetIds, setRequestedAssetIds] = useState(new Set());

    // Debounce search input (200ms)
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchTerm);
        }, 200);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    // Fetch team assets
    const fetchTeamAssets = async () => {
        setLoading(true);
        setApiError(null);
        setIsForbidden(false);

        const currentEmployeeId = sessionStorage.getItem('employeeId') || '';
        try {
            // First call GET /api/team/assets
            let res;
            try {
                res = await api.get('/team/assets', {
                    params: { managerId: currentEmployeeId }
                });
            } catch (errFirst) {
                if (errFirst.response?.status === 403) {
                    setIsForbidden(true);
                    setLoading(false);
                    return;
                }
                // Fallback to /assets/team/{employeeId}
                res = await api.get(`/assets/team/${currentEmployeeId}`);
            }

            const raw = res.data;
            let normalized = [];

            if (Array.isArray(raw)) {
                // Backend returned array of team members
                normalized = raw.map(m => {
                    const cleanRole = (m.role && m.role !== 'Direct Report' && m.role !== 'Team Member') ? m.role : (m.designation || '');
                    return {
                        id: m.id || m.employeeId || m.name,
                        name: m.name || `${m.firstName || ''} ${m.lastName || ''}`.trim() || 'Team Member',
                        role: cleanRole,
                        email: m.email || '',
                        assets: (m.assets || []).map(a => {
                            const dyn = a.dynamicValues || {};
                            const getV = (key) => {
                                const k = Object.keys(dyn).find(k2 => k2.toLowerCase().trim() === key.toLowerCase().trim());
                                return k ? dyn[k] : null;
                            };
                            const modelName = a.name || a.assetModelName || a.assetName || getV('Asset Model Name') || getV('Asset Model') || getV('Model Name') || getV('Model') || getV('Asset Name') || a.category || a.categoryName || 'Asset';
                            const rawSerial = a.serialNumber || getV('Serial Number') || getV('Serial No') || getV('SerialNumber') || (a.assetCode && !String(a.assetCode).startsWith('AST-') ? a.assetCode : '');
                            const serialNumber = (rawSerial && !String(rawSerial).startsWith('AST-')) ? String(rawSerial) : '';

                            return {
                                id: a.id,
                                assetCode: serialNumber,
                                serialNumber: serialNumber,
                                name: modelName,
                                category: a.category || a.categoryName || getV('Category') || getV('Asset Category') || 'General',
                                assignedOn: a.assignedOn || a.assignedDate || null,
                                condition: a.condition === 'needs_check' || String(a.condition).toLowerCase().includes('repair') ? 'needs_check' : 'good',
                                returnRequested: Boolean(a.returnRequested)
                            };
                        })
                    };
                });
            } else if (raw && typeof raw === 'object') {
                // Grouped map: { "Name": [AssetDTO...] }
                normalized = Object.entries(raw).map(([name, assetList], idx) => {
                    const firstAsset = (assetList && assetList[0]) || {};
                    const cleanRole = (firstAsset.role && firstAsset.role !== 'Direct Report' && firstAsset.role !== 'Team Member') ? firstAsset.role : '';
                    return {
                        id: firstAsset.assignedToId || `emp-${idx}`,
                        name: name,
                        role: cleanRole,
                        email: firstAsset.email || `${name.toLowerCase().replace(/\s+/g, '.')}@company.com`,
                        assets: (assetList || []).map(a => {
                            const dyn = a.dynamicValues || {};
                            const getV = (key) => {
                                const k = Object.keys(dyn).find(k2 => k2.toLowerCase().trim() === key.toLowerCase().trim());
                                return k ? dyn[k] : null;
                            };
                            const modelName = a.assetModelName || getV('Asset Model Name') || getV('Asset Model') || getV('Model Name') || getV('Model') || a.assetName || getV('Asset Name') || a.name || a.categoryName || 'Asset';
                            const rawSerial = a.serialNumber || getV('Serial Number') || getV('Serial No') || getV('SerialNumber') || '';
                            const serialNumber = (rawSerial && !String(rawSerial).startsWith('AST-')) ? String(rawSerial) : '';

                            return {
                                id: a.id,
                                assetCode: serialNumber,
                                serialNumber: serialNumber,
                                name: modelName,
                                category: a.categoryName || getV('Category') || getV('Asset Category') || 'General',
                                assignedOn: a.assignedDate || null,
                                condition: (a.condition && (a.condition.toLowerCase().includes('repair') || a.condition.toLowerCase().includes('check') || a.condition.toLowerCase().includes('damaged'))) ? 'needs_check' : 'good',
                                returnRequested: Boolean(a.returnRequested || a.dynamicValues?.returnRequested === 'true')
                            };
                        })
                    };
                });
            }

            setTeamData(normalized);
            if (normalized.length > 0) {
                setSelectedMemberId(prev => (prev && normalized.some(m => m.id === prev)) ? prev : normalized[0].id);
            }

            // Populate requestedAssetIds from data
            const requested = new Set();
            normalized.forEach(m => {
                m.assets.forEach(a => {
                    if (a.returnRequested) requested.add(a.id);
                });
            });
            setRequestedAssetIds(requested);
        } catch (err) {
            console.error('Error fetching team assets:', err);
            if (err.response?.status === 403) {
                setIsForbidden(true);
            } else {
                setApiError('Unable to load team assets. Please check your network and try again.');
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isManagerRole) {
            fetchTeamAssets();
        } else {
            setIsForbidden(true);
            setLoading(false);
        }
    }, [isManagerRole]);

    // Extract all unique categories
    const allCategories = useMemo(() => {
        const catSet = new Set();
        teamData.forEach(m => {
            m.assets.forEach(a => {
                if (a.category) catSet.add(a.category);
            });
        });
        return Array.from(catSet).sort();
    }, [teamData]);

    // Filter members & assets based on search and category
    const filteredMembers = useMemo(() => {
        const query = debouncedSearch.trim().toLowerCase();

        return teamData
            .map(member => {
                // Filter assets by category if selected
                let matchingAssets = member.assets;
                if (selectedCategory !== 'ALL') {
                    matchingAssets = matchingAssets.filter(
                        a => (a.category || '').toLowerCase() === selectedCategory.toLowerCase()
                    );
                }

                return {
                    ...member,
                    filteredAssets: matchingAssets
                };
            })
            .filter(member => {
                // If a category is selected, hide members who have no matching assets
                if (selectedCategory !== 'ALL' && member.filteredAssets.length === 0) {
                    return false;
                }

                // If query is present, check member name, role, or matching asset name/code
                if (query) {
                    const nameMatch = member.name.toLowerCase().includes(query);
                    const roleMatch = (member.role || '').toLowerCase().includes(query);
                    const assetMatch = member.filteredAssets.some(
                        a => a.name.toLowerCase().includes(query) || (a.assetCode || '').toLowerCase().includes(query)
                    );
                    return nameMatch || roleMatch || assetMatch;
                }

                return true;
            });
    }, [teamData, debouncedSearch, selectedCategory]);

    // Keep selected member valid when filters change
    useEffect(() => {
        if (selectedMemberId && filteredMembers.length > 0) {
            if (!filteredMembers.some(m => m.id === selectedMemberId)) {
                setSelectedMemberId(null);
            }
        }
    }, [filteredMembers, selectedMemberId]);

    // Current selected member object
    const selectedMember = useMemo(() => {
        return filteredMembers.find(m => m.id === selectedMemberId) || null;
    }, [filteredMembers, selectedMemberId]);

    // Flattened assets for "By asset" view
    const allFilteredAssets = useMemo(() => {
        const list = [];
        filteredMembers.forEach(member => {
            member.filteredAssets.forEach(asset => {
                list.push({
                    ...asset,
                    heldBy: {
                        id: member.id,
                        name: member.name,
                        role: (member.role && member.role !== 'Direct Report' && member.role !== 'Team Member') ? member.role : '',
                        email: member.email
                    }
                });
            });
        });
        return list;
    }, [filteredMembers]);

    // KPI Values calculated strictly from teamData
    const kpiMetrics = useMemo(() => {
        const totalMembers = teamData.length;
        const totalAssets = teamData.reduce((acc, m) => acc + (m.assets ? m.assets.length : 0), 0);
        const membersWithNoAssets = teamData.filter(m => !m.assets || m.assets.length === 0).length;
        return {
            teamMembers: totalMembers,
            assetsHeld: totalAssets,
            noAssets: membersWithNoAssets
        };
    }, [teamData]);

    // Export report to CSV
    const handleExportReport = () => {
        try {
            const rows = [
                ['Member', 'Role', 'Asset', 'Serial No', 'Category', 'Assigned on', 'Condition']
            ];

            filteredMembers.forEach(m => {
                if (m.filteredAssets.length === 0) {
                    rows.push([m.name, m.role, 'No assets held', '-', '-', '-', '-']);
                } else {
                    m.filteredAssets.forEach(a => {
                        rows.push([
                            m.name,
                            m.role,
                            a.name,
                            a.serialNumber || '-',
                            a.category,
                            formatAssignedDate(a.assignedOn),
                            a.condition === 'needs_check' ? 'Needs check' : 'Good'
                        ]);
                    });
                }
            });

            const csvContent = 'data:text/csv;charset=utf-8,' + rows.map(e => e.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
            const encodedUri = encodeURI(csvContent);
            const link = document.createElement('a');
            link.setAttribute('href', encodedUri);
            link.setAttribute('download', `team_assets_report_${new Date().toISOString().split('T')[0]}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            showToast('Team assets report downloaded successfully.', 'success');
        } catch (err) {
            console.error('Export error:', err);
            showToast('Failed to export team report.', 'error');
        }
    };

    // Return request handler
    const handleConfirmReturn = async () => {
        if (!confirmModal.asset) return;
        const { asset, person } = confirmModal;
        setSubmittingReturn(true);

        try {
            // Call POST /api/team/assets/:assetId/return-request
            try {
                await api.post(`/team/assets/${asset.id}/return-request`);
            } catch (postErr) {
                // Fallback attempt
                await api.put(`/assets/allocations/${asset.id}/request-return`).catch(() => {});
            }

            setRequestedAssetIds(prev => new Set(prev).add(asset.id));
            showToast(`Return requested for ${asset.name} from ${person?.name || 'team member'}.`, 'success');
            setConfirmModal({ isOpen: false, asset: null, person: null });
        } catch (err) {
            console.error('Return request error:', err);
            showToast('Failed to request asset return. Please try again.', 'error');
        } finally {
            setSubmittingReturn(false);
        }
    };

    // ── 403 Forbidden Access State ──
    if (isForbidden) {
        return (
            <div style={{
                minHeight: '70vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#F4F6F9',
                padding: '32px 24px',
                fontFamily: "'Plus Jakarta Sans', sans-serif"
            }}>
                <div style={{
                    background: '#ffffff',
                    border: '1px solid #E0E5EC',
                    borderRadius: '8px',
                    padding: '48px 36px',
                    textAlign: 'center',
                    maxWidth: '480px',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.04)'
                }}>
                    <div style={{
                        width: '64px',
                        height: '64px',
                        borderRadius: '50%',
                        background: '#FEE2E2',
                        color: '#DC2626',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '28px',
                        margin: '0 auto 20px'
                    }}>
                        <i className="bi bi-shield-lock-fill" />
                    </div>
                    <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#1B2530', margin: '0 0 10px' }}>Access Denied</h2>
                    <p style={{ fontSize: '14px', color: '#5B6673', lineHeight: 1.5, margin: '0 0 24px' }}>
                        The Team Assets dashboard is restricted to managers only. You do not have permission to view team asset records.
                    </p>
                    <button
                        onClick={() => window.history.back()}
                        style={{
                            background: '#1D6774',
                            color: '#ffffff',
                            border: 'none',
                            borderRadius: '8px',
                            padding: '12px 24px',
                            fontSize: '14px',
                            fontWeight: 600,
                            cursor: 'pointer'
                        }}
                    >
                        Return to Previous Page
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div style={{
            background: 'transparent',
            minHeight: '100%',
            padding: '8px 0 32px 0',
            boxSizing: 'border-box',
            fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
            color: '#1B2530'
        }}>
            {/* Embedded styles for font, focus ring, animations & custom select */}
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');

                .ta-btn-focus:focus-visible {
                    outline: 2px solid #1D6774 !important;
                    outline-offset: 2px !important;
                }
                .ta-member-item {
                    background: transparent;
                    border: 1px solid transparent;
                    transition: all 0.15s ease;
                }
                .ta-member-item:hover:not([aria-current="true"]) {
                    background: #F7F9FB;
                }
                .ta-member-item[aria-current="true"] {
                    background: #E0F4F5 !important;
                    border-color: #1D6774 !important;
                }
                .ta-table-row {
                    transition: background 0.15s ease;
                }
                .ta-table-row:hover {
                    background: #FAFBFD;
                }
                .ta-skeleton {
                    background: linear-gradient(90deg, #EEF1F5 25%, #E2E7ED 50%, #EEF1F5 75%);
                    background-size: 200% 100%;
                    animation: ta-shimmer 1.5s infinite;
                    border-radius: 6px;
                }
                @keyframes ta-shimmer {
                    0% { background-position: 200% 0; }
                    100% { background-position: -200% 0; }
                }
            `}</style>

            {/* Max width container centered */}
            <div style={{ width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>

                {/* ── 1. Header Row ── */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: '16px'
                }}>
                    <div>
                        <h1 style={{ fontSize: '28px', fontWeight: 700, margin: 0, lineHeight: 1.2, color: '#1B2530' }}>
                            Team Assets
                        </h1>
                        <div style={{ fontSize: '14px', color: '#5B6673', marginTop: '6px' }}>
                            See who in your team holds which asset.
                        </div>
                    </div>
                </div>

                {/* ── 2. Three Stat Cards Row ── */}
                <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '16px',
                    width: '100%'
                }}>
                    {[
                        { label: 'Team members', value: kpiMetrics.teamMembers },
                        { label: 'Assets held by your team', value: kpiMetrics.assetsHeld },
                        { label: 'Members with no assets', value: kpiMetrics.noAssets }
                    ].map((kpi, idx) => (
                        <div
                            key={idx}
                            style={{
                                flex: '1 1 240px',
                                background: '#ffffff',
                                border: '1px solid #E0E5EC',
                                borderRadius: '8px',
                                padding: '16px 20px',
                                boxSizing: 'border-box'
                            }}
                        >
                            {loading ? (
                                <>
                                    <div className="ta-skeleton" style={{ height: '32px', width: '60px', marginBottom: '8px' }} />
                                    <div className="ta-skeleton" style={{ height: '14px', width: '140px' }} />
                                </>
                            ) : (
                                <>
                                    <div style={{ fontSize: '28px', fontWeight: 700, lineHeight: 1.1, color: '#1B2530' }}>
                                        {kpi.value}
                                    </div>
                                    <div style={{ fontSize: '13px', color: '#5B6673', marginTop: '6px' }}>
                                        {kpi.label}
                                    </div>
                                </>
                            )}
                        </div>
                    ))}
                </div>

                {/* ── 3. Toolbar Row ── */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap'
                }}>
                    {/* Search Input */}
                    <div style={{
                        position: 'relative',
                        flex: '1 1 260px',
                        maxWidth: '340px',
                        height: '44px',
                        boxSizing: 'border-box'
                    }}>
                        <i
                            className="bi bi-search"
                            style={{
                                position: 'absolute',
                                left: '14px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: '#5B6673',
                                fontSize: '14px',
                                pointerEvents: 'none'
                            }}
                            aria-hidden="true"
                        />
                        <input
                            type="text"
                            aria-label="Search person or asset"
                            placeholder="Search person or asset..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="ta-btn-focus"
                            style={{
                                width: '100%',
                                height: '44px',
                                boxSizing: 'border-box',
                                background: '#ffffff',
                                border: '1px solid #CBD3DD',
                                borderRadius: '8px',
                                padding: '0 16px 0 38px',
                                fontSize: '14px',
                                color: '#1B2530',
                                outline: 'none'
                            }}
                        />
                        {searchTerm && (
                            <button
                                onClick={() => setSearchTerm('')}
                                aria-label="Clear search"
                                style={{
                                    position: 'absolute',
                                    right: '10px',
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'transparent',
                                    border: 'none',
                                    color: '#5B6673',
                                    cursor: 'pointer',
                                    fontSize: '14px'
                                }}
                            >
                                <i className="bi bi-x-circle-fill" />
                            </button>
                        )}
                    </div>

                    {/* Category Select */}
                    <div style={{ position: 'relative', height: '44px' }}>
                        <select
                            aria-label="Filter by category"
                            value={selectedCategory}
                            onChange={(e) => setSelectedCategory(e.target.value)}
                            className="ta-btn-focus"
                            style={{
                                height: '44px',
                                background: '#ffffff',
                                border: '1px solid #CBD3DD',
                                borderRadius: '8px',
                                padding: '0 36px 0 14px',
                                fontSize: '14px',
                                fontWeight: 500,
                                color: '#1B2530',
                                outline: 'none',
                                cursor: 'pointer',
                                appearance: 'none',
                                minWidth: '150px'
                            }}
                        >
                            <option value="ALL">All Categories</option>
                            {allCategories.map(cat => (
                                <option key={cat} value={cat}>{cat}</option>
                            ))}
                        </select>
                        <i
                            className="bi bi-chevron-down"
                            style={{
                                position: 'absolute',
                                right: '14px',
                                top: '50%',
                                transform: 'translateY(-50%)',
                                color: '#5B6673',
                                fontSize: '12px',
                                pointerEvents: 'none'
                            }}
                            aria-hidden="true"
                        />
                    </div>

                    {/* Segmented Toggle "By person" / "By asset" */}
                    <div
                        role="group"
                        aria-label="View mode toggle"
                        style={{
                            background: '#E6EBF1',
                            padding: '4px',
                            borderRadius: '8px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            height: '44px',
                            boxSizing: 'border-box'
                        }}
                    >
                        <button
                            type="button"
                            aria-pressed={viewMode === 'person'}
                            onClick={() => setViewMode('person')}
                            className="ta-btn-focus"
                            style={{
                                height: '36px',
                                padding: '0 16px',
                                borderRadius: '8px',
                                border: 'none',
                                background: viewMode === 'person' ? '#ffffff' : 'transparent',
                                color: viewMode === 'person' ? '#1B2530' : '#5B6673',
                                fontSize: '14px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                boxShadow: viewMode === 'person' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                                transition: 'all 0.15s ease'
                            }}
                        >
                            By person
                        </button>
                        <button
                            type="button"
                            aria-pressed={viewMode === 'asset'}
                            onClick={() => setViewMode('asset')}
                            className="ta-btn-focus"
                            style={{
                                height: '36px',
                                padding: '0 16px',
                                borderRadius: '8px',
                                border: 'none',
                                background: viewMode === 'asset' ? '#ffffff' : 'transparent',
                                color: viewMode === 'asset' ? '#1B2530' : '#5B6673',
                                fontSize: '14px',
                                fontWeight: 600,
                                cursor: 'pointer',
                                boxShadow: viewMode === 'asset' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                                transition: 'all 0.15s ease'
                            }}
                        >
                            By asset
                        </button>
                    </div>
                </div>

                {/* ── API Error Alert ── */}
                {apiError && (
                    <div style={{
                        background: '#FEF2F2',
                        border: '1px solid #FCA5A5',
                        borderRadius: '8px',
                        padding: '14px 18px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#B91C1C', fontSize: '14px' }}>
                            <i className="bi bi-exclamation-triangle-fill" />
                            <span>{apiError}</span>
                        </div>
                        <button
                            onClick={fetchTeamAssets}
                            className="ta-btn-focus"
                            style={{
                                background: '#B91C1C',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '6px 12px',
                                fontSize: '13px',
                                fontWeight: 600,
                                cursor: 'pointer'
                            }}
                        >
                            Retry
                        </button>
                    </div>
                )}

                {/* ── 4. Main Content Area ── */}
                {loading ? (
                    // Skeleton State
                    <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
                        <div style={{ flex: '1 1 340px', maxWidth: '400px', background: '#ffffff', border: '1px solid #E0E5EC', borderRadius: '8px', padding: '12px' }}>
                            {[1, 2, 3, 4].map(n => (
                                <div key={n} style={{ padding: '14px 16px', display: 'flex', gap: '12px', alignItems: 'center' }}>
                                    <div className="ta-skeleton" style={{ width: '40px', height: '40px', borderRadius: '50%' }} />
                                    <div style={{ flex: 1 }}>
                                        <div className="ta-skeleton" style={{ height: '16px', width: '120px', marginBottom: '6px' }} />
                                        <div className="ta-skeleton" style={{ height: '12px', width: '80px' }} />
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div style={{ flex: '2 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '24px' }}>
                            <div style={{ background: '#ffffff', border: '1px solid #E0E5EC', borderRadius: '8px', padding: '20px 24px' }}>
                                <div className="ta-skeleton" style={{ height: '56px', borderRadius: '8px' }} />
                            </div>
                            <div style={{ background: '#ffffff', border: '1px solid #E0E5EC', borderRadius: '8px', padding: '24px' }}>
                                <div className="ta-skeleton" style={{ height: '240px', borderRadius: '8px' }} />
                            </div>
                        </div>
                    </div>
                ) : teamData.length === 0 ? (
                    // Empty Team State
                    <div style={{
                        background: '#ffffff',
                        border: '1px solid #E0E5EC',
                        borderRadius: '8px',
                        padding: '60px 24px',
                        textAlign: 'center'
                    }}>
                        <i className="bi bi-people" style={{ fontSize: '40px', color: '#94A3B8' }} />
                        <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '14px 0 6px', color: '#1B2530' }}>
                            No one reports to you yet.
                        </h3>
                        <p style={{ fontSize: '14px', color: '#5B6673', margin: 0 }}>
                            Direct reports assigned to your management profile will appear here.
                        </p>
                    </div>
                ) : filteredMembers.length === 0 ? (
                    // No Search / Filter Results State
                    <div style={{
                        background: '#ffffff',
                        border: '1px solid #E0E5EC',
                        borderRadius: '8px',
                        padding: '60px 24px',
                        textAlign: 'center'
                    }}>
                        <i className="bi bi-search" style={{ fontSize: '36px', color: '#94A3B8' }} />
                        <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '14px 0 6px', color: '#1B2530' }}>
                            No matching people or assets
                        </h3>
                        <p style={{ fontSize: '14px', color: '#5B6673', margin: '0 0 20px' }}>
                            Try adjusting your search terms or category filter.
                        </p>
                        <button
                            onClick={() => { setSearchTerm(''); setSelectedCategory('ALL'); }}
                            className="ta-btn-focus"
                            style={{
                                background: '#1D6774',
                                color: '#ffffff',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '10px 18px',
                                fontSize: '14px',
                                fontWeight: 600,
                                cursor: 'pointer'
                            }}
                        >
                            Clear filters
                        </button>
                    </div>
                ) : viewMode === 'person' ? (
                    // ── "By person" Two-Column View ──
                    <div style={{
                        display: 'flex',
                        gap: '24px',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap'
                    }}>
                        {/* ── Left Column: Team Member List ── */}
                        <div style={{
                            flex: '1 1 340px',
                            maxWidth: '400px',
                            width: '100%',
                            background: '#ffffff',
                            border: '1px solid #E0E5EC',
                            borderRadius: '8px',
                            padding: '12px',
                            boxSizing: 'border-box'
                        }}>
                            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                {filteredMembers.map(member => {
                                    const isSelected = member.id === selectedMemberId;
                                    const assetCount = member.filteredAssets.length;
                                    const displayedChips = member.filteredAssets.slice(0, 2);
                                    const extraCount = member.filteredAssets.length - 2;

                                    return (
                                        <li key={member.id} style={{ margin: 0, padding: 0 }}>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedMemberId(member.id)}
                                                aria-current={isSelected ? 'true' : undefined}
                                                className="ta-member-item ta-btn-focus"
                                                style={{
                                                    width: '100%',
                                                    textAlign: 'left',
                                                    padding: '14px 16px',
                                                    borderRadius: '8px',
                                                    cursor: 'pointer',
                                                    display: 'block'
                                                }}
                                            >
                                                {/* Top Line: Avatar + Name/Role + Count Badge */}
                                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                                                        {/* Avatar 40px circular */}
                                                        <div style={{
                                                            width: '40px',
                                                            height: '40px',
                                                            borderRadius: '50%',
                                                            background: '#D9F0EC',
                                                            color: '#075E54',
                                                            fontSize: '14px',
                                                            fontWeight: 700,
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            flexShrink: 0
                                                        }}>
                                                            {getInitials(member.name)}
                                                        </div>

                                                        {/* Name & Role */}
                                                        <div style={{ minWidth: 0 }}>
                                                            <div style={{
                                                                fontSize: '15px',
                                                                fontWeight: 600,
                                                                color: '#1B2530',
                                                                whiteSpace: 'nowrap',
                                                                overflow: 'hidden',
                                                                textOverflow: 'ellipsis'
                                                            }}>
                                                                {member.name}
                                                            </div>
                                                            <div style={{
                                                                fontSize: '13px',
                                                                color: '#5B6673',
                                                                whiteSpace: 'nowrap',
                                                                overflow: 'hidden',
                                                                textOverflow: 'ellipsis'
                                                            }}>
                                                                {member.role && member.role !== 'Direct Report' && member.role !== 'Team Member'
                                                                    ? (member.id ? `${member.role} · ${member.id}` : member.role)
                                                                    : (member.id || member.email || 'Team Member')
                                                                }
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Count Badge 28px high pill */}
                                                    <div style={{
                                                        height: '28px',
                                                        minWidth: '28px',
                                                        padding: '0 10px',
                                                        borderRadius: '9999px',
                                                        background: assetCount > 0 ? '#1D6774' : '#EAEEF3',
                                                        color: assetCount > 0 ? '#ffffff' : '#4A5563',
                                                        fontSize: '13px',
                                                        fontWeight: 700,
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        flexShrink: 0,
                                                        boxSizing: 'border-box'
                                                    }}>
                                                        {assetCount}
                                                    </div>
                                                </div>

                                                {/* Bottom Line: Indented 52px chips */}
                                                <div style={{
                                                    marginLeft: '52px',
                                                    marginTop: '8px',
                                                    display: 'flex',
                                                    flexWrap: 'wrap',
                                                    gap: '6px'
                                                }}>
                                                    {assetCount === 0 ? (
                                                        <span style={{ fontSize: '12px', color: '#5B6673' }}>
                                                            No assets held
                                                        </span>
                                                    ) : (
                                                        <>
                                                            {displayedChips.map((chip, cIdx) => (
                                                                <span
                                                                    key={cIdx}
                                                                    style={{
                                                                        background: '#EEF1F5',
                                                                        color: '#3F4A58',
                                                                        fontSize: '12px',
                                                                        borderRadius: '8px',
                                                                        padding: '3px 8px',
                                                                        lineHeight: 1.3,
                                                                        whiteSpace: 'nowrap'
                                                                    }}
                                                                >
                                                                    {chip.name}
                                                                </span>
                                                            ))}
                                                            {extraCount > 0 && (
                                                                <span
                                                                    style={{
                                                                        background: '#EEF1F5',
                                                                        color: '#3F4A58',
                                                                        fontSize: '12px',
                                                                        borderRadius: '8px',
                                                                        padding: '3px 8px',
                                                                        lineHeight: 1.3,
                                                                        whiteSpace: 'nowrap'
                                                                    }}
                                                                >
                                                                    +{extraCount} more
                                                                </span>
                                                            )}
                                                        </>
                                                    )}
                                                </div>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>

                        {/* ── Right Column: Detail Section ── */}
                        <div style={{
                            flex: '2 1 520px',
                            minWidth: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '24px'
                        }}>
                            {selectedMember ? (
                                <>
                                    {/* Person Summary Card */}
                                    <div style={{
                                        background: '#ffffff',
                                        border: '1px solid #E0E5EC',
                                        borderRadius: '8px',
                                        padding: '20px 24px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        flexWrap: 'wrap',
                                        gap: '16px'
                                    }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                            {/* 56px Avatar (18px initials) */}
                                            <div style={{
                                                width: '56px',
                                                height: '56px',
                                                borderRadius: '50%',
                                                background: '#D9F0EC',
                                                color: '#075E54',
                                                fontSize: '18px',
                                                fontWeight: 700,
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                flexShrink: 0
                                            }}>
                                                {getInitials(selectedMember.name)}
                                            </div>
                                            <div>
                                                <div style={{ fontSize: '20px', fontWeight: 700, color: '#1B2530' }}>
                                                    {selectedMember.name}
                                                </div>
                                                <div style={{ fontSize: '14px', color: '#5B6673', marginTop: '2px' }}>
                                                    {selectedMember.role && selectedMember.role !== 'Direct Report' && selectedMember.role !== 'Team Member'
                                                        ? `${selectedMember.role} · ${selectedMember.email || `${selectedMember.name.toLowerCase().replace(/\s+/g, '.')}@company.com`}`
                                                        : (selectedMember.email || `${selectedMember.name.toLowerCase().replace(/\s+/g, '.')}@company.com`)
                                                    }
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ textAlign: 'right' }}>
                                            <div style={{ fontSize: '28px', fontWeight: 700, color: '#1B2530', lineHeight: 1.1 }}>
                                                {selectedMember.filteredAssets.length}
                                            </div>
                                            <div style={{ fontSize: '13px', color: '#5B6673' }}>
                                                assets held
                                            </div>
                                        </div>
                                    </div>

                                    {/* Assets Table Card */}
                                    <div style={{
                                        background: '#ffffff',
                                        border: '1px solid #E0E5EC',
                                        borderRadius: '8px',
                                        overflow: 'hidden'
                                    }}>
                                        {selectedMember.filteredAssets.length === 0 ? (
                                            <div style={{ padding: '48px 24px', textAlign: 'center', color: '#5B6673', fontSize: '14px' }}>
                                                This person doesn't hold any assets.
                                            </div>
                                        ) : (
                                            <div style={{ overflowX: 'auto', width: '100%' }}>
                                                <table style={{
                                                    width: '100%',
                                                    minWidth: '580px',
                                                    borderCollapse: 'collapse',
                                                    textAlign: 'left'
                                                }}>
                                                    <thead>
                                                        <tr style={{
                                                            height: '48px',
                                                            background: '#F7F9FB',
                                                            borderBottom: '1px solid #E6EAF0'
                                                        }}>
                                                            <th style={{ padding: '0 20px', fontSize: '12px', fontWeight: 700, color: '#5B6673', letterSpacing: '0.02em', width: '38%' }}>Asset</th>
                                                            <th style={{ padding: '0 16px', fontSize: '12px', fontWeight: 700, color: '#5B6673', letterSpacing: '0.02em', width: '22%' }}>Category</th>
                                                            <th style={{ padding: '0 16px', fontSize: '12px', fontWeight: 700, color: '#5B6673', letterSpacing: '0.02em', width: '22%' }}>Assigned on</th>
                                                            <th style={{ padding: '0 20px', fontSize: '12px', fontWeight: 700, color: '#5B6673', letterSpacing: '0.02em', width: '18%' }}>Condition</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {selectedMember.filteredAssets.map(asset => {
                                                            return (
                                                                <tr key={asset.id} className="ta-table-row" style={{ minHeight: '64px', borderTop: '1px solid #E6EAF0' }}>
                                                                    {/* Asset Name + Serial No */}
                                                                    <td style={{ padding: '16px 20px', verticalAlign: 'middle' }}>
                                                                        <div style={{ fontSize: '14px', fontWeight: 600, color: '#1B2530', lineHeight: 1.3 }}>
                                                                            {asset.name}
                                                                        </div>
                                                                        {asset.serialNumber && !String(asset.serialNumber).startsWith('AST-') && (
                                                                            <div style={{ fontSize: '12px', fontWeight: 600, color: '#1D6774', marginTop: '3px' }}>
                                                                                {asset.serialNumber}
                                                                            </div>
                                                                        )}
                                                                    </td>

                                                                    {/* Category */}
                                                                    <td style={{ padding: '16px 16px', fontSize: '14px', color: '#1B2530', verticalAlign: 'middle' }}>
                                                                        {asset.category}
                                                                    </td>

                                                                    {/* Assigned on */}
                                                                    <td style={{ padding: '16px 16px', fontSize: '14px', color: '#1B2530', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                                        {formatAssignedDate(asset.assignedOn)}
                                                                    </td>

                                                                    {/* Condition Pill: nowrap with dot */}
                                                                    <td style={{ padding: '16px 20px', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                                        {asset.condition === 'needs_check' ? (
                                                                            <span style={{
                                                                                display: 'inline-flex',
                                                                                alignItems: 'center',
                                                                                gap: '6px',
                                                                                background: '#FFF1DD',
                                                                                color: '#8A5200',
                                                                                fontSize: '13px',
                                                                                fontWeight: 600,
                                                                                padding: '5px 12px',
                                                                                borderRadius: '9999px',
                                                                                whiteSpace: 'nowrap'
                                                                            }}>
                                                                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#8A5200' }} />
                                                                                Needs check
                                                                            </span>
                                                                        ) : (
                                                                            <span style={{
                                                                                display: 'inline-flex',
                                                                                alignItems: 'center',
                                                                                gap: '6px',
                                                                                background: '#E3F4EA',
                                                                                color: '#1B6B3A',
                                                                                fontSize: '13px',
                                                                                fontWeight: 600,
                                                                                padding: '5px 12px',
                                                                                borderRadius: '9999px',
                                                                                whiteSpace: 'nowrap'
                                                                            }}>
                                                                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#1B6B3A' }} />
                                                                                Good
                                                                            </span>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <div style={{
                                    background: '#ffffff',
                                    border: '1px dashed #CBD3DD',
                                    borderRadius: '8px',
                                    padding: '64px 32px',
                                    textAlign: 'center',
                                    color: '#5B6673'
                                }}>
                                    <i className="bi bi-person-bounding-box" style={{ fontSize: '36px', color: '#94A3B8' }} />
                                    <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#1B2530', margin: '14px 0 6px' }}>
                                        No employee selected
                                    </h3>
                                    <p style={{ fontSize: '14px', margin: 0, color: '#5B6673' }}>
                                        Click on a team member from the list on the left to view their details and assigned assets.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                ) : (
                    // ── "By asset" Full-Width Table View ──
                    <div style={{
                        background: '#ffffff',
                        border: '1px solid #E0E5EC',
                        borderRadius: '8px',
                        overflow: 'hidden'
                    }}>
                        {allFilteredAssets.length === 0 ? (
                            <div style={{ padding: '60px 24px', textAlign: 'center', color: '#5B6673', fontSize: '14px' }}>
                                No assets found for the current filters.
                            </div>
                        ) : (
                            <div style={{ overflowX: 'auto', width: '100%' }}>
                                <table style={{
                                    width: '100%',
                                    minWidth: '680px',
                                    borderCollapse: 'collapse',
                                    textAlign: 'left'
                                }}>
                                    <thead>
                                        <tr style={{
                                            height: '48px',
                                            background: '#F7F9FB',
                                            borderBottom: '1px solid #E6EAF0'
                                        }}>
                                            <th style={{ padding: '0 20px', fontSize: '12px', fontWeight: 700, color: '#5B6673', letterSpacing: '0.02em', width: '30%' }}>Asset</th>
                                            <th style={{ padding: '0 16px', fontSize: '12px', fontWeight: 700, color: '#5B6673', letterSpacing: '0.02em', width: '18%' }}>Category</th>
                                            <th style={{ padding: '0 16px', fontSize: '12px', fontWeight: 700, color: '#5B6673', letterSpacing: '0.02em', width: '22%' }}>Held by</th>
                                            <th style={{ padding: '0 16px', fontSize: '12px', fontWeight: 700, color: '#5B6673', letterSpacing: '0.02em', width: '16%' }}>Assigned on</th>
                                            <th style={{ padding: '0 20px', fontSize: '12px', fontWeight: 700, color: '#5B6673', letterSpacing: '0.02em', width: '14%' }}>Condition</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {allFilteredAssets.map(asset => {
                                            return (
                                                <tr key={asset.id} className="ta-table-row" style={{ minHeight: '64px', borderTop: '1px solid #E6EAF0' }}>
                                                    {/* Asset Name + Serial No */}
                                                    <td style={{ padding: '16px 20px', verticalAlign: 'middle' }}>
                                                        <div style={{ fontSize: '14px', fontWeight: 600, color: '#1B2530' }}>
                                                            {asset.name}
                                                        </div>
                                                        {asset.serialNumber && !String(asset.serialNumber).startsWith('AST-') && (
                                                            <div style={{ fontSize: '12px', fontWeight: 600, color: '#1D6774', marginTop: '3px' }}>
                                                                {asset.serialNumber}
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* Category */}
                                                    <td style={{ padding: '16px 16px', fontSize: '14px', color: '#1B2530', verticalAlign: 'middle' }}>
                                                        {asset.category}
                                                    </td>

                                                    {/* Held By: Avatar + Name */}
                                                    <td style={{ padding: '16px 16px', verticalAlign: 'middle' }}>
                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                            <div style={{
                                                                width: '32px',
                                                                height: '32px',
                                                                borderRadius: '50%',
                                                                background: '#D9F0EC',
                                                                color: '#075E54',
                                                                fontSize: '12px',
                                                                fontWeight: 700,
                                                                display: 'flex',
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                flexShrink: 0
                                                            }}>
                                                                {getInitials(asset.heldBy.name)}
                                                            </div>
                                                            <div style={{ fontSize: '14px', fontWeight: 600, color: '#1B2530' }}>
                                                                {asset.heldBy.name}
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Assigned on */}
                                                    <td style={{ padding: '16px 16px', fontSize: '14px', color: '#1B2530', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                        {formatAssignedDate(asset.assignedOn)}
                                                    </td>

                                                    {/* Condition */}
                                                    <td style={{ padding: '16px 20px', verticalAlign: 'middle', whiteSpace: 'nowrap' }}>
                                                        {asset.condition === 'needs_check' ? (
                                                            <span style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                background: '#FFF1DD',
                                                                color: '#8A5200',
                                                                fontSize: '13px',
                                                                fontWeight: 600,
                                                                padding: '5px 12px',
                                                                borderRadius: '9999px',
                                                                whiteSpace: 'nowrap'
                                                            }}>
                                                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#8A5200' }} />
                                                                Needs check
                                                            </span>
                                                        ) : (
                                                            <span style={{
                                                                display: 'inline-flex',
                                                                alignItems: 'center',
                                                                gap: '6px',
                                                                background: '#E3F4EA',
                                                                color: '#1B6B3A',
                                                                fontSize: '13px',
                                                                fontWeight: 600,
                                                                padding: '5px 12px',
                                                                borderRadius: '9999px',
                                                                whiteSpace: 'nowrap'
                                                            }}>
                                                                <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#1B6B3A' }} />
                                                                Good
                                                            </span>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* ── Request Return Confirmation Modal ── */}
            {confirmModal.isOpen && confirmModal.asset && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'rgba(15, 23, 42, 0.45)',
                        backdropFilter: 'blur(3px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000,
                        padding: '16px'
                    }}
                    onClick={() => { if (!submittingReturn) setConfirmModal({ isOpen: false, asset: null, person: null }); }}
                >
                    <div
                        style={{
                            background: '#ffffff',
                            borderRadius: '8px',
                            border: '1px solid #E0E5EC',
                            width: '100%',
                            maxWidth: '460px',
                            padding: '24px',
                            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)'
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 12px', color: '#1B2530' }}>
                            Confirm Return Request
                        </h3>
                        <p style={{ fontSize: '14px', color: '#5B6673', lineHeight: 1.5, margin: '0 0 24px' }}>
                            Request return of <strong>{confirmModal.asset.name}</strong>{confirmModal.asset.serialNumber && !String(confirmModal.asset.serialNumber).startsWith('AST-') ? ` (${confirmModal.asset.serialNumber})` : ''} from <strong>{confirmModal.person?.name}</strong>?
                        </p>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                            <button
                                type="button"
                                disabled={submittingReturn}
                                onClick={() => setConfirmModal({ isOpen: false, asset: null, person: null })}
                                className="ta-btn-focus"
                                style={{
                                    height: '38px',
                                    padding: '0 16px',
                                    background: '#ffffff',
                                    color: '#5B6673',
                                    border: '1px solid #CBD3DD',
                                    borderRadius: '8px',
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={submittingReturn}
                                onClick={handleConfirmReturn}
                                className="ta-btn-focus"
                                style={{
                                    height: '38px',
                                    padding: '0 18px',
                                    background: '#1D6774',
                                    color: '#ffffff',
                                    border: 'none',
                                    borderRadius: '8px',
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    cursor: submittingReturn ? 'wait' : 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '6px'
                                }}
                            >
                                {submittingReturn ? 'Submitting...' : 'Confirm Request'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TeamAssetRequests;
