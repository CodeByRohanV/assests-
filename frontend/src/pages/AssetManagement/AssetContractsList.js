import { showToast } from '../../utils/toastHelper';
import React, { useState, useEffect } from 'react';
import api from '../../api';

const AssetContractsList = () => {
    const [contracts, setContracts] = useState([]);
    const [vendors, setVendors] = useState([]);
    const [purchaseOrders, setPurchaseOrders] = useState([]);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    
    const [newContract, setNewContract] = useState({
        contractNumber: '',
        contractName: '',
        vendorId: '',
        purchaseOrderId: '',
        contractType: 'PURCHASE',
        startDate: '',
        endDate: '',
        renewalDate: '',
        cost: 0,
        notes: ''
    });

    useEffect(() => {
        fetchContracts();
        fetchVendors();
        fetchPurchaseOrders();
    }, []);

    const fetchContracts = async () => {
        try {
            const res = await api.get('/asset-contracts');
            setContracts(res.data);
        } catch (error) {
            console.error("Error fetching contracts", error);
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

    const fetchPurchaseOrders = async () => {
        try {
            const res = await api.get('/asset-purchase-orders');
            console.log("DEBUG PO PAYLOAD:", res.data);
            setPurchaseOrders(res.data);
        } catch (error) {
            console.error("Error fetching purchase orders", error);
        }
    };

    const handleCreateContract = async (e) => {
        e.preventDefault();
        
        const payload = {
            contractNumber: newContract.contractNumber,
            contractName: newContract.contractName,
            contractType: newContract.contractType,
            startDate: newContract.startDate,
            endDate: newContract.endDate,
            renewalDate: newContract.renewalDate,
            cost: newContract.cost,
            notes: newContract.notes,
            vendor: newContract.vendorId ? { id: newContract.vendorId } : null,
            purchaseOrder: newContract.purchaseOrderId ? { id: newContract.purchaseOrderId } : null,
            status: 'ACTIVE' // Automatically setting to ACTIVE for simplicity, though could be DRAFT
        };
        
        try {
            await api.post('/asset-contracts', payload);
            setIsCreateModalOpen(false);
            fetchContracts();
            
            // reset form
            setNewContract({
                contractNumber: '',
                contractName: '',
                vendorId: '',
                purchaseOrderId: '',
                contractType: 'PURCHASE',
                startDate: '',
                endDate: '',
                renewalDate: '',
                cost: 0,
                notes: ''
            });
        } catch (error) {
            console.error("Error creating contract", error);
            const errorMessage = error.response?.data?.message || error.response?.data?.error || "Failed to create contract";
            showToast(errorMessage, "error");
        }
    };

    const handleDelete = async (id) => {
        if(window.confirm('Are you sure you want to delete this contract?')) {
            try {
                await api.delete(`/asset-contracts/${id}`);
                fetchContracts();
            } catch (error) {
                console.error("Error deleting contract", error);
            }
        }
    };

    const handleRenew = async (contract) => {
        const renewalDate = window.prompt("Enter the new End Date for the renewed contract (YYYY-MM-DD):", contract.endDate);
        if (!renewalDate) return;
        
        const newCostStr = window.prompt("Enter the renewal cost:", contract.cost);
        if (newCostStr === null) return;
        const newCost = parseFloat(newCostStr) || 0;

        try {
            const payload = {
                ...contract,
                contractNumber: contract.contractNumber + '-REV',
                startDate: contract.endDate,
                endDate: renewalDate,
                cost: newCost
            };
            await api.post(`/asset-contracts/${contract.id}/renew`, payload);
            fetchContracts();
            showToast("Contract successfully renewed!");
        } catch (error) {
            console.error("Error renewing contract", error);
            showToast("Failed to renew contract");
        }
    };

    const getStatusColor = (status) => {
        switch(status) {
            case 'DRAFT': return '#94a3b8';
            case 'UNDER_REVIEW': return '#8b5cf6';
            case 'APPROVED': return '#0ea5e9';
            case 'ACTIVE': return '#22c55e';
            case 'EXPIRING': return '#f59e0b';
            case 'RENEWED': return '#3b82f6';
            case 'EXPIRED': return '#ef4444';
            case 'ARCHIVED': return '#475569';
            default: return '#64748b';
        }
    };

    const getVendorName = (vendorObj) => {
        if (vendorObj && vendorObj.vendorName) return vendorObj.vendorName;
        return 'Unknown';
    };

    const getPONumber = (poObj) => {
        if (poObj && poObj.poNumber) return poObj.poNumber;
        return 'N/A';
    };

    return (
        <div className="contracts-container">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 style={{ margin: 0, color: '#1e293b', fontWeight: '600' }}>Contracts & Warranty</h4>
                <button className="ealm-btn ealm-btn-primary" onClick={() => setIsCreateModalOpen(true)}>
                    <i className="bi bi-plus-lg me-2"></i> Add Contract
                </button>
            </div>

            <div className="enterprise-table-wrapper">
                <table className="enterprise-table">
                    <thead>
                        <tr>
                            <th>Contract Number</th>
                            <th>Name</th>
                            <th>Type</th>
                            <th>Vendor</th>
                            <th>Linked PO</th>
                            <th>Start Date</th>
                            <th>End Date</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {contracts.map(contract => (
                            <tr key={contract.id}>
                                <td style={{ fontWeight: '600' }}>{contract.contractNumber}</td>
                                <td>{contract.contractName}</td>
                                <td>
                                    <span style={{ 
                                        background: '#f1f5f9', color: '#475569', padding: '2px 6px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' 
                                    }}>
                                        {contract.contractType}
                                    </span>
                                </td>
                                <td>{getVendorName(contract.vendor)}</td>
                                <td>{getPONumber(contract.purchaseOrder)}</td>
                                <td>{contract.startDate}</td>
                                <td>{contract.endDate}</td>
                                <td>
                                    <span style={{ 
                                        color: getStatusColor(contract.status), fontWeight: 'bold', fontSize: '0.85rem' 
                                    }}>
                                        <i className="bi bi-circle-fill me-1" style={{ fontSize: '0.5rem', verticalAlign: 'middle' }}></i>
                                        {contract.status}
                                    </span>
                                </td>
                                <td>
                                    <button className="btn btn-sm btn-light text-primary me-2" onClick={() => handleRenew(contract)} title="Renew Contract">
                                        <i className="bi bi-arrow-repeat"></i>
                                    </button>
                                    <button className="btn btn-sm btn-light text-danger" onClick={() => handleDelete(contract.id)}>
                                        <i className="bi bi-trash"></i>
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {contracts.length === 0 && (
                            <tr>
                                <td colSpan="10" style={{ textAlign: 'center', padding: '20px' }}>No contracts found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Create Contract Modal */}
            {isCreateModalOpen && (
                <div className="ealm-modal-overlay">
                    <div className="ealm-modal" style={{ maxWidth: '600px' }}>
                        <div className="ealm-modal-header">
                            <h5>Add Contract / Warranty</h5>
                            <button type="button" className="btn-close" onClick={() => setIsCreateModalOpen(false)}></button>
                        </div>
                        <form onSubmit={handleCreateContract}>
                            <div className="ealm-modal-body">
                                <div className="row g-3">
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Contract Number <span className="text-danger">*</span></label>
                                        <input type="text" className="form-control" required value={newContract.contractNumber} onChange={e => setNewContract({...newContract, contractNumber: e.target.value})} placeholder="e.g. CTR-2026-001" />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Contract Name <span className="text-danger">*</span></label>
                                        <input type="text" className="form-control" required value={newContract.contractName} onChange={e => setNewContract({...newContract, contractName: e.target.value})} placeholder="e.g. Dell Laptops 3YR Warranty" />
                                    </div>
                                    
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Contract Type <span className="text-danger">*</span></label>
                                        <select className="form-select" required value={newContract.contractType} onChange={e => setNewContract({...newContract, contractType: e.target.value})}>
                                            <option value="PURCHASE">Purchase Agreement</option>
                                            <option value="WARRANTY">Warranty</option>
                                            <option value="AMC">Annual Maintenance Contract (AMC)</option>
                                            <option value="LEASE">Lease Agreement</option>
                                            <option value="RENTAL">Rental Agreement</option>
                                            <option value="SLA">Service SLA</option>
                                        </select>
                                    </div>
                                    
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Vendor <span className="text-danger">*</span></label>
                                        <select className="form-select" required value={newContract.vendorId} onChange={e => setNewContract({...newContract, vendorId: e.target.value})}>
                                            <option value="">Select Vendor...</option>
                                            {vendors.map(v => (
                                                <option key={v.id} value={v.id}>{v.vendorName}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="col-md-12">
                                        <label className="form-label fw-bold">Linked Purchase Order <span className="text-muted">(Optional)</span></label>
                                        <select className="form-select" value={newContract.purchaseOrderId} onChange={e => setNewContract({...newContract, purchaseOrderId: e.target.value})}>
                                            <option value="">Select Purchase Order...</option>
                                            {purchaseOrders.map(po => {
                                                const vendor = vendors.find(v => v.id === po.vendorId);
                                                const vendorName = vendor ? vendor.vendorName : 'Unknown Vendor';
                                                const date = po.orderDate || po.createdAt || 'N/A';
                                                const firstItemName = po.primaryItemName;
                                                
                                                return (
                                                    <option key={po.id} value={po.id}>
                                                        {po.poNumber} | {date} | {vendorName} | {firstItemName} (₹{po.totalAmount?.toLocaleString('en-IN') || '0.00'})
                                                    </option>
                                                );
                                            })}
                                        </select>
                                        <small className="text-muted">Linking a PO will automatically attach this contract to assets received from it.</small>
                                    </div>
                                    
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Start Date</label>
                                        <input type="date" className="form-control" value={newContract.startDate} onChange={e => setNewContract({...newContract, startDate: e.target.value})} />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">End Date</label>
                                        <input type="date" className="form-control" value={newContract.endDate} onChange={e => setNewContract({...newContract, endDate: e.target.value})} />
                                    </div>

                                    <div className="col-md-12">
                                        <label className="form-label fw-bold">Cost ($)</label>
                                        <input type="number" className="form-control" value={newContract.cost} onChange={e => setNewContract({...newContract, cost: parseFloat(e.target.value)})} />
                                    </div>
                                    <div className="col-12">
                                        <label className="form-label fw-bold">Notes</label>
                                        <textarea className="form-control" rows="2" value={newContract.notes} onChange={e => setNewContract({...newContract, notes: e.target.value})}></textarea>
                                    </div>
                                </div>
                            </div>
                            <div className="ealm-modal-footer">
                                <button type="button" className="ealm-btn ealm-btn-outline me-2" onClick={() => setIsCreateModalOpen(false)}>Cancel</button>
                                <button type="submit" className="ealm-btn ealm-btn-primary">Save Contract</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AssetContractsList;

