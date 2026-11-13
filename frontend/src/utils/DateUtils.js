export const TIMEZONE_IST = 'Asia/Kolkata';

/**
 * Timezone-independent calendar date formatter.
 * Returns canonical YYYY-MM-DD format for API payloads and database storage.
 * Never calls toISOString() or timezone conversions on business dates.
 */
export const formatDateOnly = (dateInput) => {
    if (!dateInput) return '';

    // Handle array format [yyyy, mm, dd] (Jackson serialization of LocalDate)
    if (Array.isArray(dateInput)) {
        if (dateInput.length >= 3) {
            const [year, month, day] = dateInput;
            return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        }
        return '';
    }

    // Direct string fast-path for YYYY-MM-DD
    if (typeof dateInput === 'string') {
        const clean = dateInput.split('T')[0].split(' ')[0].trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
            return clean;
        }
        if (/^\d{2}-\d{2}-\d{4}$/.test(clean)) {
            const [d, m, y] = clean.split('-');
            return `${y}-${m}-${d}`;
        }
    }

    const date = dateInput instanceof Date
        ? dateInput
        : parseDateOnly(dateInput);

    if (!date || isNaN(date.getTime())) {
        return '';
    }

    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');

    return `${yyyy}-${mm}-${dd}`;
};

/**
 * Parses calendar dates into local JS Date objects for DatePickers.
 * Constructs Date using (year, monthIndex, day, 0, 0, 0, 0) in local timezone
 * without converting through ISO strings or UTC timestamps.
 */
export const parseDateOnly = (dateInput) => {
    if (!dateInput) return null;

    if (dateInput instanceof Date) {
        return isNaN(dateInput.getTime()) ? null : dateInput;
    }

    if (Array.isArray(dateInput) && dateInput.length >= 3) {
        const [y, m, d] = dateInput;
        return new Date(y, m - 1, d);
    }

    const isoStr = formatDateOnly(dateInput);
    if (isoStr && /^\d{4}-\d{2}-\d{2}$/.test(isoStr)) {
        const [y, m, d] = isoStr.split('-').map(Number);
        return new Date(y, m - 1, d);
    }

    return null;
};

/**
 * Formats a calendar date for UI rendering as DD-MM-YYYY.
 * Operates purely on the timezone-independent date string.
 */
export const formatDisplayDate = (dateInput) => {
    const isoDate = formatDateOnly(dateInput);
    if (!isoDate) return '';
    const [y, m, d] = isoDate.split('-');
    return `${d}-${m}-${y}`;
};

/**
 * Formats actual timestamp fields (createdAt, updatedAt, loginTime, auditTimestamp)
 * with full time and period in IST.
 */
export const formatTimestampToIST = (dateInput) => {
    if (!dateInput) return '';

    let date;
    if (Array.isArray(dateInput)) {
        if (dateInput.length >= 3) {
            const [y, m, d, h = 0, min = 0, s = 0] = dateInput;
            date = new Date(y, m - 1, d, h, min, s);
        } else {
            return '';
        }
    } else if (typeof dateInput === 'string') {
        const trimmed = dateInput.trim();
        if (trimmed.includes('T') && !trimmed.endsWith('Z') && !trimmed.includes('+')) {
            date = new Date(trimmed + '+05:30');
        } else {
            date = new Date(trimmed);
        }
    } else {
        date = new Date(dateInput);
    }

    if (isNaN(date.getTime())) return '';

    const options = {
        timeZone: TIMEZONE_IST,
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
    };

    const parts = new Intl.DateTimeFormat('en-GB', options).formatToParts(date);
    const getPart = (key) => parts.find(p => p.type === key)?.value;

    return `${getPart('day')}-${getPart('month')}-${getPart('year')} ${getPart('hour')}:${getPart('minute')}:${getPart('second')} ${(getPart('dayPeriod') || '').toUpperCase()}`;
};

// --- Backward Compatibility Aliases ---
export const formatDateToIST = (dateInput) => formatDisplayDate(dateInput);
export const parseISTDateStringToDatePickerValue = (dateInput) => parseDateOnly(dateInput);
export const getISTAsDateObject = (dateInput = new Date()) => parseDateOnly(dateInput);
export const getPropperDate = () => formatDateOnly(new Date());
export const formatDateTimeToIST = (dateInput) => formatTimestampToIST(dateInput);

/**
 * Computes the official attendance status string:
 * - Specific approved leave type if leave remark / leave is recorded (e.g. Earned Leave, Casual Leave, Sick Leave, etc.)
 * - "Present" if both login and logout submitted
 * - "Partial punch" if login submitted but logout missing
 * - "No records" if neither login nor logout submitted (and not on leave)
 */
export const getAttendanceStatus = (item) => {
    if (!item) return "-";

    let remarks = (item.remarks || "").trim();
    if (remarks.toLowerCase() === "weekend") {
        remarks = "Week Off";
    }

    const remLower = remarks.toLowerCase();
    const statLower = String(item.status || "").trim().toLowerCase();

    // 1. Regularization states: Approved Regularization
    if (remLower === "regularized" || statLower === "regularized" || (statLower === "approved" && (remLower.includes("regulariz") || remLower.includes("requested") || !remLower))) {
        return "Regularized";
    }

    // 2. Rejected Regularization
    if (remLower.includes("rejected")) {
        return "Regularization Rejected";
    }

    // 3. Pending Regularization Request
    if ((remLower.includes("regulariz") || remLower.includes("requested")) && statLower !== "approved") {
        return "Regularization Requested";
    }

    // 4. Check if remarks indicates an approved leave type, holiday, or week off
    const isLeaveRemark = remarks &&
        remLower !== "present" &&
        remLower !== "partial punch" &&
        remLower !== "no records" &&
        remLower !== "-" &&
        remLower !== "null";

    if (isLeaveRemark) {
        return remarks;
    }

    if (item.isLeave && item.leaveType) {
        return item.leaveType;
    }

    const hasLogin = item.loginTime &&
        item.loginTime.trim() !== "" &&
        item.loginTime !== "-" &&
        item.loginTime.toLowerCase() !== "null" &&
        item.loginTime.toLowerCase() !== "n/a";

    const hasLogout = item.logoutTime &&
        item.logoutTime.trim() !== "" &&
        item.logoutTime !== "-" &&
        item.logoutTime.toLowerCase() !== "null" &&
        item.logoutTime.toLowerCase() !== "n/a";

    const hasHours = item.totalHours !== undefined && item.totalHours !== null && item.totalHours !== "" && item.totalHours !== "-" && parseFloat(item.totalHours) > 0;

    if ((hasLogin && hasLogout) || hasHours) {
        return "Present";
    } else if (hasLogin && !hasLogout) {
        return "Partial punch";
    } else {
        if (remarks && remarks !== "-" && remarks.toLowerCase() !== "null") {
            return remarks;
        }
        return "No records";
    }
};

/**
 * Formats numeric or string hours to "H:MM Hrs"
 */
export const formatTotalHours = (totalHoursString) => {
    if (totalHoursString === undefined || totalHoursString === null || totalHoursString === '') return '0:00 Hrs';
    if (typeof totalHoursString === 'string' && totalHoursString.includes('Hrs')) return totalHoursString;
    const totalHours = parseFloat(totalHoursString);
    if (isNaN(totalHours) || totalHours < 0) return '0:00 Hrs';
    if (totalHours === 0) return '0:00 Hrs';

    const hours = Math.floor(totalHours);
    const fractionalPart = totalHours - hours;
    const minutes = Math.round(fractionalPart * 60);

    return `${hours}:${minutes.toString().padStart(2, '0')} Hrs`;
};

