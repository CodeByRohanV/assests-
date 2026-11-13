import { showToast } from '../../utils/toastHelper';
import React, { useState, useEffect } from 'react';
import api from '../../api';

const AssetPendingRegistrationsList = () => {
    const [registrations, setRegistrations] = useState([]);
    const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [batchForms, setBatchForms] = useState([]);

    useEffect(() => {
        fetchPendingRegistrations();
    }, []);

    const fetchPendingRegistrations = async () => {
        try {
            const res = await api.get('/procurement/pending-registrations');
            setRegistrations(res.data);
        } catch (error) {
            console.error("Error fetching pending registrations", error);
        }
    };

    const groupedRegistrations = Object.values(registrations.reduce((acc, reg) => {
        const key = `${reg.poNumber}_${reg.categoryId}_${reg.unitPrice}`;
        if (!acc[key]) {
            acc[key] = {
                poNumber: reg.poNumber,
                categoryId: reg.categoryId,
                unitPrice: reg.unitPrice,
                purchaseDate: reg.purchaseDate,
                items: []
            };
        }
        acc[key].items.push(reg);
        return acc;
    }, {}));

    const handleOpenRegisterModal = (group) => {
        setSelectedGroup(group);
        setBatchForms(group.items.map(item => ({
            id: item.id,
            assetTag: '',
            serialNumber: '',
            condition: 'New',
            location: '',
            notes: ''
        })));
        setIsRegisterModalOpen(true);
    };

    const handleBatchFormChange = (index, field, value) => {
        const newForms = [...batchForms];
        newForms[index][field] = value;
        setBatchForms(newForms);
    };

    const handleSubmitRegistration = async (e) => {
        e.preventDefault();
        
        try {
            await api.post(`/procurement/pending-registrations/bulk-complete`, batchForms);
            showToast(`Successfully registered ${batchForms.length} assets in batch!`);
            setIsRegisterModalOpen(false);
            fetchPendingRegistrations();
        } catch (error) {
            console.error("Error completing batch registration", error);
            showToast("Failed to complete batch registration: " + (error.response?.data || error.message));
        }
    };

    return (
        <div className="po-container">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 style={{ margin: 0, color: '#1e293b', fontWeight: '600' }}>Pending Registrations</h4>
            </div>
            
            <div className="alert alert-warning" style={{ backgroundColor: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', borderRadius: '8px' }}>
                <i className="bi bi-exclamation-triangle-fill me-2"></i>
                These assets have been physically received but need details (Serial Number, Location, Condition) before they are fully available in Inventory.
            </div>

            <div className="enterprise-table-wrapper mt-3">
                <table className="enterprise-table">
                    <thead>
                        <tr>
                            <th>PO Number</th>
                            <th>Category ID</th>
                            <th>Unit Price</th>
                            <th>Purchase Date</th>
                            <th>Quantity</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {groupedRegistrations.map((group, index) => (
                            <tr key={index}>
                                <td style={{ fontWeight: '600' }}>{group.poNumber || '-'}</td>
                                <td>{group.categoryId}</td>
                                <td>₹{group.unitPrice?.toFixed(2) || '0.00'}</td>
                                <td>{group.purchaseDate || '-'}</td>
                                <td><span className="badge bg-secondary" style={{ fontSize: '0.85rem', padding: '6px 10px' }}>{group.items.length} Pending</span></td>
                                <td>
                                    <button className="ealm-btn ealm-btn-primary" style={{ padding: '4px 12px', fontSize: '0.85rem' }} onClick={() => handleOpenRegisterModal(group)}>
                                        <i className="bi bi-collection me-1"></i> Register Batch ({group.items.length})
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {groupedRegistrations.length === 0 && (
                            <tr>
                                <td colSpan="6" style={{ textAlign: 'center', padding: '20px' }}>No pending registrations found. All received goods are registered!</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Complete Registration Modal */}
            {isRegisterModalOpen && selectedGroup && (
                <div className="ealm-modal-overlay">
                    <div className="ealm-modal" style={{ maxWidth: '1000px', width: '90%' }}>
                        <div className="ealm-modal-header">
                            <h5>Bulk Register Assets (PO: {selectedGroup.poNumber})</h5>
                            <button type="button" className="btn-close" onClick={() => setIsRegisterModalOpen(false)}></button>
                        </div>
                        <form onSubmit={handleSubmitRegistration}>
                            <div className="ealm-modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                                
                                <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', marginBottom: '24px', border: '1px solid #e2e8f0', display: 'flex', gap: '30px' }}>
                                    <div><strong style={{ color: '#64748b' }}>PO Number:</strong> {selectedGroup.poNumber}</div>
                                    <div><strong style={{ color: '#64748b' }}>Category ID:</strong> {selectedGroup.categoryId}</div>
                                    <div><strong style={{ color: '#64748b' }}>Purchase Price:</strong> ₹{selectedGroup.unitPrice}</div>
                                    <div><strong style={{ color: '#64748b' }}>Batch Size:</strong> {selectedGroup.items.length}</div>
                                </div>

                                <div className="table-responsive">
                                    <table className="table table-bordered table-sm align-middle" style={{ fontSize: '0.9rem' }}>
                                        <thead className="table-light">
                                            <tr>
                                                <th style={{ width: '40px' }}>#</th>
                                                <th>Serial Number</th>
                                                <th>Condition</th>
                                                <th>Location</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {batchForms.map((form, index) => (
                                                <tr key={form.id}>
                                                    <td className="text-center">{index + 1}</td>
                                                    <td>
                                                        <input type="text" className="form-control form-control-sm" value={form.serialNumber} onChange={e => handleBatchFormChange(index, 'serialNumber', e.target.value)} placeholder="Serial Number" />
                                                    </td>
                                                    <td>
                                                        <select className="form-select form-select-sm" value={form.condition} onChange={e => handleBatchFormChange(index, 'condition', e.target.value)}>
                                                            <option value="New">New</option>
                                                            <option value="Good">Good</option>
                                                            <option value="Fair">Fair</option>
                                                            <option value="Poor">Poor</option>
                                                        </select>
                                                    </td>
                                                    <td>
                                                        <input type="text" className="form-control form-control-sm" value={form.location} onChange={e => handleBatchFormChange(index, 'location', e.target.value)} placeholder="Location (Optional)" />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            <div className="ealm-modal-footer">
                                <button type="button" className="ealm-btn ealm-btn-outline me-2" onClick={() => setIsRegisterModalOpen(false)}>Cancel</button>
                                <button type="submit" className="ealm-btn ealm-btn-primary">Register Entire Batch</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AssetPendingRegistrationsList;

