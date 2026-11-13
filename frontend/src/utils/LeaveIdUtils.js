import { getTenantSubdomain } from './tenant';

/**
 * Formats a leave ID to the multi-tenant format:
 * [TENANT_CODE]-LV-[YEAR]-[PADDED_SEQUENCE]
 * e.g., XEV-LV-2026-000009
 *
 * @param {string|number} id The leave numeric ID
 * @param {string|Date} date The date string or object (for year extraction)
 * @returns {string} The formatted leave identifier
 */
export const formatLeaveId = (leaveOrId, date) => {
  if (!leaveOrId) return "";

  // If a leave/claim object is passed directly
  if (typeof leaveOrId === 'object' && leaveOrId !== null) {
    if (leaveOrId.referenceId && String(leaveOrId.referenceId).trim()) {
      return String(leaveOrId.referenceId).trim();
    }
    if (leaveOrId.reference_id && String(leaveOrId.reference_id).trim()) {
      return String(leaveOrId.reference_id).trim();
    }
    if (leaveOrId.claimReference && String(leaveOrId.claimReference).trim()) {
      return String(leaveOrId.claimReference).trim();
    }
    return formatLeaveId(leaveOrId.id, leaveOrId.startDate || leaveOrId.createdDate);
  }

  // If a formatted referenceId string is passed directly (e.g. APE-LV-2026-000001)
  const idStr = String(leaveOrId).trim();
  if (idStr.includes('-LV-') || idStr.includes('-CLM-')) {
    return idStr;
  }

  // Extract number from id
  const numericStr = idStr.replace(/^\D+/g, '');
  const numericId = parseInt(numericStr, 10);
  if (isNaN(numericId)) return idStr;
  
  // Extract year
  let year = "2026";
  if (date) {
    const match = String(date).match(/\b(20\d{2})\b/);
    if (match) {
      year = match[1];
    } else {
      const d = new Date(date);
      if (!isNaN(d.getTime())) {
        year = d.getFullYear().toString();
      }
    }
  } else {
    year = new Date().getFullYear().toString();
  }
  
  // Dynamically generate tenant code from subdomain or session storage
  const subdomain = getTenantSubdomain();
  const sessionTenant = sessionStorage.getItem("tenantName") || sessionStorage.getItem("tenantCode") || sessionStorage.getItem("tenantId");
  let tenantCode = "XEV"; // Standard default prefix
  
  if (subdomain) {
    const cleanSub = subdomain.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanSub.length > 0) {
      tenantCode = cleanSub.substring(0, 3).toUpperCase();
    }
  } else if (sessionTenant) {
    const cleanTenant = sessionTenant.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanTenant.length > 0) {
      tenantCode = cleanTenant.substring(0, 3).toUpperCase();
    }
  }
  
  const paddedSequence = String(numericId).padStart(6, '0');
  return `${tenantCode}-LV-${year}-${paddedSequence}`;
};

