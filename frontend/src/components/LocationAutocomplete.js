import React, { useState, useEffect, useRef } from 'react';
import { FiMapPin } from 'react-icons/fi';
import './LocationAutocomplete.css';

const LocationAutocomplete = ({
  value,
  onChange,
  onSelectSuggestion,
  onBlur,
  placeholder,
  label,
  required = false,
  name,
  className = ""
}) => {
  const [suggestions, setSuggestions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [error, setError] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const inputRef = useRef(null);
  const debounceTimer = useRef(null);
  const abortControllerRef = useRef(null);
  const isSelecting = useRef(false);

  // Reset highlighted index when suggestions change
  useEffect(() => {
    setHighlightedIndex(-1);
  }, [suggestions]);

  // Removed local Google Maps script loader (now handled centrally in App.js)

  // Fetch location suggestions from Google Places Autocomplete API
  const fetchSuggestions = async (query) => {
    if (!query || query.trim().length < 3) {
      setSuggestions([]);
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      if (!window.google || !window.google.maps || !window.google.maps.places) {
        setSuggestions([]);
        setIsLoading(false);
        return;
      }

      const response = await window.google.maps.places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: query,
        includedRegionCodes: ["IN"]
      });

      if (!response || !response.suggestions) {
        setSuggestions([]);
        setIsLoading(false);
        return;
      }

      const formattedSuggestions = response.suggestions.map(s => {
        const placePrediction = s.placePrediction;
        return {
          display_name: placePrediction.text.text,
          primary: placePrediction.text.text, // You could parse structured formatting if needed, but text is safe
          secondary: "", 
          place_id: placePrediction.placeId
        };
      });

      setSuggestions(formattedSuggestions);
      setIsLoading(false);
    } catch (err) {
      console.error('Error fetching location suggestions:', err);
      setError('Unable to fetch location suggestions');
      setSuggestions([]);
      setIsLoading(false);
    }
  };

  // Debounced search
  const handleInputChange = (e) => {
    const value = e.target.value;
    onChange(e);

    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    if (!value || value.trim().length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    setShowSuggestions(true);

    debounceTimer.current = setTimeout(() => {
      fetchSuggestions(value);
    }, 300);
  };

  const handleBlur = (e) => {
    if (isSelecting.current) {
      e.preventDefault();
      return;
    }
    if (onBlur) {
      onBlur(e);
    }
  };

  // Handle suggestion selection
  const handleSuggestionClick = async (suggestion) => {
    // Synchronously set value immediately to prevent any interim state mismatches
    const initialSyntheticEvent = {
      target: {
        name: name,
        value: suggestion.display_name
      }
    };
    onChange(initialSyntheticEvent);

    if (suggestion.place_id && window.google && window.google.maps && window.google.maps.places) {
      isSelecting.current = true;
      setIsLoading(true);
      
      try {
        const place = new window.google.maps.places.Place({
          id: suggestion.place_id
        });

        await place.fetchFields({
          fields: ["displayName", "formattedAddress", "location"]
        });

        setIsLoading(false);
        const resolved = {
          display_name: place.displayName || suggestion.display_name,
          formatted_address: place.formattedAddress,
          lat: place.location.lat(),
          lon: place.location.lng()
        };

        const syntheticEvent = {
          target: {
            name: name,
            value: resolved.display_name,
            resolvedData: resolved
          }
        };

        if (onSelectSuggestion) {
          onSelectSuggestion(resolved);
        }
        onChange(syntheticEvent);
        setSuggestions([]);
        setShowSuggestions(false);
      } catch (err) {
        setIsLoading(false);
        console.error('Failed to get place details:', err);
      }
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
    
    setTimeout(() => {
      isSelecting.current = false;
    }, 100);
    setHighlightedIndex(-1);
  };

  // Handle keyboard navigation
  const handleKeyDown = (e) => {
    if (!showSuggestions || suggestions.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev => {
          const newIndex = prev < suggestions.length - 1 ? prev + 1 : 0;
          return newIndex;
        });
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev => {
          const newIndex = prev > 0 ? prev - 1 : suggestions.length - 1;
          return newIndex;
        });
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < suggestions.length) {
          handleSuggestionClick(suggestions[highlightedIndex]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        setShowSuggestions(false);
        setHighlightedIndex(-1);
        break;
    }
  };

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (inputRef.current && !inputRef.current.contains(event.target)) {
        setShowSuggestions(false);
        setHighlightedIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Show suggestions when input is focused and has value
  const handleInputFocus = () => {
    if (value && value.length >= 2) {
      setShowSuggestions(true);
      fetchSuggestions(value);
    }
  };

  return (
    <div className={`location-autocomplete ${className}`}>
      {label ? (
        <label className="travel-field-label">
          <span>
            {label}
            {required && <span style={{ color: 'red' }}> *</span>}
          </span>
          <div className="autocomplete-input-wrapper" ref={inputRef}>
            <input
              type="text"
              name={name}
              value={value}
              onChange={handleInputChange}
              onFocus={handleInputFocus}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              required={required}
              className="travel-input-field"
            />
            {isLoading && (
              <div className="autocomplete-spinner">
                <div className="spinner"></div>
              </div>
            )}
          </div>
        </label>
      ) : (
        <div className="autocomplete-input-wrapper" ref={inputRef}>
          <input
            type="text"
            name={name}
            value={value}
            onChange={handleInputChange}
            onFocus={handleInputFocus}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            required={required}
            className="travel-input-field"
          />
          {isLoading && (
            <div className="autocomplete-spinner">
              <div className="spinner"></div>
            </div>
          )}
        </div>
      )}

      {error && <div className="autocomplete-error">{error}</div>}

      {showSuggestions && suggestions.length > 0 && (
        <div className="suggestions-dropdown">
          {suggestions.map((suggestion, index) => (
            <div
              key={index}
              className={`suggestion-item ${highlightedIndex === index ? 'highlighted' : ''}`}
              style={{
                backgroundColor: highlightedIndex === index ? '#e0e0e0' : 'transparent'
              }}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSuggestionClick(suggestion);
              }}
              onMouseEnter={() => setHighlightedIndex(index)}
              onMouseLeave={() => setHighlightedIndex(-1)}
            >
              <div className="suggestion-primary" style={{ fontWeight: '600', color: '#1e293b', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <FiMapPin style={{ color: '#00B3A4', fontSize: '14px', flexShrink: 0 }} />
                <span>{suggestion.primary}</span>
              </div>
              <div className="suggestion-secondary" style={{ color: '#64748b', fontSize: '11px', paddingLeft: '16px', marginTop: '2px' }}>
                {suggestion.secondary}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default LocationAutocomplete;
