import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './ProcurementV2.css';

const formatINR = (val) => {
    if (val === null || val === undefined) return '₹0';
    const num = Number(val);
    const isNegative = num < 0;
    const absVal = Math.abs(num);
    const parts = absVal.toFixed(0).split('.');
    let intPart = parts[0];
    const lastThree = intPart.substring(intPart.length - 3);
    const otherNumbers = intPart.substring(0, intPart.length - 3);
    if (otherNumbers !== '') {
        intPart = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + lastThree;
    }
    return (isNegative ? '-₹' : '₹') + intPart;
};

const formatGainLoss = (val) => {
    if (val === null || val === undefined) return '₹0';
    const num = Number(val);
    if (num > 0) {
        return '+' + formatINR(num);
    }
    return formatINR(num);
};

export default function DisposalDetailPage() {
    const { disposalNumber } = useParams();
    const navigate = useNavigate();

    const [disposal, setDisposal] = useState(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [commentModalOpen, setCommentModalOpen] = useState(false);
    const [commentText, setCommentText] = useState('');
    const [rejectModalOpen, setRejectModalOpen] = useState(false);
    const [rejectReason, setRejectReason] = useState('');

    const token = localStorage.getItem('token') || sessionStorage.getItem('token') || '';

    const fetchDisposal = async () => {
        try {
            setLoading(true);
            const headers = { 'X-Tenant-ID': sessionStorage.getItem('tenantId') || 'rohan-local-dev' };
            if (token) headers['Authorization'] = `Bearer ${token}`;

            if (disposalNumber) {
                const res = await axios.get(`/api/procurement-v2/disposal/${disposalNumber}`, { headers });
                setDisposal(res.data);
            } else {
                const listRes = await axios.get('/api/procurement-v2/disposal?page=0&size=1', { headers });
                const first = listRes.data?.content?.[0] || null;
                if (first?.disposalNumber) {
                    const detailRes = await axios.get(`/api/procurement-v2/disposal/${first.disposalNumber}`, { headers });
                    setDisposal(detailRes.data);
                } else {
                    setDisposal(null);
                }
            }
        } catch (err) {
            console.error('Failed to fetch disposal:', err);
            setDisposal(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDisposal();
    }, [disposalNumber]);

    const handleApprove = async () => {
        if (!disposal?.id) return;
        try {
            setActionLoading(true);
            const headers = { 'X-Tenant-ID': 'rohan-local-dev' };
            if (token) headers['Authorization'] = `Bearer ${token}`;
            await axios.post(`/api/procurement-v2/disposal/${disposal.id}/approve`, {}, { headers });
            await fetchDisposal();
        } catch (err) {
            console.error('Approve failed:', err);
            alert('Approve failed: ' + (err.response?.data?.message || err.message));
        } finally {
            setActionLoading(false);
        }
    };

    const handleReject = async () => {
        if (!disposal?.id || !rejectReason.trim()) return;
        try {
            setActionLoading(true);
            const headers = { 'X-Tenant-ID': 'rohan-local-dev' };
            if (token) headers['Authorization'] = `Bearer ${token}`;
            await axios.post(`/api/procurement-v2/disposal/${disposal.id}/reject`, { reason: rejectReason }, { headers });
            setRejectModalOpen(false);
            setRejectReason('');
            await fetchDisposal();
        } catch (err) {
            console.error('Reject failed:', err);
            alert('Reject failed: ' + (err.response?.data?.message || err.message));
        } finally {
            setActionLoading(false);
        }
    };

    const handleAddComment = async () => {
        if (!disposal?.id || !commentText.trim()) return;
        try {
            setActionLoading(true);
            const headers = { 'X-Tenant-ID': 'rohan-local-dev' };
            if (token) headers['Authorization'] = `Bearer ${token}`;
            await axios.post(`/api/procurement-v2/disposal/${disposal.id}/comment`, { comment: commentText }, { headers });
            setCommentModalOpen(false);
            setCommentText('');
            alert('Comment added to disposal audit log.');
        } catch (err) {
            console.error('Comment failed:', err);
            alert('Comment failed: ' + (err.response?.data?.message || err.message));
        } finally {
            setActionLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="pv2-page" style={{ minHeight: '100vh', background: '#f8fafc', padding: '24px 32px' }}>
                <div className="pv2-card" style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
                    Loading disposal details...
                </div>
            </div>
        );
    }

    if (!disposal) {
        return (
            <div className="pv2-page" style={{ minHeight: '100vh', background: '#f8fafc', padding: '24px 32px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#64748b', marginBottom: '16px' }}>
                    <span style={{ cursor: 'pointer' }} onClick={() => navigate('/procurement')}>Procurement</span>
                    <span>&gt;</span>
                    <span style={{ color: '#0f172a', fontWeight: '500' }}>Disposal</span>
                </div>
                <div className="pv2-card" style={{ padding: '48px 24px', textAlign: 'center' }}>
                    <h3 style={{ margin: '0 0 8px 0', color: '#0f172a', fontSize: '1.1rem' }}>No Disposal Batches Found</h3>
                    <p style={{ margin: 0, color: '#64748b', fontSize: '0.9rem' }}>
                        No asset disposal batches have been created yet.
                    </p>
                </div>
            </div>
        );
    }

    const disp = disposal;

    const isPendingApproval = disp.status === 'PENDING_APPROVAL';
    const isApproved = disp.status === 'APPROVED' || disp.status === 'SALE_RECORDED' || disp.status === 'WIPED' || disp.status === 'CLOSED';

    return (
        <div className="pv2-page" style={{ minHeight: '100vh', background: '#f8fafc', padding: '24px 32px' }}>
            {/* Breadcrumb */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#64748b', marginBottom: '16px' }}>
                <span style={{ cursor: 'pointer' }} onClick={() => navigate('/procurement')}>Procurement</span>
                <span>&gt;</span>
                <span style={{ cursor: 'pointer' }} onClick={() => navigate('/procurement/disposal')}>Disposal</span>
                <span>&gt;</span>
                <span style={{ color: '#0f172a', fontWeight: '500' }}>{disp.disposalNumber}</span>
            </div>

            {/* Eyebrow */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: '700', color: '#0f766e', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '6px' }}>
                <span style={{ display: 'inline-block', width: '6px', height: '6px', backgroundColor: '#0f766e', borderRadius: '1px' }}></span>
                DISPOSAL
            </div>

            {/* Title & Actions Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <h1 style={{ margin: 0, fontSize: '24px', fontWeight: '700', color: '#0f172a' }}>{disp.disposalNumber}</h1>
                        <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '3px 10px',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: '500',
                            backgroundColor: isPendingApproval ? '#e0e7ff' : '#ecfdf5',
                            color: isPendingApproval ? '#3730a3' : '#065f46'
                        }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: isPendingApproval ? '#4f46e5' : '#10b981' }}></span>
                            {isPendingApproval ? 'Pending approval' : (disp.status === 'APPROVED' ? 'Approved' : disp.status)}
                        </span>
                    </div>
                    <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
                        Disposal of {disp.lines?.length || 4} IT assets · End of life
                    </div>
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {isPendingApproval && (
                        <button
                            onClick={() => setRejectModalOpen(true)}
                            disabled={actionLoading}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                padding: '8px 16px',
                                background: '#ffffff',
                                border: '1px solid #e2e8f0',
                                borderRadius: '6px',
                                fontSize: '13px',
                                fontWeight: '500',
                                color: '#334155',
                                cursor: 'pointer',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
                            }}
                        >
                            Reject
                        </button>
                    )}

                    <button
                        onClick={() => setCommentModalOpen(true)}
                        disabled={actionLoading}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '8px 16px',
                            background: '#ffffff',
                            border: '1px solid #e2e8f0',
                            borderRadius: '6px',
                            fontSize: '13px',
                            fontWeight: '500',
                            color: '#334155',
                            cursor: 'pointer',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
                        }}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                        </svg>
                        Add comment
                    </button>

                    {isPendingApproval && (
                        <button
                            onClick={handleApprove}
                            disabled={actionLoading}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                padding: '8px 18px',
                                background: '#0f766e',
                                border: 'none',
                                borderRadius: '6px',
                                fontSize: '13px',
                                fontWeight: '500',
                                color: '#ffffff',
                                cursor: 'pointer',
                                boxShadow: '0 1px 2px rgba(15,118,110,0.2)'
                            }}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12"></polyline>
                            </svg>
                            Approve disposal
                        </button>
                    )}
                </div>
            </div>

            {/* 5-Step Tracker Card */}
            <div style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '18px 32px',
                marginBottom: '24px',
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                    {/* Step 1: Proposed */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            backgroundColor: '#0f766e',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                        }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12"></polyline>
                            </svg>
                        </div>
                        <div>
                            <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>Proposed</div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>{disp.raisedByName || 'Vikram Desai'}</div>
                        </div>
                    </div>

                    {/* Line 1 -> 2 */}
                    <div style={{ flex: 1, height: '2px', backgroundColor: '#0f766e', margin: '0 16px' }}></div>

                    {/* Step 2: Approved */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            backgroundColor: '#0f766e',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                        }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12"></polyline>
                            </svg>
                        </div>
                        <div>
                            <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>Approved</div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>Finance and manager</div>
                        </div>
                    </div>

                    {/* Line 2 -> 3 */}
                    <div style={{ flex: 1, height: '2px', backgroundColor: '#e2e8f0', margin: '0 16px' }}></div>

                    {/* Step 3: Sale / scrap */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            border: '1.5px solid #0f766e',
                            backgroundColor: '#ffffff',
                            color: '#0f766e',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '12px',
                            fontWeight: '600',
                            flexShrink: 0
                        }}>
                            3
                        </div>
                        <div>
                            <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>Sale / scrap</div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>Buyer and price</div>
                        </div>
                    </div>

                    {/* Line 3 -> 4 */}
                    <div style={{ flex: 1, height: '2px', backgroundColor: '#e2e8f0', margin: '0 16px' }}></div>

                    {/* Step 4: Data wipe */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            border: '1.5px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#94a3b8',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '12px',
                            fontWeight: '600',
                            flexShrink: 0
                        }}>
                            4
                        </div>
                        <div>
                            <div style={{ fontSize: '13px', fontWeight: '600', color: '#64748b' }}>Data wipe</div>
                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>Certified</div>
                        </div>
                    </div>

                    {/* Line 4 -> 5 */}
                    <div style={{ flex: 1, height: '2px', backgroundColor: '#e2e8f0', margin: '0 16px' }}></div>

                    {/* Step 5: Closed */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                            width: '28px',
                            height: '28px',
                            borderRadius: '50%',
                            border: '1.5px solid #cbd5e1',
                            backgroundColor: '#ffffff',
                            color: '#94a3b8',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '12px',
                            fontWeight: '600',
                            flexShrink: 0
                        }}>
                            5
                        </div>
                        <div>
                            <div style={{ fontSize: '13px', fontWeight: '600', color: '#64748b' }}>Closed</div>
                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>Write-off posted</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main 2-Column Content Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1fr', gap: '24px' }}>
                {/* Left Column */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    {/* Disposal Request Card */}
                    <div style={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        padding: '20px 24px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                    }}>
                        <h2 style={{ margin: '0 0 16px 0', fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>
                            Disposal request
                        </h2>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '18px 24px' }}>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Disposal type</div>
                                <div style={{ fontSize: '13px', fontWeight: '500', color: '#0f172a' }}>{disp.disposalType}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Reason</div>
                                <div style={{ fontSize: '13px', color: '#0f172a' }}>{disp.reason}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Buyer</div>
                                <div style={{ fontSize: '13px', color: '#0f172a' }}>{disp.buyerName}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Raised by</div>
                                <div style={{ fontSize: '13px', color: '#0f172a' }}>{disp.raisedByName}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Approvals</div>
                                <div style={{ fontSize: '13px', color: '#0f172a' }}>Finance · Manager</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Total gain / loss</div>
                                <div style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a' }}>{formatINR(disp.totalGainLoss)}</div>
                            </div>
                        </div>
                    </div>

                    {/* Assets in this disposal Card */}
                    <div style={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        padding: '20px 24px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                    }}>
                        <h2 style={{ margin: '0 0 16px 0', fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>
                            Assets in this disposal
                        </h2>
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid #e2e8f0' }}>
                                        <th style={{ padding: '8px 12px', fontSize: '11px', fontWeight: '600', color: '#64748b' }}>Asset</th>
                                        <th style={{ padding: '8px 12px', fontSize: '11px', fontWeight: '600', color: '#64748b' }}>Serial / tag</th>
                                        <th style={{ padding: '8px 12px', fontSize: '11px', fontWeight: '600', color: '#64748b', textAlign: 'right' }}>Book value</th>
                                        <th style={{ padding: '8px 12px', fontSize: '11px', fontWeight: '600', color: '#64748b', textAlign: 'right' }}>Sale value</th>
                                        <th style={{ padding: '8px 12px', fontSize: '11px', fontWeight: '600', color: '#64748b', textAlign: 'right' }}>Gain / loss</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {disp.lines?.map((line, idx) => {
                                        const isGain = Number(line.gainLoss) > 0;
                                        return (
                                            <tr key={line.id || idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                                <td style={{ padding: '12px', color: '#0f172a', fontWeight: '400' }}>
                                                    {line.assetNameSnapshot}
                                                </td>
                                                <td style={{ padding: '12px', color: '#64748b' }}>
                                                    {line.serialOrTagSnapshot}
                                                </td>
                                                <td style={{ padding: '12px', textAlign: 'right', color: '#0f172a' }}>
                                                    {formatINR(line.bookValue)}
                                                </td>
                                                <td style={{ padding: '12px', textAlign: 'right', color: '#0f172a' }}>
                                                    {formatINR(line.actualSaleValue)}
                                                </td>
                                                <td style={{
                                                    padding: '12px',
                                                    textAlign: 'right',
                                                    fontWeight: '500',
                                                    color: isGain ? '#16a34a' : '#0f172a'
                                                }}>
                                                    {formatGainLoss(line.gainLoss)}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Right Column */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    {/* Financial impact Card */}
                    <div style={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        padding: '20px 24px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                    }}>
                        <h2 style={{ margin: '0 0 16px 0', fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>
                            Financial impact
                        </h2>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px 20px' }}>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Acquisition cost</div>
                                <div style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a' }}>{formatINR(disp.totalCost)}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Accumulated depreciation</div>
                                <div style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a' }}>{formatINR(disp.totalAccumDep)}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Net book value</div>
                                <div style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a' }}>{formatINR(disp.totalNbv)}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Sale proceeds</div>
                                <div style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a' }}>{formatINR(disp.totalSaleProceeds)}</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Loss on disposal</div>
                                <div style={{ fontSize: '14px', fontWeight: '600', color: '#0f172a' }}>
                                    {disp.totalGainLoss < 0 ? formatINR(Math.abs(disp.totalGainLoss)) : '₹0'}
                                </div>
                            </div>
                            <div>
                                <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px' }}>Posting</div>
                                <div style={{ fontSize: '13px', color: '#64748b' }}>Scaloz Books · pending</div>
                            </div>
                        </div>
                    </div>

                    {/* Next steps Card */}
                    <div style={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        padding: '20px 24px',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                    }}>
                        <h2 style={{ margin: '0 0 16px 0', fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>
                            Next steps
                        </h2>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            {/* Step 1 */}
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                                <div style={{
                                    width: '20px',
                                    height: '20px',
                                    borderRadius: '50%',
                                    backgroundColor: '#f0fdf4',
                                    border: '1px solid #bbf7d0',
                                    color: '#16a34a',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginTop: '2px',
                                    flexShrink: 0
                                }}>
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="20 6 9 17 4 12"></polyline>
                                    </svg>
                                </div>
                                <div>
                                    <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>Certified data wipe</div>
                                    <div style={{ fontSize: '12px', color: '#64748b' }}>Certificates attached per device</div>
                                </div>
                            </div>

                            {/* Step 2 */}
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                                <div style={{
                                    width: '20px',
                                    height: '20px',
                                    borderRadius: '50%',
                                    backgroundColor: '#f0fdf4',
                                    border: '1px solid #bbf7d0',
                                    color: '#16a34a',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginTop: '2px',
                                    flexShrink: 0
                                }}>
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="20 6 9 17 4 12"></polyline>
                                    </svg>
                                </div>
                                <div>
                                    <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>Update asset status</div>
                                    <div style={{ fontSize: '12px', color: '#64748b' }}>Disposed, removed from register</div>
                                </div>
                            </div>

                            {/* Step 3 */}
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                                <div style={{
                                    width: '20px',
                                    height: '20px',
                                    borderRadius: '50%',
                                    backgroundColor: '#f0fdf4',
                                    border: '1px solid #bbf7d0',
                                    color: '#16a34a',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginTop: '2px',
                                    flexShrink: 0
                                }}>
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="20 6 9 17 4 12"></polyline>
                                    </svg>
                                </div>
                                <div>
                                    <div style={{ fontSize: '13px', fontWeight: '600', color: '#0f172a' }}>Post write-off</div>
                                    <div style={{ fontSize: '12px', color: '#64748b' }}>Journal entry in Scaloz Books</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Reject Modal */}
            {rejectModalOpen && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(15,23,42,0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000
                }}>
                    <div style={{
                        background: '#ffffff',
                        borderRadius: '8px',
                        padding: '24px',
                        width: '420px',
                        boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)'
                    }}>
                        <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>
                            Reject Disposal Request
                        </h3>
                        <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#64748b' }}>
                            Please provide a reason for rejecting disposal {disp.disposalNumber}.
                        </p>
                        <textarea
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            rows={3}
                            placeholder="Enter rejection reason..."
                            style={{
                                width: '100%',
                                padding: '8px 12px',
                                border: '1px solid #cbd5e1',
                                borderRadius: '6px',
                                fontSize: '13px',
                                boxSizing: 'border-box',
                                marginBottom: '16px'
                            }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                            <button
                                onClick={() => setRejectModalOpen(false)}
                                style={{
                                    padding: '8px 16px',
                                    background: '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '6px',
                                    fontSize: '13px',
                                    color: '#334155',
                                    cursor: 'pointer'
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleReject}
                                disabled={actionLoading || !rejectReason.trim()}
                                style={{
                                    padding: '8px 16px',
                                    background: '#ef4444',
                                    border: 'none',
                                    borderRadius: '6px',
                                    fontSize: '13px',
                                    color: '#ffffff',
                                    cursor: 'pointer'
                                }}
                            >
                                Reject
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Comment Modal */}
            {commentModalOpen && (
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(15,23,42,0.4)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000
                }}>
                    <div style={{
                        background: '#ffffff',
                        borderRadius: '8px',
                        padding: '24px',
                        width: '420px',
                        boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)'
                    }}>
                        <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>
                            Add Comment
                        </h3>
                        <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: '#64748b' }}>
                            Add a note or comment to the audit trail of {disp.disposalNumber}.
                        </p>
                        <textarea
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            rows={3}
                            placeholder="Enter your comment..."
                            style={{
                                width: '100%',
                                padding: '8px 12px',
                                border: '1px solid #cbd5e1',
                                borderRadius: '6px',
                                fontSize: '13px',
                                boxSizing: 'border-box',
                                marginBottom: '16px'
                            }}
                        />
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                            <button
                                onClick={() => setCommentModalOpen(false)}
                                style={{
                                    padding: '8px 16px',
                                    background: '#ffffff',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '6px',
                                    fontSize: '13px',
                                    color: '#334155',
                                    cursor: 'pointer'
                                }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddComment}
                                disabled={actionLoading || !commentText.trim()}
                                style={{
                                    padding: '8px 16px',
                                    background: '#0f766e',
                                    border: 'none',
                                    borderRadius: '6px',
                                    fontSize: '13px',
                                    color: '#ffffff',
                                    cursor: 'pointer'
                                }}
                            >
                                Submit
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
