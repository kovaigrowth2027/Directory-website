import React from 'react';
import { Star } from 'lucide-react';

export function RatingStars({ rating, reviewCount = 0 }) {
  if (typeof rating !== 'number') return null;

  return (
    <div className="flex-center" aria-label={`Rated ${rating} out of 5 from ${reviewCount} reviews`}>
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          backgroundColor: '#15803D',
          color: '#FFFFFF',
          padding: '0.15rem 0.45rem',
          borderRadius: '4px',
          fontSize: '0.78rem',
          fontWeight: 600
        }}
      >
        {rating.toFixed(1)}
        <Star size={11} fill="currentColor" aria-hidden="true" />
      </span>
      {reviewCount > 0 && (
        <span className="text-xs text-muted">({reviewCount} reviews)</span>
      )}
    </div>
  );
}
