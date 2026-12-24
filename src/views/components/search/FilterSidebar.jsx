import React, { useState } from 'react';
import { Building2, ChevronDown, ChevronUp, Filter, RotateCcw, Star } from 'lucide-react';
import { BUSINESS_TYPES } from '../../../utils/constants';
import './FilterSidebar.css';

const RATING_OPTIONS = [
  { value: 0, label: 'Any Rating' },
  { value: 4.5, label: '4.5 & above' },
  { value: 4, label: '4.0 & above' },
  { value: 3.5, label: '3.5 & above' }
];

export function FilterSidebar({
  filters,
  categories = [],
  onFilterChange,
  onClearFilters,
  idPrefix = 'desk'
}) {
  const [showAllCats, setShowAllCats] = useState(false);
  const selectedCategory = categories.find((c) => c.id === filters.categoryId);
  const subcategories = selectedCategory?.subcategories || [];
  const INITIAL_CAT_LIMIT = 8;
  const visibleCategories = showAllCats ? categories : categories.slice(0, INITIAL_CAT_LIMIT);
  const hiddenCount = Math.max(0, categories.length - INITIAL_CAT_LIMIT);

  return (
    <aside className="filter-sidebar" aria-label="Business search filters">
      <div className="filter-header">
        <div className="d-flex align-items-center gap-2">
          <Filter size={16} className="text-primary" aria-hidden="true" />
          <h2 className="h6 fw-700 mb-0">Filters</h2>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm text-primary fw-600"
          onClick={onClearFilters}
          style={{ padding: '0.2rem 0.45rem', fontSize: '0.78rem' }}
        >
          Reset All
        </button>
      </div>

      {/* Category Checkbox List */}
      <div className="filter-group">
        <div className="filter-group-title">Category</div>
        <div className="d-flex flex-column gap-2 search-cat-scroll">
          <label className="filter-check-row" htmlFor={`${idPrefix}-cat-all`}>
            <input
              id={`${idPrefix}-cat-all`}
              type="checkbox"
              checked={!filters.categoryId}
              onChange={() => onFilterChange({ categoryId: '', subcategoryId: '' })}
            />
            <span>All Categories</span>
          </label>
          {visibleCategories.map((cat) => {
            const checked = filters.categoryId === cat.id;
            const inputId = `${idPrefix}-cat-${cat.id}`;
            return (
              <label key={cat.id} className="filter-check-row" htmlFor={inputId}>
                <input
                  id={inputId}
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    onFilterChange({
                      categoryId: checked ? '' : cat.id,
                      subcategoryId: ''
                    })
                  }
                />
                <span>{cat.name}</span>
              </label>
            );
          })}
        </div>

        {hiddenCount > 0 && (
          <button
            type="button"
            className="filter-show-more-btn"
            onClick={() => setShowAllCats((prev) => !prev)}
          >
            {showAllCats ? (
              <>
                <ChevronUp size={13} aria-hidden="true" />
                <span>Show Less</span>
              </>
            ) : (
              <>
                <ChevronDown size={13} aria-hidden="true" />
                <span>Show More ({hiddenCount})</span>
              </>
            )}
          </button>
        )}

        {subcategories.length > 0 && (
          <div className="mt-3">
            <label className="filter-group-title mb-1 d-block" htmlFor={`${idPrefix}-subcategory`}>
              Subcategory
            </label>
            <select
              id={`${idPrefix}-subcategory`}
              className="form-select form-select-sm"
              value={filters.subcategoryId}
              onChange={(e) => onFilterChange({ subcategoryId: e.target.value })}
            >
              <option value="">All Subcategories</option>
              {subcategories.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Rating Radios with Gold Stars */}
      <div className="filter-group">
        <div className="filter-group-title d-flex align-items-center gap-1">
          <Star size={13} fill="currentColor" style={{ color: 'var(--color-accent-hover)' }} aria-hidden="true" />
          <span>Rating</span>
        </div>
        <div className="d-flex flex-column gap-2">
          {RATING_OPTIONS.map((opt) => {
            const radioId = `${idPrefix}-rate-${opt.value}`;
            return (
              <div className="form-check mb-0" key={opt.value}>
                <input
                  className="form-check-input"
                  type="radio"
                  name={`${idPrefix}-rating`}
                  id={radioId}
                  checked={Number(filters.minRating || 0) === opt.value}
                  onChange={() => onFilterChange({ minRating: opt.value })}
                />
                <label className="form-check-label small d-inline-flex align-items-center gap-1" htmlFor={radioId}>
                  {opt.value > 0 && (
                    <Star size={12} fill="currentColor" style={{ color: 'var(--color-accent-hover)' }} aria-hidden="true" />
                  )}
                  <span>{opt.label}</span>
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* Business Type & Product Filter */}
      <div className="filter-group">
        <label className="filter-group-title d-flex align-items-center gap-1" htmlFor={`${idPrefix}-business-type`}>
          <Building2 size={13} className="text-primary" aria-hidden="true" />
          <span>Business Type</span>
        </label>
        <select
          id={`${idPrefix}-business-type`}
          className="form-select form-select-sm mb-3"
          value={filters.businessType}
          onChange={(e) => onFilterChange({ businessType: e.target.value })}
        >
          <option value="">All Businesses</option>
          {BUSINESS_TYPES.map((bt) => (
            <option key={bt} value={bt}>
              {bt}
            </option>
          ))}
        </select>

        <label className="filter-group-title d-block" htmlFor={`${idPrefix}-product-service`}>
          Product / Service
        </label>
        <input
          id={`${idPrefix}-product-service`}
          type="text"
          className="form-control form-control-sm"
          placeholder="e.g. Impeller, Boxes"
          value={filters.productServiceQuery}
          onChange={(e) => onFilterChange({ productServiceQuery: e.target.value })}
        />
      </div>

      {/* Open Now Switch + Verification Checks */}
      <div className="filter-group">
        <div className="form-check form-switch mb-2">
          <input
            className="form-check-input"
            type="checkbox"
            role="switch"
            id={`${idPrefix}-open-now`}
            checked={Boolean(filters.openNowOnly)}
            onChange={(e) => onFilterChange({ openNowOnly: e.target.checked })}
          />
          <label className="form-check-label small fw-600" htmlFor={`${idPrefix}-open-now`}>
            Open Now only
          </label>
        </div>

        <label className="filter-check-row mb-2" htmlFor={`${idPrefix}-verified-only`}>
          <input
            id={`${idPrefix}-verified-only`}
            type="checkbox"
            checked={Boolean(filters.verifiedOnly)}
            onChange={(e) => onFilterChange({ verifiedOnly: e.target.checked })}
          />
          <span>Verified Businesses Only</span>
        </label>

        <label className="filter-check-row" htmlFor={`${idPrefix}-trusted-only`}>
          <input
            id={`${idPrefix}-trusted-only`}
            type="checkbox"
            checked={Boolean(filters.trustedOnly)}
            onChange={(e) => onFilterChange({ trustedOnly: e.target.checked })}
          />
          <span>Trusted Listings Only</span>
        </label>
      </div>

      <button
        type="button"
        className="btn btn-outline btn-sm w-100 rounded-pill"
        onClick={onClearFilters}
      >
        <RotateCcw size={14} aria-hidden="true" />
        Reset Filters
      </button>

      <div className="filter-skyline-footer" aria-hidden="true">
        <svg viewBox="0 0 260 54" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M0 54H260V48H246V26H226V48H216V18H194V48H182V30H166V48H146V14L138 6L130 14V22H122V48H110V28H88V48H76V12H54V48H40V32H20V48H0V54Z"
            fill="currentColor"
          />
        </svg>
      </div>
    </aside>
  );
}
