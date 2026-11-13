import React from 'react';

const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    try {
        const d = new Date(dateStr.includes('T') ? dateStr : dateStr + 'T00:00:00');
        if (isNaN(d)) return dateStr;
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        return `${dd}-${mm}-${d.getFullYear()}`;
    } catch {
        return dateStr;
    }
};

const getStatusBadge = (status) => {
    if (!status) return 'badge-info';
    const s = status.toLowerCase();
    if (s.includes('good') || s.includes('active')) return 'badge-success';
    if (s.includes('repair') || s.includes('maintenance')) return 'badge-warning';
    if (s.includes('lost') || s.includes('missing') || s.includes('bad') || s.includes('broken')) return 'badge-danger';
    return 'badge-info';
};

const getSpecIcon = (key) => {
    const k = key.toLowerCase();
    if (k.includes('ram') || k.includes('memory')) return 'bi-memory';
    if (k.includes('cpu') || k.includes('processor')) return 'bi-cpu';
    if (k.includes('storage') || k.includes('disk') || k.includes('ssd') || k.includes('hdd')) return 'bi-device-hdd';
    if (k.includes('display') || k.includes('screen') || k.includes('resolution')) return 'bi-display';
    if (k.includes('mac') || k.includes('network')) return 'bi-diagram-2';
    if (k.includes('os') || k.includes('system') || k.includes('software')) return 'bi-window';
    if (k.includes('battery') || k.includes('power')) return 'bi-battery-half';
    if (k.includes('gpu') || k.includes('graphics')) return 'bi-gpu-card';
    if (k.includes('color')) return 'bi-palette';
    if (k.includes('weight')) return 'bi-speedometer2';
    return 'bi-check-circle'; // fallback
};

const EmployeeAssetModal = ({ asset, onClose }) => {
    if (!asset) return null;

    const getField = (key) => {
        if (asset.dynamicValues && asset.dynamicValues[key]) return asset.dynamicValues[key];
        return null;
    };

    const assetName = asset.assetName || getField('Asset Model Name') || getField('Model') || getField('Item Name') || getField('Asset Name') || 'Unnamed Asset';
    const status = asset.condition || getField('Condition') || 'Unknown';

    return (
        <div className="ealm-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ backdropFilter: 'blur(4px)', backgroundColor: 'rgba(15, 23, 42, 0.4)' }}>
            <div className="ealm-modal" style={{ maxWidth: 650, borderRadius: 8, overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)' }}>
                
                {/* Premium Gradient Header */}
                <div style={{ background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)', padding: '32px 32px 24px', position: 'relative' }}>
                    <button onClick={onClose} style={{ position: 'absolute', top: 20, right: 20, background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', transition: 'background 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.2)'} onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}>
                        <i className="bi bi-x-lg" style={{ fontSize: '14px' }}></i>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20 }}>
                        <div style={{ width: 64, height: 64, borderRadius: 8, background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '28px', color: '#60a5fa', backdropFilter: 'blur(10px)', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <i className="bi bi-laptop"></i>
                        </div>
                        <div style={{ flex: 1, color: 'white' }}>
                            <h2 style={{ margin: '0 0 8px 0', fontSize: '1.75rem', fontWeight: 600, letterSpacing: '-0.5px' }}>{assetName}</h2>
                            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                                {asset.category?.name && (
                                    <span style={{ background: 'rgba(255,255,255,0.1)', padding: '4px 12px', borderRadius: 8, fontSize: '0.8rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <i className="bi bi-tag" style={{ color: '#94a3b8' }}></i> {asset.category.name}
                                    </span>
                                )}
                                {asset.serialNumber && (
                                    <span style={{ background: 'rgba(255,255,255,0.1)', padding: '4px 12px', borderRadius: 8, fontSize: '0.8rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
                                        <i className="bi bi-hash" style={{ color: '#94a3b8' }}></i> S/N: {asset.serialNumber}
                                    </span>
                                )}
                                <span style={{ background: 'rgba(255,255,255,0.1)', padding: '4px 12px', borderRadius: 8, fontSize: '0.8rem', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6 }}>
                                    <i className="bi bi-calendar-check" style={{ color: '#94a3b8' }}></i> Assigned: {asset.assignedDate ? formatDate(asset.assignedDate) : '-'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Body */}
                <div style={{ padding: '32px', background: '#ffffff', maxHeight: 'calc(85vh - 160px)', overflowY: 'auto' }}>
                    
                    <h4 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#0f172a', margin: '0 0 20px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <i className="bi bi-cpu" style={{ color: '#3b82f6' }}></i> System Specifications
                    </h4>

                    {asset.technicalSpecs && Object.keys(asset.technicalSpecs).length > 0 ? (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 16 }}>
                            {Object.entries(asset.technicalSpecs).map(([key, value]) => (
                                <div key={key} style={{ padding: '16px', background: '#f8fafc', borderRadius: 8, border: '1px solid #f1f5f9', display: 'flex', alignItems: 'flex-start', gap: 16, transition: 'transform 0.2s', cursor: 'default' }} onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'} onMouseLeave={(e) => e.currentTarget.style.transform = 'none'}>
                                    <div style={{ width: 40, height: 40, borderRadius: 8, background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', flexShrink: 0 }}>
                                        <i className={`bi ${getSpecIcon(key)}`}></i>
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 4 }}>
                                            {key}
                                        </div>
                                        <div style={{ fontSize: '1rem', fontWeight: 500, color: '#0f172a', lineHeight: 1.3 }}>
                                            {value || '-'}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div style={{ padding: '40px 20px', textAlign: 'center', background: '#f8fafc', borderRadius: 8, border: '2px dashed #e2e8f0' }}>
                            <div style={{ fontSize: '2rem', color: '#cbd5e1', marginBottom: 12 }}>
                                <i className="bi bi-hardware"></i>
                            </div>
                            <h5 style={{ color: '#475569', fontWeight: 600, margin: '0 0 8px 0' }}>No Specifications Found</h5>
                            <p style={{ color: '#94a3b8', fontSize: '0.9rem', margin: 0 }}>This asset was registered without a detailed hardware profile.</p>
                        </div>
                    )}

                </div>
            </div>
        </div>
    );
};

export default EmployeeAssetModal;
