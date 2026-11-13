import { showToast } from '../../utils/toastHelper';
import React, { useState, useEffect } from 'react';
import api from '../../api';
import { formatDateOnly } from '../../utils/DateUtils';

const AssetGoodsReceiptsList = () => {
    const [pos, setPos] = useState([]);
    const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
    const [selectedPo, setSelectedPo] = useState(null);
    const [poItems, setPoItems] = useState([]);
    
    const [receiptForm, setReceiptForm] = useState({
        receiptDate: formatDateOnly(new Date()),
        invoiceReference: '',
        remarks: ''
    });
    
    const [receiveQuantities, setReceiveQuantities] = useState({});
    const [vendors, setVendors] = useState([]);
    const [categories, setCategories] = useState([]);

    useEffect(() => {
        fetchPOs();
        fetchVendors();
        fetchCategories();
    }, []);

    const fetchCategories = async () => {
        try {
            const res = await api.get('/assets/categories');
            setCategories(res.data);
        } catch (error) {
            console.error("Error fetching categories", error);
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

    const getVendorName = (vendorId, vendorObj) => {
        return vendorObj?.vendorName || vendors.find(v => v.id === vendorId)?.vendorName || vendorId || '-';
    };

    const fetchPOs = async () => {
        try {
            const res = await api.get('/asset-purchase-orders');
            // Only show approved or partially received POs for goods receipt
            const eligiblePos = res.data.filter(po => 
                ['APPROVED', 'ORDERED', 'PARTIALLY_RECEIVED'].includes(po.status)
            );
            setPos(eligiblePos);
        } catch (error) {
            console.error("Error fetching POs", error);
        }
    };

    const handleOpenReceiptModal = async (po) => {
        setSelectedPo(po);
        try {
            const res = await api.get(`/asset-purchase-orders/${po.id}/items`);
            setPoItems(res.data);
            
            // Initialize quantities to remaining
            const initialQs = {};
            res.data.forEach(item => {
                const received = item.receivedQuantity || 0;
                const ordered = item.quantity || 0; // Using quantity from AssetPurchaseOrderItem
                initialQs[item.id] = Math.max(0, ordered - received);
            });
            setReceiveQuantities(initialQs);
            
            setReceiptForm({
                receiptDate: formatDateOnly(new Date()),
                invoiceReference: '',
                remarks: ''
            });
            
            setIsReceiptModalOpen(true);
        } catch (error) {
            console.error("Error fetching PO items", error);
        }
    };

    const handleSubmitReceipt = async (e) => {
        e.preventDefault();
        
        // Build items array
        const itemsPayload = poItems.map(item => ({
            purchaseOrderItemId: item.id,
            receivedQuantity: receiveQuantities[item.id] || 0
        })).filter(item => item.receivedQuantity > 0);
        
        if (itemsPayload.length === 0) {
            showToast("Please enter a quantity greater than 0 for at least one item.");
            return;
        }

        try {
            const payload = {
                purchaseOrderId: selectedPo.id,
                ...receiptForm,
                items: itemsPayload
            };

            await api.post('/procurement/goods-receipts', payload);
            showToast("Goods receipt processed successfully. Pending registrations have been created.");
            setIsReceiptModalOpen(false);
            fetchPOs();
        } catch (error) {
            console.error("Error submitting goods receipt", error);
            showToast("Failed to submit goods receipt: " + (error.response?.data || error.message));
        }
    };

    return (
        <div className="po-container">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 style={{ margin: 0, color: '#1e293b', fontWeight: '600' }}>Goods Receipts</h4>
            </div>
            
            <div className="alert alert-info" style={{ backgroundColor: '#f0f9ff', color: '#0369a1', border: '1px solid #bae6fd', borderRadius: '8px' }}>
                <i className="bi bi-info-circle-fill me-2"></i>
                Select an approved Purchase Order below to record a delivery and automatically generate pending registrations for the assets.
            </div>

            <div className="enterprise-table-wrapper mt-3">
                <table className="enterprise-table">
                    <thead>
                        <tr>
                            <th>PO Number</th>
                            <th>Order Date</th>
                            <th>Vendor</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {pos.map(po => (
                            <tr key={po.id}>
                                <td style={{ fontWeight: '600' }}>{po.poNumber}</td>
                                <td>{po.orderDate || '-'}</td>
                                <td>{getVendorName(po.vendorId, po.vendor)}</td>
                                <td>
                                    <span className="status-dot" style={{ background: '#14b8a6' }}></span>
                                    {po.status === 'RECEIVED_PARTIAL_OR_FULL' ? 'Partially/Fully Received' : po.status.replace(/_/g, ' ')}
                                </td>
                                <td>
                                    <button className="ealm-btn ealm-btn-primary" style={{ padding: '4px 12px', fontSize: '0.85rem' }} onClick={() => handleOpenReceiptModal(po)}>
                                        <i className="bi bi-box-arrow-in-down me-1"></i> Receive Goods
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {pos.length === 0 && (
                            <tr>
                                <td colSpan="5" style={{ textAlign: 'center', padding: '20px' }}>No pending or approved Purchase Orders available for receipt.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Goods Receipt Modal */}
            {isReceiptModalOpen && (
                <div className="ealm-modal-overlay">
                    <div className="ealm-modal" style={{ maxWidth: '800px' }}>
                        <div className="ealm-modal-header">
                            <h5>Process Goods Receipt: {selectedPo?.poNumber}</h5>
                            <button type="button" className="btn-close" onClick={() => setIsReceiptModalOpen(false)}></button>
                        </div>
                        <form onSubmit={handleSubmitReceipt}>
                            <div className="ealm-modal-body">
                                <div className="row g-3 mb-4">
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Receipt Date <span className="text-danger">*</span></label>
                                        <input type="date" className="form-control" required value={receiptForm.receiptDate} onChange={e => setReceiptForm({...receiptForm, receiptDate: e.target.value})} />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Invoice / Delivery Reference</label>
                                        <input type="text" className="form-control" value={receiptForm.invoiceReference} onChange={e => setReceiptForm({...receiptForm, invoiceReference: e.target.value})} />
                                    </div>
                                    <div className="col-12">
                                        <label className="form-label fw-bold">Remarks</label>
                                        <textarea className="form-control" rows="2" value={receiptForm.remarks} onChange={e => setReceiptForm({...receiptForm, remarks: e.target.value})}></textarea>
                                    </div>
                                </div>

                                <h6 className="mb-3 fw-bold" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '8px' }}>Line Items to Receive</h6>
                                <table className="table table-bordered table-sm mt-2">
                                    <thead className="table-light">
                                        <tr>
                                            <th>Category</th>
                                            <th>Description</th>
                                            <th>Qty Ordered</th>
                                            <th>Qty Received</th>
                                            <th style={{ width: '150px' }}>Receive Now</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {poItems.map(item => {
                                            const ordered = item.quantity || 0;
                                            const received = item.receivedQuantity || 0;
                                            const remaining = Math.max(0, ordered - received);
                                            const catName = categories.find(c => c.id === item.assetCategoryId)?.name || '-';
                                            
                                            return (
                                                <tr key={item.id}>
                                                    <td>{catName}</td>
                                                    <td>{item.description || '-'}</td>
                                                    <td>{ordered}</td>
                                                    <td>{received}</td>
                                                    <td>
                                                        <input 
                                                            type="number" 
                                                            className="form-control form-control-sm" 
                                                            min="0" 
                                                            max={remaining}
                                                            value={receiveQuantities[item.id] || 0}
                                                            onChange={e => setReceiveQuantities({...receiveQuantities, [item.id]: parseInt(e.target.value) || 0})}
                                                            disabled={remaining === 0}
                                                        />
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                            <div className="ealm-modal-footer">
                                <button type="button" className="ealm-btn ealm-btn-outline me-2" onClick={() => setIsReceiptModalOpen(false)}>Cancel</button>
                                <button type="submit" className="ealm-btn ealm-btn-primary">Process Receipt</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AssetGoodsReceiptsList;

