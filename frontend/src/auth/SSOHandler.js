/**
 * SSOHandler.js — Scaloz IAM SSO Client
 *
 * Responsibilities:
 * 1. On app load: check if ?scaloz_token=... is in URL → store and clean URL
 * 2. Provide getSSOToken() for reading the stored token
 * 3. Provide redirectToLogin() to bounce to Scaloz IAM with redirect_to param
 * 4. Provide clearSSOToken() for logout
 */

import { getTenantSubdomain } from "../utils/tenant";

const TOKEN_KEY = 'scaloz_token';
const IAM_LOGIN_URL = process.env.REACT_APP_IAM_URL || 'http://localhost:3001';
// eslint-disable-next-line no-unused-vars
const HRMS_URL = process.env.REACT_APP_HRMS_URL || 'http://localhost:3000';

export function getCookie(name) {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)(' + name + ')=([^;]*)'));
  return match ? decodeURIComponent(match[3]) : null;
}

export function setCookie(name, value, days = 7) {
  if (typeof document === 'undefined') return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  const domainPart = window.location.hostname.includes('.localhost')
    ? '; domain=.localhost'
    : window.location.hostname.includes('.')
      ? `; domain=.${window.location.hostname.split('.').slice(-2).join('.')}`
      : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/${domainPart}; SameSite=Lax`;
}

export function getDynamicIAMLoginUrl() {
  const sub = getTenantSubdomain();
  if (!sub) {
    return IAM_LOGIN_URL;
  }
  try {
    const url = new URL(IAM_LOGIN_URL);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      url.hostname = `${sub}.localhost`;
    } else {
      const parts = url.hostname.split('.');
      if (!parts.includes(sub)) {
        url.hostname = `${sub}.${url.hostname}`;
      }
    }
    return url.origin;
  } catch (e) {
    console.error('[SSO] Failed to parse base IAM URL:', e);
    return IAM_LOGIN_URL;
  }
}

/**
 * Check if a token's tenant claim matches the current workspace subdomain.
 */
export function isTokenMatchingCurrentTenant(token) {
  if (!token) return false;
  const currentSubdomain = getTenantSubdomain();
  if (!currentSubdomain) return true; // generic domain (localhost / hrmstest.scaloz.com without tenant)

  const claims = decodeToken(token);
  if (!claims) return true;

  const candidates = [
    claims.tenant,
    claims.tenantCode,
    claims.tenant_code,
    claims.tenantId,
    claims.tenant_id,
    claims.tenantName,
    claims.tenant_name,
    claims.company,
    claims.subdomain
  ].filter(val => val !== undefined && val !== null && String(val).trim() !== "");

  // If token has no tenant claim, allow it
  if (candidates.length === 0) return true;

  const normCurrent = String(currentSubdomain).trim().toLowerCase().replace(/[^a-z0-9]/g, '');

  return candidates.some(cand => {
    const normCand = String(cand).trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normCand) return false;
    return normCand === normCurrent || normCurrent.includes(normCand) || normCand.includes(normCurrent);
  });
}

/**
 * Call this ONCE at app startup (before rendering protected routes).
 * - Checks URL for ?scaloz_token=... (redirect back from IAM after login)
 * - Also checks cookies and localStorage for cross-app SSO persistence
 * - If found, stores in sessionStorage and removes from URL (clean history)
 * Returns the token if found, null otherwise.
 */
export function handleSSOCallback() {
  const params = new URLSearchParams(window.location.search);
  const tokenFromURL = params.get('scaloz_token') || params.get('token') || params.get('access_token');

  // ONLY accept token from:
  //   1. URL param (bounce-back from Scaloz IAM after login)
  //   2. Existing sessionStorage (already authenticated in this tab's session)
  // Do NOT read localStorage or cookies — those persist across tabs/browsers
  // and would allow a new tab to bypass the Scaloz IAM login screen.
  const tokenCandidate =
    tokenFromURL ||
    sessionStorage.getItem(TOKEN_KEY) ||
    sessionStorage.getItem('token');

  if (tokenCandidate && !isTokenExpired(tokenCandidate)) {
    // Cross-tenant protection: verify that the token belongs to the current subdomain workspace
    if (!isTokenMatchingCurrentTenant(tokenCandidate)) {
      console.warn('[SSO] Cross-tenant token detected! Token tenant does not match current workspace subdomain. Discarding token.');
      clearSSOToken();
      return null;
    }

    sessionStorage.removeItem('policies_acknowledged');

    // Save to sessionStorage (tab-scoped). Also write to localStorage/cookie so
    // Scaloz IAM bounce-back works, but we never READ from them on tab init.
    sessionStorage.setItem(TOKEN_KEY, tokenCandidate);
    sessionStorage.setItem('token', tokenCandidate);
    try {
      localStorage.setItem(TOKEN_KEY, tokenCandidate);
      localStorage.setItem('token', tokenCandidate);
      setCookie(TOKEN_KEY, tokenCandidate);
      setCookie('token', tokenCandidate);
    } catch (e) {
      // Storage quota or privacy sandbox exception
    }

    // Decode JWT claims and store them in sessionStorage so all HRMS features work seamlessly
    const claims = decodeToken(tokenCandidate);
    if (claims) {
      // ── Critical: Clear ALL stale identity data from previous sessions ──
      const staleKeys = ['employeeId', 'employeeName', 'role', 'tenantId', 'isSubAdmin', 'moduleAccess', 'userId'];
      staleKeys.forEach(k => {
        sessionStorage.removeItem(k);
        localStorage.removeItem(k);
      });

      const empId = claims.employeeId || claims.sub || claims.email;
      if (empId) {
        sessionStorage.setItem('employeeId', empId);
        sessionStorage.setItem('userId', empId);
      }
      if (claims.name) sessionStorage.setItem('employeeName', claims.name);
      if (claims.role) sessionStorage.setItem('role', claims.role);
      const tenantCode = claims.tenant || claims.tenantId || claims.tenantCode;
      if (tenantCode) {
        const cleanTenantCode = String(tenantCode).replace(/_/g, '-');
        sessionStorage.setItem('tenantId', cleanTenantCode);
      }
      const tenantName = claims.tenantName || claims.tenant_name || claims.company;
      if (tenantName) {
        sessionStorage.setItem('tenantName', tenantName);
      }
      if (claims.isSubAdmin !== undefined && claims.isSubAdmin !== null) {
        sessionStorage.setItem('isSubAdmin', claims.isSubAdmin.toString());
      } else {
        sessionStorage.setItem('isSubAdmin', 'false');
      }
      sessionStorage.setItem('moduleAccess', 'ALL');
      console.log('[SSO] Session initialized — employeeId:', empId, '| tenant:', tenantCode);
    }

    if (tokenFromURL) {
      // Clean the token from the URL so it doesn't linger in browser history
      params.delete('scaloz_token');
      params.delete('token');
      params.delete('access_token');
      const newSearch = params.toString();
      const cleanURL = window.location.pathname + (newSearch ? `?${newSearch}` : '');
      window.history.replaceState({}, document.title, cleanURL);
    }

    return tokenCandidate;
  }

  return null;
}

/**
 * Get the current SSO token from sessionStorage, localStorage, or cookies.
 * Returns null if not authenticated.
 */
export function getSSOToken() {
  // Only read from sessionStorage — tokens do NOT persist across new tabs/browsers.
  // This ensures any new tab or direct URL access requires a fresh login.
  const token =
    sessionStorage.getItem(TOKEN_KEY) ||
    sessionStorage.getItem('token');

  if (token && !isTokenExpired(token) && isTokenMatchingCurrentTenant(token)) {
    return token;
  }
  return null;
}

/**
 * Redirect to Scaloz IAM login page.
 * Passes redirect_to so IAM knows where to bounce back after auth.
 * @param {string} [returnTo] - URL to redirect back to after IAM login (defaults to current page)
 */
export function redirectToLogin(returnTo) {
  const dynamicIAM = getDynamicIAMLoginUrl();
  const cleanCurrentUrl = window.location.origin + window.location.pathname;
  const targetReturn = returnTo || cleanCurrentUrl;
  const iamURL = `${dynamicIAM}/Home?redirect_to=${encodeURIComponent(targetReturn)}`;
  console.log('[SSO] Redirecting to Scaloz IAM Dashboard:', iamURL);
  window.location.href = iamURL;
}

/**
 * Log out: clear token and redirect to IAM login.
 */
export function clearSSOToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem('token');
  sessionStorage.removeItem('employeeId');
  sessionStorage.removeItem('employeeName');
  sessionStorage.removeItem('role');
  sessionStorage.removeItem('tenantId');
  sessionStorage.removeItem('userId');
  sessionStorage.removeItem('isSubAdmin');
  sessionStorage.removeItem('moduleAccess');
  sessionStorage.removeItem('cached_employee_directory');
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem('token');
    localStorage.removeItem('employeeId');
    localStorage.removeItem('employeeName');
    localStorage.removeItem('role');
    localStorage.removeItem('tenantId');
    localStorage.removeItem('userId');
    localStorage.removeItem('cached_employee_directory');
    
    // Clear cookies for root, subdomain, and domain levels
    const hostParts = window.location.hostname.split('.');
    const domainLax = hostParts.length > 1 ? `; domain=.${hostParts.slice(-2).join('.')}` : '';
    const cookiesToClear = [TOKEN_KEY, 'token', 'jwt', 'access_token', 'employeeId', 'tenantId'];
    cookiesToClear.forEach(cName => {
      document.cookie = `${cName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.localhost`;
      document.cookie = `${cName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
      if (domainLax) {
        document.cookie = `${cName}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/${domainLax}`;
      }
    });
  } catch (e) {
    // Ignore storage clear error
  }
  console.log('[SSO] Token cleared — user logged out');
}

/**
 * Decode JWT payload (no verification — just for reading claims client-side).
 * Use this to get tenant, role, employeeId, name etc.
 */
export function decodeToken(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = parts[1];
    const decoded = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return decoded;
  } catch (e) {
    console.error('[SSO] Failed to decode token:', e);
    return null;
  }
}

/**
 * Check if the current token is expired.
 */
export function isTokenExpired(token) {
  if (!token) return true;
  const decoded = decodeToken(token);
  if (!decoded || !decoded.exp) return false;
  return Date.now() / 1000 > decoded.exp;
}
