const SYSTEM_PREFIXES = new Set([
    'assets', 'assetstest',
    'hrms', 'hrmstest',
    'workspace', 'workspacetest',
    'people', 'peopletest',
    'sign', 'signtest',
    'hire', 'hiretest',
    'app', 'portal',
    'api', 'admin',
    'consoletest', 'console',
    'www', 'mail', 'cdn'
]);

/**
 * Dynamically extract tenant subdomain from the current hostname.
 * Works for ANY application and ANY tenant:
 * - <tenant>.<any-app>.<domain>.<tld> (e.g., apex-innovations.workspacetest.scaloz.com -> apex-innovations)
 * - <tenant>.<domain>.<tld> (e.g., apex-innovations.scaloz.com -> apex-innovations)
 * - <tenant>.localhost (e.g., apex-innovations.localhost -> apex-innovations)
 * Returns null for generic/non-tenant hosts (e.g., hrmstest.scaloz.com, localhost)
 */
export const getTenantSubdomain = () => {
    const hostname = window.location.hostname.toLowerCase();
    
    // 1. Localhost development (e.g. rohan-local-dev.localhost or localhost)
    if (hostname.endsWith(".localhost") || hostname === "localhost" || hostname === "127.0.0.1") {
        if (hostname === "localhost" || hostname === "127.0.0.1") {
            const stored = sessionStorage.getItem("tenantId") || localStorage.getItem("tenantId");
            return stored || "rohan-local-dev";
        }
        const parts = hostname.split('.');
        const first = parts[0];
        return SYSTEM_PREFIXES.has(first) ? (sessionStorage.getItem("tenantId") || "rohan-local-dev") : first;
    }

    // 2. IP addresses (e.g. 192.168.1.1)
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(hostname)) {
        return null;
    }

    const parts = hostname.split('.');
    
    // 3. Multi-level subdomains: <tenant>.<app>.<domain>.<tld> (4+ parts, e.g. apex-innovations.hrmstest.scaloz.com)
    if (parts.length >= 4) {
        const first = parts[0];
        return SYSTEM_PREFIXES.has(first) ? null : first;
    }

    // 4. Single-level subdomains: <tenant>.<domain>.<tld> (3 parts, e.g. hrmstest.scaloz.com or apex-innovations.scaloz.com)
    if (parts.length === 3) {
        const first = parts[0];
        // If it's a known system app prefix (like hrmstest, workspacetest), it is NOT a tenant!
        if (SYSTEM_PREFIXES.has(first)) {
            return null;
        }
        return first;
    }

    return null;
};
