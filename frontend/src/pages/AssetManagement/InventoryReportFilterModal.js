import React, { useState } from 'react';

const InventoryReportFilterModal = ({ isOpen, onClose, onGenerate, uniqueCategories, uniqueStatuses, uniqueOwnershipModels }) => {
    const [status, setStatus] = useState('');
    const [category, setCategory] = useState('');
    const [ownershipModel, setOwnershipModel] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    if (!isOpen) return null;

    const handleGenerate = () => {
        const payload = {
            statuses: status ? [status] : [],
            categories: category ? [category] : [],
            ownershipModels: ownershipModel ? [ownershipModel] : [],
            departmentId: '',
            startDate: startDate || null,
            endDate: endDate || null
        };
        onGenerate(payload);
    };

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
            backgroundColor: 'rgba(15, 23, 42, 0.55)', backdropFilter: 'blur(3px)',
            display: 'flex', justifyContent: 'center', alignItems: 'center', 
            zIndex: 1050, padding: '16px'
        }}>
            <div style={{
                background: '#ffffff', 
                borderRadius: '12px', 
                width: '480px', 
                maxWidth: '100%', 
                maxHeight: '90vh',
                overflowY: 'auto',
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                display: 'flex',
                flexDirection: 'column'
            }}>
                {/* Header */}
                <div style={{
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center',
                    padding: '20px 24px',
                    borderBottom: '1px solid #f1f5f9'
                }}>
                    <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 600, color: '#0f172a' }}>
                        Filter Inventory Report
                    </h3>
                    <button 
                        onClick={onClose}
                        style={{
                            background: 'transparent',
                            border: 'none',
                            fontSize: '1.25rem',
                            color: '#94a3b8',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '4px',
                            borderRadius: '6px'
                        }}
                        title="Close"
                    >
                        ✕
                    </button>
                </div>
                
                {/* Body */}
                <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.85rem', fontWeight: 500, color: '#475569' }}>
                            Status
                        </label>
                        <select 
                            value={status} 
                            onChange={(e) => setStatus(e.target.value)}
                            style={{ 
                                width: '100%', padding: '10px 12px', borderRadius: '8px', 
                                border: '1px solid #cbd5e1', fontSize: '0.9rem', color: '#1e293b',
                                outline: 'none', background: '#fff', boxSizing: 'border-box'
                            }}
                        >
                            <option value="">All Statuses</option>
                            {uniqueStatuses.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.85rem', fontWeight: 500, color: '#475569' }}>
                            Category
                        </label>
                        <select 
                            value={category} 
                            onChange={(e) => setCategory(e.target.value)}
                            style={{ 
                                width: '100%', padding: '10px 12px', borderRadius: '8px', 
                                border: '1px solid #cbd5e1', fontSize: '0.9rem', color: '#1e293b',
                                outline: 'none', background: '#fff', boxSizing: 'border-box'
                            }}
                        >
                            <option value="">All Categories</option>
                            {uniqueCategories.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>

                    <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.85rem', fontWeight: 500, color: '#475569' }}>
                            Ownership Model
                        </label>
                        <select 
                            value={ownershipModel} 
                            onChange={(e) => setOwnershipModel(e.target.value)}
                            style={{ 
                                width: '100%', padding: '10px 12px', borderRadius: '8px', 
                                border: '1px solid #cbd5e1', fontSize: '0.9rem', color: '#1e293b',
                                outline: 'none', background: '#fff', boxSizing: 'border-box'
                            }}
                        >
                            <option value="">All Ownership Models</option>
                            {uniqueOwnershipModels.map(o => <option key={o} value={o}>{o}</option>)}
                        </select>
                    </div>

                    <div style={{ display: 'flex', gap: '12px' }}>
                        <div style={{ flex: 1 }}>
                            <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.85rem', fontWeight: 500, color: '#475569' }}>
                                Start Date
                            </label>
                            <input 
                                type="date" 
                                value={startDate} 
                                onChange={(e) => setStartDate(e.target.value)}
                                style={{ 
                                    width: '100%', padding: '9px 12px', borderRadius: '8px', 
                                    border: '1px solid #cbd5e1', fontSize: '0.85rem', color: '#1e293b',
                                    outline: 'none', boxSizing: 'border-box' 
                                }}
                            />
                        </div>
                        <div style={{ flex: 1 }}>
                            <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.85rem', fontWeight: 500, color: '#475569' }}>
                                End Date
                            </label>
                            <input 
                                type="date" 
                                value={endDate} 
                                onChange={(e) => setEndDate(e.target.value)}
                                style={{ 
                                    width: '100%', padding: '9px 12px', borderRadius: '8px', 
                                    border: '1px solid #cbd5e1', fontSize: '0.85rem', color: '#1e293b',
                                    outline: 'none', boxSizing: 'border-box' 
                                }}
                            />
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div style={{ 
                    display: 'flex', 
                    justifyContent: 'flex-end', 
                    gap: '10px', 
                    padding: '16px 24px', 
                    borderTop: '1px solid #f1f5f9',
                    background: '#fafafa',
                    borderBottomLeftRadius: '12px',
                    borderBottomRightRadius: '12px'
                }}>
                    <button 
                        onClick={onClose}
                        style={{ 
                            padding: '9px 16px', background: '#f1f5f9', color: '#475569', 
                            border: '1px solid #e2e8f0', borderRadius: '8px', cursor: 'pointer', 
                            fontWeight: 500, fontSize: '0.9rem' 
                        }}
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={handleGenerate}
                        style={{ 
                            padding: '9px 18px', background: '#2563eb', color: '#ffffff', 
                            border: 'none', borderRadius: '8px', cursor: 'pointer', 
                            fontWeight: 500, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px',
                            boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)'
                        }}
                    >
                        <i className="bi bi-download"></i> Generate CSV
                    </button>
                </div>
            </div>
        </div>
    );
};

export default InventoryReportFilterModal;
