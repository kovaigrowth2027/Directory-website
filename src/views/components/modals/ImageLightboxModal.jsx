import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export function ImageLightboxModal({ isOpen, onClose, imageUrl, caption }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !imageUrl) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={caption || 'Full-screen image preview'}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        backgroundColor: 'rgba(15, 23, 42, 0.88)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1.5rem'
      }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close full-screen preview"
        style={{
          position: 'absolute',
          top: '1.25rem',
          right: '1.25rem',
          background: '#FFFFFF',
          border: 'none',
          borderRadius: '50%',
          width: 40,
          height: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#0F172A'
        }}
      >
        <X size={20} />
      </button>

      <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: '92vw', maxHeight: '82vh' }}>
        <img
          src={imageUrl}
          alt={caption || 'Preview'}
          style={{
            maxWidth: '100%',
            maxHeight: '78vh',
            borderRadius: 'var(--radius-md)',
            backgroundColor: '#FFFFFF',
            objectFit: 'contain'
          }}
        />
        {caption && (
          <p
            style={{
              color: '#F8FAFC',
              textAlign: 'center',
              marginTop: '0.75rem',
              marginBottom: 0,
              fontSize: '0.95rem'
            }}
          >
            {caption}
          </p>
        )}
      </div>
    </div>
  );
}
