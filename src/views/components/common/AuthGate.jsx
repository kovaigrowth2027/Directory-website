import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { AlertTriangle, Lock, LogIn } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';

/**
 * Reusable access guard for authenticated and role-restricted pages.
 * Redirects unauthorized signed-in users to their normal dashboard while
 * relying on Supabase RLS + SQL functions as the security boundary.
 */
export function AuthGate({
  allowedRoles = null,
  unauthorizedRedirect = '/dashboard',
  title = 'Protected Page',
  children
}) {
  const { user, authLoading, authError, clearAuthError, logout } = useAuth();

  if (authLoading) {
    return (
      <div className="section" style={{ backgroundColor: 'var(--color-bg-light)', minHeight: '60vh' }}>
        <div className="container" style={{ maxWidth: 620 }}>
          <div className="card card-body" style={{ padding: '2rem', textAlign: 'center' }}>
            <div className="skeleton" style={{ height: 22, width: '55%', margin: '0 auto 0.75rem' }} />
            <div className="skeleton" style={{ height: 14, width: '75%', margin: '0 auto' }} />
            <p className="text-sm text-muted" style={{ marginTop: '1rem', marginBottom: 0 }}>
              Verifying session...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (authError && !user) {
    return (
      <div className="section" style={{ backgroundColor: 'var(--color-bg-light)', minHeight: '60vh' }}>
        <div className="container" style={{ maxWidth: 560 }}>
          <div className="card card-body" style={{ padding: '2rem' }}>
            <div className="flex-center" style={{ justifyContent: 'flex-start', marginBottom: '0.75rem', color: 'var(--color-danger)' }}>
              <AlertTriangle size={22} />
              <h1 style={{ fontSize: '1.25rem', marginBottom: 0 }}>Authentication Session Error</h1>
            </div>
            <p className="text-sm" style={{ marginBottom: '1rem' }}>{authError}</p>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <Link
                to="/login"
                className="btn btn-primary btn-sm"
                onClick={() => clearAuthError()}
              >
                <LogIn size={15} /> Go to Sign In
              </Link>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => logout().catch(() => {})}
              >
                Reset Session
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="section" style={{ backgroundColor: 'var(--color-bg-light)', minHeight: '60vh' }}>
        <div className="container" style={{ maxWidth: 540 }}>
          <div className="card card-body" style={{ padding: '2rem', textAlign: 'center' }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-primary-tint)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 0.85rem'
              }}
            >
              <Lock size={22} />
            </div>
            <h1 style={{ fontSize: '1.35rem', marginBottom: '0.4rem' }}>Sign In Required</h1>
            <p className="text-sm text-muted" style={{ marginBottom: '1.25rem' }}>
              Please sign in with your Google account to access {title}.
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/login" className="btn btn-primary">
                <LogIn size={16} /> Sign In with Google
              </Link>
              <Link to="/register" className="btn btn-outline">
                Create Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(user.role)) {
    return <Navigate to={unauthorizedRedirect} replace />;
  }

  return children;
}
