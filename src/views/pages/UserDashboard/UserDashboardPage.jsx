import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Clock,
  Heart,
  MessageSquare,
  Settings,
  Trash2,
  User
} from 'lucide-react';
import { EnquiryController } from '../../../controllers/EnquiryController';
import { UserController } from '../../../controllers/UserController';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { TN_CITIES, USER_ROLES } from '../../../utils/constants';
import { formatDate } from '../../../utils/formatHelper';
import { StatusBadge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { CompanyCard } from '../../components/company/CompanyCard';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { StatCard } from '../../components/dashboard/StatCard';
import { EnquiryModal } from '../../components/modals/EnquiryModal';

export function UserDashboardPage() {
  useSEO('Customer Dashboard — KovaiGrowth', 'Manage saved Coimbatore businesses, recently viewed suppliers, and enquiry history.');
  const navigate = useNavigate();
  const { user, switchRole, toggleFavourite, updateProfile, favouriteIds } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('profile');
  const [favourites, setFavourites] = useState([]);
  const [recentCompanies, setRecentCompanies] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [enquiryTarget, setEnquiryTarget] = useState(null);

  const [profileForm, setProfileForm] = useState({
    fullName: '',
    mobile: '',
    city: 'Chennai'
  });

  // Ensure demo customer session if visitor enters directly
  useEffect(() => {
    if (!user) {
      switchRole(USER_ROLES.CUSTOMER);
    }
  }, [user, switchRole]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        fullName: user.fullName || '',
        mobile: user.mobile || '',
        city: user.city || 'Chennai'
      });
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    async function load() {
      const [favs, recent, enqs] = await Promise.all([
        UserController.loadFavouriteCompanies(),
        UserController.loadRecentlyViewed(),
        EnquiryController.loadForCustomer(user?.id, user?.email)
      ]);
      if (!active) return;
      setFavourites(favs);
      setRecentCompanies(recent);
      setEnquiries(enqs);
    }
    load();
    return () => {
      active = false;
    };
  }, [user, favouriteIds]);

  const navItems = [
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'favourites', label: 'My Favourites', icon: Heart, badge: favourites.length },
    { id: 'recent', label: 'Recently Viewed Businesses', icon: Clock, badge: recentCompanies.length },
    { id: 'enquiries', label: 'My Enquiries', icon: MessageSquare, badge: enquiries.length },
    { id: 'settings', label: 'Account Settings', icon: Settings }
  ];

  const handleProfileSave = async (e) => {
    e.preventDefault();
    await updateProfile(profileForm);
    showToast({
      type: 'success',
      title: 'Profile Updated (Demo)',
      message: 'Your customer details were updated in active session memory.'
    });
  };

  return (
    <DashboardLayout
      title="Customer Dashboard"
      subtitle="Track shortlisted suppliers, recently viewed companies, and demo enquiries."
      roleLabel="Customer Portal"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      <div className="stat-cards-grid">
        <StatCard label="Saved Businesses" value={favourites.length} icon={Heart} accentColor="var(--color-accent-coral)" />
        <StatCard label="Recently Viewed" value={recentCompanies.length} icon={Clock} />
        <StatCard label="Sent Enquiries" value={enquiries.length} icon={MessageSquare} />
      </div>

      {activeTab === 'profile' && (
        <div className="card card-body">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>My Profile</h2>
          <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
            <div>
              <div className="text-xs text-muted">Full Name</div>
              <div className="fw-600">{user?.fullName || 'Karthik Venkat'}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Email</div>
              <div className="fw-600">{user?.email || 'buyer@demo.kovaigrowth.in'}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Mobile</div>
              <div className="fw-600">{user?.mobile || '+91 98400 11223'}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Preferred City</div>
              <div className="fw-600">{user?.city || 'Chennai'}</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('favourites')}>
              View Saved Businesses ({favourites.length})
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveTab('enquiries')}>
              Review My Enquiries ({enquiries.length})
            </button>
            <Link to="/search" className="btn btn-outline btn-sm">
              Discover More Businesses
            </Link>
          </div>
        </div>
      )}

      {activeTab === 'favourites' && (
        <div className="card card-body">
          <div className="flex-between" style={{ marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1.15rem', margin: 0 }}>My Favourites ({favourites.length})</h2>
            <Link to="/search" className="btn btn-outline-primary btn-sm">Browse Directory</Link>
          </div>

          {favourites.length === 0 ? (
            <EmptyState
              icon={Heart}
              title="No Saved Businesses Yet"
              description="Click the heart icon on any Tamil Nadu business card to bookmark suppliers here."
              actionLabel="Explore Businesses"
              onAction={() => navigate('/search')}
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {favourites.map((comp) => (
                <div key={comp.id} style={{ position: 'relative' }}>
                  <CompanyCard
                    company={comp}
                    variant="list"
                    onEnquiryClick={(c) => setEnquiryTarget(c)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ marginTop: '0.5rem', color: 'var(--color-danger)' }}
                    onClick={() => {
                      toggleFavourite(comp.id);
                      showToast({ type: 'info', message: `Removed ${comp.name} from favourites.` });
                    }}
                  >
                    <Trash2 size={14} /> Remove from Favourites
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'recent' && (
        <div className="card card-body">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>
            Recently Viewed Businesses ({recentCompanies.length})
          </h2>
          {recentCompanies.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No Recently Viewed Profiles"
              description="Visit company profile pages to automatically track your browsing history in this session."
            />
          ) : (
            <div className="grid-2">
              {recentCompanies.map((comp) => (
                <CompanyCard
                  key={comp.id}
                  company={comp}
                  variant="grid"
                  onEnquiryClick={(c) => setEnquiryTarget(c)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'enquiries' && (
        <div className="card card-body">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>
            My Demo Enquiry History ({enquiries.length})
          </h2>
          {enquiries.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No Enquiries Submitted Yet"
              description="Submit an enquiry on any company or product page to track it here."
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Subject / Product</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {enquiries.map((enq) => (
                    <tr key={enq.id}>
                      <td className="fw-600">{enq.companyName}</td>
                      <td>
                        <div>{enq.subject}</div>
                        {enq.productName && (
                          <div className="text-xs text-muted">Item: {enq.productName}</div>
                        )}
                      </td>
                      <td>{formatDate(enq.createdAt)}</td>
                      <td><StatusBadge status={enq.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="card card-body">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Account Settings</h2>
          <form onSubmit={handleProfileSave} style={{ maxWidth: 480 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="cust-name">Full Name</label>
              <input
                id="cust-name"
                type="text"
                className="form-control"
                value={profileForm.fullName}
                onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cust-mobile">Mobile Number</label>
              <input
                id="cust-mobile"
                type="tel"
                className="form-control"
                value={profileForm.mobile}
                onChange={(e) => setProfileForm((p) => ({ ...p, mobile: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="cust-city">Default City</label>
              <select
                id="cust-city"
                className="form-control"
                value={profileForm.city}
                onChange={(e) => setProfileForm((p) => ({ ...p, city: e.target.value }))}
              >
                {TN_CITIES.map((c) => (
                  <option key={c.name} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn btn-primary">Save Settings (Demo)</button>
          </form>
        </div>
      )}

      <EnquiryModal
        isOpen={Boolean(enquiryTarget)}
        onClose={() => setEnquiryTarget(null)}
        company={enquiryTarget}
      />
    </DashboardLayout>
  );
}
