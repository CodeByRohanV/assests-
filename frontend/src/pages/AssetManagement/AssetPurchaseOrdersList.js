import { showToast } from '../../utils/toastHelper';
import React, { useState, useEffect } from 'react';
import api from '../../api';

const AssetPurchaseOrdersList = () => {
    const [pos, setPos] = useState([]);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [vendors, setVendors] = useState([]);
    const [categories, setCategories] = useState([]);
    
    // View/Receive State
    const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
    const [selectedPo, setSelectedPo] = useState(null);
    const [poItems, setPoItems] = useState([]);
    const [receiveQuantities, setReceiveQuantities] = useState({});

    const [newPo, setNewPo] = useState({
        vendorId: '',
        expectedDeliveryDate: '',
        notes: '',
        items: [{
            categoryId: '',
            quantityOrdered: 1,
            unitPrice: 0,
            description: ''
        }]
    });

    useEffect(() => {
        fetchPOs();
        fetchVendors();
        fetchCategories();
    }, []);

    const fetchPOs = async () => {
        try {
            const res = await api.get('/asset-purchase-orders');
            setPos(res.data);
        } catch (error) {
            console.error("Error fetching POs", error);
        }
    };

    const fetchVendors = async () => {
        try {
            const res = await api.get('/asset-vendors');
            setVendors(res.data);
        } catch (error) {
            console.error("Error fetching vendors", error);
        }
    };

    const fetchCategories = async () => {
        try {
            const res = await api.get('/assets/categories/roots');
            let data = res.data || [];
            // Retain all active categories
            data = data.filter(c => c.active !== false);
            setCategories(data);
        } catch (error) {
            console.error("Error fetching categories", error);
        }
    };

    const handleCreatePO = async (e) => {
        e.preventDefault();
        try {
            await api.post('/asset-purchase-orders', newPo);
            setIsCreateModalOpen(false);
            fetchPOs();
        } catch (error) {
            console.error("Error creating PO", error);
            showToast("Failed to create PO");
        }
    };

    const handleApprove = async (id) => {
        try {
            await api.put(`/asset-purchase-orders/${id}/status`, { status: 'APPROVED' });
            showToast("Purchase Order approved successfully!");
            fetchPOs();
        } catch (error) {
            console.error("Error approving PO", error);
            showToast("Failed to approve PO");
        }
    };

    const handleViewDetails = async (po) => {
        setSelectedPo(po);
        try {
            const res = await api.get(`/asset-purchase-orders/${po.id}/items`);
            setPoItems(res.data);
            
            // Initialize quantities
            const initialQs = {};
            res.data.forEach(item => {
                initialQs[item.id] = item.quantityOrdered - item.quantityReceived;
            });
            setReceiveQuantities(initialQs);
            setIsDetailsModalOpen(true);
        } catch (error) {
            console.error("Error fetching items", error);
        }
    };

    const handleReceiveItems = async (itemId) => {
        const qty = receiveQuantities[itemId];
        if (qty <= 0) return;
        
        try {
            await api.post(`/asset-purchase-orders/${selectedPo.id}/items/${itemId}/receive`, {
                quantityToReceive: qty
            });
            showToast("Assets received and automatically provisioned into inventory!");
            setIsDetailsModalOpen(false);
            fetchPOs();
        } catch (error) {
            console.error("Error receiving items", error);
            showToast("Failed to receive items: " + error.response?.data);
        }
    };

    const getStatusColor = (status) => {
        switch(status) {
            case 'DRAFT': return '#94a3b8';
            case 'PENDING_APPROVAL': return '#f59e0b';
            case 'APPROVED': return '#3b82f6';
            case 'ORDERED': return '#8b5cf6';
            case 'PARTIALLY_RECEIVED': return '#14b8a6';
            case 'RECEIVED': return '#22c55e';
            case 'RECEIVED_PARTIAL_OR_FULL': return '#14b8a6';
            case 'CANCELLED': return '#ef4444';
            default: return '#64748b';
        }
    };

    const formatStatus = (status) => {
        if (status === 'RECEIVED_PARTIAL_OR_FULL') return 'Partially/Fully Received';
        if (!status) return 'Unknown';
        return status.replace(/_/g, ' ');
    };

    const getVendorName = (vendorId, vendorObj) => {
        return vendorObj?.vendorName || vendors.find(v => v.id === vendorId)?.vendorName || vendorId || '-';
    };

    return (
        <div className="po-container">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 style={{ margin: 0, color: '#1e293b', fontWeight: '600' }}>Purchase Orders</h4>
                <button className="ealm-btn ealm-btn-primary" onClick={() => setIsCreateModalOpen(true)}>
                    <i className="bi bi-plus-lg me-2"></i> Create PO
                </button>
            </div>

            <div className="enterprise-table-wrapper">
                <table className="enterprise-table">
                    <thead>
                        <tr>
                            <th>PO Number</th>
                            <th>Vendor</th>
                            <th>Order Date</th>
                            <th>Total Amount</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {pos.map(po => (
                            <tr key={po.id}>
                                <td style={{ fontWeight: '600' }}>{po.poNumber}</td>
                                <td>{getVendorName(po.vendorId, po.vendor)}</td>
                                <td>{po.orderDate || '-'}</td>
                                <td>₹{po.totalAmount?.toFixed(2)}</td>
                                <td>
                                    <span className="status-dot" style={{ background: getStatusColor(po.status) }}></span>
                                    {formatStatus(po.status)}
                                </td>
                                <td>
                                    <button className="icon-btn-view me-2" style={{ border: 'none', background: 'none', color: '#64748b' }} onClick={() => handleViewDetails(po)} title="View Details">
                                        <i className="bi bi-eye"></i>
                                    </button>
                                    {po.status === 'DRAFT' && (
                                        <button className="ealm-btn ealm-btn-outline" style={{ padding: '2px 8px', fontSize: '0.8rem' }} onClick={() => handleApprove(po.id)}>
                                            Approve
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                        {pos.length === 0 && (
                            <tr>
                                <td colSpan="6" style={{ textAlign: 'center', padding: '20px' }}>No Purchase Orders found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Create PO Modal */}
            {isCreateModalOpen && (
                <div className="ealm-modal-overlay">
                    <div className="ealm-modal" style={{ maxWidth: '700px' }}>
                        <div className="ealm-modal-header">
                            <h5>Create Purchase Order</h5>
                            <button type="button" className="btn-close" onClick={() => setIsCreateModalOpen(false)}></button>
                        </div>
                        <form onSubmit={handleCreatePO}>
                            <div className="ealm-modal-body">
                                <h6 className="mb-3" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '5px' }}>Order Details</h6>
                                <div className="row g-3 mb-4">
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Vendor <span className="text-danger">*</span></label>
                                        <select className="form-select" required value={newPo.vendorId} onChange={e => setNewPo({...newPo, vendorId: e.target.value})}>
                                            <option value="">Select Vendor...</option>
                                            {vendors.map(v => (
                                                <option key={v.id} value={v.id}>{v.vendorName}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Expected Delivery</label>
                                        <input type="date" className="form-control" value={newPo.expectedDeliveryDate} onChange={e => setNewPo({...newPo, expectedDeliveryDate: e.target.value})} />
                                    </div>
                                </div>

                                <div className="d-flex justify-content-between align-items-center mb-3" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '5px' }}>
                                    <h6 className="mb-0">Line Items</h6>
                                    <button 
                                        type="button" 
                                        className="btn btn-sm btn-outline-primary"
                                        onClick={() => setNewPo({
                                            ...newPo, 
                                            items: [...newPo.items, { categoryId: '', quantityOrdered: 1, unitPrice: 0, description: '' }]
                                        })}
                                    >
                                        <i className="bi bi-plus me-1"></i>Add Item
                                    </button>
                                </div>
                                {newPo.items.map((item, index) => (
                                    <div key={index} className="row g-3 mb-3 p-3 position-relative" style={{ background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                                        {newPo.items.length > 1 && (
                                            <button 
                                                type="button"
                                                className="btn-close position-absolute"
                                                style={{ top: '10px', right: '10px', fontSize: '0.7rem' }}
                                                onClick={() => {
                                                    const updatedItems = [...newPo.items];
                                                    updatedItems.splice(index, 1);
                                                    setNewPo({ ...newPo, items: updatedItems });
                                                }}
                                            ></button>
                                        )}
                                        <div className="col-md-3">
                                            <label className="form-label fw-bold">Asset Category <span className="text-danger">*</span></label>
                                            <select className="form-select" required value={item.categoryId} onChange={e => {
                                                const updated = [...newPo.items];
                                                updated[index].categoryId = e.target.value;
                                                setNewPo({...newPo, items: updated});
                                            }}>
                                                <option value="">Select...</option>
                                                {categories.map(c => (
                                                    <option key={c.id} value={c.id}>{c.name}</option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="col-md-4">
                                            <label className="form-label fw-bold">Model</label>
                                            <input type="text" className="form-control" placeholder="e.g. Dell XPS 15" value={item.description} onChange={e => {
                                                const updated = [...newPo.items];
                                                updated[index].description = e.target.value;
                                                setNewPo({...newPo, items: updated});
                                            }} />
                                        </div>
                                        <div className="col-md-2">
                                            <label className="form-label fw-bold">Qty <span className="text-danger">*</span></label>
                                            <input type="number" className="form-control" min="1" required value={item.quantityOrdered} onChange={e => {
                                                const updated = [...newPo.items];
                                                updated[index].quantityOrdered = e.target.value;
                                                setNewPo({...newPo, items: updated});
                                            }} />
                                        </div>
                                        <div className="col-md-3">
                                            <label className="form-label fw-bold">Unit Price (₹) <span className="text-danger">*</span></label>
                                            <input type="number" className="form-control" min="0" step="0.01" required value={item.unitPrice} onChange={e => {
                                                const updated = [...newPo.items];
                                                updated[index].unitPrice = e.target.value;
                                                setNewPo({...newPo, items: updated});
                                            }} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="ealm-modal-footer">
                                <button type="button" className="ealm-btn ealm-btn-outline me-2" onClick={() => setIsCreateModalOpen(false)}>Cancel</button>
                                <button type="submit" className="ealm-btn ealm-btn-primary">
                                    <i className="bi bi-save me-2"></i> Save Purchase Order
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* View PO Details / Receive Modal */}
            {isDetailsModalOpen && selectedPo && (
                <div className="ealm-modal-overlay">
                    <div className="ealm-modal" style={{ maxWidth: '800px' }}>
                        <div className="ealm-modal-header">
                            <h5>Purchase Order Details - {selectedPo.poNumber}</h5>
                            <button type="button" className="btn-close" onClick={() => setIsDetailsModalOpen(false)}></button>
                        </div>
                        <div className="ealm-modal-body">
                            <div className="row mb-4">
                                <div className="col-md-4">
                                    <small className="text-muted d-block">Vendor</small>
                                    <strong>{getVendorName(selectedPo.vendorId, selectedPo.vendor)}</strong>
                                </div>
                                <div className="col-md-4">
                                    <small className="text-muted d-block">Status</small>
                                    <span className="status-dot" style={{ background: getStatusColor(selectedPo.status) }}></span>
                                    {formatStatus(selectedPo.status)}
                                </div>
                                <div className="col-md-4">
                                    <small className="text-muted d-block">Total</small>
                                    <strong>₹{selectedPo.totalAmount?.toFixed(2)}</strong>
                                </div>
                            </div>

                            <h6 className="mb-3" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '5px' }}>Items</h6>
                            <table className="enterprise-table">
                                <thead>
                                    <tr>
                                        <th>Category</th>
                                        <th>Model</th>
                                        <th>Qty Ordered</th>
                                        <th>Qty Received</th>
                                        <th>Receive Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {poItems.map(item => {
                                        const catName = categories.find(c => c.id === item.assetCategoryId)?.name || '-';
                                        const ordered = item.quantity || 0;
                                        const received = item.receivedQuantity || 0;
                                        const remaining = Math.max(0, ordered - received);
                                        const isApprovedOrPartial = selectedPo.status === 'APPROVED' || selectedPo.status === 'RECEIVED_PARTIAL_OR_FULL' || selectedPo.status === 'PARTIALLY_RECEIVED';

                                        return (
                                        <tr key={item.id}>
                                            <td>{catName}</td>
                                            <td>{item.description || '-'}</td>
                                            <td>{ordered}</td>
                                            <td>{received}</td>
                                            <td>
                                                {remaining > 0 && isApprovedOrPartial ? (
                                                    <div className="d-flex align-items-center">
                                                        <input 
                                                            type="number" 
                                                            className="form-control form-control-sm me-2" 
                                                            style={{ width: '70px' }}
                                                            min="1"
                                                            max={remaining}
                                                            value={receiveQuantities[item.id] || 0}
                                                            onChange={e => setReceiveQuantities({...receiveQuantities, [item.id]: parseInt(e.target.value)})}
                                                        />
                                                        <button 
                                                            className="ealm-btn ealm-btn-primary" 
                                                            style={{ padding: '2px 10px', fontSize: '0.8rem' }}
                                                            onClick={() => handleReceiveItems(item.id)}
                                                        >
                                                            Receive
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-muted" style={{ fontSize: '0.85rem' }}>
                                                        {received >= ordered ? "Fully Received" : "Must be APPROVED to receive"}
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    )})}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AssetPurchaseOrdersList;

