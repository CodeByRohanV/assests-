import { useState, useEffect } from 'react';
import api from '../api';

export const useVendors = () => {
    const [vendors, setVendors] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const fetchVendors = async () => {
        setLoading(true);
        try {
            const response = await api.get('/asset-vendors');
            setVendors(response.data);
            setError(null);
        } catch (err) {
            console.error('Error fetching vendors:', err);
            setError(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchVendors();
    }, []);

    return { vendors, loading, error, refetch: fetchVendors };
};

