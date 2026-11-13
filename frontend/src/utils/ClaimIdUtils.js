import { getTenantSubdomain } from './tenant';

/**
 * Formats a claim ID or group ID to the multi-tenant format:
 * [TENANT_CODE]-CLM-[YEAR]-[PADDED_SEQUENCE]
 * e.g., XET-CLM-2026-000145
 *
 * @param {string|number} id The claim numeric ID or group ID
 * @param {string|Date} date The date string or object (for year extraction)
 * @returns {string} The formatted claim identifier
 */
export const formatClaimId = (id, date) => {
  if (!id) return "";
  
  // Extract number from id (if it is a string like "single-12" or "GRP-145")
  const idStr = String(id);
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
  
  // Dynamically generate tenant code from subdomain (no hardcoding)
  const subdomain = getTenantSubdomain();
  let tenantCode = "CLM"; // Fallback prefix if no subdomain is present
  
  if (subdomain) {
    // Clean string: keep only letters and numbers
    const cleanSub = subdomain.replace(/[^a-zA-Z0-9]/g, '');
    // Use the first 3 letters of the tenant name directly
    tenantCode = cleanSub.substring(0, 3).toUpperCase();
  }
  
  const paddedSequence = String(numericId).padStart(6, '0');
  return `${tenantCode}-CLM-${year}-${paddedSequence}`;
};
