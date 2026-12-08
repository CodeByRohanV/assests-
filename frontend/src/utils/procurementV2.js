import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api';

/**
 * Runtime feature flag check for Procurement V2.
 * Enabled by default; only disabled if REACT_APP_PROCUREMENT_V2 === 'false'.
 */
export const isProcurementV2Enabled = () => {
  return process.env.REACT_APP_PROCUREMENT_V2 !== 'false';
};

/**
 * Indian digit grouping formatter: 1188000 -> "₹11,88,000" (or "₹11,88,000.50" if paise present).
 */
export const formatINR = (amount, options = {}) => {
  const { alwaysShowDecimals = false, emptyFallback = '₹0' } = options;
  if (amount === null || amount === undefined || amount === '') {
    return emptyFallback;
  }
  const num = Number(amount);
  if (Number.isNaN(num)) {
    return emptyFallback;
  }
  const isNegative = num < 0;
  const abs = Math.abs(num);
  const hasFraction = Math.round((abs - Math.floor(abs)) * 100) > 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: alwaysShowDecimals ? 2 : 0,
    maximumFractionDigits: (alwaysShowDecimals || hasFraction) ? 2 : 0,
  }).format(abs);
  return `${isNegative ? '−' : ''}₹${formatted}`;
};

/**
 * Compact Indian shorthand for KPI cards: ₹1.26 Cr, ₹52.4 L, ₹84,000.
 */
export const formatINRCompact = (amount) => {
  if (amount === null || amount === undefined || amount === '') {
    return '₹0';
  }
  const num = Number(amount);
  if (Number.isNaN(num)) return '₹0';
  const isNegative = num < 0;
  const abs = Math.abs(num);
  let text;
  if (abs >= 1e7) {
    text = `₹${(abs / 1e7).toFixed(2)} Cr`;
  } else if (abs >= 1e5) {
    const lakhs = abs / 1e5;
    text = `₹${lakhs >= 10 ? lakhs.toFixed(1) : lakhs.toFixed(2).replace(/\.00$/, '')} L`;
  } else {
    text = formatINR(abs);
  }
  return isNegative ? `−${text}` : text;
};

/**
 * Format dates consistently as "DD-MM-YYYY".
 */
export const formatDateIN = (value, emptyFallback = '—') => {
  if (!value) return emptyFallback;
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return String(value);
  }
  const day = String(parsed.getDate()).padStart(2, '0');
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const year = parsed.getFullYear();
  return `${day}-${month}-${year}`;
};

/**
 * Current Indian Financial Year label (April to March), e.g., "2026-27".
 */
export const getCurrentFinancialYear = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  const startYear = d.getMonth() + 1 >= 4 ? d.getFullYear() : d.getFullYear() - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
};

const PermissionsContext = createContext({
  loading: false,
  permissions: [],
  roles: [],
  legalEntities: [],
  actorId: '',
  actorName: '',
  hasPermission: () => false,
  refreshPermissions: () => Promise.resolve(),
});

export const ProcurementPermissionsProvider = ({ children }) => {
  const [state, setState] = useState({
    loading: false,
    permissions: [],
    roles: [],
    legalEntities: [],
    actorId: '',
    actorName: '',
    roleCatalog: [],
  });

  const refreshPermissions = useCallback(async () => {
    if (!isProcurementV2Enabled()) return;
    setState((prev) => ({ ...prev, loading: true }));
    try {
      const resp = await api.get('/procurement-v2/me/permissions');
      const data = resp.data || {};
      setState({
        loading: false,
        permissions: data.permissions || [],
        roles: data.roles || [],
        legalEntities: data.legalEntities || [],
        actorId: data.actorId || '',
        actorName: data.actorName || '',
        roleCatalog: data.roleCatalog || [],
      });
    } catch (err) {
      setState((prev) => ({ ...prev, loading: false }));
    }
  }, []);

  useEffect(() => {
    refreshPermissions();
  }, [refreshPermissions]);

  const hasPermission = useCallback(
    (permCode) => {
      if (!permCode) return true;
      return state.permissions.includes(permCode);
    },
    [state.permissions]
  );

  return (
    <PermissionsContext.Provider value={{ ...state, hasPermission, refreshPermissions }}>
      {children}
    </PermissionsContext.Provider>
  );
};

export const useProcurementPermissions = () => useContext(PermissionsContext);
