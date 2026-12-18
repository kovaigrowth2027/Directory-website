import React, { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { BUSINESS_TYPES } from '../../../utils/constants';
import './FilterSidebar.css';

export function FilterSidebar({
  filters,
  categories = [],
  facets = { cities: [], districts: [] },
  onFilterChange,
  onClearFilters
}) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const selectedCategory = categories.find((c) => c.id === filters.categoryId);
  const subcategories = selectedCategory?.subcategories || [];

  return (
    <aside className="filter-sidebar" aria-label="Business search filters">
      <div className="filter-header">
        <div className="flex-center">
          <SlidersHorizontal size={17} className="text-primary" />
          <h2 style={{ fontSize: '1rem', margin: 0 }}>Filter Listings</h2>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onClearFilters}
          style={{ padding: '0.25rem 0.5rem' }}
        >
          <RotateCcw size={14} />
          Reset
        </button>
      </div>

      <div className="filter-section">
        <label className="filter-label" htmlFor="filter-category">
          Category
        </label>
        <select
          id="filter-category"
          className="form-control"
          value={filters.categoryId}
          onChange={(e) =>
            onFilterChange({ categoryId: e.target.value, subcategoryId: '' })
          }
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
      </div>

      {subcategories.length > 0 && (
        <div className="filter-section">
          <label className="filter-label" htmlFor="filter-subcategory">
            Subcategory
          </label>
          <select
            id="filter-subcategory"
            className="form-control"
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

      <div className="filter-section">
        <label className="filter-label" htmlFor="filter-city">
          Area / Locality (Coimbatore)
        </label>
        <select
          id="filter-city"
          className="form-control"
          value={filters.city}
          onChange={(e) => onFilterChange({ city: e.target.value })}
        >
          <option value="">All Coimbatore Areas</option>
          {facets.cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-section">
        <label className="filter-label" htmlFor="filter-business-type">
          Business Type
        </label>
        <select
          id="filter-business-type"
          className="form-control"
          value={filters.businessType}
          onChange={(e) => onFilterChange({ businessType: e.target.value })}
        >
          <option value="">All Business Types</option>
          {BUSINESS_TYPES.map((bt) => (
            <option key={bt} value={bt}>
              {bt}
            </option>
          ))}
        </select>
      </div>

      <div className="filter-section d-flex flex-column gap-2">
        <label className="filter-checkbox">
          <input
            type="checkbox"
            checked={filters.verifiedOnly}
            onChange={(e) => onFilterChange({ verifiedOnly: e.target.checked })}
          />
          <span>Verified Businesses Only</span>
        </label>
      </div>

      <div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ width: '100%', justifyContent: 'space-between', padding: '0.4rem 0' }}
          onClick={() => setShowAdvanced((s) => !s)}
        >
          <span>More Filters (Pincode, Rating, Open Now)</span>
          {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>

        {showAdvanced && (
          <div style={{ marginTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div>
              <label className="filter-label" htmlFor="filter-pincode">Pincode</label>
              <input
                id="filter-pincode"
                type="text"
                className="form-control"
                maxLength={6}
                placeholder="e.g. 641021"
                value={filters.pincode}
                onChange={(e) => onFilterChange({ pincode: e.target.value })}
              />
            </div>

            <div>
              <label className="filter-label" htmlFor="filter-product-service">Product / Service Keyword</label>
              <input
                id="filter-product-service"
                type="text"
                className="form-control"
                placeholder="e.g. Impeller, Boxes"
                value={filters.productServiceQuery}
                onChange={(e) => onFilterChange({ productServiceQuery: e.target.value })}
              />
            </div>

            <div>
              <label className="filter-label" htmlFor="filter-rating">Minimum Rating</label>
              <select
                id="filter-rating"
                className="form-control"
                value={filters.minRating}
                onChange={(e) => onFilterChange({ minRating: Number(e.target.value) })}
              >
                <option value={0}>Any Rating</option>
                <option value={4.5}>4.5★ &amp; above</option>
                <option value={4}>4.0★ &amp; above</option>
                <option value={3.5}>3.5★ &amp; above</option>
              </select>
            </div>

            <label className="filter-checkbox">
              <input
                type="checkbox"
                checked={filters.openNowOnly}
                onChange={(e) => onFilterChange({ openNowOnly: e.target.checked })}
              />
              <span>Currently Open</span>
            </label>
          </div>
        )}
      </div>
    </aside>
  );
}
