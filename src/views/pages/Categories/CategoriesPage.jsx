import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Search } from 'lucide-react';
import industryManufacturingImg from '../../../assets/images/industry-manufacturing.jpg';
import { CategoryController } from '../../../controllers/CategoryController';
import { SearchController } from '../../../controllers/SearchController';
import { useSEO } from '../../../hooks/useSEO';
import { CategoryIcon } from '../../components/common/CategoryIcon';
import { EmptyState } from '../../components/common/EmptyState';
import { ListSkeleton } from '../../components/common/LoadingSkeleton';
import { Pagination } from '../../components/common/Pagination';
import { CompanyCard } from '../../components/company/CompanyCard';
import { CallModal } from '../../components/modals/CallModal';
import { EnquiryModal } from '../../components/modals/EnquiryModal';
import './CategoriesPage.css';

const CATEGORY_LIST_PAGE_SIZE = 24;
const CATEGORY_COMPANY_PAGE_SIZE = 12;

const CATEGORY_TONES = [
  { bg: 'var(--cat-emerald-bg)', color: 'var(--cat-emerald)' },
  { bg: 'var(--cat-amber-bg)', color: 'var(--cat-amber)' },
  { bg: 'var(--cat-blue-bg)', color: 'var(--cat-blue)' },
  { bg: 'var(--cat-rose-bg)', color: 'var(--cat-rose)' },
  { bg: 'var(--cat-violet-bg)', color: 'var(--cat-violet)' },
  { bg: 'var(--cat-teal-bg)', color: 'var(--cat-teal)' },
  { bg: 'var(--cat-orange-bg)', color: 'var(--cat-orange)' },
  { bg: 'var(--cat-indigo-bg)', color: 'var(--cat-indigo)' },
  { bg: 'var(--cat-sky-bg)', color: 'var(--cat-sky)' },
  { bg: 'var(--cat-pink-bg)', color: 'var(--cat-pink)' },
  { bg: 'var(--cat-lime-bg)', color: 'var(--cat-lime)' },
  { bg: 'var(--cat-cyan-bg)', color: 'var(--cat-cyan)' }
];

export function CategoriesPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [companyResults, setCompanyResults] = useState({ items: [], total: 0, page: 1, totalPages: 1 });
  const [companyPage, setCompanyPage] = useState(1);
  const [categoryPage, setCategoryPage] = useState(1);
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [enquiryTarget, setEnquiryTarget] = useState(null);
  const [callTarget, setCallTarget] = useState(null);

  useSEO(
    activeCategory ? `${activeCategory.name} in Coimbatore` : 'Coimbatore Business Categories',
    'Browse Coimbatore business categories and approved suppliers.'
  );

  useEffect(() => {
    setCompanyPage(1);
  }, [slug]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setLoadError('');
      try {
        const allCats = await CategoryController.loadCategories();
        if (!active) return;
        setCategories(allCats || []);

        if (slug) {
          const catMatch = await CategoryController.loadCategoryBySlug(slug);
          if (!active) return;
          setActiveCategory(catMatch);

          if (catMatch) {
            const isSub = Boolean(catMatch.parentCategory);
            const result = await SearchController.executeSearch({
              categoryId: isSub ? catMatch.parentCategory.id : catMatch.id,
              subcategoryId: isSub ? catMatch.id : '',
              page: companyPage,
              pageSize: CATEGORY_COMPANY_PAGE_SIZE
            });
            if (active) {
              setCompanyResults(
                result || { items: [], total: 0, page: 1, totalPages: 1 }
              );
            }
          } else {
            setCompanyResults({ items: [], total: 0, page: 1, totalPages: 1 });
          }
        } else {
          setActiveCategory(null);
          setCompanyResults({ items: [], total: 0, page: 1, totalPages: 1 });
        }
      } catch (err) {
        if (active) {
          setLoadError(err?.message || 'Unable to load category data from Supabase.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [slug, companyPage]);

  if (slug) {
    const parentCat = activeCategory?.parentCategory || activeCategory;
    const isSub = Boolean(activeCategory?.parentCategory);
    const companies = companyResults.items || [];

    return (
      <div style={{ backgroundColor: 'var(--color-bg-page)', minHeight: 'calc(100vh - 140px)', paddingBottom: '4rem' }}>
        <div className="section-padding-sm bg-white border-bottom" style={{ padding: '1.5rem 0 2rem' }}>
          <div className="container">
            <nav className="breadcrumbs" aria-label="Breadcrumb">
              <Link to="/">Home</Link>
              <ChevronRight size={14} />
              <Link to="/categories">Categories</Link>
              {isSub && (
                <>
                  <ChevronRight size={14} />
                  <Link to={`/categories/${parentCat.slug}`}>{parentCat.name}</Link>
                </>
              )}
              <ChevronRight size={14} />
              <span>{activeCategory?.name || slug}</span>
            </nav>

            {loadError && (
              <div className="alert alert-danger mb-4" role="alert">
                <strong>Database Error:</strong> {loadError}
              </div>
            )}

            {loading ? (
              <ListSkeleton count={3} />
            ) : !loadError && !activeCategory ? (
              <EmptyState
                title="Category Not Found"
                description="The requested category does not exist."
                actionLabel="Browse Categories"
                onAction={() => navigate('/categories')}
              />
            ) : (
              <>
                <div className="category-banner-card mb-3">
                  <img src={industryManufacturingImg} alt={activeCategory.name} />
                  <div className="category-banner-scrim" aria-hidden="true" />
                  <div className="position-relative w-100 d-flex align-items-end justify-content-between flex-wrap gap-3" style={{ zIndex: 1 }}>
                    <div className="d-flex align-items-center gap-3">
                      <span className="category-banner-icon" aria-hidden="true">
                        <CategoryIcon name={parentCat.iconName} size={26} />
                      </span>
                      <div>
                        <h1 style={{ fontSize: 'clamp(1.45rem, 3vw, 2rem)', marginBottom: '0.2rem', color: '#FFFFFF' }}>
                          {activeCategory.name}
                        </h1>
                        <div className="text-sm" style={{ color: 'var(--color-text-on-dark-muted)' }}>
                          Coimbatore | {companyResults.total} {companyResults.total === 1 ? 'approved listing' : 'approved listings'}
                        </div>
                      </div>
                    </div>
                    <Link
                      to={`/search?category=${parentCat.id}`}
                      className="btn btn-cta-accent btn-sm"
                    >
                      Filter in Search
                    </Link>
                  </div>
                </div>

                {parentCat.subcategories?.length > 0 && (
                  <div className="d-flex flex-wrap gap-2 pt-2">
                    <Link
                      to={`/categories/${parentCat.slug}`}
                      className={`subcat-link ${!isSub ? 'active' : ''}`}
                    >
                      All {parentCat.name}
                    </Link>
                    {parentCat.subcategories.map((sub) => (
                      <Link
                        key={sub.id}
                        to={`/categories/${sub.slug}`}
                        className={`subcat-link ${sub.slug === slug ? 'active' : ''}`}
                      >
                        {sub.name}
                      </Link>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {!loading && activeCategory && (
          <div className="container" style={{ paddingTop: '2rem' }}>
            {companies.length === 0 ? (
              <EmptyState
                title={`No listings yet in ${activeCategory.name}`}
                description="Add the first Coimbatore business under this category."
                actionLabel="Add Business"
                onAction={() => navigate('/register-business')}
              />
            ) : (
              <>
                <div className="d-flex flex-column gap-3">
                  {companies.map((comp) => (
                    <CompanyCard
                      key={comp.id}
                      company={comp}
                      variant="list"
                      onEnquiryClick={(c) => setEnquiryTarget(c)}
                      onCallClick={(c) => setCallTarget(c)}
                    />
                  ))}
                </div>
                <Pagination
                  page={companyResults.page}
                  totalPages={companyResults.totalPages}
                  totalCount={companyResults.total}
                  pageSize={CATEGORY_COMPANY_PAGE_SIZE}
                  itemLabel="listings"
                  onPageChange={(nextPage) => {
                    setCompanyPage(nextPage);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </>
            )}
          </div>
        )}

        <EnquiryModal
          isOpen={Boolean(enquiryTarget)}
          onClose={() => setEnquiryTarget(null)}
          company={enquiryTarget}
        />

        <CallModal
          isOpen={Boolean(callTarget)}
          onClose={() => setCallTarget(null)}
          company={callTarget}
        />
      </div>
    );
  }

  const filteredCategories = categories.filter((c) => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.subcategories.some((s) => s.name.toLowerCase().includes(q))
    );
  });

  const popularCategories = [...categories]
    .sort((a, b) => (b.businessCount || 0) - (a.businessCount || 0))
    .slice(0, 4);

  const catsWithSubcategories = categories.filter((c) => (c.subcategories || []).length > 0);

  const catTotalPages = Math.max(1, Math.ceil(filteredCategories.length / CATEGORY_LIST_PAGE_SIZE));
  const safeCatPage = Math.min(Math.max(1, categoryPage), catTotalPages);
  const visibleCategories = filteredCategories.slice(
    (safeCatPage - 1) * CATEGORY_LIST_PAGE_SIZE,
    safeCatPage * CATEGORY_LIST_PAGE_SIZE
  );

  return (
    <div style={{ backgroundColor: 'var(--color-bg-page)', minHeight: 'calc(100vh - 140px)' }}>
      <section className="page-hero">
        <div className="container">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} />
            <span>All Categories</span>
          </nav>

          <div className="row align-items-end g-4">
            <div className="col-12 col-lg-7">
              <h1 className="page-title mb-2">Explore All Categories</h1>
              <p className="page-lead mb-0">
                Browse categories and specialized subcategories populated directly from approved Coimbatore business records.
              </p>
            </div>
            <div className="col-12 col-lg-5">
              <div style={{ position: 'relative' }}>
                <Search
                  size={17}
                  style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  className="form-control"
                  style={{ paddingLeft: '2.5rem', minHeight: 46, backgroundColor: '#FFFFFF' }}
                  placeholder="Search categories or services..."
                  value={filterText}
                  onChange={(e) => {
                    setFilterText(e.target.value);
                    setCategoryPage(1);
                  }}
                  aria-label="Find category"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {!filterText.trim() && popularCategories.length > 0 && (
        <section className="bg-white border-bottom" style={{ padding: '1.75rem 0' }}>
          <div className="container">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
              <div>
                <h2 className="h5 fw-bold mb-0">Most Searched in Coimbatore</h2>
              </div>
              <Link to="/search" className="btn btn-outline btn-sm">
                Explore All Listings
              </Link>
            </div>
            <div className="row g-3 row-cols-1 row-cols-sm-2 row-cols-lg-4">
              {popularCategories.map((cat, idx) => {
                const tone = CATEGORY_TONES[idx % CATEGORY_TONES.length];
                return (
                  <div key={cat.id} className="col">
                    <Link to={`/categories/${cat.slug}`} className="cat-quick-card">
                      <span className="cat-quick-icon" style={{ backgroundColor: tone.bg, color: tone.color }}>
                        <CategoryIcon name={cat.iconName} size={18} />
                      </span>
                      <div className="min-w-0">
                        <div className="fw-bold text-sm text-truncate" style={{ color: 'var(--color-text-primary)' }}>
                          {cat.name}
                        </div>
                        <div className="text-xs text-muted">
                          {cat.businessCount} {cat.businessCount === 1 ? 'listing' : 'listings'}
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <h2 className="h4 fw-bold mb-0">
              All Directory Categories ({filteredCategories.length})
            </h2>
            <span className="text-xs fw-600 px-3 py-1 rounded-pill" style={{ backgroundColor: 'var(--color-primary-tint)', color: 'var(--color-primary-dark)' }}>
              Showing {visibleCategories.length} of {filteredCategories.length} categories
            </span>
          </div>

          {loadError && (
            <div className="alert alert-danger mb-4" role="alert">
              <strong>Database Error:</strong> {loadError}
            </div>
          )}

          {loading ? (
            <ListSkeleton count={4} />
          ) : !loadError && filteredCategories.length === 0 ? (
            <EmptyState
              title="No matching categories found"
              description="Try a different category name or clear the search filter."
              actionLabel="Show All Categories"
              onAction={() => {
                setFilterText('');
                setCategoryPage(1);
              }}
            />
          ) : (
            <>
              <div className="row g-3 g-md-4 row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4">
                {visibleCategories.map((cat, idx) => {
                  const tone = CATEGORY_TONES[idx % CATEGORY_TONES.length];
                  return (
                    <div key={cat.id} className="col">
                      <Link to={`/categories/${cat.slug}`} className="cat-dir-card">
                        <div className="cat-dir-card-top">
                          <span className="cat-dir-icon" style={{ backgroundColor: tone.bg, color: tone.color }}>
                            <CategoryIcon name={cat.iconName} size={22} />
                          </span>
                          <span className="cat-dir-count">
                            {cat.businessCount} {cat.businessCount === 1 ? 'listing' : 'listings'}
                          </span>
                        </div>
                        <h3 className="cat-dir-name">{cat.name}</h3>
                        <p className="cat-dir-desc">
                          {cat.description || 'Verified Coimbatore suppliers and local service providers.'}
                        </p>
                      </Link>
                    </div>
                  );
                })}
              </div>
              <Pagination
                page={safeCatPage}
                totalPages={catTotalPages}
                totalCount={filteredCategories.length}
                pageSize={CATEGORY_LIST_PAGE_SIZE}
                itemLabel="categories"
                onPageChange={(nextPage) => {
                  setCategoryPage(nextPage);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </>
          )}
        </div>
      </section>

      {catsWithSubcategories.length > 0 && (
        <section className="section bg-white border-top">
          <div className="container">
            <div className="mb-4">
              <h2 className="h4 fw-bold mb-1">Browse by Subcategory</h2>
              <p className="text-sm text-muted mb-0">
                Jump directly into specialized services under each parent category.
              </p>
            </div>
            <div className="row g-3">
              {catsWithSubcategories.map((cat) => (
                <div key={cat.id} className="col-12 col-md-6">
                  <div className="kg-card p-3 h-100">
                    <div className="fw-bold text-sm mb-2">
                      <Link to={`/categories/${cat.slug}`} style={{ color: 'var(--color-primary-dark)' }}>
                        {cat.name}
                      </Link>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      {cat.subcategories.map((sub) => (
                        <Link key={sub.id} to={`/categories/${sub.slug}`} className="subcat-link">
                          {sub.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
