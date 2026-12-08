import React, { useState, useEffect } from 'react';
import { FiX } from 'react-icons/fi';

const CategoryDrawer = ({ isOpen, onClose, onSave, editingCategory }) => {
    const [activeTab, setActiveTab] = useState('details');
    const [formData, setFormData] = useState({
        name: editingCategory?.name || '',
        code: editingCategory?.code || '',
        parentId: editingCategory?.parentId || '',
        description: editingCategory?.description || '',
        active: editingCategory?.active !== undefined ? editingCategory.active : true,
        depreciationMethod: editingCategory?.depreciationMethod || 'STRAIGHT_LINE',
        usefulLifeMonths: editingCategory?.usefulLifeMonths || 36,
        salvageValue: editingCategory?.salvageValue || 0
    });

    useEffect(() => {
        setActiveTab('details');
        setFormData({
            name: editingCategory?.name || '',
            code: editingCategory?.code || '',
            parentId: editingCategory?.parentId || '',
            description: editingCategory?.description || '',
            active: editingCategory?.active !== undefined ? editingCategory.active : true,
            depreciationMethod: editingCategory?.depreciationMethod || 'STRAIGHT_LINE',
            usefulLifeMonths: editingCategory?.usefulLifeMonths || 36,
            salvageValue: editingCategory?.salvageValue || 0
        });
    }, [editingCategory, isOpen]);

    if (!isOpen) return null;

    const handleSave = (e) => {
        e.preventDefault();
        onSave({ ...editingCategory, ...formData });
    };

    return (
        <div className="catv2-drawer-overlay" onClick={onClose}>
            <div className="catv2-drawer" onClick={e => e.stopPropagation()}>
                <div className="catv2-drawer-header">
                    <h3 className="catv2-drawer-title">
                        {editingCategory ? `Edit Category: ${editingCategory.name}` : 'Add New Category'}
                    </h3>
                    <button className="catv2-drawer-close" onClick={onClose}><FiX /></button>
                </div>

                <div className="catv2-drawer-content">
                    <form id="catv2-drawer-form" onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <div>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Category Name *</label>
                            <input
                                type="text"
                                required
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                                style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: 6, fontSize: 13, boxSizing: 'border-box' }}
                                placeholder="e.g. Hardware, Cloud Infrastructure"
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Category Code *</label>
                            <input
                                type="text"
                                required
                                value={formData.code}
                                onChange={e => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                                style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: 6, fontSize: 13, boxSizing: 'border-box' }}
                                placeholder="e.g. HDW, CLD"
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#334155', marginBottom: 6 }}>Status</label>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <label className="catv2-switch">
                                    <input
                                        type="checkbox"
                                        checked={formData.active}
                                        onChange={e => setFormData({ ...formData, active: e.target.checked })}
                                    />
                                    <span className="catv2-slider"></span>
                                </label>
                                <span style={{ fontSize: 13, color: '#475569' }}>
                                    {formData.active ? 'Active (available for asset tagging)' : 'Inactive (hidden from new forms)'}
                                </span>
                            </div>
                        </div>
                    </form>
                </div>

                <div className="catv2-drawer-footer">
                    <button type="button" className="catv2-btn-secondary" onClick={onClose}>Cancel</button>
                    <button type="submit" form="catv2-drawer-form" className="catv2-btn-primary">Save Changes</button>
                </div>
            </div>
        </div>
    );
};

export default CategoryDrawer;
