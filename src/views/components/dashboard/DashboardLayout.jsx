import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import './DashboardLayout.css';

export function DashboardLayout({
  title,
  subtitle,
  roleLabel,
  navItems = [],
  activeTab,
  onTabChange,
  children
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { user } = useAuth();

  return (
    <div className="dashboard-shell">
      <div className="container">
        <div className="dashboard-mobile-bar">
          <div>
            <h1 style={{ fontSize: '1.3rem', marginBottom: 0 }}>{title}</h1>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setMobileNavOpen((prev) => !prev)}
          >
            {mobileNavOpen ? <X size={16} /> : <Menu size={16} />}
            Menu
          </button>
        </div>

        <div className="dashboard-grid">
          <aside className={`dashboard-sidebar ${mobileNavOpen ? 'open-mobile' : ''}`}>
            <div className="dashboard-sidebar-header">
              <div className="dashboard-role-label">
                {roleLabel}
              </div>
              <div className="dashboard-user-name">
                {user?.fullName || user?.email || 'Account'}
              </div>
              <div className="dashboard-user-sub">{user?.email || user?.mobile || 'Signed-in Account'}</div>
            </div>

            <nav className="dashboard-nav" aria-label={`${roleLabel} navigation`}>
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`dashboard-nav-btn ${active ? 'active' : ''}`}
                    onClick={() => {
                      onTabChange(item.id);
                      setMobileNavOpen(false);
                    }}
                  >
                    <span className="flex-center">
                      {Icon && <Icon size={16} />}
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span
                        className="dashboard-nav-badge"
                        style={{
                          backgroundColor: active ? '#FFFFFF' : 'var(--color-accent)',
                          color: 'var(--color-text-primary)'
                        }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>

          <main className="dashboard-content">
            <div className="card card-body" style={{ padding: '1.15rem 1.35rem' }}>
              <h1 style={{ fontSize: '1.4rem', marginBottom: '0.2rem' }}>{title}</h1>
              {subtitle && <p className="text-sm mb-0">{subtitle}</p>}
            </div>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
