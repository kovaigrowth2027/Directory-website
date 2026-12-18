import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Plus, SlidersHorizontal, Sparkles, Star, X } from 'lucide-react';
import { CategoryController } from '../../../controllers/CategoryController';
import { SearchController } from '../../../controllers/SearchController';
import { useSEO } from '../../../hooks/useSEO';
import { EmptyState } from '../../components/common/EmptyState';
import { ListSkeleton } from '../../components/common/LoadingSkeleton';
import { Pagination } from '../../components/common/Pagination';
import { CompanyCard } from '../../components/company/CompanyCard';
import { CallModal } from '../../components/modals/CallModal';
import { EnquiryModal } from '../../components/modals/EnquiryModal';
import { FilterSidebar } from '../../components/search/FilterSidebar';
import { SearchBar } from '../../components/search/SearchBar';
import './SearchPage.css';

const INITIAL_FILTERS = {
  query: '',
  location: '',
  categoryId: '',
  subcategoryId: '',
  city: '',
  district: '',
  pincode: '',
  businessType: '',
  verifiedOnly: false,
  trustedOnly: false,
  productServiceQuery: '',
  minRating: 0,
  openNowOnly: false,
  sortBy: 'relevance',
  shuffleSeed: 101,
  useAIIntent: true,
  page: 1,
  pageSize: 6
};

export function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState(() => ({
    ...INITIAL_FILTERS,
    query: searchParams.get('q') || '',
    location: searchParams.get('location') || '',
    categoryId: searchParams.get('category') || '',
    sortBy: searchParams.get('sort') || 'relevance'
  }));

  const [categories, setCategories] = useState([]);
  const [facets, setFacets] = useState({ cities: [], districts: [] });
  const [results, setResults] = useState({ items: [], total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [enquiryCompany, setEnquiryCompany] = useState(null);
  const [callCompany, setCallCompany] = useState(null);

  useSEO(
    filters.query
      ? `${filters.query} in ${filters.location || 'Coimbatore'}`
      : `KovaiGrowth Listings${filters.location ? ` — ${filters.location}` : ''}`,
    'Search Coimbatore businesses on KovaiGrowth, view masked contacts, call now, or send direct enquiries.'
  );

  useEffect(() => {
    const q = searchParams.get('q') || '';
    const loc = searchParams.get('location') || '';
    const cat = searchParams.get('category') || '';
    const sort = searchParams.get('sort') || 'relevance';
    setFilters((prev) => ({
      ...prev,
      query: q,
      location: loc,
      categoryId: cat || prev.categoryId,
      sortBy: sort,
      page: 1
    }));
  }, [searchParams]);

  useEffect(() => {
    Promise.all([
      CategoryController.loadCategories(),
      SearchController.fetchFacets()
    ]).then(([cats, facetData]) => {
      setCategories(cats);
      setFacets(facetData);
    });
  }, []);

  const runSearch = useCallback(async (activeFilters) => {
    setLoading(true);
    try {
      const data = await SearchController.executeSearch(activeFilters);
      setResults(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runSearch(filters);
  }, [filters, runSearch]);

  const updateFilters = (patch) => {
    setFilters((prev) => ({
      ...prev,
      ...patch,
      page: patch.page !== undefined ? patch.page : 1
    }));
  };

  const handleTopSearch = ({ query, location }) => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (location.trim()) params.set('location', location.trim());
    setSearchParams(params);
    updateFilters({ query, location, shuffleSeed: Date.now(), page: 1 });
  };

  const handleClearFilters = () => {
    setSearchParams({});
    setFilters({ ...INITIAL_FILTERS, shuffleSeed: Date.now() });
  };

  const activeChips = [];
  if (filters.query) activeChips.push({ key: 'query', label: `Search: ${filters.query}` });
  if (filters.location) activeChips.push({ key: 'location', label: `Location: ${filters.location}` });
  if (filters.categoryId) {
    const cat = categories.find((c) => c.id === filters.categoryId);
    if (cat) activeChips.push({ key: 'categoryId', label: `Category: ${cat.name}` });
  }
  if (filters.city) activeChips.push({ key: 'city', label: `City: ${filters.city}` });
  if (filters.district) activeChips.push({ key: 'district', label: `District: ${filters.district}` });
  if (filters.pincode) activeChips.push({ key: 'pincode', label: `Pincode: ${filters.pincode}` });
  if (filters.businessType) activeChips.push({ key: 'businessType', label: filters.businessType });
  if (filters.verifiedOnly) activeChips.push({ key: 'verifiedOnly', label: 'Verified' });
  if (filters.trustedOnly) activeChips.push({ key: 'trustedOnly', label: 'Trusted' });
  if (filters.openNowOnly) activeChips.push({ key: 'openNowOnly', label: 'Open Now' });
  if (filters.minRating > 0) activeChips.push({ key: 'minRating', label: `${filters.minRating}★+` });
  if (filters.productServiceQuery) activeChips.push({ key: 'productServiceQuery', label: `Item: ${filters.productServiceQuery}` });

  return (
    <div className="search-page animate-enter">
      <div className="search-top-banner">
        <div className="container">
          <SearchBar
            initialQuery={filters.query}
            initialLocation={filters.location}
            onSearch={handleTopSearch}
            compact
          />
          <div className="d-flex align-items-center flex-wrap gap-2 mt-2">
            <span className="text-xs fw-600 text-primary d-inline-flex align-items-center gap-1">
              <Sparkles size={13} /> Try AI Smart Search:
            </span>
            {[
              'ISO cotton dyeing in Peelamedu',
              'CNC pump impellers Kurichi',
              'Spinning textile machinery'
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                className="popular-tag-btn"
                onClick={() => handleTopSearch({ query: sample, location: '' })}
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="container">
        <div className="row g-4 align-items-start">
          <div className="d-none d-lg-block col-lg-3">
            <FilterSidebar
              filters={filters}
              categories={categories}
              facets={facets}
              onFilterChange={updateFilters}
              onClearFilters={handleClearFilters}
            />
          </div>

          <div className="col-12 col-lg-9">
            {/* Quick-Filter Pill Bar */}
            <div className="search-quick-pills" role="region" aria-label="Quick listing filters">
              <select
                className="quick-pill-select"
                aria-label="Sort by"
                value={filters.sortBy}
                onChange={(e) => updateFilters({ sortBy: e.target.value })}
              >
                <option value="relevance">Sort by: Relevance</option>
                <option value="recent">Sort by: Recently Added</option>
                <option value="name_asc">Sort by: Name (A–Z)</option>
                <option value="rating_desc">Sort by: Highest Rated</option>
              </select>

              <button
                type="button"
                className={`quick-pill ${filters.sortBy === 'rating_desc' && filters.minRating >= 4.5 ? 'active' : ''}`}
                onClick={() => {
                  const isActive = filters.sortBy === 'rating_desc' && filters.minRating >= 4.5;
                  updateFilters(
                    isActive
                      ? { sortBy: 'relevance', minRating: 0 }
                      : { sortBy: 'rating_desc', minRating: 4.5 }
                  );
                }}
              >
                <Star size={15} fill="currentColor" style={{ color: '#0F172A' }} />
                Top Rated
              </button>

              <button
                type="button"
                className={`quick-pill ${filters.verifiedOnly ? 'active' : ''}`}
                onClick={() => updateFilters({ verifiedOnly: !filters.verifiedOnly })}
              >
                <Check size={16} strokeWidth={2.7} style={{ color: 'var(--color-primary)' }} />
                Verified
              </button>

              <select
                className="quick-pill-select"
                aria-label="Filter by Ratings"
                value={filters.minRating}
                onChange={(e) => updateFilters({ minRating: Number(e.target.value) })}
              >
                <option value={0}>Ratings</option>
                <option value={4.5}>4.5★ &amp; above</option>
                <option value={4}>4.0★ &amp; above</option>
                <option value={3.5}>3.5★ &amp; above</option>
              </select>

              <button
                type="button"
                className="quick-pill"
                style={{ borderColor: '#0F172A' }}
                onClick={() => setMobileFiltersOpen(true)}
              >
                <SlidersHorizontal size={15} />
                All Filters
              </button>
            </div>

            <div className="search-toolbar">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <span className="text-sm fw-600">
                  {loading
                    ? 'Searching businesses...'
                    : `Showing ${results.items.length} of ${results.total} Coimbatore businesses`}
                </span>
              </div>

              <div className="d-flex align-items-center gap-2 flex-wrap">
                <Link to="/register-business" className="btn btn-accent btn-sm">
                  <Plus size={14} /> Add Listing
                </Link>
              </div>
            </div>

            {results.aiIntent?.hasAIInsights && filters.query.trim() && (
              <div
                className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3 px-3 py-2"
                style={{
                  backgroundColor: '#EAF3FA',
                  border: '1px solid rgba(15, 76, 129, 0.22)',
                  borderRadius: 8,
                  fontSize: '0.82rem'
                }}
              >
                <div className="d-flex align-items-center flex-wrap gap-2">
                  <span className="fw-600 text-primary d-inline-flex align-items-center gap-1">
                    <Sparkles size={14} /> Smart Search:
                  </span>
                  {results.aiIntent.extractedArea && (
                    <span className="badge badge-neutral">Area: {results.aiIntent.extractedArea}</span>
                  )}
                  {results.aiIntent.matchedCategoryNames.map((catName) => (
                    <span key={catName} className="badge badge-primary">
                      {catName}
                    </span>
                  ))}
                  {results.aiIntent.wantsCertified && (
                    <span className="badge badge-verified">Verified / Certified</span>
                  )}
                </div>
              </div>
            )}

            {activeChips.length > 0 && (
              <div className="active-filter-chips">
                {activeChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    className="filter-chip"
                    onClick={() => {
                      if (chip.key === 'verifiedOnly' || chip.key === 'trustedOnly' || chip.key === 'openNowOnly') {
                        updateFilters({ [chip.key]: false });
                      } else if (chip.key === 'minRating') {
                        updateFilters({ minRating: 0 });
                      } else if (chip.key === 'categoryId') {
                        updateFilters({ categoryId: '', subcategoryId: '' });
                      } else {
                        updateFilters({ [chip.key]: '' });
                      }
                    }}
                  >
                    <span>{chip.label}</span>
                    <X size={13} />
                  </button>
                ))}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleClearFilters}
                  style={{ fontSize: '0.78rem', padding: '0.2rem 0.5rem' }}
                >
                  Clear all filters
                </button>
              </div>
            )}

            {loading ? (
              <ListSkeleton count={4} />
            ) : results.items.length === 0 ? (
              <EmptyState
                title="No matching businesses found"
                description="No Tamil Nadu listings matched all your active search and filter criteria. Try broadening your city, pincode, or category filters."
                actionLabel="Clear All Filters"
                onAction={handleClearFilters}
              />
            ) : (
              <>
                <div className="d-flex flex-column gap-3">
                  {results.items.map((company) => (
                    <CompanyCard
                      key={company.id}
                      company={company}
                      variant="list"
                      onEnquiryClick={(comp) => setEnquiryCompany(comp)}
                      onCallClick={(comp) => setCallCompany(comp)}
                    />
                  ))}
                </div>

                <Pagination
                  page={results.page}
                  totalPages={results.totalPages}
                  onPageChange={(nextPage) => {
                    updateFilters({ page: nextPage });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </>
            )}
          </div>
        </div>
      </div>

      {mobileFiltersOpen && (
        <div
          className="mobile-filter-drawer-backdrop"
          onClick={() => setMobileFiltersOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile filters"
        >
          <div className="mobile-filter-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between mb-3">
              <span className="fw-600">Refine Search</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
              >
                <X size={18} />
              </button>
            </div>
            <FilterSidebar
              filters={filters}
              categories={categories}
              facets={facets}
              onFilterChange={updateFilters}
              onClearFilters={handleClearFilters}
            />
            <button
              type="button"
              className="btn btn-primary w-100 mt-3"
              onClick={() => setMobileFiltersOpen(false)}
            >
              Show {results.total} Results
            </button>
          </div>
        </div>
      )}

      <EnquiryModal
        isOpen={Boolean(enquiryCompany)}
        onClose={() => setEnquiryCompany(null)}
        company={enquiryCompany}
      />

      <CallModal
        isOpen={Boolean(callCompany)}
        onClose={() => setCallCompany(null)}
        company={callCompany}
      />
    </div>
  );
}
