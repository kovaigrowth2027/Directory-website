import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  Building2,
  Calendar,
  ChevronRight,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Heart,
  Image as ImageIcon,
  Mail,
  MapPin,
  MessageSquare,
  Navigation,
  Phone,
  ShieldCheck,
  UserCheck,
  Users
} from 'lucide-react';
import { CompanyController } from '../../../controllers/CompanyController';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { formatDate } from '../../../utils/formatHelper';
import { formatTime12h, getBusinessOpenStatus } from '../../../utils/timeHelper';
import { formatWhatsAppDigits } from '../../../utils/validationHelper';
import { FeaturedBadge, StatusBadge, VerifiedBadge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { ListSkeleton } from '../../components/common/LoadingSkeleton';
import { RatingStars } from '../../components/common/RatingStars';
import { CompanyCard } from '../../components/company/CompanyCard';
import { ProductCard } from '../../components/company/ProductCard';
import { EnquiryForm } from '../../components/forms/EnquiryForm';
import { CallModal } from '../../components/modals/CallModal';
import { EnquiryModal } from '../../components/modals/EnquiryModal';
import { ImageLightboxModal } from '../../components/modals/ImageLightboxModal';
import './CompanyDetailsPage.css';

export function CompanyDetailsPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user, isLiveBackend, isFavourite, toggleFavourite } = useAuth();
  const { showToast } = useToast();

  const [company, setCompany] = useState(null);
  const [similarCompanies, setSimilarCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState(null);
  const [enquiryModalData, setEnquiryModalData] = useState(null);
  const [callModalState, setCallModalState] = useState({ company: null, channel: 'call' });

  useSEO(
    company ? `${company.name} — ${company.primaryBranch.city || 'Tamil Nadu'}` : 'Company Profile',
    company?.shortProfile || 'View verified company profile, products, certifications, office timings, and send direct enquiry.'
  );

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await CompanyController.loadCompanyProfile(slug);
        if (!active) return;
        if (res) {
          setCompany(res.company);
          setSimilarCompanies(res.similarCompanies);
        } else {
          setCompany(null);
        }
      } catch (err) {
        if (active) {
          setCompany(null);
          showToast({ type: 'error', message: err?.message || 'Unable to load company profile.' });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    window.scrollTo({ top: 0 });
    return () => {
      active = false;
    };
  }, [slug, showToast]);

  if (loading) {
    return (
      <div className="section">
        <div className="container">
          <ListSkeleton count={3} />
        </div>
      </div>
    );
  }

  if (!company) {
    return (
      <div className="section">
        <div className="container">
          <EmptyState
            title="Business Profile Not Found"
            description="We could not locate this business listing. It may have been removed or the URL may be incorrect."
            actionLabel="Explore Businesses"
            onAction={() => navigate('/search')}
          />
        </div>
      </div>
    );
  }

  const branch = company.primaryBranch;
  const openStatus = getBusinessOpenStatus(company.timings);
  const fav = isFavourite(company.id);
  const todayDayName = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: 'Asia/Kolkata'
  });

  const allGallery = [
    ...(company.coverUrl ? [{ url: company.coverUrl, caption: `${company.name} — Overview` }] : []),
    ...(company.officeImages || []).map((url, idx) => ({
      url,
      caption: `${company.name} — Office / Facility ${idx + 1}`
    })),
    ...(company.galleryImages || []).map((url, idx) => ({
      url,
      caption: `${company.name} — Showcase ${idx + 1}`
    })),
    ...(company.products || []).map((p) => ({
      url: p.imageUrl,
      caption: p.name
    }))
  ];

  const handleToggleFav = () => {
    if (isLiveBackend && !user) {
      showToast({
        type: 'info',
        message: 'Sign in to save businesses to your favourites.'
      });
      return;
    }
    const added = toggleFavourite(company.id);
    showToast({
      type: 'info',
      message: added
        ? `Saved ${company.name} to favourites.`
        : `Removed ${company.name} from favourites.`
    });
  };

  const handleCopyText = (text, label) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    showToast({ type: 'success', message: `${label} copied: ${text}` });
  };

  return (
    <div style={{ backgroundColor: 'var(--color-bg-light)', paddingBottom: '4.5rem' }}>
      {/* A. Company Header */}
      <section className="company-hero-banner">
        <div className="container">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} />
            <Link to="/search">Businesses</Link>
            {company.categories?.[0] && (
              <>
                <ChevronRight size={14} />
                <Link to={`/categories/${company.categories[0].slug}`}>
                  {company.categories[0].name}
                </Link>
              </>
            )}
            <ChevronRight size={14} />
            <span>{company.name}</span>
          </nav>

          {company.coverUrl && (
            <div className="company-cover-strip">
              <img
                src={company.coverUrl}
                alt={`${company.name} showcase banner`}
                width={1200}
                height={380}
                decoding="async"
              />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'flex-start', flex: 1, minWidth: 280 }}>
              <div
                style={{
                  width: 84,
                  height: 84,
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border)',
                  overflow: 'hidden',
                  flexShrink: 0,
                  backgroundColor: '#FFFFFF'
                }}
              >
                <img
                  src={company.logoUrl}
                  alt={`${company.name} logo`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.4rem' }}>
                  <h1 style={{ fontSize: '1.7rem', margin: 0 }}>{company.name}</h1>
                  {company.isVerified && <VerifiedBadge size="md" />}
                  {company.isFeatured && <FeaturedBadge />}
                  {company.status !== 'approved' && <StatusBadge status={company.status} />}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem', marginBottom: '0.65rem' }}>
                  {company.categories.map((cat) => (
                    <Link key={cat.id} to={`/categories/${cat.slug}`} className="badge badge-primary">
                      {cat.name}
                    </Link>
                  ))}
                  <RatingStars rating={company.rating} reviewCount={company.reviewCount} />
                  <span
                    className="badge"
                    style={{
                      backgroundColor: openStatus.isOpen ? 'var(--color-success-bg)' : 'var(--color-bg-muted)',
                      color: openStatus.isOpen ? 'var(--color-success)' : 'var(--color-text-secondary)'
                    }}
                  >
                    <Clock size={12} />
                    {openStatus.label}
                  </span>
                  <span className="badge badge-primary">
                    <Eye size={12} />
                    {(company.profileViews || 0).toLocaleString()} Views
                  </span>
                </div>

                <p className="text-sm mb-0" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <MapPin size={15} className="text-primary" />
                  <span>
                    {[branch.addressLine, branch.area, branch.city, branch.district, branch.state]
                      .filter(Boolean)
                      .join(', ')}
                    {branch.pincode ? ` - ${branch.pincode}` : ''}
                  </span>
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
              {(company.phone || company.contactRestricted) && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    CompanyController.recordClick(company.id, 'call');
                    setCallModalState({ company, channel: 'call' });
                  }}
                >
                  <Phone size={16} />
                  Call Now
                </button>
              )}
              {(() => {
                const directWaDigits = !company.contactRestricted
                  ? formatWhatsAppDigits(company.whatsapp || company.phone)
                  : '';
                if (directWaDigits) {
                  return (
                    <a
                      href={`https://wa.me/${directWaDigits}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-whatsapp"
                      onClick={() => CompanyController.recordClick(company.id, 'whatsapp')}
                    >
                      <MessageSquare size={16} />
                      WhatsApp
                    </a>
                  );
                }
                if (company.contactRestricted) {
                  return (
                    <button
                      type="button"
                      className="btn btn-whatsapp"
                      onClick={() => {
                        CompanyController.recordClick(company.id, 'whatsapp');
                        setCallModalState({ company, channel: 'whatsapp' });
                      }}
                    >
                      <MessageSquare size={16} />
                      WhatsApp
                    </button>
                  );
                }
                return null;
              })()}
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleToggleFav}
              >
                <Heart size={16} fill={fav ? '#FF5A4F' : 'none'} color={fav ? '#FF5A4F' : 'currentColor'} />
                {fav ? 'Saved' : 'Save'}
              </button>
              <a href="#enquiry-section" className="btn btn-primary">
                Send Enquiry
              </a>
            </div>
          </div>
        </div>
      </section>

      <div className="container" style={{ marginTop: '1.75rem' }}>
        {company.status === 'approved' && (
          <div
            className="card card-body mb-4"
            style={{
              backgroundColor: company.isClaimed ? 'var(--color-bg-light)' : 'var(--color-primary-tint)',
              borderColor: company.isClaimed ? 'var(--color-border)' : 'rgba(22, 132, 93, 0.25)',
              padding: '0.95rem 1.2rem'
            }}
          >
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
              {user && company.ownerId === user.id ? (
                <>
                  <div className="text-sm fw-600 text-success">
                    You are the verified owner of this business listing.
                  </div>
                  <Link to="/business-dashboard" className="btn btn-outline-primary btn-sm">
                    Manage in Owner Dashboard
                  </Link>
                </>
              ) : company.isClaimed ? (
                <>
                  <div className="text-sm text-muted">
                    This business profile is already linked to a verified owner account.
                  </div>
                  <Link to="/register-business" className="btn btn-outline btn-sm">
                    List Another Business
                  </Link>
                </>
              ) : (
                <>
                  <div className="text-sm text-muted">
                    <ShieldCheck size={15} className="text-primary me-1" />
                    <strong>Pre-listed directory business:</strong> Ownership verification &amp; claiming are handled via administrator review. Existing listings remain separate from Google accounts.
                  </div>
                  <Link to="/register-business" className="btn btn-outline-primary btn-sm">
                    Add New Business
                  </Link>
                </>
              )}
            </div>
          </div>
        )}

        <div className="row g-4 align-items-start">
          <div className="col-12 col-lg-8">
            {/* B. Company Overview */}
            <section className="company-section-card">
              <h2 className="company-section-title">
                <Building2 size={19} className="text-primary" />
                Company Overview
              </h2>
              {company.shortProfile && (
                <p style={{ fontWeight: 500, color: 'var(--color-text-primary)', marginBottom: '0.75rem' }}>
                  {company.shortProfile}
                </p>
              )}
              {company.description ? (
                <p style={{ lineHeight: 1.7 }}>{company.description}</p>
              ) : (
                !company.shortProfile && <p className="text-sm text-muted">No description provided.</p>
              )}

              <div className="grid-3" style={{ gap: '0.85rem', marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
                <div>
                  <div className="text-xs text-muted">Business Type</div>
                  <div className="fw-600 text-sm">{company.businessType}</div>
                </div>
                <div>
                  <div className="text-xs text-muted flex-center">
                    <Calendar size={13} /> Year Established
                  </div>
                  <div className="fw-600 text-sm">{company.yearEstablished || '—'}</div>
                </div>
                {company.employeeCount && (
                  <div>
                    <div className="text-xs text-muted flex-center">
                      <Users size={13} /> Team Size
                    </div>
                    <div className="fw-600 text-sm">{company.employeeCount}</div>
                  </div>
                )}
              </div>

              {/* Verification Audit & Created At Metadata */}
              <div
                className="grid-3"
                style={{
                  gap: '0.85rem',
                  marginTop: '1rem',
                  padding: '0.85rem 1rem',
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: '#F7FAFC',
                  border: '1px solid var(--color-border)'
                }}
              >
                <div>
                  <div className="text-xs text-muted">Created At</div>
                  <div className="fw-600 text-sm">{formatDate(company.createdAt)}</div>
                </div>
                <div>
                  <div className="text-xs text-muted">Verified By</div>
                  <div className="fw-600 text-sm" style={{ color: company.isVerified ? 'var(--color-green)' : 'var(--color-text-muted)' }}>
                    {company.isVerified && company.verifiedBy ? company.verifiedBy : 'Not Verified Yet'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted">Verified On</div>
                  <div className="fw-600 text-sm">
                    {company.isVerified && company.verifiedAt ? formatDate(company.verifiedAt) : '—'}
                  </div>
                </div>
              </div>

              {(company.email || company.website) && (
                <div style={{ marginTop: '1rem', display: 'flex', flexWrap: 'wrap', gap: '1.25rem', fontSize: '0.88rem' }}>
                  {company.email && (
                    <div className="flex-center">
                      <Mail size={15} className="text-primary" />
                      <span>Email:</span>
                      <a href={`mailto:${company.email}`}>{company.email}</a>
                    </div>
                  )}
                  {company.website && (
                    <div className="flex-center">
                      <Globe size={15} className="text-primary" />
                      <span>Website:</span>
                      <a
                        href={company.website.startsWith('http') ? company.website : `https://${company.website}`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex-center"
                      >
                        {company.website}
                        <ExternalLink size={13} />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {company.allKeywords?.length > 0 && (
                <div style={{ marginTop: '1rem', paddingTop: '0.85rem', borderTop: '1px solid var(--color-border)' }}>
                  <div className="text-xs text-muted fw-600 mb-2">Search Keywords by Priority Tier</div>
                  <div className="d-flex flex-column gap-2">
                    {(company.keywords?.primary || []).length > 0 && (
                      <div className="d-flex align-items-center flex-wrap gap-1">
                        <span className="text-xs fw-600 me-1" style={{ color: 'var(--color-green)', minWidth: 78 }}>
                          Primary:
                        </span>
                        {company.keywords.primary.map((kw) => (
                          <span key={`p-${kw}`} className="badge badge-verified">{kw}</span>
                        ))}
                      </div>
                    )}
                    {(company.keywords?.secondary || []).length > 0 && (
                      <div className="d-flex align-items-center flex-wrap gap-1">
                        <span className="text-xs fw-600 me-1" style={{ color: 'var(--color-primary)', minWidth: 78 }}>
                          Secondary:
                        </span>
                        {company.keywords.secondary.map((kw) => (
                          <span key={`s-${kw}`} className="badge badge-primary">{kw}</span>
                        ))}
                      </div>
                    )}
                    {(company.keywords?.third || []).length > 0 && (
                      <div className="d-flex align-items-center flex-wrap gap-1">
                        <span className="text-xs fw-600 me-1 text-muted" style={{ minWidth: 78 }}>
                          Third:
                        </span>
                        {company.keywords.third.map((kw) => (
                          <span key={`t-${kw}`} className="badge badge-neutral">{kw}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* D. Products and Services */}
            <section className="company-section-card">
              <h2 className="company-section-title">
                Products &amp; Services ({company.products.length})
              </h2>
              {company.products.length === 0 ? (
                <p className="text-sm text-muted mb-0">No individual products or services listed yet.</p>
              ) : (
                <div className="grid-2" style={{ gap: '1rem' }}>
                  {company.products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onEnquiry={(prod) => setEnquiryModalData({ company, product: prod })}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* E. Image Gallery */}
            <section className="company-section-card">
              <h2 className="company-section-title">
                <ImageIcon size={19} className="text-primary" />
                Company &amp; Product Gallery
              </h2>
              {allGallery.length === 0 ? (
                <p className="text-sm text-muted mb-0">No gallery images uploaded.</p>
              ) : (
                <div className="gallery-grid">
                  {allGallery.map((item, idx) => (
                    <button
                      key={`${item.caption}-${idx}`}
                      type="button"
                      className="gallery-thumb"
                      onClick={() => setLightbox(item)}
                    >
                      <img src={item.url} alt={item.caption} loading="lazy" />
                      <div className="text-xs" style={{ padding: '0.45rem 0.6rem', color: 'var(--color-text-secondary)' }}>
                        {item.caption}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* F. Certifications */}
            <section className="company-section-card">
              <h2 className="company-section-title">
                <Award size={19} className="text-primary" />
                Certifications &amp; Accreditations ({company.certifications.length})
              </h2>
              {company.certifications.length === 0 ? (
                <p className="text-sm text-muted mb-0">No certifications added to this profile.</p>
              ) : (
                <div className="grid-2" style={{ gap: '1rem' }}>
                  {company.certifications.map((cert) => (
                    <div key={cert.id} className="card card-body" style={{ padding: '1rem', display: 'flex', gap: '0.85rem' }}>
                      {cert.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightbox({
                              url: cert.imageUrl,
                              caption: `${cert.name} (${cert.certificateNumber})`
                            })
                          }
                          style={{
                            width: 92,
                            height: 68,
                            padding: 0,
                            border: '1px solid var(--color-border)',
                            borderRadius: 6,
                            overflow: 'hidden',
                            flexShrink: 0,
                            background: '#fff'
                          }}
                          aria-label={`Preview certificate ${cert.name}`}
                        >
                          <img
                            src={cert.imageUrl}
                            alt={`${cert.name} certificate`}
                            loading="lazy"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        </button>
                      )}
                      <div>
                        <div className="fw-600 text-sm">{cert.name}</div>
                        <div className="text-xs text-muted">Issuer: {cert.issuingAuthority}</div>
                        <div className="text-xs text-primary fw-600" style={{ marginTop: 2 }}>
                          No: {cert.certificateNumber}
                        </div>
                        <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                          Issued: {formatDate(cert.issueDate)} | Valid till: {formatDate(cert.expiryDate)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* G. Address and Location */}
            <section className="company-section-card">
              <h2 className="company-section-title">
                <MapPin size={19} className="text-primary" />
                Addresses &amp; Branch Locations ({company.branches.length})
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.25rem' }}>
                {company.branches.map((br) => {
                  const hasCoords = br.latitude && br.longitude;
                  const mapLink =
                    br.mapUrl?.trim() ||
                    (hasCoords
                      ? `https://www.openstreetmap.org/?mlat=${br.latitude}&mlon=${br.longitude}#map=15/${br.latitude}/${br.longitude}`
                      : `https://www.openstreetmap.org/search?query=${encodeURIComponent(
                          [br.addressLine, br.area, br.city, br.district, 'Tamil Nadu']
                            .filter(Boolean)
                            .join(', ')
                        )}`);

                  return (
                    <div
                      key={br.id}
                      style={{
                        padding: '1rem',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: 'var(--color-bg-light)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                        gap: '1rem'
                      }}
                    >
                      <div>
                        <div className="flex-center" style={{ marginBottom: '0.25rem' }}>
                          <span className="fw-600 text-sm">{br.branchLabel}</span>
                          {br.isPrimary && <span className="badge badge-primary">Primary</span>}
                        </div>
                        {(br.addressLine || br.area) && (
                          <div className="text-sm text-secondary">
                            {[br.addressLine, br.area].filter(Boolean).join(', ')}
                          </div>
                        )}
                        <div className="text-sm text-secondary">
                          {[br.city, br.district ? `${br.district} District` : '', br.state]
                            .filter(Boolean)
                            .join(', ')}
                          {br.pincode ? ` — ${br.pincode}` : ''}
                        </div>
                        {hasCoords && (
                          <div className="text-xs text-muted" style={{ marginTop: 4 }}>
                            Coordinates: {br.latitude}, {br.longitude}
                          </div>
                        )}
                      </div>

                      <a
                        href={mapLink}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline-primary btn-sm"
                      >
                        <Navigation size={14} />
                        Location Map
                      </a>
                    </div>
                  );
                })}
              </div>

              <div className="static-map-placeholder">
                <MapPin size={28} className="text-primary" style={{ margin: '0 auto 0.4rem' }} />
                <div className="fw-600 text-sm">Location Map Preview</div>
                <p className="text-xs text-muted" style={{ maxWidth: 460, margin: '0.25rem auto 0.75rem' }}>
                  Use the Location Map link above to open exact branch directions in OpenStreetMap.
                </p>
                <div className="text-xs fw-600 text-primary">
                  {branch.city}, {branch.district} District, Tamil Nadu — {branch.pincode}
                  {branch.latitude && branch.longitude
                    ? ` (${branch.latitude}° N, ${branch.longitude}° E)`
                    : ''}
                </div>
              </div>
            </section>
          </div>

          {/* Right Sidebar Column */}
          <div className="col-12 col-lg-4">
            {/* C. Contact Person */}
            <section className="company-section-card">
              <h2 className="company-section-title">
                <UserCheck size={19} className="text-primary" />
                Contact Person{company.contacts.length > 1 ? 's' : ''}
              </h2>
              {company.contacts.length === 0 ? (
                <p className="text-sm text-muted mb-0">No contact person listed.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {company.contacts.map((cp) => (
                    <div
                      key={cp.id}
                      style={{
                        paddingBottom: company.contacts.length > 1 ? '0.75rem' : 0,
                        borderBottom: company.contacts.length > 1 ? '1px solid var(--color-bg-muted)' : 'none'
                      }}
                    >
                      <div className="flex-between">
                        <span className="fw-600">{cp.name}</span>
                        {cp.isPrimary && <span className="badge badge-neutral">Primary</span>}
                      </div>
                      {cp.designation && (
                        <div className="text-xs text-muted" style={{ marginBottom: '0.45rem' }}>
                          {cp.designation}
                        </div>
                      )}
                      {cp.phone && (
                        <div className="text-sm flex-between" style={{ marginBottom: 4 }}>
                          <span className="flex-center">
                            <Phone size={14} className="text-primary" />
                            {String(cp.phone).includes('X') ? (
                              <span>{cp.phone}</span>
                            ) : (
                              <a href={`tel:${cp.phone}`}>{cp.phone}</a>
                            )}
                          </span>
                          {String(cp.phone).includes('X') ? (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ padding: '0.15rem 0.4rem' }}
                              onClick={() => setShowCallModal(true)}
                            >
                              Reveal
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ padding: '0.15rem 0.4rem' }}
                              onClick={() => handleCopyText(cp.phone, 'Phone')}
                              aria-label="Copy phone number"
                            >
                              <Copy size={13} />
                            </button>
                          )}
                        </div>
                      )}
                      {cp.email && (
                        <div className="text-sm flex-between">
                          <span className="flex-center" style={{ minWidth: 0 }}>
                            <Mail size={14} className="text-primary flex-shrink-0" />
                            <a href={`mailto:${cp.email}`} className="text-truncate">{cp.email}</a>
                          </span>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ padding: '0.15rem 0.4rem' }}
                            onClick={() => handleCopyText(cp.email, 'Email')}
                            aria-label="Copy email address"
                          >
                            <Copy size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* H. Office Timings */}
            <section className="company-section-card">
              <div className="flex-between" style={{ marginBottom: '0.85rem', paddingBottom: '0.65rem', borderBottom: '1px solid var(--color-border)' }}>
                <h2 style={{ fontSize: '1.15rem', margin: 0 }} className="flex-center">
                  <Clock size={19} className="text-primary" />
                  Office Timings
                </h2>
                <span
                  className="badge"
                  style={{
                    backgroundColor: openStatus.isOpen ? 'var(--color-success-bg)' : 'var(--color-danger-bg)',
                    color: openStatus.isOpen ? 'var(--color-success)' : 'var(--color-danger)'
                  }}
                >
                  {openStatus.label}
                </span>
              </div>
              {openStatus.detail && (
                <div className="text-xs text-muted" style={{ marginBottom: '0.65rem' }}>
                  {openStatus.detail}
                </div>
              )}

              <table className="timings-table">
                <tbody>
                  {company.timings.map((slot) => (
                    <tr key={slot.day} className={slot.day === todayDayName ? 'is-today' : ''}>
                      <td className="fw-600">{slot.day}</td>
                      <td style={{ textAlign: 'right', color: slot.isClosed ? 'var(--color-danger)' : 'inherit' }}>
                        {slot.isClosed
                          ? 'Closed'
                          : `${formatTime12h(slot.openTime)} – ${formatTime12h(slot.closeTime)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* I. Enquiry Form */}
            <section className="company-section-card" id="enquiry-section">
              <h2 className="company-section-title">
                <ShieldCheck size={19} className="text-primary" />
                Send Business Enquiry
              </h2>
              <EnquiryForm company={company} />
            </section>
          </div>
        </div>

        {/* J. Similar Businesses */}
        {similarCompanies.length > 0 && (
          <section className="mt-5">
            <h2 className="section-title mb-3">
              Similar Businesses in Tamil Nadu
            </h2>
            <div className="row g-4">
              {similarCompanies.map((sim) => (
                <div key={sim.id} className="col-12 col-md-6 col-lg-4">
                  <CompanyCard
                    company={sim}
                    variant="grid"
                    onCallClick={(c, ch) => setCallModalState({ company: c, channel: ch || 'call' })}
                    onEnquiryClick={(c) => setEnquiryModalData({ company: c, product: null })}
                  />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile-First Sticky Action Bar */}
      <div className="mobile-sticky-cta d-md-none">
        {(company.phone || company.contactRestricted) && (
          <button
            type="button"
            className="btn btn-outline flex-fill"
            onClick={() => {
              CompanyController.recordClick(company.id, 'call');
              setCallModalState({ company, channel: 'call' });
            }}
          >
            <Phone size={16} /> Call Now
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary flex-fill"
          onClick={() => setEnquiryModalData({ company, product: null })}
        >
          <MessageSquare size={16} /> Send Enquiry
        </button>
      </div>

      <ImageLightboxModal
        isOpen={Boolean(lightbox)}
        onClose={() => setLightbox(null)}
        imageUrl={lightbox?.url}
        caption={lightbox?.caption}
      />

      <CallModal
        isOpen={Boolean(callModalState.company)}
        onClose={() => setCallModalState({ company: null, channel: 'call' })}
        company={callModalState.company}
        initialChannel={callModalState.channel}
      />

      <EnquiryModal
        isOpen={Boolean(enquiryModalData)}
        onClose={() => setEnquiryModalData(null)}
        company={enquiryModalData?.company}
        product={enquiryModalData?.product}
      />
    </div>
  );
}
