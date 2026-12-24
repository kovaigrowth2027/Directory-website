import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { USER_ROLES } from '../../../utils/constants';
import { BrandMark } from '../common/BrandMark';
import './Footer.css';

export function Footer() {
  const { user } = useAuth();
  const isStaffOrAdmin =
    user?.role === USER_ROLES.ADMIN || user?.role === USER_ROLES.STAFF;
  const isOwner = user?.role === USER_ROLES.OWNER;

  return (
    <footer className="site-footer">
      <div className="footer-main-grid">
        <div className="container">
          <div className="row g-4 g-lg-5">
            <div className="col-12 col-md-6 col-lg-4">
              <Link to="/" className="d-inline-flex align-items-center gap-2 mb-3 text-decoration-none">
                <BrandMark size={24} light />
                <span className="brand-name" style={{ fontSize: '1.25rem', color: '#FFFFFF' }}>
                  Kovai<span style={{ color: 'var(--color-accent)' }}>Growth</span>
                </span>
              </Link>
              <div className="footer-tagline mb-2">Discover Local. Grow Local.</div>
              <p className="footer-desc mb-3">
                Coimbatore&apos;s trusted B2B and local business discovery directory connecting buyers with verified suppliers, clinics, schools, and local services.
              </p>
            </div>

            <div className="col-6 col-md-3 col-lg-2">
              <div className="footer-col-title">Explore</div>
              <ul className="footer-col-list">
                <li><Link to="/">Home</Link></li>
                <li><Link to="/categories">All Categories</Link></li>
                <li><Link to="/search">Explore Businesses</Link></li>
                <li><Link to="/leads">Enquiry &amp; Leads</Link></li>
              </ul>
            </div>

            <div className="col-6 col-md-3 col-lg-2">
              <div className="footer-col-title">Business Owners</div>
              <ul className="footer-col-list">
                <li><Link to="/register-business">List Your Business</Link></li>
                {isOwner && <li><Link to="/business-dashboard">Business Dashboard</Link></li>}
                {isStaffOrAdmin && <li><Link to="/admin">Moderation / Admin</Link></li>}
                <li><Link to="/login">Google Sign In</Link></li>
                <li><Link to="/register">Create Account</Link></li>
              </ul>
            </div>

            <div className="col-6 col-md-6 col-lg-2">
              <div className="footer-col-title">Company</div>
              <ul className="footer-col-list">
                <li><Link to="/about">About Us</Link></li>
                <li><Link to="/contact">Contact Us</Link></li>
                <li><Link to="/search?q=RS%20Puram">RS Puram</Link></li>
                <li><Link to="/search?q=Peelamedu">Peelamedu</Link></li>
              </ul>
            </div>

            <div className="col-6 col-md-6 col-lg-2">
              <div className="footer-col-title">Support</div>
              <ul className="footer-col-list">
                <li>
                  <span className="footer-contact-item">
                    <Mail size={14} aria-hidden="true" />
                    <span>support@kovaigrowth.example.in</span>
                  </span>
                </li>
                <li>
                  <span className="footer-contact-item">
                    <Phone size={14} aria-hidden="true" />
                    <span>+91 422 250 0199</span>
                  </span>
                </li>
                <li>
                  <span className="footer-contact-item">
                    <MapPin size={14} aria-hidden="true" />
                    <span>Coimbatore, Tamil Nadu</span>
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div className="container footer-bottom">
        <div>
          &copy; {new Date().getFullYear()} KovaiGrowth Coimbatore Directory. All rights reserved.
        </div>
        <div className="d-flex gap-3">
          <Link to="/privacy-policy">Privacy Policy</Link>
          <span>|</span>
          <Link to="/terms-and-conditions">Terms &amp; Conditions</Link>
        </div>
      </div>
    </footer>
  );
}
