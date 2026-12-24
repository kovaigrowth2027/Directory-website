import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useSEO } from '../../../hooks/useSEO';

export function ForgotPasswordPage() {
  useSEO('Sign-In Help — KovaiGrowth', 'Support guidance for KovaiGrowth mobile and Google sign-in.');

  return (
    <div
      className="section d-flex align-items-center"
      style={{
        minHeight: 'calc(100vh - 180px)',
        background: 'linear-gradient(155deg, var(--hero-tint-start) 0%, var(--color-bg-page) 55%, var(--hero-tint-end) 100%)'
      }}
    >
      <div className="container" style={{ maxWidth: 480 }}>
        <div className="kg-card text-center" style={{ padding: '2.25rem', boxShadow: 'var(--shadow-md)' }}>
          <div
            className="mx-auto mb-3 d-grid"
            style={{
              width: 56,
              height: 56,
              placeItems: 'center',
              borderRadius: '14px',
              backgroundColor: 'var(--color-primary-tint)',
              color: 'var(--color-primary)'
            }}
          >
            <ShieldCheck size={30} />
          </div>
          <h1 style={{ fontSize: '1.4rem', marginBottom: '0.55rem' }}>Account Sign-In Help</h1>
          <p className="text-sm text-muted mb-4" style={{ lineHeight: 1.65 }}>
            KovaiGrowth supports both <strong>Mobile Number + Password</strong> and <strong>Continue with Google</strong>.
            If you signed up with Google, recover your Google account directly. If you forgot a Mobile + Password credential, reach out to our Coimbatore support team for assistance.
          </p>
          <div className="d-flex justify-content-center gap-2 flex-wrap">
            <Link to="/login" className="btn btn-primary btn-sm">
              Back to Sign In
            </Link>
            <Link to="/contact" className="btn btn-outline btn-sm">
              Contact Support
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
