import axios from "axios";
import { getSSOToken, redirectToLogin } from "./auth/SSOHandler";
import { getTenantSubdomain } from "./utils/tenant";

// Intercept sessionStorage.getItem("token") to return the SSO token ("scaloz_token") if present
const originalGetItem = sessionStorage.getItem;
sessionStorage.getItem = function (key) {
  if (key === "token") {
    return originalGetItem.call(sessionStorage, "scaloz_token") || originalGetItem.call(sessionStorage, "token");
  }
  return originalGetItem.apply(sessionStorage, arguments);
};

const getApiBaseUrl = () => {
  if (process.env.REACT_APP_API_BASE_URL) {
    return process.env.REACT_APP_API_BASE_URL;
  }

  const { protocol, hostname, port } = window.location;

  if (hostname.includes('localhost') || hostname === '127.0.0.1') {
    // Always route to local backend on port 8084
    return `${protocol}//localhost:8084/api`;
  }

  const portStr = port ? `:${port}` : '';
  return `${protocol}//${hostname}${portStr}/api`;
};

const API_BASE_URL = getApiBaseUrl();

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// ── Request Interceptor: Attach Scaloz IAM token & sanitize URL duplicates ───
api.interceptors.request.use(
  (config) => {
    // Prevent duplicate /api/api/ prefix if url starts with /api/ while baseURL ends with /api
    if (config.url && config.baseURL && config.baseURL.endsWith("/api") && config.url.startsWith("/api/")) {
      config.url = config.url.substring(4);
    }

    // When sending FormData, let browser/Axios set boundary automatically
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }

    const url = config.url || "";
    const isCandidateOnboarding = url.includes("/v1/auth/") ||
      url.includes("/v1/applicants") ||
      url.includes("/v1/preonboarding") ||
      window.location.pathname.startsWith("/onboarding");

    // For candidate onboarding, prioritize applicant JWT token stored in sessionStorage
    const applicantToken = sessionStorage.getItem("token");
    const ssoToken = getSSOToken();
    const legacyToken = sessionStorage.getItem("token");

    const rawToken = isCandidateOnboarding
      ? (applicantToken || ssoToken || legacyToken)
      : (ssoToken || legacyToken);

    if (rawToken) {
      // Strip any accidental surrounding quotes
      const token = rawToken.startsWith('"') && rawToken.endsWith('"')
        ? rawToken.slice(1, -1)
        : rawToken;
      config.headers.Authorization = `Bearer ${token}`;
    }

    let tokenTenant = sessionStorage.getItem("tenantId") || localStorage.getItem("tenantId");
    if (!tokenTenant && rawToken && rawToken.split(".").length === 3) {
      try {
        const claims = JSON.parse(atob(rawToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        tokenTenant = claims.tenant || claims.tenantId || claims.tenantCode || "";
      } catch (e) {
        // Ignore malformed token
      }
    }
    const tenant = (tokenTenant && String(tokenTenant).trim()) || getTenantSubdomain();
    if (tenant) {
      config.headers["X-Tenant-ID"] = tenant;
      config.headers["tenant-id"] = tenant;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// ── Response Interceptor: Handle 401 Unauthorized ─────────────────────────────
// IMPORTANT: Only trigger logout if the CORE auth/token itself is invalid.
// Non-critical endpoints (sidebar widgets, policies, profile, asset management) returning 401
// should NOT cause a full logout — they may fail legitimately for new/unlinked users.
const NON_CRITICAL_401_PATHS = [
  '/api/policies',
  '/api/profile',
  '/api/task-counts',
  '/api/v1/holidays',
  '/api/v1/dashboard',
  '/api/assets',
  '/assets/maintenance/counts',
  '/assets/audit-logs',
];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const errText = error.response?.data?.error || error.response?.data?.message || '';
    const isLocalStandalone = typeof window !== 'undefined' &&
      (window.location.hostname.includes('localhost') || window.location.hostname === '127.0.0.1');

    if (isLocalStandalone && (status === 401 || (status === 403 && String(errText).includes('Cross-tenant access denied')))) {
      const originalConfig = error.config;
      const currentAuth = originalConfig?.headers?.Authorization || '';
      if (originalConfig && !originalConfig._devFallbackRetried && !currentAuth.includes('standalone-dev-token')) {
        originalConfig._devFallbackRetried = true;
        sessionStorage.setItem('token', 'standalone-dev-token');
        sessionStorage.setItem('scaloz_token', 'standalone-dev-token');
        localStorage.removeItem('scaloz_token');
        localStorage.removeItem('token');
        originalConfig.headers = {
          ...originalConfig.headers,
          Authorization: 'Bearer standalone-dev-token',
        };
        console.warn('[Standalone] Stale/mismatched token cleared; retrying with standalone-dev-token:', originalConfig.url);
        return api(originalConfig);
      }
    }

    if (status === 401) {
      const requestUrl = error.config?.url || '';
      const isCandidateOnboarding = requestUrl.includes('/v1/auth/send-otp') ||
        requestUrl.includes('/v1/auth/verify-otp') ||
        requestUrl.includes('/v1/applicants') ||
        requestUrl.includes('/v1/preonboarding') ||
        window.location.pathname.startsWith('/onboarding');

      if (isCandidateOnboarding) {
        console.warn('[Onboarding] 401 on candidate onboarding route, skipping SSO redirect:', requestUrl);
        return Promise.reject(error);
      }

      const isNonCritical = NON_CRITICAL_401_PATHS.some(p => requestUrl.includes(p));

      if (isNonCritical) {
        // Log but don't force logout — these are optional dashboard/asset widgets
        console.warn('[SSO] 401 on non-critical endpoint, ignoring:', requestUrl);
        return Promise.reject(error);
      }

      if (isLocalStandalone) {
        console.warn('[Standalone] 401 in standalone mode, skipping IAM redirect:', requestUrl);
        return Promise.reject(error);
      }

      console.warn('[SSO] 401 Unauthorized on critical endpoint — redirecting to Scaloz IAM:', requestUrl);
      // Clear stale token
      sessionStorage.removeItem('scaloz_token');
      sessionStorage.removeItem('token');
      localStorage.removeItem('scaloz_token');
      localStorage.removeItem('token');
      // Redirect to IAM login with current page as redirect_to
      redirectToLogin();
    }
    return Promise.reject(error);
  }
);

export { API_BASE_URL };
export default api;
