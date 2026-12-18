import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Search, X } from 'lucide-react';
import { SearchController } from '../../../controllers/SearchController';
import { POPULAR_SEARCHES, TN_CITIES } from '../../../utils/constants';
import './SearchBar.css';

export function SearchBar({
  initialQuery = '',
  initialLocation = '',
  onSearch,
  compact = false,
  showPopular = false,
  darkLabels = false
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState(initialQuery);
  const [location, setLocation] = useState(initialLocation);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showCityHints, setShowCityHints] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setLocation(initialLocation);
  }, [initialLocation]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowSuggestions(false);
        setShowCityHints(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (query.trim().length >= 2) {
        const results = await SearchController.fetchSuggestions(query);
        if (active) setSuggestions(results);
      } else {
        setSuggestions([]);
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const executeSearch = (qVal = query, locVal = location) => {
    setShowSuggestions(false);
    setShowCityHints(false);
    if (onSearch) {
      onSearch({ query: qVal, location: locVal });
    } else {
      const params = new URLSearchParams();
      if (qVal.trim()) params.set('q', qVal.trim());
      if (locVal.trim()) params.set('location', locVal.trim());
      navigate(`/search?${params.toString()}`);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    executeSearch();
  };

  const handleClear = () => {
    setQuery('');
    setLocation('');
    setSuggestions([]);
    if (onSearch) {
      onSearch({ query: '', location: '' });
    }
  };

  const matchingCities = TN_CITIES.filter((c) =>
    !location.trim()
      ? true
      : c.name.toLowerCase().includes(location.toLowerCase()) ||
        c.district.toLowerCase().includes(location.toLowerCase())
  ).slice(0, 6);

  return (
    <div className="search-bar-wrapper" ref={wrapperRef}>
      <form
        className={`search-bar-form ${compact ? 'compact' : ''}`}
        onSubmit={handleSubmit}
        role="search"
        aria-label="Search Tamil Nadu businesses"
      >
        <div className="search-input-group">
          <Search size={18} className="search-input-icon" aria-hidden="true" />
          <input
            type="text"
            className="search-field"
            value={query}
            onFocus={() => setShowSuggestions(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowSuggestions(true);
            }}
            placeholder="AI Search: e.g. 'ISO cotton dyeing Peelamedu' or CNC, Pumps..."
            aria-label="What are you looking for?"
          />
          {query && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
            >
              <X size={15} />
            </button>
          )}

          {showSuggestions && suggestions.length > 0 && (
            <div className="search-suggestions-dropdown" role="listbox">
              {suggestions.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="search-suggestion-item"
                  onClick={() => {
                    setQuery(item);
                    executeSearch(item, location);
                  }}
                >
                  <Search size={14} className="text-muted" />
                  <span>{item}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="search-location-group">
          <MapPin size={18} className="search-input-icon" aria-hidden="true" />
          <input
            type="text"
            className="search-field"
            value={location}
            onFocus={() => setShowCityHints(true)}
            onChange={(e) => {
              setLocation(e.target.value);
              setShowCityHints(true);
            }}
            placeholder="Area in Coimbatore (e.g. Peelamedu, RS Puram)"
            aria-label="Coimbatore Area or Location"
          />
          {location && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setLocation('')}
              aria-label="Clear location"
            >
              <X size={15} />
            </button>
          )}

          {showCityHints && matchingCities.length > 0 && (
            <div className="search-suggestions-dropdown" role="listbox">
              {matchingCities.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  className="search-suggestion-item"
                  onClick={() => {
                    setLocation(c.name);
                    setShowCityHints(false);
                  }}
                >
                  <MapPin size={14} className="text-primary" />
                  <span>
                    {c.name}{' '}
                    <span className="text-xs text-muted">({c.district} District)</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {(query || location) && compact && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleClear}
            style={{ borderRadius: 0 }}
          >
            Clear
          </button>
        )}

        <button type="submit" className="btn btn-accent search-submit-btn">
          <Search size={17} />
          Search
        </button>
      </form>

      {showPopular && (
        <div className="popular-searches-row">
          <span
            className="text-xs fw-600"
            style={{ color: darkLabels ? '#E2E8F0' : 'var(--color-text-secondary)' }}
          >
            Popular searches:
          </span>
          {POPULAR_SEARCHES.map((term) => (
            <button
              key={term}
              type="button"
              className="popular-tag-btn"
              onClick={() => {
                setQuery(term);
                executeSearch(term, location);
              }}
            >
              {term}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
