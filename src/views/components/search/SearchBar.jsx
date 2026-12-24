import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Search, Tag, X } from 'lucide-react';
import { SearchController } from '../../../controllers/SearchController';
import { POPULAR_SEARCHES } from '../../../utils/constants';
import './SearchBar.css';

export function SearchBar({
  initialQuery = '',
  initialMode = 'firm',
  onSearch,
  compact = false,
  showPopular = false,
  darkLabels = false,
  centered = false,
  heroPill = false
}) {
  const navigate = useNavigate();
  const [searchMode, setSearchMode] = useState(initialMode === 'keyword' ? 'keyword' : 'firm');
  const [term, setTerm] = useState(initialQuery);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    setTerm(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setSearchMode(initialMode === 'keyword' ? 'keyword' : 'firm');
  }, [initialMode]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (term.trim().length >= 2) {
        try {
          const results = await SearchController.fetchSuggestions(term, searchMode);
          if (active) setSuggestions(results || []);
        } catch {
          if (active) setSuggestions([]);
        }
      } else {
        setSuggestions([]);
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term, searchMode]);

  const executeSearch = (value = term, mode = searchMode) => {
    setShowSuggestions(false);
    const cleanVal = String(value || '').trim();
    const activeMode = mode === 'keyword' ? 'keyword' : 'firm';
    const payload = {
      searchMode: activeMode,
      query: activeMode === 'firm' ? cleanVal : '',
      keyword: activeMode === 'keyword' ? cleanVal : ''
    };

    if (onSearch) {
      onSearch(payload);
    } else {
      const params = new URLSearchParams();
      if (activeMode === 'keyword') {
        params.set('mode', 'keyword');
        if (cleanVal) params.set('kw', cleanVal);
      } else if (cleanVal) {
        params.set('q', cleanVal);
      }
      navigate(`/search?${params.toString()}`);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    executeSearch();
  };

  const handleClear = () => {
    setTerm('');
    setSuggestions([]);
    if (onSearch) {
      onSearch({
        searchMode,
        query: '',
        keyword: ''
      });
    }
  };

  const handleModeChange = (nextMode) => {
    const normalized = nextMode === 'keyword' ? 'keyword' : 'firm';
    setSearchMode(normalized);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const isKeywordMode = searchMode === 'keyword';

  return (
    <div className={`search-bar-wrapper ${heroPill ? 'search-bar-hero-pill' : ''}`} ref={wrapperRef}>
      <div
        className={`search-mode-tabs ${heroPill ? 'search-mode-tabs-dark' : ''} ${centered ? 'justify-content-center' : ''}`}
        role="tablist"
        aria-label="Choose search type"
      >
        <button
          type="button"
          role="tab"
          aria-selected={!isKeywordMode}
          className={`search-mode-tab ${!isKeywordMode ? 'active' : ''}`}
          onClick={() => handleModeChange('firm')}
        >
          <Building2 size={14} aria-hidden="true" />
          <span>Company / Firm</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isKeywordMode}
          className={`search-mode-tab ${isKeywordMode ? 'active' : ''}`}
          onClick={() => handleModeChange('keyword')}
        >
          <Tag size={14} aria-hidden="true" />
          <span>Keyword Search</span>
        </button>
      </div>

      <form
        className={`search-bar-form ${compact ? 'compact' : ''}`}
        onSubmit={handleSubmit}
        role="search"
      >
        <div className="search-input-group search-input-group-single">
          {isKeywordMode ? (
            <Tag size={18} className="search-input-icon text-primary" aria-hidden="true" />
          ) : (
            <Search size={18} className="search-input-icon" aria-hidden="true" />
          )}
          <input
            type="text"
            className="search-field"
            value={term}
            onFocus={() => setShowSuggestions(true)}
            onChange={(e) => {
              setTerm(e.target.value);
              setShowSuggestions(true);
            }}
            placeholder={
              isKeywordMode
                ? 'Enter keyword (e.g. Ladies Hostel, Textile Machinery, CNC)...'
                : 'Search company name, firm, product or category...'
            }
            aria-label={isKeywordMode ? 'Search by business keyword' : 'Search company names, firms, or categories'}
          />
          {term && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setTerm('')}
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
                    setTerm(item);
                    executeSearch(item, searchMode);
                  }}
                >
                  {isKeywordMode ? (
                    <Tag size={14} className="text-primary" />
                  ) : (
                    <Search size={14} className="text-muted" />
                  )}
                  <span>{item}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {term && compact && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleClear}
            style={{ borderRadius: 0 }}
          >
            Clear
          </button>
        )}

        <button
          type="submit"
          className={`btn ${heroPill ? 'btn-accent' : 'btn-primary'} search-submit-btn`}
        >
          <Search size={17} />
          Search
        </button>
      </form>

      {showPopular && (
        <div className={`popular-searches-row ${centered ? 'justify-content-center' : ''}`}>
          <span
            className="text-xs fw-600"
            style={{ color: darkLabels ? '#E2E8F0' : 'var(--color-text-muted)' }}
          >
            Popular:
          </span>
          {POPULAR_SEARCHES.map((tag) => (
            <button
              key={tag}
              type="button"
              className="popular-tag-btn"
              onClick={() => {
                setTerm(tag);
                executeSearch(tag, searchMode);
              }}
            >
              {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
