import React from 'react';
import { Link } from 'react-router-dom';
import { Send } from 'lucide-react';
import { formatPrice, truncateText } from '../../../utils/formatHelper';

export function ProductCard({ product, showCompanyLink = false, onEnquiry }) {
  return (
    <article className="card card-hover" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', height: '100%' }}>
      <div style={{ height: 165, backgroundColor: 'var(--color-bg-light)', overflow: 'hidden', borderBottom: '1px solid var(--color-border)' }}>
        <img
          src={product.imageUrl}
          alt={product.name}
          loading="lazy"
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
      </div>

      <div className="card-body" style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: '0.5rem' }}>
        <div className="flex-between">
          <span className="badge badge-neutral">{product.type}</span>
          {product.moq && <span className="text-xs text-muted">MOQ: {product.moq}</span>}
        </div>

        <h3 style={{ fontSize: '1rem', margin: 0 }}>{product.name}</h3>

        {showCompanyLink && product.companyName && (
          <Link
            to={`/company/${product.companySlug}`}
            className="text-xs fw-600 text-primary"
          >
            {product.companyName}
          </Link>
        )}

        <p style={{ fontSize: '0.84rem', margin: 0, flex: 1 }}>
          {truncateText(product.description, 100)}
        </p>

        <div
          style={{
            marginTop: '0.5rem',
            paddingTop: '0.65rem',
            borderTop: '1px solid var(--color-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem'
          }}
        >
          <span className="fw-600 text-sm text-primary">
            {formatPrice(product.priceRange)}
          </span>

          {onEnquiry && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onEnquiry(product)}
            >
              <Send size={13} />
              Enquire
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
