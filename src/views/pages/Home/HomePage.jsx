import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  MapPin,
  Plus,
  TrendingUp
} from 'lucide-react';
import heroBusinessImg from '../../../assets/images/hero-business.jpg';
import { CategoryController } from '../../../controllers/CategoryController';
import { SearchController } from '../../../controllers/SearchController';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { COIMBATORE_AREAS } from '../../../utils/constants';
import { isValidPhone } from '../../../utils/validationHelper';
import { CategoryIcon } from '../../components/common/CategoryIcon';
import { CardSkeleton } from '../../components/common/LoadingSkeleton';
import { CompanyCard } from '../../components/company/CompanyCard';
import { CallModal } from '../../components/modals/CallModal';
import { EnquiryModal } from '../../components/modals/EnquiryModal';
import { SearchBar } from '../../components/search/SearchBar';
import './HomePage.css';

export function HomePage() {
  useSEO(
    'KovaiGrowth — Coimbatore Business Directory',
    'Discover businesses, textile machineries, garment manufacturers, hospitals, and local services in Coimbatore.'
  );

  const navigate = useNavigate();
  const { showToast } = useToast();

  const [categories, setCategories] = useState([]);
  const [featuredCompanies, setFeaturedCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [enquiryTarget, setEnquiryTarget] = useState(null);
  const [callTarget, setCallTarget] = useState(null);
  const [leadMobile, setLeadMobile] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [cats, searchRes] = await Promise.all([
          CategoryController.loadCategories(),
          SearchController.executeSearch({ sortBy: 'relevance', pageSize: 6 })
        ]);
        if (!active) return;
        setCategories(cats);
        setFeaturedCompanies(searchRes.items || []);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleLeadsSubmit = (e) => {
    e.preventDefault();
    if (!isValidPhone(leadMobile)) {
      showToast({ type: 'error', message: 'Enter a valid 10-digit mobile number.' });
      return;
    }
    showToast({
      type: 'success',
      title: 'Leads Request Recorded',
      message: `Redirecting to add your Coimbatore business listing (+91 ${leadMobile}).`
    });
    navigate('/register-business');
  };

  return (
    <div className="animate-enter">
      {/* Clean Light Commercial Hero Banner */}
      <section className="hero-section">
        <div className="container">
          <div className="row align-items-center g-4">
            <div className="col-12 col-lg-7">
              <h1 className="hero-title">
                Coimbatore Business Directory
              </h1>
              <p className="hero-subtitle">
                Find manufacturers, textile machinery suppliers, hospitals, and verified local services across Coimbatore.
              </p>

              <SearchBar showPopular />

              <div className="d-flex flex-wrap gap-3 mt-4">
                <Link to="/register-business" className="btn btn-green">
                  <Plus size={17} />
                  Add Business
                </Link>
                <Link to="/search" className="btn btn-primary">
                  Browse Listings
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>

            <div className="col-12 col-lg-5">
              <div className="hero-photo-frame img-hover-zoom">
                <img
                  src={heroBusinessImg}
                  alt="Coimbatore business executives inside a manufacturing unit"
                  width={1200}
                  height={675}
                  decoding="async"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Popular Categories (Real Icons Only, No Descriptions) */}
      <section className="section">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title mb-0">Categories</h2>
            <Link to="/categories" className="btn btn-outline btn-sm bg-white">
              All {categories.length} Categories
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="row g-3">
            {categories.slice(0, 12).map((cat) => (
              <div key={cat.id} className="col-6 col-sm-4 col-md-3 col-lg-2">
                <Link to={`/categories/${cat.slug}`} className="category-tile">
                  <CategoryIcon name={cat.iconName} size={23} withTile />
                  <div className="fw-600 text-xs" style={{ color: 'var(--color-text-primary)' }}>
                    {cat.name}
                  </div>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* GROW Your Business — Verified Leads Strip */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="grow-leads-banner">
            <div className="d-flex align-items-center gap-3">
              <span className="brand-mark" style={{ width: 44, height: 44 }}>
                <TrendingUp size={21} />
              </span>
              <div>
                <div style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                  <span style={{ color: 'var(--color-primary)' }}>GROW</span> Your Business
                </div>
                <div className="text-sm text-muted">
                  Get Coimbatore business leads directly in your owner dashboard
                </div>
              </div>
            </div>

            <form className="leads-input-box" onSubmit={handleLeadsSubmit}>
              <span className="leads-country-prefix">+91</span>
              <input
                type="tel"
                className="leads-mobile-input"
                placeholder="Enter Mobile No"
                value={leadMobile}
                onChange={(e) => setLeadMobile(e.target.value)}
                aria-label="Enter Mobile Number for Leads"
              />
              <button
                type="submit"
                className="btn btn-primary"
                style={{ borderRadius: 0, padding: '0.55rem 1.15rem' }}
              >
                Get Started
                <ArrowRight size={15} />
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Coimbatore Listings Grid */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title mb-0">Coimbatore Listings</h2>
            <Link to="/search" className="btn btn-outline btn-sm bg-white">
              View All
              <ArrowRight size={15} />
            </Link>
          </div>

          {loading ? (
            <CardSkeleton count={3} />
          ) : (
            <div className="row g-4">
              {featuredCompanies.map((company) => (
                <div key={company.id} className="col-12 col-md-6 col-lg-4">
                  <CompanyCard
                    company={company}
                    variant="grid"
                    onEnquiryClick={(c) => setEnquiryTarget(c)}
                    onCallClick={(c) => setCallTarget(c)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Coimbatore Areas */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-header">
            <h2 className="section-title mb-0">Coimbatore Areas</h2>
          </div>

          <div className="row g-3">
            {COIMBATORE_AREAS.slice(0, 8).map((area) => (
              <div key={area.name} className="col-6 col-md-4 col-lg-3">
                <Link
                  to={`/search?location=${encodeURIComponent(area.name)}`}
                  className="city-card"
                >
                  <div className="fw-600 text-truncate" style={{ color: 'var(--color-text-primary)', fontSize: '0.92rem' }}>
                    {area.name}
                  </div>
                  <MapPin size={16} style={{ color: 'var(--color-green)', flexShrink: 0 }} aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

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
