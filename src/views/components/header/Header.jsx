import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LogIn,
  LogOut,
  Menu,
  Plus,
  TrendingUp,
  User,
  UserPlus,
  X
} from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { USER_ROLES } from '../../../utils/constants';
import './Header.css';

export function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  const dashboardRoute =
    user?.role === USER_ROLES.ADMIN
      ? '/admin'
      : user?.role === USER_ROLES.OWNER
      ? '/business-dashboard'
      : '/dashboard';

  return (
    <header className="site-header">
      <div className="container header-main-row">
        <Link to="/" className="brand-logo" aria-label="KovaiGrowth Home">
          <span className="brand-mark">KG</span>
          <div>
            <span className="brand-name">KovaiGrowth</span>
            <span className="brand-sub">Coimbatore Business Directory</span>
          </div>
        </Link>

        <nav className="desktop-nav" aria-label="Primary navigation">
          <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Home
          </NavLink>
          <NavLink to="/search" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Browse Listings
          </NavLink>
          <NavLink to="/categories" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Categories
          </NavLink>
          <NavLink to="/leads" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Leads
          </NavLink>
        </nav>

        <div className="header-actions">
          <Link to="/register-business" className="btn btn-accent btn-sm hide-mobile">
            <Plus size={15} />
            Add Business
          </Link>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={21} />
          </button>
        </div>
      </div>

      {/* Second Header Bar: Want to grow your business (left) & Sign Up + Log In (right) */}
      <div className="header-secondary-bar">
        <div className="container header-secondary-inner">
          <div className="area-quick-links">
            <Link
              to="/register-business"
              className="d-inline-flex align-items-center gap-2 fw-600"
              style={{ color: 'var(--color-primary)', fontSize: '0.84rem' }}
            >
              <TrendingUp size={15} style={{ color: 'var(--color-green)' }} />
              <span>Want to grow your business?</span>
            </Link>
          </div>

          <div className="second-header-actions">
            {user ? (
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <Link
                  to={dashboardRoute}
                  className="btn btn-outline btn-sm bg-white"
                  style={{ padding: '0.26rem 0.78rem', fontSize: '0.78rem', minHeight: 'auto' }}
                >
                  <User size={13} className="text-primary" />
                  <span>{user.fullName.split(' ')[0]} • Profile</span>
                </Link>
                <button
                  type="button"
                  className="btn btn-outline btn-sm bg-white"
                  style={{
                    padding: '0.26rem 0.78rem',
                    fontSize: '0.78rem',
                    minHeight: 'auto',
                    color: 'var(--color-danger)',
                    borderColor: 'rgba(185, 28, 28, 0.25)'
                  }}
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                >
                  <LogOut size={13} />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="d-flex align-items-center gap-2">
                <Link
                  to="/register"
                  className="btn btn-outline btn-sm"
                  style={{ padding: '0.26rem 0.78rem', fontSize: '0.78rem', minHeight: 'auto' }}
                >
                  <UserPlus size={13} />
                  Sign Up
                </Link>
                <Link
                  to="/login"
                  className="btn btn-primary btn-sm"
                  style={{ padding: '0.26rem 0.78rem', fontSize: '0.78rem', minHeight: 'auto' }}
                >
                  <LogIn size={13} />
                  Log In
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {menuOpen && (
        <div
          className="mobile-drawer-overlay"
          onClick={() => setMenuOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div className="mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="flex-between" style={{ paddingBottom: '0.75rem', borderBottom: '1px solid var(--color-border)' }}>
              <span className="brand-name">KovaiGrowth</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
              >
                <X size={20} />
              </button>
            </div>

            <NavLink to="/" end className="nav-link" onClick={() => setMenuOpen(false)}>
              Home
            </NavLink>
            <NavLink to="/search" className="nav-link" onClick={() => setMenuOpen(false)}>
              Browse Listings
            </NavLink>
            <NavLink to="/categories" className="nav-link" onClick={() => setMenuOpen(false)}>
              Categories
            </NavLink>
            <NavLink to="/leads" className="nav-link" onClick={() => setMenuOpen(false)}>
              Leads
            </NavLink>

            <hr style={{ border: 'none', borderTop: '1px solid var(--color-border)', margin: '0.5rem 0' }} />

            <Link to="/register-business" className="btn btn-accent" onClick={() => setMenuOpen(false)}>
              <Plus size={16} /> Add Business
            </Link>

            {user ? (
              <div className="d-flex flex-column gap-2">
                <Link to={dashboardRoute} className="btn btn-outline" onClick={() => setMenuOpen(false)}>
                  My Profile
                </Link>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ color: 'var(--color-danger)', borderColor: 'rgba(185, 28, 28, 0.28)' }}
                  onClick={() => {
                    logout();
                    setMenuOpen(false);
                    navigate('/');
                  }}
                >
                  <LogOut size={15} /> Sign Out
                </button>
              </div>
            ) : (
              <div className="d-flex flex-column gap-2">
                <Link to="/register" className="btn btn-outline" onClick={() => setMenuOpen(false)}>
                  Sign Up
                </Link>
                <Link to="/login" className="btn btn-primary" onClick={() => setMenuOpen(false)}>
                  Log In
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
