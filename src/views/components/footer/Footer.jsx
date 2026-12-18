import React from 'react';
import { Link } from 'react-router-dom';
import './Footer.css';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-top-strip">
        <div className="container">
          <div className="row g-3 align-items-center">
            <div className="col-12 col-md-5">
              <div className="fw-600" style={{ color: 'var(--color-primary)' }}>
                KovaiGrowth — Coimbatore Business Directory
              </div>
              <div className="text-xs text-muted">
                Local businesses, textile machinery, garment makers, hospitals, and services across Coimbatore.
              </div>
            </div>
            <div className="col-12 col-md-7 d-flex justify-content-md-end">
              <div className="footer-links-inline">
                <Link to="/search">Browse Listings</Link>
                <Link to="/categories">Categories</Link>
                <Link to="/register-business">Add Business</Link>
                <Link to="/business-dashboard?tab=enquiries">Leads</Link>
                <Link to="/login">Log In</Link>
                <Link to="/contact">Contact</Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="container">
        <div className="footer-bottom">
          <div>
            Copyrights 2008-26. All Rights Reserved.
          </div>
          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
            <Link to="/privacy-policy" style={{ color: 'var(--color-text-secondary)' }}>Privacy</Link>
            <span>|</span>
            <Link to="/terms-and-conditions" style={{ color: 'var(--color-text-secondary)' }}>Terms</Link>
            <span>|</span>
            <Link to="/terms-and-conditions" style={{ color: 'var(--color-text-secondary)' }}>Infringement</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
