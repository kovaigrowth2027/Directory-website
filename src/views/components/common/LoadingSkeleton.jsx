import React from 'react';

export function CardSkeleton({ count = 3 }) {
  return (
    <div className="grid-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card card-body">
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
            <div className="skeleton" style={{ width: 56, height: 56, borderRadius: 8 }} />
            <div style={{ flex: 1 }}>
              <div className="skeleton" style={{ height: 18, width: '75%', marginBottom: 8 }} />
              <div className="skeleton" style={{ height: 14, width: '45%' }} />
            </div>
          </div>
          <div className="skeleton" style={{ height: 13, width: '100%', marginBottom: 6 }} />
          <div className="skeleton" style={{ height: 13, width: '85%', marginBottom: 16 }} />
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <div className="skeleton" style={{ height: 34, flex: 1 }} />
            <div className="skeleton" style={{ height: 34, flex: 1 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ count = 4 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="card card-body" style={{ display: 'flex', gap: '1.25rem' }}>
          <div className="skeleton" style={{ width: 72, height: 72, borderRadius: 8, flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <div className="skeleton" style={{ height: 20, width: '55%', marginBottom: 10 }} />
            <div className="skeleton" style={{ height: 14, width: '35%', marginBottom: 10 }} />
            <div className="skeleton" style={{ height: 14, width: '90%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}
