import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, MapPin, Phone, Send, Sparkles } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { maskPhoneLast5 } from '../../../utils/formatHelper';
import { VerifiedBadge } from '../common/Badge';
import { RatingStars } from '../common/RatingStars';
import './CompanyCard.css';

export function CompanyCard({
  company,
  variant = 'grid',
  onEnquiryClick,
  onCallClick
}) {
  const { isFavourite, toggleFavourite } = useAuth();
  const { showToast } = useToast();

  if (!company) return null;

  const fav = isFavourite(company.id);
  const branch = company.primaryBranch;
  const primaryCat = company.categories?.[0]?.name || company.businessType;
  const maskedPhone = maskPhoneLast5(company.phone);

  const handleToggleFav = (e) => {
    e.preventDefault();
    const added = toggleFavourite(company.id);
    showToast({
      type: 'info',
      message: added
        ? `Saved ${company.name} to favourites.`
        : `Removed ${company.name} from favourites.`
    });
  };

  return (
    <article
      className={`card card-hover company-card ${
        variant === 'list' ? 'company-card-list' : ''
      }`}
    >
      {company.coverUrl && (
        <Link
          to={`/company/${company.slug}`}
          className={`company-card-cover img-hover-zoom d-block ${
            variant === 'list' ? 'company-card-thumb-side' : ''
          }`}
        >
          <img
            src={company.coverUrl}
            alt={`${company.name} — Coimbatore`}
            loading="lazy"
          />
        </Link>
      )}

      <div className="company-card-body">
        <div className="company-card-top">
          <div style={{ display: 'flex', gap: '0.75rem', minWidth: 0, alignItems: 'flex-start' }}>
            {company.logoUrl && (
              <div className="company-logo-box">
                <img src={company.logoUrl} alt={`${company.name} logo`} loading="lazy" />
              </div>
            )}

            <div style={{ flex: 1, minWidth: 0 }}>
              <Link to={`/company/${company.slug}`} className="company-title-link">
                {company.name}
              </Link>

              <div className="company-meta-row">
                <span className="badge badge-primary">{primaryCat}</span>
                {company.isVerified && <VerifiedBadge />}
                <RatingStars rating={company.rating} reviewCount={company.reviewCount} />
              </div>

              {company._aiMatch?.matchReasons?.length > 0 && (
                <div className="d-flex flex-wrap align-items-center gap-1 mt-1">
                  {company._aiMatch.matchReasons.slice(0, 2).map((reason) => (
                    <span key={reason} className="ai-reason-chip">
                      <Sparkles size={10} />
                      {reason}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            className={`fav-icon-btn ${fav ? 'active' : ''}`}
            onClick={handleToggleFav}
            aria-label={fav ? `Remove ${company.name} from favourites` : `Save ${company.name} to favourites`}
            title={fav ? 'Remove from Favourites' : 'Save to Favourites'}
          >
            <Heart size={15} fill={fav ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div className="company-meta-row">
          <span className="flex-center">
            <MapPin size={14} className="text-primary flex-shrink-0" aria-hidden="true" />
            <span>
              {[branch.area, branch.city !== branch.area ? branch.city : '', 'Coimbatore']
                .filter(Boolean)
                .join(', ')}
            </span>
          </span>

          {maskedPhone && (
            <span className="flex-center fw-600" style={{ color: 'var(--color-text-primary)' }}>
              <Phone size={13} style={{ color: 'var(--color-green)' }} />
              {maskedPhone}
            </span>
          )}

          <span className="flex-center text-xs text-muted">
            <Eye size={13} className="text-primary" />
            {(company.profileViews || 0).toLocaleString()} views
          </span>
        </div>

        <div className="company-card-footer">
          <div className="d-flex gap-2 flex-wrap ms-auto">
            <button
              type="button"
              className="btn btn-green btn-sm"
              onClick={() => onCallClick && onCallClick(company)}
            >
              <Phone size={14} />
              Call Now
            </button>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onEnquiryClick && onEnquiryClick(company)}
            >
              <Send size={14} />
              Enquire
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
