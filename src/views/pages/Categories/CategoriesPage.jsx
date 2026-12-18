import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Search } from 'lucide-react';
import { CategoryController } from '../../../controllers/CategoryController';
import { SearchController } from '../../../controllers/SearchController';
import { useSEO } from '../../../hooks/useSEO';
import { CategoryIcon } from '../../components/common/CategoryIcon';
import { EmptyState } from '../../components/common/EmptyState';
import { ListSkeleton } from '../../components/common/LoadingSkeleton';
import { CompanyCard } from '../../components/company/CompanyCard';
import { CallModal } from '../../components/modals/CallModal';
import { EnquiryModal } from '../../components/modals/EnquiryModal';

export function CategoriesPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [filterText, setFilterText] = useState('');
  const [loading, setLoading] = useState(true);
  const [enquiryTarget, setEnquiryTarget] = useState(null);
  const [callTarget, setCallTarget] = useState(null);

  useSEO(
    activeCategory ? `${activeCategory.name} in Coimbatore` : 'Coimbatore Business Categories',
    'Browse Coimbatore business categories.'
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const allCats = await CategoryController.loadCategories();
        if (!active) return;
        setCategories(allCats);

        if (slug) {
          const catMatch = await CategoryController.loadCategoryBySlug(slug);
          if (!active) return;
          setActiveCategory(catMatch);

          if (catMatch) {
            const isSub = Boolean(catMatch.parentCategory);
            const result = await SearchController.executeSearch({
              categoryId: isSub ? catMatch.parentCategory.id : catMatch.id,
              subcategoryId: isSub ? catMatch.id : '',
              pageSize: 20
            });
            if (active) setCompanies(result.items);
          } else {
            setCompanies([]);
          }
        } else {
          setActiveCategory(null);
          setCompanies([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  if (slug) {
    const parentCat = activeCategory?.parentCategory || activeCategory;
    const isSub = Boolean(activeCategory?.parentCategory);

    return (
      <div className="section animate-enter" style={{ paddingTop: '1.75rem' }}>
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

          {loading ? (
            <ListSkeleton count={3} />
          ) : !activeCategory ? (
            <EmptyState
              title="Category Not Found"
              description="The requested category does not exist."
              actionLabel="Browse Categories"
              onAction={() => navigate('/categories')}
            />
          ) : (
            <>
              <div className="card card-body mb-4">
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-3">
                  <div className="d-flex align-items-center gap-3">
                    <CategoryIcon name={parentCat.iconName} size={26} withTile />
                    <div>
                      <h1 style={{ fontSize: '1.45rem', marginBottom: '0.15rem' }}>
                        {activeCategory.name}
                      </h1>
                      <div className="text-xs text-muted">
                        Coimbatore • {companies.length} {companies.length === 1 ? 'listing' : 'listings'}
                      </div>
                    </div>
                  </div>
                  <Link
                    to={`/search?category=${parentCat.id}`}
                    className="btn btn-primary btn-sm"
                  >
                    Filter in Search
                  </Link>
                </div>

                {parentCat.subcategories?.length > 0 && (
                  <div className="d-flex flex-wrap gap-2 mt-3 pt-3" style={{ borderTop: '1px solid var(--color-border)' }}>
                    <Link
                      to={`/categories/${parentCat.slug}`}
                      className={`btn btn-sm ${!isSub ? 'btn-primary' : 'btn-outline'}`}
                    >
                      All {parentCat.name}
                    </Link>
                    {parentCat.subcategories.map((sub) => (
                      <Link
                        key={sub.id}
                        to={`/categories/${sub.slug}`}
                        className={`btn btn-sm ${sub.slug === slug ? 'btn-primary' : 'btn-outline'}`}
                      >
                        {sub.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {companies.length === 0 ? (
                <EmptyState
                  title={`No listings yet in ${activeCategory.name}`}
                  description="Add the first Coimbatore business under this category."
                  actionLabel="Add Business"
                  onAction={() => navigate('/register-business')}
                />
              ) : (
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
              )}
            </>
          )}
        </div>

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

  return (
    <div className="section animate-enter" style={{ paddingTop: '1.75rem' }}>
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <ChevronRight size={14} />
          <span>Categories</span>
        </nav>

        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
          <h1 style={{ fontSize: '1.6rem', margin: 0 }}>
            Categories ({filteredCategories.length})
          </h1>

          <div style={{ position: 'relative', minWidth: 260 }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }}
            />
            <input
              type="text"
              className="form-control"
              style={{ paddingLeft: '2.1rem' }}
              placeholder="Find category..."
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              aria-label="Find category"
            />
          </div>
        </div>

        {loading ? (
          <ListSkeleton count={4} />
        ) : filteredCategories.length === 0 ? (
          <EmptyState
            title="No matching categories"
            description="Try a different keyword."
            actionLabel="Reset"
            onAction={() => setFilterText('')}
          />
        ) : (
          <div className="row g-3 animate-enter">
            {filteredCategories.map((cat) => (
              <div key={cat.id} className="col-6 col-sm-4 col-md-3 col-lg-2">
                <Link
                  to={`/categories/${cat.slug}`}
                  className="card card-hover h-100 text-center p-3 d-flex flex-column align-items-center justify-content-center gap-2"
                >
                  <CategoryIcon name={cat.iconName} size={24} withTile />
                  <div className="fw-600 text-sm" style={{ color: 'var(--color-text-primary)' }}>
                    {cat.name}
                  </div>
                  <div className="text-xs text-muted">
                    {cat.businessCount} {cat.businessCount === 1 ? 'listing' : 'listings'}
                  </div>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
