import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../../../hooks/useToast';

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  const iconFor = (type) => {
    if (type === 'success') return <CheckCircle2 size={18} color="#15803D" />;
    if (type === 'error') return <AlertCircle size={18} color="#B91C1C" />;
    return <Info size={18} color="#0F4C81" />;
  };

  return (
    <div
      role="region"
      aria-label="Notifications"
      style={{
        position: 'fixed',
        bottom: '1.25rem',
        right: '1.25rem',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.65rem',
        maxWidth: 380,
        width: 'calc(100vw - 2.5rem)'
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid var(--color-border-strong)',
            borderLeft: `4px solid ${
              t.type === 'success'
                ? '#15803D'
                : t.type === 'error'
                ? '#B91C1C'
                : '#0F4C81'
            }`,
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-lg)',
            padding: '0.85rem 1rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.75rem'
          }}
        >
          <div style={{ marginTop: 2 }}>{iconFor(t.type)}</div>
          <div style={{ flex: 1 }}>
            {t.title && (
              <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text-primary)' }}>
                {t.title}
              </div>
            )}
            <div style={{ fontSize: '0.84rem', color: 'var(--color-text-secondary)' }}>
              {t.message}
            </div>
          </div>
          <button
            type="button"
            onClick={() => removeToast(t.id)}
            aria-label="Dismiss notification"
            style={{
              background: 'none',
              border: 'none',
              padding: 2,
              color: 'var(--color-text-muted)'
            }}
          >
            <X size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
