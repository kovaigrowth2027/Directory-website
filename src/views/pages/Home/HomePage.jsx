import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  Compass,
  Headphones,
  Map as MapIcon,
  MapPin,
  PhoneCall,
  Plus,
  Store,
  TrendingUp
} from 'lucide-react';
import industryManufacturingImg from '../../../assets/images/industry-manufacturing.jpg';
import industryTextilesImg from '../../../assets/images/industry-textiles.jpg';
import { CategoryController } from '../../../controllers/CategoryController';
import { CompanyController } from '../../../controllers/CompanyController';
import { SearchController } from '../../../controllers/SearchController';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { COIMBATORE_AREAS } from '../../../utils/constants';
import { CategoryIcon } from '../../components/common/CategoryIcon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { CompanyCard } from '../../components/company/CompanyCard';
import { CallModal } from '../../components/modals/CallModal';
import { EnquiryModal } from '../../components/modals/EnquiryModal';
import { SearchBar } from '../../components/search/SearchBar';
import './HomePage.css';

const CATEGORY_TILE_ACCENTS = [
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

const AREA_SHOWCASE_IMAGES = [
  industryManufacturingImg,
  industryTextilesImg,
  'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=800&q=80'
];

const WHY_KOVAIGROWTH_FEATURES = [
  {
    title: 'Easy Business Discovery',
    text: 'Search cleanly by category, business name, or Coimbatore neighbourhood without clutter.',
    Icon: Compass
  },
  {
    title: 'Local Business Support',
    text: 'Empowering independent shops, emerging startups, manufacturers, and family enterprises across Kovai.',
    Icon: Store
  },
  {
    title: 'Quick Contact and Connect',
    text: 'Access branch addresses, office hours, Call Now, WhatsApp, and direct enquiry forms on every listing.',
    Icon: PhoneCall
  },
  {
    title: 'Across Coimbatore Hubs',
    text: 'From RS Puram boutiques to Peelamedu tech parks and Kurichi SIDCO industrial estates.',
    Icon: MapIcon
  }
];

const LANDING_FAQS = [
  {
    q: 'What is KovaiGrowth?',
    a: 'KovaiGrowth is a Coimbatore-focused B2B and local business directory platform built to help buyers, families, and businesses discover verified suppliers, manufacturers, clinics, institutions, and service providers.'
  },
  {
    q: 'How can I find businesses in Coimbatore?',
    a: 'Use the search bar at the top of the page to search by business name, product, or category, select a Coimbatore area such as Peelamedu, RS Puram, or Gandhipuram, or click any category and location card.'
  },
  {
    q: 'How can I list my business?',
    a: 'Click List Your Business in the top navigation bar or the business owner banner below. Enter your company profile, address, contact person, products, certifications, and timings to submit.'
  },
  {
    q: 'Is business registration free?',
    a: 'Yes. Standard business listings on KovaiGrowth are free. Once submitted by an owner, listings enter Pending Approval and appear publicly after moderation review.'
  },
  {
    q: 'How can I contact a listed business?',
    a: 'Open any business card or profile page to view working hours, branch location, Call Now, WhatsApp, and direct online enquiry options.'
  }
];

export function HomePage() {
  useSEO(
    'KovaiGrowth — Discover Local. Grow Local. | Coimbatore Business Directory',
    'Discover verified businesses, textile machineries, garment manufacturers, hospitals, schools, and local services across Coimbatore.'
  );

  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [featuredCompanies, setFeaturedCompanies] = useState([]);
  const [recentCompanies, setRecentCompanies] = useState([]);
  const [totalApprovedCount, setTotalApprovedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [enquiryTarget, setEnquiryTarget] = useState(null);
  const [callTarget, setCallTarget] = useState({ company: null, channel: 'call' });
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const loadDirectoryData = React.useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [cats, searchRes, showcase] = await Promise.all([
        CategoryController.loadCategories(),
        SearchController.executeSearch({ sortBy: 'relevance', pageSize: 8 }),
        CompanyController.loadHomepageShowcase().catch(() => ({ recent: [] }))
      ]);
      setCategories(cats || []);
      setFeaturedCompanies(searchRes?.items || []);
      setRecentCompanies(showcase?.recent || []);
      setTotalApprovedCount(Number(searchRes?.total ?? searchRes?.items?.length ?? 0));
    } catch (err) {
      setCategories([]);
      setFeaturedCompanies([]);
      setRecentCompanies([]);
      setTotalApprovedCount(0);
      setLoadError(err?.message || 'Unable to fetch directory listings from Supabase.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectoryData();
  }, [loadDirectoryData]);

  return (
    <div>
      {/* Hero Section (Friend's 2-Column Split Layout) */}
      <section className="hero-section">
        <div className="container">
          <div className="row align-items-center g-4 g-lg-5">
            <div className="col-12 col-lg-7">
              <h1 className="hero-title">
                Discover the Best Businesses in <span className="text-primary">Coimbatore.</span>
              </h1>

              <p className="hero-subtitle">
                Find trusted local shops, manufacturers, healthcare providers, and commercial services across Peelamedu, Gandhipuram, RS Puram, Kurichi SIDCO, and more.
              </p>

              <SearchBar showPopular />

              {!loading && (categories.length > 0 || totalApprovedCount > 0) && (
                <div className="hero-metrics">
                  <div>
                    <div className="hero-metric-value">{categories.length}</div>
                    <div className="hero-metric-label">Active Categories</div>
                  </div>
                  <div>
                    <div className="hero-metric-value">{totalApprovedCount.toLocaleString()}</div>
                    <div className="hero-metric-label">Approved Businesses</div>
                  </div>
                  <div>
                    <div className="hero-metric-value">{COIMBATORE_AREAS.length}</div>
                    <div className="hero-metric-label">Coimbatore Hubs</div>
                  </div>
                </div>
              )}
            </div>

            <div className="col-12 col-lg-5" data-aos="fade-left">
              <div className="hero-collage">
                <div className="collage-card collage-main">
                  <img
                    src={industryTextilesImg}
                    alt="Coimbatore textile and industrial businesses on KovaiGrowth"
                    loading="eager"
                  />
                  <div className="collage-overlay-tag">
                    <Store size={14} aria-hidden="true" />
                    <span>Coimbatore Commerce</span>
                  </div>
                </div>

                <div className="collage-side-stack">
                  <div className="collage-card collage-sm">
                    <img
                      src={industryManufacturingImg}
                      alt="Precision manufacturing in Kurichi SIDCO and Peelamedu"
                      loading="eager"
                    />
                    <div className="collage-mini-label">Kurichi SIDCO</div>
                  </div>
                  <div className="collage-card collage-sm">
                    <img
                      src="https://images.unsplash.com/photo-1556742517-fde6c2abbe11?auto=format&fit=crop&w=640&q=80"
                      alt="Coimbatore commercial storefront and retail services"
                      loading="eager"
                      onError={(e) => {
                        e.currentTarget.src = industryTextilesImg;
                      }}
                    />
                    <div className="collage-mini-label">RS Puram</div>
                  </div>
                </div>

                <div className="collage-float-card">
                  <div className="float-icon-wrap" aria-hidden="true">
                    <MapPin size={17} />
                  </div>
                  <div>
                    <div className="float-title">Explore Local</div>
                    <div className="float-sub">Across Coimbatore hubs</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {user && (user.onboardingCompleted || user.userIntent) && (
        <section
          className="py-3 bg-white"
          style={{ borderBottom: '1px solid var(--color-border)' }}
          aria-label="Personalized recommendations"
        >
          <div className="container">
            <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2 p-3 rounded border bg-light">
              <div>
                <div className="fw-700 text-sm" style={{ color: 'var(--color-primary-dark)' }}>
                  {user.accountSegment === 'business'
                    ? `Business Hub${user.intentCompanyName ? `: ${user.intentCompanyName}` : ''}`
                    : user.accountSegment === 'professional'
                    ? `Professional Profile${user.profession ? `: ${user.profession}` : ''}`
                    : `Recommended for You${user.discoveryScope ? ` (${user.discoveryScope})` : ''}`}
                </div>
                <div className="text-xs text-muted">
                  {user.accountSegment === 'business'
                    ? `Target audience: ${user.promotionReach || 'Across Coimbatore'} | Manage your listing and enquiries`
                    : user.accountSegment === 'professional'
                    ? `Coverage: ${user.serviceReach || 'Coimbatore'}${user.professionalServices?.length ? ` | Services: ${user.professionalServices.slice(0, 3).join(', ')}` : ''}`
                    : user.customerInterests?.length
                    ? `Your saved interests: ${user.customerInterests.slice(0, 4).join(', ')}`
                    : 'Personalized based on your KovaiGrowth preferences'}
                </div>
              </div>
              <div className="d-flex flex-wrap gap-2">
                {user.accountSegment === 'business' && (
                  <Link to="/register-business" className="btn btn-primary btn-sm">
                    List Your Business
                  </Link>
                )}
                {user.accountSegment === 'professional' && (
                  <Link to="/register-business" className="btn btn-primary btn-sm">
                    Showcase Services
                  </Link>
                )}
                {user.accountSegment === 'customer' &&
                  (user.customerInterests || []).slice(0, 2).map((tag) => (
                    <Link
                      key={tag}
                      to={`/search?q=${encodeURIComponent(tag === 'Everything' ? '' : tag)}`}
                      className="btn btn-outline btn-sm bg-white"
                    >
                      {tag}
                    </Link>
                  ))}
                <Link to="/dashboard?tab=preferences" className="btn btn-outline btn-sm bg-white">
                  Edit Preferences
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Explore Popular Categories */}
      <section className="section bg-white" id="categories" data-aos="fade-up">
        <div className="container">
          <div className="d-flex flex-column flex-md-row align-items-md-end justify-content-between gap-3 mb-4">
            <div>
              <h2 className="section-title mb-1">Explore Popular Categories</h2>
              <p className="section-subtitle mb-0">
                Browse categories populated directly from verified Coimbatore business records.
              </p>
            </div>
            <Link to="/categories" className="btn btn-outline flex-shrink-0 align-self-start align-self-md-end">
              View All {categories.length > 0 ? categories.length : ''} Categories
            </Link>
          </div>

          {categories.length === 0 && !loading ? (
            <div className="card card-body text-center py-4">
              <div className="fw-600 mb-1">No categories in the directory yet</div>
              <p className="text-sm text-muted mb-3">
                Categories appear automatically as businesses are submitted or bulk-imported via CSV.
              </p>
              <div>
                <Link to="/register-business" className="btn btn-primary btn-sm">
                  <Plus size={14} /> Add First Business
                </Link>
              </div>
            </div>
          ) : (
            <div className="row g-3 g-md-4 row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4">
              {categories.slice(0, 8).map((cat, idx) => {
                const accent = CATEGORY_TILE_ACCENTS[idx % CATEGORY_TILE_ACCENTS.length];
                return (
                  <div key={cat.id} className="col">
                    <Link to={`/categories/${cat.slug}`} className="category-card">
                      <div className="category-card-top">
                        <span
                          className="category-icon"
                          style={{ backgroundColor: accent.bg, color: accent.color }}
                        >
                          <CategoryIcon name={cat.iconName} size={22} />
                        </span>
                        <span className="category-count">
                          {cat.businessCount} {cat.businessCount === 1 ? 'listing' : 'listings'}
                        </span>
                      </div>
                      <h3 className="category-name">{cat.name}</h3>
                      {cat.description ? (
                        <p className="category-desc">{cat.description}</p>
                      ) : (
                        <p className="category-desc">Approved suppliers and service providers in Coimbatore.</p>
                      )}
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Featured Businesses in Coimbatore */}
      <section className="section" style={{ backgroundColor: 'var(--color-bg-light)', borderTop: '1px solid var(--color-border)', borderBottom: '1px solid var(--color-border)' }} id="businesses" data-aos="fade-up">
        <div className="container">
          <div className="d-flex flex-column flex-md-row align-items-md-end justify-content-between gap-3 mb-3">
            <div>
              <h2 className="section-title mb-1">Featured Businesses in Coimbatore</h2>
              <p className="section-subtitle mb-0">
                Approved listings ready for direct Call Now, WhatsApp, and online enquiries.
              </p>
            </div>
            <Link to="/search" className="btn btn-primary flex-shrink-0 align-self-start align-self-md-end">
              Explore All Listings
            </Link>
          </div>

          <div className="featured-count-strip mb-4">
            {loading
              ? 'Loading approved directory listings...'
              : `Showing ${featuredCompanies.length} of ${totalApprovedCount} approved Coimbatore businesses`}
          </div>

          {loadError && (
            <div className="alert alert-danger d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4" role="alert">
              <div className="small">
                <strong>Database Error:</strong> {loadError}
              </div>
              <button type="button" className="btn btn-outline btn-sm bg-white" onClick={loadDirectoryData}>
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <CardSkeleton count={3} />
          ) : !loadError && featuredCompanies.length === 0 ? (
            <div className="card card-body text-center py-4">
              <div className="fw-600 mb-1">No approved listings available yet</div>
              <p className="text-sm text-muted mb-3">
                Only approved business listings appear publicly. Add a listing or approve pending entries in Admin.
              </p>
              <div className="d-flex gap-2 justify-content-center flex-wrap">
                <Link to="/register-business" className="btn btn-primary btn-sm">
                  <Plus size={14} /> List Your Business
                </Link>
                <Link to="/search" className="btn btn-outline btn-sm">
                  Open Search
                </Link>
              </div>
            </div>
          ) : (
            <div className="row g-4 tv-grid-4">
              {featuredCompanies.slice(0, 8).map((company) => (
                <div key={company.id} className="col-12 col-sm-6 col-lg-4">
                  <CompanyCard
                    company={company}
                    variant="grid"
                    onEnquiryClick={(c) => setEnquiryTarget(c)}
                    onCallClick={(c, ch) => setCallTarget({ company: c, channel: ch || 'call' })}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Explore Coimbatore by Location (Friend's Photo Cards) */}
      <section className="section bg-white" id="locations" data-aos="fade-up">
        <div className="container">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: 680 }}>
            <h2 className="section-title mb-2">Explore Coimbatore by Location</h2>
            <p className="section-subtitle mx-auto mb-0">
              Browse commercial hubs, industrial estates, and business corridors across Coimbatore.
            </p>
          </div>

          <div className="row g-3 g-md-4 row-cols-1 row-cols-sm-2 row-cols-lg-3">
            {COIMBATORE_AREAS.slice(0, 6).map((area, idx) => (
              <div key={area.name} className="col">
                <Link
                  to={`/search?q=${encodeURIComponent(area.name)}`}
                  className="location-card"
                >
                  <img
                    src={AREA_SHOWCASE_IMAGES[idx % AREA_SHOWCASE_IMAGES.length]}
                    alt={`${area.name}, Coimbatore`}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = industryManufacturingImg;
                    }}
                  />
                  <div className="location-scrim" aria-hidden="true" />
                  <div className="location-content">
                    <span className="location-top-pill">
                      <MapPin size={12} aria-hidden="true" />
                      {area.district}
                    </span>
                    <div>
                      <div className="location-name">{area.name}</div>
                      <div className="location-meta">{area.hub}</div>
                    </div>
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recently Added Businesses (When Approved Companies Exist) */}
      {recentCompanies.length > 0 && (
        <section className="section" style={{ backgroundColor: 'var(--color-bg-light)', borderTop: '1px solid var(--color-border)' }}>
          <div className="container">
            <div className="d-flex flex-column flex-md-row align-items-md-end justify-content-between gap-3 mb-4">
              <div>
                <h2 className="section-title mb-1">Recently Added Businesses</h2>
                <p className="section-subtitle mb-0">
                  Latest approved Coimbatore suppliers and commercial profiles added to KovaiGrowth.
                </p>
              </div>
              <Link to="/search?sort=recent" className="btn btn-outline bg-white flex-shrink-0 align-self-start align-self-md-end">
                View All Recent
              </Link>
            </div>

            <div className="row g-4 row-cols-1 row-cols-sm-2 row-cols-lg-4">
              {recentCompanies.slice(0, 4).map((comp) => (
                <div key={comp.id} className="col">
                  <Link to={`/company/${comp.slug}`} className="recent-card">
                    <div className="recent-img-wrap">
                      <img src={comp.coverUrl || industryManufacturingImg} alt={comp.name} loading="lazy" />
                      <span className="new-pill">New</span>
                    </div>
                    <div className="recent-body">
                      <div className="recent-category">{comp.categories?.[0]?.name || comp.businessType}</div>
                      <div className="recent-name">{comp.name}</div>
                      <div className="recent-location">
                        <MapPin size={13} aria-hidden="true" />
                        <span>{comp.primaryBranch?.area || comp.primaryBranch?.city || 'Coimbatore'}</span>
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Business Owner CTA Banner */}
      <section className="section bg-white" id="list-business" data-aos="fade-up">
        <div className="container">
          <div className="owner-cta-banner">
            <div className="cta-pattern" aria-hidden="true" />
            <div className="row align-items-center g-4 g-lg-5 position-relative">
              <div className="col-12 col-lg-7">
                <h2 className="cta-title mb-3">Own a Business in Coimbatore?</h2>
                <p className="cta-subtitle mb-4">
                  Get discovered by local buyers, showcase your products and ISO certifications, and manage leads from one dashboard.
                </p>

                <ul className="cta-perks list-unstyled d-flex flex-wrap gap-3 gap-md-4 mb-4">
                  <li className="d-flex align-items-center gap-2">
                    <CheckCircle2 size={16} color="var(--color-accent)" aria-hidden="true" />
                    <span>Free standard listing</span>
                  </li>
                  <li className="d-flex align-items-center gap-2">
                    <CheckCircle2 size={16} color="var(--color-accent)" aria-hidden="true" />
                    <span>Coimbatore B2B and local buyers</span>
                  </li>
                  <li className="d-flex align-items-center gap-2">
                    <CheckCircle2 size={16} color="var(--color-accent)" aria-hidden="true" />
                    <span>Direct enquiries and click tracking</span>
                  </li>
                </ul>

                <div className="d-flex flex-wrap gap-3">
                  <Link to="/register-business" className="btn btn-cta-accent">
                    List Your Business Today
                  </Link>
                  <Link to="/leads" className="btn cta-outline-btn">
                    Explore Leads
                  </Link>
                </div>
              </div>

              <div className="col-12 col-lg-5">
                <div className="cta-image-frame">
                  <img
                    src={industryManufacturingImg}
                    alt="Coimbatore business owner storefront and manufacturing workshop"
                    loading="lazy"
                  />
                  <div className="cta-floating-stat">
                    <span className="cta-stat-icon" aria-hidden="true">
                      <TrendingUp size={18} />
                    </span>
                    <div>
                      <div className="fw-700" style={{ fontSize: '0.85rem' }}>Local Visibility</div>
                      <div className="text-xs text-muted">Be found across Coimbatore</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose KovaiGrowth? (Friend's 4-Column Cards) */}
      <section className="section" style={{ backgroundColor: 'var(--color-bg-light)', borderTop: '1px solid var(--color-border)', borderBottom: '1px solid var(--color-border)' }} id="about" data-aos="fade-up">
        <div className="container">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: 700 }}>
            <h2 className="section-title mb-2">Your Trusted Local Business Discovery Platform</h2>
            <p className="section-subtitle mx-auto mb-0">
              Built for Coimbatore residents, procurement teams, and local businesses to connect cleanly.
            </p>
          </div>

          <div className="row g-4 row-cols-1 row-cols-sm-2 row-cols-lg-4">
            {WHY_KOVAIGROWTH_FEATURES.map((item) => {
              const FeatureIcon = item.Icon;
              return (
                <div key={item.title} className="col">
                  <article className="feature-card h-100">
                    <div className="feature-icon-box" aria-hidden="true">
                      <FeatureIcon size={22} />
                    </div>
                    <h3 className="feature-title">{item.title}</h3>
                    <p className="feature-text mb-0">{item.text}</p>
                  </article>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="section bg-white" id="faq" data-aos="fade-up">
        <div className="container">
          <div className="row g-4 g-lg-5 align-items-start">
            <div className="col-12 col-lg-5">
              <h2 className="section-title mb-2">Frequently Asked Questions</h2>
              <p className="section-subtitle mb-4">
                Key answers about discovering businesses or listing your company on KovaiGrowth.
              </p>
              <div className="faq-help-card">
                <div className="faq-help-icon" aria-hidden="true">
                  <Headphones size={20} />
                </div>
                <h3 className="h6 fw-bold mb-1">Need listing or support help?</h3>
                <p className="small text-muted mb-3">
                  Reach out to our Coimbatore support team for directory assistance or privacy requests.
                </p>
                <Link to="/contact" className="btn btn-outline btn-sm">
                  Contact Support
                </Link>
              </div>
            </div>

            <div className="col-12 col-lg-7">
              {LANDING_FAQS.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={faq.q} className={`faq-item ${isOpen ? 'open' : ''}`}>
                    <button
                      type="button"
                      className="faq-trigger"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        size={18}
                        style={{
                          transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 180ms ease',
                          flexShrink: 0
                        }}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && <div className="faq-body">{faq.a}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <EnquiryModal
        isOpen={Boolean(enquiryTarget)}
        onClose={() => setEnquiryTarget(null)}
        company={enquiryTarget}
      />

      <CallModal
        isOpen={Boolean(callTarget.company)}
        onClose={() => setCallTarget({ company: null, channel: 'call' })}
        company={callTarget.company}
        initialChannel={callTarget.channel}
      />
    </div>
  );
}
