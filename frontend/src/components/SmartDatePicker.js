import React, { useState, useRef, useEffect } from 'react';
import ReactDOM from 'react-dom';
import DatePicker, { registerLocale } from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import enGB from 'date-fns/locale/en-GB';
import { format } from 'date-fns';
import './SmartDatePicker.css';

try {
  registerLocale('en-GB', enGB);
} catch (e) {
  // Locale might already be registered
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 120 }, (_, i) => CURRENT_YEAR + 10 - i);

// Dropdown rendered into document.body via portal — avoids overflow clipping
const CalDropdown = ({ items, activeIdx, onSelect, pos, onClose }) => {
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  useEffect(() => {
    if (ref.current && activeIdx >= 0 && ref.current.children[activeIdx]) {
      ref.current.children[activeIdx].scrollIntoView({ block: 'nearest' });
    }
  }, [activeIdx]);

  return ReactDOM.createPortal(
    <div
      ref={ref}
      style={{
        position: 'fixed',
        top: pos.top,
        left: pos.left,
        width: pos.width ? `${pos.width}px` : 'auto',
        minWidth: '70px',
        zIndex: 999999,
        background: '#ffffff',
        border: '1px solid #cbd5e1',
        borderRadius: '6px',
        boxShadow: '0 10px 25px -4px rgba(15, 23, 42, 0.15), 0 4px 10px -2px rgba(15, 23, 42, 0.08)',
        maxHeight: '180px',
        overflowY: 'auto',
        padding: '2px',
        boxSizing: 'border-box'
      }}
    >
      {items.map((item, idx) => (
        <div
          key={item}
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onSelect(idx);
          }}
          style={{
            padding: '4px 6px',
            fontSize: '12px',
            cursor: 'pointer',
            textAlign: 'center',
            fontWeight: idx === activeIdx ? 600 : 500,
            color: idx === activeIdx ? '#ffffff' : '#1e293b',
            background: idx === activeIdx ? '#009688' : 'transparent',
            borderRadius: '4px',
            margin: '1px 0',
            transition: 'background 0.1s ease',
          }}
          onMouseEnter={(e) => {
            if (idx !== activeIdx) e.currentTarget.style.background = '#f1f5f9';
          }}
          onMouseLeave={(e) => {
            if (idx !== activeIdx) e.currentTarget.style.background = 'transparent';
          }}
        >
          {item}
        </div>
      ))}
    </div>,
    document.body
  );
};

const SmartDatePicker = (props) => {
  const {
    value,
    selected,
    onChange,
    placeholder,
    placeholderText,
    disabled = false,
    required = false,
    minDate,
    maxDate,
    dayClassName,
    selectsStart,
    selectsEnd,
    startDate,
    endDate,
    filterDate,
    excludeDates,
    customInput,
    className,
    inputClassName,
    inputStyle,
    calendarClassName,
    wrapperClassName = 'full-width-picker',
    dateFormat = 'dd-MM-yyyy',
    popperPlacement = 'bottom-start',
    popperModifiers,
    portalId = 'root',
    ...rest
  } = props;

  // Resolve selected date: support Date object, string (DD-MM-YYYY or YYYY-MM-DD), or null
  const parseDate = (val) => {
    if (!val) return null;
    if (val instanceof Date) {
      return isNaN(val.getTime()) ? null : val;
    }
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) {
        const [d, m, y] = trimmed.split('-').map(Number);
        const parsed = new Date(y, m - 1, d);
        return isNaN(parsed.getTime()) ? null : parsed;
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        const [y, m, d] = trimmed.split('-').map(Number);
        const parsed = new Date(y, m - 1, d);
        return isNaN(parsed.getTime()) ? null : parsed;
      }
      const parsed = new Date(trimmed);
      return isNaN(parsed.getTime()) ? null : parsed;
    }
    return null;
  };

  const effectiveSelected = selected !== undefined ? parseDate(selected) : parseDate(value);
  const effectiveMinDate = minDate !== undefined ? parseDate(minDate) : undefined;
  const effectiveMaxDate = maxDate !== undefined ? parseDate(maxDate) : undefined;

  const [showMonthDD, setShowMonthDD] = useState(false);
  const [showYearDD, setShowYearDD] = useState(false);
  const [ddPos, setDdPos] = useState({ top: 0, left: 0, width: 0 });

  const monthBtnRef = useRef(null);
  const yearBtnRef = useRef(null);
  const changeMonthRef = useRef(null);
  const changeYearRef = useRef(null);
  const viewDateRef = useRef(new Date());

  const openMonthDD = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (showMonthDD) {
      setShowMonthDD(false);
      return;
    }
    const rect = monthBtnRef.current?.getBoundingClientRect();
    if (rect) {
      setDdPos({ top: rect.bottom + 2, left: rect.left, width: rect.width });
    }
    setShowMonthDD(true);
    setShowYearDD(false);
  };

  const openYearDD = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (showYearDD) {
      setShowYearDD(false);
      return;
    }
    const rect = yearBtnRef.current?.getBoundingClientRect();
    if (rect) {
      setDdPos({ top: rect.bottom + 2, left: rect.left, width: rect.width });
    }
    setShowYearDD(true);
    setShowMonthDD(false);
  };

  const currentViewMonth = viewDateRef.current ? viewDateRef.current.getMonth() : (effectiveSelected ? effectiveSelected.getMonth() : new Date().getMonth());
  const currentViewYear = viewDateRef.current ? viewDateRef.current.getFullYear() : (effectiveSelected ? effectiveSelected.getFullYear() : new Date().getFullYear());
  const activeYearIdx = YEARS.indexOf(currentViewYear);

  return (
    <>
      {showMonthDD && (
        <CalDropdown
          items={MONTHS}
          activeIdx={currentViewMonth}
          pos={ddPos}
          onClose={() => setShowMonthDD(false)}
          onSelect={(idx) => {
            changeMonthRef.current && changeMonthRef.current(idx);
            setShowMonthDD(false);
          }}
        />
      )}
      {showYearDD && (
        <CalDropdown
          items={YEARS.map(String)}
          activeIdx={activeYearIdx >= 0 ? activeYearIdx : 0}
          pos={ddPos}
          onClose={() => setShowYearDD(false)}
          onSelect={(idx) => {
            changeYearRef.current && changeYearRef.current(YEARS[idx]);
            setShowYearDD(false);
          }}
        />
      )}
      <DatePicker
        selected={effectiveSelected}
        onChange={(date, event) => {
          onChange && onChange(date, event);
        }}
        shouldCloseOnSelect={true}
        dateFormat={dateFormat}
        calendarClassName={`smart-saas-calendar ${calendarClassName || ''}`.trim()}
        wrapperClassName={wrapperClassName}
        dayClassName={dayClassName}
        minDate={effectiveMinDate}
        maxDate={effectiveMaxDate}
        selectsStart={selectsStart}
        selectsEnd={selectsEnd}
        startDate={startDate}
        endDate={endDate}
        filterDate={filterDate}
        excludeDates={excludeDates}
        disabled={disabled || rest.readOnly}
        readOnly={rest.readOnly}
        strictParsing
        locale="en-GB"
        showPopperArrow={false}
        formatWeekDay={(day) => {
          if (day instanceof Date) {
            const s = format(day, 'EEEEEE');
            return s.slice(0, 1).toUpperCase() + s.slice(1, 2).toLowerCase();
          }
          const s = String(day || '');
          return s.slice(0, 1).toUpperCase() + s.slice(1, 2).toLowerCase();
        }}
        popperPlacement={popperPlacement}
        popperProps={{ strategy: "fixed" }}
        popperModifiers={popperModifiers}
        placeholderText={placeholderText || placeholder || "DD-MM-YYYY"}
        required={required}
        customInput={customInput || (inputStyle ? <input style={inputStyle} className={className || inputClassName} required={required} /> : undefined)}
        className={className || inputClassName || 'datepicker-input'}
        portalId={portalId}
        onCalendarClose={() => {
          setShowMonthDD(false);
          setShowYearDD(false);
        }}
        renderCustomHeader={({ date, changeYear, changeMonth, decreaseMonth, increaseMonth }) => {
          changeMonthRef.current = changeMonth;
          changeYearRef.current = changeYear;
          viewDateRef.current = date;
          return (
            <div
              className="smart-cal-header"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '6px',
                width: '100%',
                boxSizing: 'border-box',
                padding: '0 0 4px 0',
                background: '#ffffff',
                border: 'none',
              }}
            >
              <button
                type="button"
                aria-label="Previous Month"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setShowMonthDD(false);
                  setShowYearDD(false);
                  decreaseMonth();
                }}
                className="smart-cal-nav-btn"
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  width: '28px',
                  height: '28px',
                  minWidth: '28px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.15s ease',
                  flexShrink: 0,
                  outline: 'none',
                  padding: 0,
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="15 18 9 12 15 6"></polyline>
                </svg>
              </button>
              <button
                ref={monthBtnRef}
                type="button"
                aria-label="Select Month"
                onMouseDown={openMonthDD}
                className="smart-cal-trigger-btn"
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  padding: '0 6px',
                  height: '28px',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: '#1e293b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                  flex: '1.2 1 auto',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              >
                <span>{MONTHS[date.getMonth()]}</span>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </button>
              <button
                ref={yearBtnRef}
                type="button"
                aria-label="Select Year"
                onMouseDown={openYearDD}
                className="smart-cal-trigger-btn"
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  padding: '0 6px',
                  height: '28px',
                  cursor: 'pointer',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: '#1e293b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                  flex: '1 1 auto',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              >
                <span>{date.getFullYear()}</span>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </button>
              <button
                type="button"
                aria-label="Next Month"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setShowMonthDD(false);
                  setShowYearDD(false);
                  increaseMonth();
                }}
                className="smart-cal-nav-btn"
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  width: '28px',
                  height: '28px',
                  minWidth: '28px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.15s ease',
                  flexShrink: 0,
                  outline: 'none',
                  padding: 0,
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </button>
            </div>
          );
        }}
        {...rest}
      />
    </>
  );
};

export default SmartDatePicker;
