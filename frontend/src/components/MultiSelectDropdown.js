import React, { useState, useEffect, useRef, useMemo } from "react";
import { FiChevronDown, FiSearch, FiX } from "react-icons/fi";
import "./MultiSelectDropdown.css";

const MultiSelectDropdown = ({
    options = [],
    selected = [],
    onChange,
    placeholder = "Select options",
    searchPlaceholder = "Search...",
    showSearch = true,
    maxDisplayChips = 2,
    disabled = false,
    className = "",
    style = {}
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const dropdownRef = useRef(null);
    const searchInputRef = useRef(null);

    // Normalize options into { value, label, chipLabel }
    const normalizedOptions = useMemo(() => {
        return options.map(opt => {
            if (typeof opt === "string" || typeof opt === "number") {
                return {
                    value: String(opt),
                    label: String(opt),
                    chipLabel: String(opt)
                };
            }
            let chipLabel = opt.chipLabel || opt.shortLabel;
            if (!chipLabel && (opt.firstName || opt.lastName)) {
                chipLabel = `${opt.firstName || ''} ${opt.lastName || ''}`.trim();
            }
            if (!chipLabel) {
                chipLabel = opt.label || opt.name || opt.value || opt.id;
            }

            return {
                value: String(opt.value || opt.id || opt.employeeId || opt.name),
                label: String(opt.label || opt.name || opt.value || opt.id),
                chipLabel: String(chipLabel)
            };
        });
    }, [options]);

    // Filter options by search term
    const filteredOptions = useMemo(() => {
        if (!searchTerm.trim()) return normalizedOptions;
        const lowerSearch = searchTerm.toLowerCase();
        return normalizedOptions.filter(opt =>
            opt.label.toLowerCase().includes(lowerSearch) ||
            opt.value.toLowerCase().includes(lowerSearch) ||
            (opt.chipLabel && opt.chipLabel.toLowerCase().includes(lowerSearch))
        );
    }, [normalizedOptions, searchTerm]);

    // Check if all filtered or all normalized options are selected
    const isAllSelected = useMemo(() => {
        if (normalizedOptions.length === 0) return false;
        return normalizedOptions.every(opt => selected.includes(opt.value));
    }, [normalizedOptions, selected]);

    const isIndeterminate = useMemo(() => {
        if (selected.length === 0 || isAllSelected) return false;
        return normalizedOptions.some(opt => selected.includes(opt.value));
    }, [normalizedOptions, selected, isAllSelected]);

    // Handle outside click to close dropdown
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
                setSearchTerm("");
            }
        };

        if (isOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isOpen]);

    // Focus search input on open
    useEffect(() => {
        if (isOpen && showSearch && searchInputRef.current) {
            setTimeout(() => {
                searchInputRef.current?.focus();
            }, 50);
        }
    }, [isOpen, showSearch]);

    const toggleOpen = () => {
        if (disabled) return;
        setIsOpen(prev => !prev);
        if (isOpen) {
            setSearchTerm("");
        }
    };

    const handleSelectAll = () => {
        if (isAllSelected) {
            // Deselect all
            onChange([]);
        } else {
            // Select all
            const allValues = normalizedOptions.map(opt => opt.value);
            onChange(allValues);
        }
    };

    const handleOptionToggle = (value) => {
        let newSelected;
        if (selected.includes(value)) {
            newSelected = selected.filter(v => v !== value);
        } else {
            newSelected = [...selected, value];
        }
        onChange(newSelected);
    };

    const handleRemoveChip = (e, value) => {
        e.stopPropagation();
        const newSelected = selected.filter(v => v !== value);
        onChange(newSelected);
    };

    // Find chip display labels
    const selectedOptionsMap = useMemo(() => {
        const map = new Map();
        normalizedOptions.forEach(opt => {
            map.set(opt.value, opt);
        });
        return map;
    }, [normalizedOptions]);

    const visibleChips = selected.slice(0, maxDisplayChips);
    const hiddenChipsCount = selected.length - maxDisplayChips;

    return (
        <div
            className={`multi-select-container ${disabled ? "disabled" : ""} ${className}`}
            ref={dropdownRef}
            style={style}
        >
            <div
                className={`multi-select-trigger ${isOpen ? "open" : ""} ${selected.length > 0 ? "has-values" : ""}`}
                onClick={toggleOpen}
                tabIndex={disabled ? -1 : 0}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        toggleOpen();
                    } else if (e.key === "Escape") {
                        setIsOpen(false);
                    }
                }}
            >
                <div className="multi-select-content-wrap">
                    {selected.length === 0 ? (
                        <span className="multi-select-placeholder">{placeholder}</span>
                    ) : (
                        <div className="multi-select-chips-list">
                            {visibleChips.map(val => {
                                const opt = selectedOptionsMap.get(val);
                                const chipText = opt ? (opt.chipLabel || opt.label) : val;
                                return (
                                    <span key={val} className="multi-select-chip" title={opt?.label || val}>
                                        <span className="chip-text">{chipText}</span>
                                        <button
                                            type="button"
                                            className="chip-remove"
                                            onClick={(e) => handleRemoveChip(e, val)}
                                            title="Remove"
                                        >
                                            <FiX />
                                        </button>
                                    </span>
                                );
                            })}
                            {hiddenChipsCount > 0 && (
                                <span className="multi-select-more-badge" title={`${hiddenChipsCount} more selected`}>
                                    +{hiddenChipsCount} more
                                </span>
                            )}
                        </div>
                    )}
                </div>
                <div className="multi-select-indicator">
                    <FiChevronDown className={`multi-select-chevron ${isOpen ? "rotated" : ""}`} />
                </div>
            </div>

            {isOpen && (
                <div className="multi-select-dropdown fadeInFast">
                    {showSearch && (
                        <div className="multi-select-search-box">
                            <FiSearch className="search-box-icon" />
                            <input
                                ref={searchInputRef}
                                type="text"
                                className="multi-select-search-input"
                                placeholder={searchPlaceholder}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onClick={(e) => e.stopPropagation()}
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    className="search-box-clear"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setSearchTerm("");
                                        searchInputRef.current?.focus();
                                    }}
                                >
                                    <FiX />
                                </button>
                            )}
                        </div>
                    )}

                    <div className="multi-select-options-wrap">
                        {normalizedOptions.length > 0 && (
                            <div
                                className={`multi-select-option select-all-option ${isAllSelected ? "selected" : ""}`}
                                onClick={handleSelectAll}
                            >
                                <input
                                    type="checkbox"
                                    className="option-checkbox"
                                    checked={isAllSelected}
                                    ref={(input) => {
                                        if (input) {
                                            input.indeterminate = isIndeterminate;
                                        }
                                    }}
                                    onChange={handleSelectAll}
                                    onClick={(e) => e.stopPropagation()}
                                />
                                <span className="option-label select-all-label">Select All</span>
                            </div>
                        )}

                        <div className="multi-select-options-list">
                            {filteredOptions.length > 0 ? (
                                filteredOptions.map(opt => {
                                    const isSelected = selected.includes(opt.value);
                                    return (
                                        <div
                                            key={opt.value}
                                            className={`multi-select-option ${isSelected ? "selected" : ""}`}
                                            onClick={() => handleOptionToggle(opt.value)}
                                        >
                                            <input
                                                type="checkbox"
                                                className="option-checkbox"
                                                checked={isSelected}
                                                onChange={() => handleOptionToggle(opt.value)}
                                                onClick={(e) => e.stopPropagation()}
                                            />
                                            <span className="option-label" title={opt.label}>
                                                {opt.label}
                                            </span>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="multi-select-empty">
                                    No options found
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MultiSelectDropdown;
