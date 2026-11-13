import {
    formatDateOnly,
    parseDateOnly,
    formatDisplayDate,
    formatTimestampToIST,
    formatDateToIST,
    parseISTDateStringToDatePickerValue,
    getISTAsDateObject,
    getPropperDate,
    formatDateTimeToIST
} from '../DateUtils';

describe('DateUtils - Timezone-Independent Calendar Date Utilities', () => {
    test('formatDateOnly formats various date inputs to canonical YYYY-MM-DD', () => {
        expect(formatDateOnly('2026-08-19')).toBe('2026-08-19');
        expect(formatDateOnly('19-08-2026')).toBe('2026-08-19');
        expect(formatDateOnly('2026-08-19T00:00:00.000Z')).toBe('2026-08-19');
        expect(formatDateOnly([2026, 8, 19])).toBe('2026-08-19');
        
        const dateObj = new Date(2026, 7, 19); // Aug 19, 2026
        expect(formatDateOnly(dateObj)).toBe('2026-08-19');
    });

    test('parseDateOnly parses date inputs into local midnight Date objects', () => {
        const d1 = parseDateOnly('2026-08-19');
        expect(d1).not.toBeNull();
        expect(d1.getFullYear()).toBe(2026);
        expect(d1.getMonth()).toBe(7); // 0-indexed month for August
        expect(d1.getDate()).toBe(19);

        const d2 = parseDateOnly([2026, 8, 19]);
        expect(d2.getFullYear()).toBe(2026);
        expect(d2.getMonth()).toBe(7);
        expect(d2.getDate()).toBe(19);
    });

    test('formatDisplayDate formats calendar dates to DD-MM-YYYY for UI rendering', () => {
        expect(formatDisplayDate('2026-08-19')).toBe('19-08-2026');
        expect(formatDisplayDate('19-08-2026')).toBe('19-08-2026');
        expect(formatDisplayDate([2026, 8, 19])).toBe('19-08-2026');
    });

    test('backward compatibility aliases work correctly', () => {
        expect(formatDateToIST('2026-08-19')).toBe('19-08-2026');
        const parsed = parseISTDateStringToDatePickerValue('2026-08-19');
        expect(parsed.getDate()).toBe(19);
        expect(getISTAsDateObject('2026-08-19').getDate()).toBe(19);
    });
});
