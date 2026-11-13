/**
 * Global Storage Guard:
 * Permanently protects the entire application from QuotaExceededError crashes.
 *
 * Browsers enforce a strict ~5MB quota on sessionStorage and localStorage.
 * When data exceeds this quota, standard setItem() throws QuotaExceededError,
 * crashing React components.
 *
 * This guard:
 * 1. Safely intercepts all Storage.prototype.setItem calls across the entire app.
 * 2. Automatically cleans up disposable caches if storage becomes full.
 * 3. Never allows an unhandled QuotaExceededError to break the UI.
 */

(function installStorageGuard() {
  if (typeof window === 'undefined' || !window.Storage) return;

  const originalSetItem = Storage.prototype.setItem;

  // Essential auth/session keys that must never be auto-purged
  const PROTECTED_KEYS = new Set([
    'token',
    'employeeId',
    'employeeName',
    'role',
    'tenantId',
    'isSubAdmin',
    'moduleAccess',
    'authToken',
    'user_assigned_roles'
  ]);

  // Non-essential cache prefixes that can be safely purged when quota is reached
  const DISPOSABLE_CACHE_PATTERNS = [
    'my_tasks_employee_pics',
    'my_tasks_cache_',
    'attendance_submitted_entries_',
    'attendance_frozen_dates_',
    'attendance_leave_dates_',
    'attendance_holidays_',
    'travel_history_',
    'travel_drafts_',
    'travelDrafts_'
  ];

  Storage.prototype.setItem = function (key, value) {
    try {
      originalSetItem.call(this, key, value);
    } catch (error) {
      const isQuotaError =
        error &&
        (error.name === 'QuotaExceededError' ||
          error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
          error.code === 22 ||
          error.code === 1014 ||
          error.number === -2147024882);

      if (isQuotaError) {
        console.warn(`[StorageGuard] Quota exceeded on setItem("${key}"). Cleaning disposable cache...`);

        try {
          // Identify disposable cache keys
          const keysToPurge = [];
          for (let i = 0; i < this.length; i++) {
            const k = this.key(i);
            if (
              k &&
              !PROTECTED_KEYS.has(k) &&
              (DISPOSABLE_CACHE_PATTERNS.some((pattern) => k.includes(pattern)) || k.includes('cache') || k.includes('pics'))
            ) {
              keysToPurge.push(k);
            }
          }

          // Remove disposable items
          keysToPurge.forEach((k) => this.removeItem(k));

          // Retry setting the item
          originalSetItem.call(this, key, value);
          return;
        } catch (retryError) {
          // Storage is still full even after purge (e.g. value itself is > 5MB)
          // Suppress error so the app never crashes
          console.warn(`[StorageGuard] Item "${key}" too large to persist. App will continue in-memory.`);
        }
      } else {
        console.warn(`[StorageGuard] Failed to setItem("${key}"):`, error);
      }
    }
  };
})();
