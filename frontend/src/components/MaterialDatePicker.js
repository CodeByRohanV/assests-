import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactDOM from 'react-dom';
import './MaterialDatePicker.css';

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const WEEKDAY_NAMES = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

// Helper: Format Date object to MM/DD/YYYY (exact reference style)
const formatToMMDDYYYY = (date) => {
  if (!date || isNaN(date.getTime())) return '';
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
};

// Helper: Format Date object to DD-MM-YYYY (standard Indian/SaaS display in form)
const formatToDDMMYYYY = (date) => {
  if (!date || isNaN(date.getTime())) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
};

// Helper: Robustly parse date input from string or Date
const parseAnyDate = (val) => {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  if (typeof val !== 'string') return null;

  const trimmed = val.trim();
  if (!trimmed) return null;

  // MM/DD/YYYY or M/D/YYYY
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmed)) {
    const [p1, p2, y] = trimmed.split('/').map(Number);
    let m = p1;
    let d = p2;
    if (p1 > 12 && p2 <= 12) {
      d = p1;
      m = p2;
    }
    const parsed = new Date(y, m - 1, d);
    if (!isNaN(parsed.getTime()) && parsed.getMonth() === m - 1 && parsed.getDate() === d) {
      return parsed;
    }
  }

  // DD-MM-YYYY
  if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(trimmed)) {
    const [d, m, y] = trimmed.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    if (!isNaN(parsed.getTime()) && parsed.getMonth() === m - 1 && parsed.getDate() === d) {
      return parsed;
    }
  }

  // YYYY-MM-DD
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    if (!isNaN(parsed.getTime()) && parsed.getMonth() === m - 1 && parsed.getDate() === d) {
      return parsed;
    }
  }

  const fallback = new Date(trimmed);
  return isNaN(fallback.getTime()) ? null : fallback;
};

// Check if two dates are same day
const isSameDay = (d1, d2) => {
  if (!d1 || !d2) return false;
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

const MaterialDatePicker = ({
  value,
  onChange,
  placeholder = "Select return date",
  minDate,
  maxDate,
  disabled = false,
  className = "",
  title = "Enter date",
  label = "Date"
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [showCalendar, setShowCalendar] = useState(true); // Open directly with calendar grid!
  const [selectedDate, setSelectedDate] = useState(null);
  const [initialDate, setInitialDate] = useState(null);
  const [inputValue, setInputValue] = useState('');
  const [viewDate, setViewDate] = useState(new Date());
  const [errorMessage, setErrorMessage] = useState('');
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });

  const triggerRef = useRef(null);
  const textInputRef = useRef(null);
  const effectiveMin = minDate ? parseAnyDate(minDate) : null;
  const effectiveMax = maxDate ? parseAnyDate(maxDate) : null;

  // Sync external value
  useEffect(() => {
    const parsed = parseAnyDate(value);
    setSelectedDate(parsed);
  }, [value]);

  // Calculate anchored position directly under the trigger element
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const dialogWidth = 328;
    let left = rect.left;

    // Viewport right edge check
    if (left + dialogWidth > window.innerWidth - 12) {
      left = window.innerWidth - dialogWidth - 12;
    }
    if (left < 12) left = 12;

    let top = rect.bottom + 6;
    const estimatedHeight = 425;

    // Viewport bottom edge check: flip above if needed
    if (top + estimatedHeight > window.innerHeight - 10 && rect.top > estimatedHeight + 10) {
      top = rect.top - estimatedHeight - 6;
    }

    setDropdownPos({ top, left });
  }, []);

  const openDialog = useCallback(() => {
    if (disabled) return;
    updatePosition();
    const initial = selectedDate || effectiveMin || new Date();
    setSelectedDate(initial);
    setInitialDate(selectedDate); // store for cancel
    setInputValue(formatToMMDDYYYY(initial));
    setViewDate(new Date(initial.getFullYear(), initial.getMonth(), 1));
    setShowCalendar(true); // Directly show the calendar grid!
    setErrorMessage('');
    setIsOpen(true);
  }, [disabled, selectedDate, effectiveMin, updatePosition]);

  const closeDialog = useCallback(() => {
    setIsOpen(false);
    setErrorMessage('');
  }, []);

  // Cancel explicitly reverts
  const handleCancel = () => {
    setSelectedDate(initialDate);
    closeDialog();
  };

  // Re-calculate position on window scroll / resize
  useEffect(() => {
    if (!isOpen) return;
    const handleScrollOrResize = () => updatePosition();
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);
    return () => {
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, updatePosition]);

  // Handle direct text input changes
  const handleInputChange = (e) => {
    const raw = e.target.value;
    setInputValue(raw);
    setErrorMessage('');

    const parsed = parseAnyDate(raw);
    if (parsed) {
      if (effectiveMin && parsed < new Date(effectiveMin.getFullYear(), effectiveMin.getMonth(), effectiveMin.getDate())) {
        setErrorMessage(`Date cannot be before ${formatToMMDDYYYY(effectiveMin)}`);
        return;
      }
      if (effectiveMax && parsed > new Date(effectiveMax.getFullYear(), effectiveMax.getMonth(), effectiveMax.getDate())) {
        setErrorMessage(`Date cannot be after ${formatToMMDDYYYY(effectiveMax)}`);
        return;
      }
      setSelectedDate(parsed);
      setViewDate(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  };

  // Confirm date selection (OK button or Enter or double click)
  const handleConfirm = useCallback(() => {
    const parsed = parseAnyDate(inputValue) || selectedDate;
    if (!parsed) {
      setErrorMessage('Please enter a valid date (MM/DD/YYYY)');
      return;
    }

    if (effectiveMin) {
      const minStart = new Date(effectiveMin.getFullYear(), effectiveMin.getMonth(), effectiveMin.getDate());
      if (parsed < minStart) {
        setErrorMessage(`Date cannot be before ${formatToMMDDYYYY(effectiveMin)}`);
        return;
      }
    }

    if (effectiveMax) {
      const maxEnd = new Date(effectiveMax.getFullYear(), effectiveMax.getMonth(), effectiveMax.getDate());
      if (parsed > maxEnd) {
        setErrorMessage(`Date cannot be after ${formatToMMDDYYYY(effectiveMax)}`);
        return;
      }
    }

    onChange && onChange(parsed);
    closeDialog();
  }, [inputValue, selectedDate, effectiveMin, effectiveMax, onChange, closeDialog]);

  // Select day from calendar grid (1 click sets value, double click confirms)
  const handleSelectDay = (dayDate) => {
    if (effectiveMin) {
      const minStart = new Date(effectiveMin.getFullYear(), effectiveMin.getMonth(), effectiveMin.getDate());
      if (dayDate < minStart) return;
    }
    if (effectiveMax) {
      const maxEnd = new Date(effectiveMax.getFullYear(), effectiveMax.getMonth(), effectiveMax.getDate());
      if (dayDate > maxEnd) return;
    }

    setSelectedDate(dayDate);
    setInputValue(formatToMMDDYYYY(dayDate));
    setErrorMessage('');
  };

  const handleDoubleClickDay = (dayDate) => {
    handleSelectDay(dayDate);
    onChange && onChange(dayDate);
    closeDialog();
  };

  // Calendar month navigation
  const prevMonth = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };

  const nextMonth = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  // Calendar grid computation
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 = Sun
  const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const calendarDays = [];

  // Trailing previous month days
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, daysInPrevMonth - i);
    calendarDays.push({ date: d, isCurrentMonth: false });
  }

  // Current month days
  for (let i = 1; i <= daysInCurrentMonth; i++) {
    const d = new Date(year, month, i);
    calendarDays.push({ date: d, isCurrentMonth: true });
  }

  // Leading next month days
  const remaining = (7 - (calendarDays.length % 7)) % 7;
  for (let i = 1; i <= remaining; i++) {
    const d = new Date(year, month + 1, i);
    calendarDays.push({ date: d, isCurrentMonth: false });
  }

  const today = new Date();

  // Close on Escape, confirm on Enter
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleCancel();
      } else if (e.key === 'Enter') {
        handleConfirm();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleConfirm]);

  const displayString = selectedDate ? formatToDDMMYYYY(selectedDate) : '';

  return (
    <div className={`material-datepicker-wrapper ${className}`.trim()} ref={triggerRef}>
      {/* Trigger Input (anchored to form row) */}
      <div
        className={`material-datepicker-trigger ${isOpen ? 'is-active' : ''}`}
        onClick={openDialog}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openDialog();
          }
        }}
      >
        <span className={`material-datepicker-trigger-text ${!displayString ? 'placeholder' : ''}`}>
          {displayString || placeholder}
        </span>
        <span className="material-datepicker-trigger-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line>
            <line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
            <circle cx="12" cy="15" r="1.5" fill="currentColor"></circle>
          </svg>
        </span>
      </div>

      {/* Anchored Material 3 Popover Dropdown via Portal */}
      {isOpen && ReactDOM.createPortal(
        <>
          {/* Transparent click-outside detector */}
          <div
            className="material-datepicker-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                // Clicking outside commits the current selection smoothly
                handleConfirm();
              }
            }}
          />

          <div
            className="material-datepicker-dialog"
            style={{
              top: `${dropdownPos.top}px`,
              left: `${dropdownPos.left}px`
            }}
            role="dialog"
            aria-modal="true"
          >
            {/* Header */}
            <div className="material-datepicker-header">
              <h3 className="material-datepicker-title">{title}</h3>
            </div>

            <div className="material-datepicker-divider" />

            {/* Outlined Field with Floating Notched Label (Exact Reference Style) */}
            <div className="material-datepicker-input-group">
              <div className={`material-datepicker-notched-box ${errorMessage ? 'has-error' : ''}`}>
                <span className="material-datepicker-notched-label">{label}</span>
                <input
                  ref={textInputRef}
                  type="text"
                  className="material-datepicker-input"
                  value={inputValue}
                  onChange={handleInputChange}
                  placeholder="MM/DD/YYYY"
                />
                <button
                  type="button"
                  className={`material-datepicker-cal-btn ${showCalendar ? 'active' : ''}`}
                  onClick={() => setShowCalendar(prev => !prev)}
                  title={showCalendar ? "Collapse calendar" : "Show calendar"}
                  aria-label="Toggle calendar view"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                    <circle cx="12" cy="15" r="1.5" fill="currentColor"></circle>
                  </svg>
                </button>
              </div>
              {errorMessage && (
                <div className="material-datepicker-error-msg">{errorMessage}</div>
              )}
            </div>

            {/* Calendar Month Grid (Immediately visible, no extra click required) */}
            {showCalendar && (
              <div className="material-datepicker-grid">
                <div className="material-datepicker-grid-header">
                  <button
                    type="button"
                    className="material-datepicker-nav-btn"
                    onClick={prevMonth}
                    aria-label="Previous Month"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="15 18 9 12 15 6"></polyline>
                    </svg>
                  </button>

                  <span className="material-datepicker-month-year">
                    {MONTH_NAMES[month]} {year}
                  </span>

                  <button
                    type="button"
                    className="material-datepicker-nav-btn"
                    onClick={nextMonth}
                    aria-label="Next Month"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6"></polyline>
                    </svg>
                  </button>
                </div>

                <div className="material-datepicker-weekdays">
                  {WEEKDAY_NAMES.map(w => (
                    <span key={w} className="material-datepicker-weekday">{w}</span>
                  ))}
                </div>

                <div className="material-datepicker-days">
                  {calendarDays.map((item, idx) => {
                    const isSelected = selectedDate && isSameDay(item.date, selectedDate);
                    const isCurrentToday = isSameDay(item.date, today);
                    const isPastMin = effectiveMin && item.date < new Date(effectiveMin.getFullYear(), effectiveMin.getMonth(), effectiveMin.getDate());
                    const isAfterMax = effectiveMax && item.date > new Date(effectiveMax.getFullYear(), effectiveMax.getMonth(), effectiveMax.getDate());
                    const isDisabled = isPastMin || isAfterMax;

                    let cellClass = 'material-datepicker-day-cell';
                    if (!item.isCurrentMonth) cellClass += ' other-month';
                    if (isCurrentToday) cellClass += ' today';
                    if (isSelected) cellClass += ' selected';
                    if (isDisabled) cellClass += ' disabled';

                    return (
                      <button
                        key={idx}
                        type="button"
                        className={cellClass}
                        disabled={isDisabled}
                        onClick={() => handleSelectDay(item.date)}
                        onDoubleClick={() => handleDoubleClickDay(item.date)}
                      >
                        {item.date.getDate()}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer Action Buttons (Cancel / OK) */}
            <div className="material-datepicker-actions">
              <button
                type="button"
                className="material-datepicker-btn cancel-btn"
                onClick={handleCancel}
              >
                Cancel
              </button>
              <button
                type="button"
                className="material-datepicker-btn ok-btn"
                onClick={handleConfirm}
              >
                OK
              </button>
            </div>
          </div>
        </> ,
        document.body
      )}
    </div>
  );
};

export default MaterialDatePicker;
