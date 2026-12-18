import React from 'react';

export function StatCard({ label, value, hint, icon: Icon, accentColor = 'var(--color-primary)' }) {
  return (
    <div className="card card-body" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
      <div>
        <div className="text-xs fw-600 text-muted" style={{ textTransform: 'uppercase', letterSpacing: '0.03em' }}>
          {label}
        </div>
        <div style={{ fontSize: '1.65rem', fontWeight: 700, color: 'var(--color-text-primary)', margin: '0.2rem 0', fontFamily: 'var(--font-heading)' }}>
          {value}
        </div>
        {hint && <div className="text-xs text-muted">{hint}</div>}
      </div>
      {Icon && (
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-primary-tint)',
            color: accentColor,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
        >
          <Icon size={20} />
        </div>
      )}
    </div>
  );
}
