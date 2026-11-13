import { showToast } from '../../utils/toastHelper';
import React, { useState } from 'react';
import api from '../../api';
import { useVendors } from '../../hooks/useVendors';

const AssetVendorsList = () => {
    const { vendors, refetch: fetchVendors } = useVendors();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isEditMode, setIsEditMode] = useState(false);
    const [currentVendor, setCurrentVendor] = useState({
        vendorName: '',
        contactPerson: '',
        email: '',
        phone: '',
        address: '',
        taxId: '',
        status: 'ACTIVE',
        notes: ''
    });



    const handleOpenModal = (vendor = null) => {
        if (vendor) {
            setCurrentVendor(vendor);
            setIsEditMode(true);
        } else {
            setCurrentVendor({
                vendorName: '',
                contactPerson: '',
                email: '',
                phone: '',
                address: '',
                taxId: '',
                status: 'ACTIVE',
                notes: ''
            });
            setIsEditMode(false);
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === 'vendorName') {
            const filteredValue = value.replace(/[^a-zA-Z\s]/g, '');
            setCurrentVendor(prev => ({ ...prev, [name]: filteredValue }));
        } else if (name === 'phone') {
            const filteredValue = value.replace(/[^0-9]/g, '');
            setCurrentVendor(prev => ({ ...prev, [name]: filteredValue }));
        } else {
            setCurrentVendor(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        const vendorNameStr = currentVendor.vendorName || '';
        if (vendorNameStr.trim() !== '' && !/^[a-zA-Z\s]+$/.test(vendorNameStr)) {
            showToast('Vendor Name can only contain letters and spaces.', 'error');
            return;
        }

        try {
            if (isEditMode) {
                await api.put(`/asset-vendors/${currentVendor.id}`, currentVendor);
            } else {
                await api.post('/asset-vendors', currentVendor);
            }
            fetchVendors();
            handleCloseModal();
        } catch (error) {
            console.error('Error saving vendor:', error);
            const errorMessage = error.response?.data && typeof error.response.data === 'string' 
                ? error.response.data 
                : 'Failed to save vendor. Please check connection.';
            showToast(errorMessage, 'error');
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('Are you sure you want to delete this vendor?')) {
            try {
                await api.delete(`/asset-vendors/${id}`);
                fetchVendors();
            } catch (error) {
                console.error('Error deleting vendor:', error);
                showToast('Failed to delete vendor.');
            }
        }
    };

    return (
        <div className="vendors-container">
            <div className="d-flex justify-content-between align-items-center mb-3">
                <h4 style={{ margin: 0, color: '#1e293b', fontWeight: '600' }}>Vendor Directory</h4>
                <button className="ealm-btn ealm-btn-primary" onClick={() => handleOpenModal()}>
                    <i className="bi bi-plus-lg me-2"></i> Add Vendor
                </button>
            </div>

            <div className="enterprise-table-wrapper">
                <table className="enterprise-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>Vendor Name</th>
                            <th>Contact Person</th>
                            <th>Email</th>
                            <th>Phone</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {vendors.map(vendor => (
                            <tr key={vendor.id}>
                                <td>VND-{String(vendor.id).padStart(4, '0')}</td>
                                <td style={{ fontWeight: '500' }}>{vendor.vendorName}</td>
                                <td>{vendor.contactPerson || '-'}</td>
                                <td>{vendor.email || '-'}</td>
                                <td>{vendor.phone || '-'}</td>
                                <td>
                                    <span className="status-dot" style={{ background: vendor.status === 'ACTIVE' ? '#22c55e' : '#ef4444' }}></span>
                                    {vendor.status}
                                </td>
                                <td>
                                    <button className="icon-btn-edit me-2" onClick={() => handleOpenModal(vendor)} title="Edit">
                                        <i className="bi bi-pencil"></i>
                                    </button>
                                    <button className="icon-btn-delete" onClick={() => handleDelete(vendor.id)} title="Delete">
                                        <i className="bi bi-trash"></i>
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {vendors.length === 0 && (
                            <tr>
                                <td colSpan="7" style={{ textAlign: 'center', padding: '20px' }}>No vendors found. Add a new vendor to get started.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Vendor Modal using enterprise styling */}
            {isModalOpen && (
                <div className="ealm-modal-overlay">
                    <div className="ealm-modal" style={{ maxWidth: '600px' }}>
                        <div className="ealm-modal-header">
                            <h5>{isEditMode ? 'Edit Vendor' : 'Add New Vendor'}</h5>
                            <button type="button" className="btn-close" onClick={handleCloseModal}></button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="ealm-modal-body">
                                <div className="row g-3">
                                    <div className="col-md-12">
                                        <label className="form-label fw-bold">Vendor Name <span className="text-danger">*</span></label>
                                        <input type="text" className="form-control" name="vendorName" value={currentVendor.vendorName} onChange={handleChange} required />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Contact Person</label>
                                        <input type="text" className="form-control" name="contactPerson" value={currentVendor.contactPerson} onChange={handleChange} />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Email</label>
                                        <input type="email" className="form-control" name="email" value={currentVendor.email} onChange={handleChange} />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Phone</label>
                                        <input type="text" className="form-control" name="phone" value={currentVendor.phone} onChange={handleChange} />
                                    </div>
                                    <div className="col-md-6">
                                        <label className="form-label fw-bold">Status</label>
                                        <select className="form-select" name="status" value={currentVendor.status} onChange={handleChange}>
                                            <option value="ACTIVE">Active</option>
                                            <option value="INACTIVE">Inactive</option>
                                        </select>
                                    </div>
                                    <div className="col-md-12">
                                        <label className="form-label fw-bold">Address</label>
                                        <textarea className="form-control" name="address" rows="2" value={currentVendor.address} onChange={handleChange}></textarea>
                                    </div>
                                    <div className="col-md-12">
                                        <label className="form-label fw-bold">Notes</label>
                                        <textarea className="form-control" name="notes" rows="2" value={currentVendor.notes} onChange={handleChange}></textarea>
                                    </div>
                                </div>
                            </div>
                            <div className="ealm-modal-footer">
                                <button type="button" className="ealm-btn ealm-btn-outline me-2" onClick={handleCloseModal}>Cancel</button>
                                <button type="submit" className="ealm-btn ealm-btn-primary">
                                    <i className="bi bi-save me-2"></i> {isEditMode ? 'Update Vendor' : 'Save Vendor'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AssetVendorsList;

