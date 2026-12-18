import React from 'react';
import { SearchX } from 'lucide-react';

export function EmptyState({
  icon: Icon = SearchX,
  title = 'No results found',
  description = 'Try adjusting your filters or search terms.',
  actionLabel,
  onAction
}) {
  return (
    <div
      className="card card-body"
      style={{
        textAlign: 'center',
        padding: '3rem 1.5rem',
        backgroundColor: 'var(--color-bg-light)'
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          backgroundColor: 'var(--color-primary-tint)',
          color: 'var(--color-primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 1rem'
        }}
      >
        <Icon size={26} aria-hidden="true" />
      </div>
      <h3 style={{ fontSize: '1.15rem', marginBottom: '0.4rem' }}>{title}</h3>
      <p style={{ maxWidth: 460, margin: '0 auto 1.25rem', fontSize: '0.92rem' }}>
        {description}
      </p>
      {actionLabel && onAction && (
        <button type="button" className="btn btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
