import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, MapPin, MessageSquare, Phone, Send, Star, Tag } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { CompanyController } from '../../../controllers/CompanyController';
import { maskPhoneLast5 } from '../../../utils/formatHelper';
import { PaidPlanBadge, VerifiedBadge } from '../common/Badge';
import './CompanyCard.css';

export function CompanyCard({
  company,
  variant = 'grid',
  onEnquiryClick,
  onCallClick
}) {
  const { user, isLiveBackend, isFavourite, toggleFavourite } = useAuth();
  const { showToast } = useToast();

  if (!company) return null;

  const fav = isFavourite(company.id);
  const branch = company.primaryBranch;
  const primaryCat = company.categories?.[0]?.name || company.businessType;
  const maskedPhone = maskPhoneLast5(company.phone);
  const cleanField = (val) =>
    val && !['not provided', 'n/a', 'na', 'none', '-'].includes(String(val).trim().toLowerCase())
      ? String(val).trim()
      : '';
  const cityPart = cleanField(branch.city) || 'Coimbatore';
  const areaPart = cleanField(branch.area);
  const districtPart = cleanField(branch.district);
  const locationText = [
    areaPart && areaPart.toLowerCase() !== cityPart.toLowerCase() ? areaPart : '',
    cityPart,
    districtPart && districtPart.toLowerCase() !== cityPart.toLowerCase() ? districtPart : ''
  ]
    .filter(Boolean)
    .join(', ');

  const isPlanActive = (() => {
    if (!company.paymentPlan || company.paymentPlan === 'free') return false;
    if (!company.paidUntil) return true;
    try {
      const todayIso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
      return String(company.paidUntil).slice(0, 10) >= todayIso;
    } catch {
      return true;
    }
  })();

  const handleToggleFav = (e) => {
    e.preventDefault();
    e.stopPropagation();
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

  const handleCallAction = () => {
    CompanyController.recordClick(company.id, 'call');
    if (onCallClick) onCallClick(company, 'call');
  };

  // Compact 4 columns per row card matching Blue + Yellow search layout
  if (variant === 'compact') {
    const coverStatusBadge = company.isVerified ? (
      <span className="company-cover-status-pill status-verified">Verified</span>
    ) : isPlanActive ? (
      <span className="company-cover-status-pill status-promoted">Promoted</span>
    ) : company.isFeatured ? (
      <span className="company-cover-status-pill status-featured">Top Rated</span>
    ) : primaryCat ? (
      <span className="company-cover-cat-pill">{primaryCat}</span>
    ) : null;

    const pillTags = [
      primaryCat,
      company.businessType && company.businessType !== primaryCat ? company.businessType : ''
    ]
      .filter(Boolean)
      .slice(0, 2);

    return (
      <article className="card card-hover company-card search-grid-card">
        <div className="company-card-cover-wrap">
          <Link to={`/company/${company.slug}`} className="company-card-cover img-hover-zoom d-block">
            {company.coverUrl && (
              <img
                src={company.coverUrl}
                alt={`${company.name}, Coimbatore`}
                loading="lazy"
              />
            )}
          </Link>

          {coverStatusBadge}

          <button
            type="button"
            className={`fav-icon-btn company-cover-fav-btn ${fav ? 'active' : ''}`}
            onClick={handleToggleFav}
            aria-label={fav ? `Remove ${company.name} from favourites` : `Save ${company.name} to favourites`}
            title={fav ? 'Remove from Favourites' : 'Save to Favourites'}
          >
            <Heart size={14} fill={fav ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div className="company-card-body">
          <Link to={`/company/${company.slug}`} className="company-title-link">
            {company.name}
          </Link>

          <div className="sg-meta-line text-xs">
            {typeof company.rating === 'number' && (
              <span className="d-inline-flex align-items-center gap-1 fw-700 flex-shrink-0" style={{ color: 'var(--color-text-primary)' }}>
                <Star size={12} fill="currentColor" style={{ color: 'var(--color-accent-hover)' }} aria-hidden="true" />
                <span>{company.rating.toFixed(1)}</span>
                {company.reviewCount > 0 && (
                  <span className="text-muted fw-normal">({company.reviewCount})</span>
                )}
              </span>
            )}

            <span className="text-muted d-inline-flex align-items-center gap-1 min-w-0 text-truncate">
              <MapPin size={11} className="text-primary flex-shrink-0" aria-hidden="true" />
              <span className="text-truncate">{locationText}</span>
            </span>

            <span className="d-inline-flex align-items-center gap-1 text-muted ms-auto flex-shrink-0">
              <Eye size={11} className="text-primary" aria-hidden="true" />
              <span>{(company.profileViews || 0).toLocaleString()}</span>
            </span>
          </div>

          {pillTags.length > 0 && (
            <div className="d-flex align-items-center gap-1 flex-wrap">
              {pillTags.map((tag) => (
                <span key={tag} className="sg-tag-pill">
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div className="sg-utility-row">
            {maskedPhone ? (
              <span className="d-inline-flex align-items-center gap-1 text-xs fw-600 text-dark">
                <Phone size={11} className="text-primary" aria-hidden="true" />
                <span>{maskedPhone}</span>
              </span>
            ) : (
              <span className="text-xs text-muted">{company.businessType}</span>
            )}
            <div className="d-inline-flex align-items-center gap-1 ms-auto">
              <button
                type="button"
                className="btn btn-enquiry-soft sg-micro-pill"
                onClick={() => onEnquiryClick && onEnquiryClick(company)}
                title={`Enquire with ${company.name}`}
              >
                <MessageSquare size={11} aria-hidden="true" />
                <span>Enquire</span>
              </button>
            </div>
          </div>

          <div className="sg-actions-wrap">
            <div className="sg-action-row">
              <button
                type="button"
                className="btn btn-primary btn-sm rounded-pill"
                onClick={handleCallAction}
                title={`Call ${company.name}`}
              >
                <Phone size={13} aria-hidden="true" />
                <span>Call</span>
              </button>
              <Link
                to={`/company/${company.slug}`}
                className="btn btn-outline btn-sm rounded-pill sg-details-btn"
              >
                View Details
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  // Horizontal List Card & Home Grid Card
  const isList = variant === 'list';

  return (
    <article
      className={`card card-hover company-card ${isList ? 'company-card-list' : ''}`}
    >
      <div
        className={`company-card-cover-wrap ${isList ? 'company-card-thumb-side' : ''}`}
      >
        <Link to={`/company/${company.slug}`} className="company-card-cover img-hover-zoom d-block">
          {company.coverUrl && (
            <img
              src={company.coverUrl}
              alt={`${company.name}, Coimbatore`}
              loading="lazy"
            />
          )}
        </Link>

        {primaryCat && (
          <span className="company-cover-cat-pill">{primaryCat}</span>
        )}

        <button
          type="button"
          className={`fav-icon-btn company-cover-fav-btn ${fav ? 'active' : ''}`}
          onClick={handleToggleFav}
          aria-label={fav ? `Remove ${company.name} from favourites` : `Save ${company.name} to favourites`}
          title={fav ? 'Remove from Favourites' : 'Save to Favourites'}
        >
          <Heart size={15} fill={fav ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="company-card-body">
        <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
          <div className="d-flex align-items-center gap-2 text-xs">
            {typeof company.rating === 'number' ? (
              <span className={isList ? 'rating-badge-solid' : 'company-rating-pill'}>
                <span>{company.rating.toFixed(1)}</span>
                <Star size={11} fill="currentColor" aria-hidden="true" />
                {!isList && company.reviewCount > 0 && (
                  <span className="text-muted fw-normal">({company.reviewCount})</span>
                )}
              </span>
            ) : (
              <span className="badge badge-neutral">{company.businessType}</span>
            )}
            {isList && company.reviewCount > 0 && (
              <span className="text-xs text-muted">{company.reviewCount} reviews</span>
            )}
          </div>

          <div className="d-flex align-items-center gap-1 flex-wrap">
            {isPlanActive && <PaidPlanBadge paymentPlan={company.paymentPlan} />}
            {company.isVerified && <VerifiedBadge />}
          </div>
        </div>

        <div>
          <Link to={`/company/${company.slug}`} className="company-title-link">
            {company.name}
          </Link>
          <div className="text-xs text-muted d-flex align-items-center gap-1">
            <MapPin size={13} className="text-primary flex-shrink-0" aria-hidden="true" />
            <span className="text-truncate">{locationText}</span>
          </div>
        </div>

        {company.shortProfile && (
          <p className="company-desc company-desc-clamp">{company.shortProfile}</p>
        )}

        <div className="company-meta-row">
          {maskedPhone && (
            <span className="flex-center fw-600" style={{ color: 'var(--color-text-primary)' }}>
              <Phone size={12} style={{ color: 'var(--color-primary)' }} />
              {maskedPhone}
            </span>
          )}
          <span className="flex-center text-xs text-muted">
            <Eye size={12} className="text-primary" />
            {(company.profileViews || 0).toLocaleString()} views
          </span>
        </div>

        {company._aiMatch?.matchReasons?.length > 0 && (
          <div className="d-flex flex-wrap align-items-center gap-1">
            {company._aiMatch.matchReasons.slice(0, 2).map((reason) => (
              <span key={reason} className="ai-reason-chip">
                <Tag size={10} />
                {reason}
              </span>
            ))}
          </div>
        )}

        <div className="company-card-footer">
          <div className="d-flex gap-2 flex-wrap ms-auto">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleCallAction}
            >
              <Phone size={13} />
              Call Now
            </button>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onEnquiryClick && onEnquiryClick(company)}
            >
              <Send size={13} />
              Enquire
            </button>

            {isList && (
              <Link to={`/company/${company.slug}`} className="btn btn-outline btn-sm">
                View Details
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
