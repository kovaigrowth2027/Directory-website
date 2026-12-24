import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Check,
  Clock,
  Heart,
  MessageSquare,
  Plus,
  Settings,
  SlidersHorizontal,
  Trash2,
  User
} from 'lucide-react';
import { CompanyController } from '../../../controllers/CompanyController';
import { EnquiryController } from '../../../controllers/EnquiryController';
import { UserController } from '../../../controllers/UserController';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { TN_CITIES, USER_ROLES } from '../../../utils/constants';
import {
  ONBOARDING_HEARD_FROM_OPTIONS,
  ONBOARDING_Q1_OPTIONS,
  PATH_A_ACTION_OPTIONS,
  PATH_A_DISCOVERY_OPTIONS,
  PATH_A_INTEREST_OPTIONS,
  PATH_A_PRIORITY_OPTIONS,
  PATH_B_BUSINESS_TYPES,
  PATH_B_GOALS,
  PATH_B_INDUSTRIES,
  PATH_B_PROMOTION_REACH,
  PATH_C_GOALS,
  PATH_C_PROFESSIONS,
  PATH_C_SERVICE_REACH,
  PATH_C_SERVICE_SUGGESTIONS,
  resolveAccountSegment
} from '../../../utils/onboardingConfig';
import { formatDate } from '../../../utils/formatHelper';
import { StatusBadge } from '../../components/common/Badge';
import { AuthGate } from '../../components/common/AuthGate';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { CompanyCard } from '../../components/company/CompanyCard';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { StatCard } from '../../components/dashboard/StatCard';
import { EnquiryModal } from '../../components/modals/EnquiryModal';

const DASH_PAGE_SIZE = 10;

export function UserDashboardPage() {
  useSEO('Customer Dashboard — KovaiGrowth', 'Manage saved Coimbatore businesses, recently viewed suppliers, and enquiry history.');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isLiveBackend, needsProfileCompletion, toggleFavourite, updateProfile, favouriteIds } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || 'profile');
  const [tabPage, setTabPage] = useState(1);
  const [favourites, setFavourites] = useState([]);
  const [recentCompanies, setRecentCompanies] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [submittedBusinesses, setSubmittedBusinesses] = useState([]);
  const [enquiryTarget, setEnquiryTarget] = useState(null);

  const [profileForm, setProfileForm] = useState({
    fullName: '',
    mobile: '',
    city: 'Coimbatore'
  });

  const [prefForm, setPrefForm] = useState({
    userIntent: 'customer',
    customerInterests: [],
    discoveryScope: '',
    decisionPriorities: [],
    preferredActions: [],
    intentBusinessType: '',
    intentCategory: '',
    intentCompanyName: '',
    city: 'Coimbatore',
    areaLocality: '',
    pincode: '',
    businessGoals: [],
    promotionReach: '',
    profession: '',
    professionalServices: [],
    serviceReach: '',
    professionalGoals: [],
    referralSource: ''
  });
  const [customProService, setCustomProService] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab && ['profile', 'preferences', 'submissions', 'favourites', 'recent', 'enquiries', 'settings'].includes(paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        fullName: user.fullName || '',
        mobile: user.mobile || '',
        city: user.city || 'Coimbatore'
      });
      setPrefForm({
        userIntent: user.userIntent || (user.accountSegment === 'business' ? 'business_owner' : user.accountSegment === 'professional' ? 'professional' : 'customer'),
        customerInterests: user.customerInterests || [],
        discoveryScope: user.discoveryScope || '',
        decisionPriorities: user.decisionPriorities || [],
        preferredActions: user.preferredActions || [],
        intentBusinessType: user.intentBusinessType || '',
        intentCategory: user.intentCategory || '',
        intentCompanyName: user.intentCompanyName || '',
        city: user.city || 'Coimbatore',
        areaLocality: user.areaLocality || '',
        pincode: user.pincode || '',
        businessGoals: user.businessGoals || [],
        promotionReach: user.promotionReach || '',
        profession: user.profession || '',
        professionalServices: user.professionalServices || [],
        serviceReach: user.serviceReach || '',
        professionalGoals: user.professionalGoals || [],
        referralSource: user.referralSource || ''
      });
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    if (!user) return () => { active = false; };
    async function load() {
      try {
        const [favs, recent, enqs, myComps] = await Promise.all([
          UserController.loadFavouriteCompanies(),
          UserController.loadRecentlyViewed(),
          EnquiryController.loadForCustomer(user?.id, user?.email),
          CompanyController.loadOwnerCompanies(user?.id)
        ]);
        if (!active) return;
        setFavourites(favs);
        setRecentCompanies(recent);
        setEnquiries(enqs);
        setSubmittedBusinesses(myComps || []);
      } catch (err) {
        if (active) {
          showToast({ type: 'error', message: err.message });
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user, favouriteIds, showToast]);

  const navItems = [
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'preferences', label: 'Preferences', icon: SlidersHorizontal },
    { id: 'submissions', label: 'My Business Submissions', icon: Building2, badge: submittedBusinesses.length },
    { id: 'favourites', label: 'My Favourites', icon: Heart, badge: favourites.length },
    { id: 'recent', label: 'Recently Viewed Businesses', icon: Clock, badge: recentCompanies.length },
    { id: 'enquiries', label: 'My Enquiries', icon: MessageSquare, badge: enquiries.length },
    { id: 'settings', label: 'Account Settings', icon: Settings }
  ];

  const switchTab = (next) => {
    setActiveTab(next);
    setTabPage(1);
    setSearchParams(next === 'profile' ? {} : { tab: next });
  };

  const togglePrefList = (field, item) => {
    setPrefForm((prev) => {
      const current = Array.isArray(prev[field]) ? prev[field] : [];
      if (field === 'customerInterests' && item === 'Everything') {
        return { ...prev, customerInterests: current.includes('Everything') ? [] : ['Everything'] };
      }
      const cleaned = field === 'customerInterests' ? current.filter((x) => x !== 'Everything') : current;
      const updated = cleaned.includes(item) ? cleaned.filter((x) => x !== item) : [...cleaned, item];
      return { ...prev, [field]: updated };
    });
  };

  const handlePreferencesSave = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const segment = resolveAccountSegment(prefForm.userIntent);
      await updateProfile({
        accountSegment: segment,
        userIntent: prefForm.userIntent,
        customerInterests: prefForm.customerInterests,
        discoveryScope: prefForm.discoveryScope,
        decisionPriorities: prefForm.decisionPriorities,
        preferredActions: prefForm.preferredActions,
        intentBusinessType: prefForm.intentBusinessType,
        intentCategory: prefForm.intentCategory,
        intentCompanyName: prefForm.intentCompanyName,
        city: prefForm.city,
        areaLocality: prefForm.areaLocality,
        pincode: prefForm.pincode,
        businessGoals: prefForm.businessGoals,
        promotionReach: prefForm.promotionReach,
        profession: prefForm.profession,
        professionalServices: prefForm.professionalServices,
        serviceReach: prefForm.serviceReach,
        professionalGoals: prefForm.professionalGoals,
        referralSource: prefForm.referralSource,
        onboardingCompleted: true,
        onboardingDismissed: true
      });
      showToast({
        type: 'success',
        title: 'Preferences Saved',
        message: 'Your KovaiGrowth onboarding preferences have been updated.'
      });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Unable to save preferences.' });
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    try {
      await updateProfile(profileForm);
      showToast({
        type: 'success',
        title: isLiveBackend ? 'Profile Updated' : 'Profile Updated (Demo)',
        message: isLiveBackend
          ? 'Your profile settings were saved.'
          : 'Your customer details were updated in active session memory.'
      });
    } catch (err) {
      showToast({ type: 'error', message: err.message });
    }
  };

  return (
    <AuthGate
      allowedRoles={[USER_ROLES.CUSTOMER, USER_ROLES.OWNER, USER_ROLES.ADMIN, 'staff']}
      title="Customer Dashboard"
    >
      <DashboardLayout
        title="Customer Dashboard"
        subtitle="Track shortlisted suppliers, recently viewed companies, and enquiries."
      roleLabel="Customer Portal"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={switchTab}
    >
      <div className="stat-cards-grid">
        <StatCard label="My Submissions" value={submittedBusinesses.length} icon={Building2} />
        <StatCard label="Saved Businesses" value={favourites.length} icon={Heart} accentColor="var(--color-accent-coral)" />
        <StatCard label="Recently Viewed" value={recentCompanies.length} icon={Clock} />
        <StatCard label="Sent Enquiries" value={enquiries.length} icon={MessageSquare} />
      </div>

      {activeTab === 'profile' && (
        <div className="card card-body">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>My Profile</h2>
          <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
            <div>
              <div className="text-xs text-muted">Full Name</div>
              <div className="fw-600">{user?.fullName || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Email Address</div>
              <div className="fw-600">{user?.email || 'Optional (Mobile Signup)'}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Contact Mobile</div>
              <div className="fw-600">{user?.mobile || 'Not added yet'}</div>
            </div>
            <div>
              <div className="text-xs text-muted">Account Role / Segment</div>
              <div className="fw-600 text-capitalize">
                {user?.role || 'customer'} ({user?.accountSegment || 'customer'} profile)
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Preferred City</div>
              <div className="fw-600">{user?.city || 'Coimbatore'}</div>
            </div>
            <div>
              <div className="text-xs text-muted">How You Found Us</div>
              <div className="fw-600">{user?.referralSource || 'Not set'}</div>
            </div>
          </div>

          {needsProfileCompletion && (
            <div className="alert alert-warning d-flex justify-content-between align-items-center flex-wrap gap-2 py-2 px-3 small mb-3">
              <span>Finish your quick profile details to unlock full calling &amp; enquiry features.</span>
              <Link to="/onboarding" className="btn btn-primary btn-sm">
                Complete Details
              </Link>
            </div>
          )}

          <div className="alert alert-light border py-2 px-3 small text-muted mb-3">
            Your account remains separate from pre-listed businesses. Business ownership verification requires admin review—or you can submit a new listing anytime.
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link to="/register-business" className="btn btn-primary btn-sm">
              <Plus size={14} /> Submit New Business
            </Link>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => switchTab('preferences')}>
              <SlidersHorizontal size={14} /> Edit Preferences
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => switchTab('submissions')}>
              Submission Status ({submittedBusinesses.length})
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => switchTab('favourites')}>
              Saved Businesses ({favourites.length})
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => switchTab('enquiries')}>
              My Enquiries ({enquiries.length})
            </button>
          </div>
        </div>
      )}

      {activeTab === 'preferences' && (
        <div className="card card-body">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Profile Preferences</h2>
              <p className="text-xs text-muted mb-0">
                Customize your onboarding path, discovery interests, business details, or professional profile anytime.
              </p>
            </div>
            <Link to="/onboarding?retake=1" className="btn btn-outline btn-sm">
              Re-run Guided Questions
            </Link>
          </div>

          <form onSubmit={handlePreferencesSave}>
            <div className="form-group mb-3">
              <label className="form-label" htmlFor="pref-intent">Primary Purpose on KovaiGrowth</label>
              <select
                id="pref-intent"
                className="form-control"
                value={prefForm.userIntent}
                onChange={(e) => setPrefForm((p) => ({ ...p, userIntent: e.target.value }))}
              >
                {ONBOARDING_Q1_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.title}
                  </option>
                ))}
              </select>
            </div>

            {resolveAccountSegment(prefForm.userIntent) === 'customer' && (
              <div className="border rounded p-3 mb-3 bg-light">
                <h3 className="h6 fw-700 mb-3">Customer Discovery Preferences</h3>
                <div className="mb-3">
                  <div className="form-label">Categories Interested In</div>
                  <div className="d-flex flex-wrap gap-2">
                    {PATH_A_INTEREST_OPTIONS.map((item) => {
                      const active = prefForm.customerInterests.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline bg-white'}`}
                          onClick={() => togglePrefList('customerInterests', item)}
                        >
                          {active && <Check size={13} />} {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="form-group mb-3">
                  <label className="form-label" htmlFor="pref-disc">Preferred Discovery Scope</label>
                  <select
                    id="pref-disc"
                    className="form-control"
                    value={prefForm.discoveryScope}
                    onChange={(e) => setPrefForm((p) => ({ ...p, discoveryScope: e.target.value }))}
                  >
                    <option value="">Select coverage...</option>
                    {PATH_A_DISCOVERY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>

                <div className="mb-3">
                  <div className="form-label">What Matters Most</div>
                  <div className="d-flex flex-wrap gap-2">
                    {PATH_A_PRIORITY_OPTIONS.map((opt) => {
                      const active = prefForm.decisionPriorities.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline bg-white'}`}
                          onClick={() => togglePrefList('decisionPriorities', opt)}
                        >
                          {active && <Check size={13} />} {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="form-label">Preferred Actions</div>
                  <div className="d-flex flex-wrap gap-2">
                    {PATH_A_ACTION_OPTIONS.map((opt) => {
                      const active = prefForm.preferredActions.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline bg-white'}`}
                          onClick={() => togglePrefList('preferredActions', opt)}
                        >
                          {active && <Check size={13} />} {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {resolveAccountSegment(prefForm.userIntent) === 'business' && (
              <div className="border rounded p-3 mb-3 bg-light">
                <h3 className="h6 fw-700 mb-3">Business Owner Preferences</h3>
                <div className="row g-2 mb-3">
                  <div className="col-12 col-md-4">
                    <label className="form-label" htmlFor="pref-bcomp">Business Name</label>
                    <input
                      id="pref-bcomp"
                      type="text"
                      className="form-control"
                      value={prefForm.intentCompanyName}
                      onChange={(e) => setPrefForm((p) => ({ ...p, intentCompanyName: e.target.value }))}
                    />
                  </div>
                  <div className="col-12 col-md-4">
                    <label className="form-label" htmlFor="pref-btype">Business Type</label>
                    <select
                      id="pref-btype"
                      className="form-control"
                      value={prefForm.intentBusinessType}
                      onChange={(e) => setPrefForm((p) => ({ ...p, intentBusinessType: e.target.value }))}
                    >
                      <option value="">Select type...</option>
                      {PATH_B_BUSINESS_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-12 col-md-4">
                    <label className="form-label" htmlFor="pref-bind">Industry</label>
                    <select
                      id="pref-bind"
                      className="form-control"
                      value={prefForm.intentCategory}
                      onChange={(e) => setPrefForm((p) => ({ ...p, intentCategory: e.target.value }))}
                    >
                      <option value="">Select industry...</option>
                      {PATH_B_INDUSTRIES.map((ind) => (
                        <option key={ind} value={ind}>{ind}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="row g-2 mb-3">
                  <div className="col-12 col-md-4">
                    <label className="form-label" htmlFor="pref-bcity">City</label>
                    <input
                      id="pref-bcity"
                      type="text"
                      className="form-control"
                      value={prefForm.city}
                      onChange={(e) => setPrefForm((p) => ({ ...p, city: e.target.value }))}
                    />
                  </div>
                  <div className="col-12 col-md-4">
                    <label className="form-label" htmlFor="pref-barea">Area / Locality</label>
                    <input
                      id="pref-barea"
                      type="text"
                      className="form-control"
                      value={prefForm.areaLocality}
                      onChange={(e) => setPrefForm((p) => ({ ...p, areaLocality: e.target.value }))}
                    />
                  </div>
                  <div className="col-12 col-md-4">
                    <label className="form-label" htmlFor="pref-bpin">PIN Code</label>
                    <input
                      id="pref-bpin"
                      type="text"
                      maxLength={6}
                      className="form-control"
                      value={prefForm.pincode}
                      onChange={(e) => setPrefForm((p) => ({ ...p, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                    />
                  </div>
                </div>

                <div className="mb-3">
                  <div className="form-label">Main Business Goals</div>
                  <div className="d-flex flex-wrap gap-2">
                    {PATH_B_GOALS.map((g) => {
                      const active = prefForm.businessGoals.includes(g);
                      return (
                        <button
                          key={g}
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline bg-white'}`}
                          onClick={() => togglePrefList('businessGoals', g)}
                        >
                          {active && <Check size={13} />} {g}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="form-group mb-0">
                  <label className="form-label" htmlFor="pref-breach">Promotion Reach</label>
                  <select
                    id="pref-breach"
                    className="form-control"
                    value={prefForm.promotionReach}
                    onChange={(e) => setPrefForm((p) => ({ ...p, promotionReach: e.target.value }))}
                  >
                    <option value="">Select reach...</option>
                    {PATH_B_PROMOTION_REACH.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {resolveAccountSegment(prefForm.userIntent) === 'professional' && (
              <div className="border rounded p-3 mb-3 bg-light">
                <h3 className="h6 fw-700 mb-3">Working Professional Preferences</h3>
                <div className="row g-2 mb-3">
                  <div className="col-12 col-md-6">
                    <label className="form-label" htmlFor="pref-prof">Profession</label>
                    <select
                      id="pref-prof"
                      className="form-control"
                      value={prefForm.profession}
                      onChange={(e) => setPrefForm((p) => ({ ...p, profession: e.target.value }))}
                    >
                      <option value="">Select profession...</option>
                      {PATH_C_PROFESSIONS.map((prof) => (
                        <option key={prof} value={prof}>{prof}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-12 col-md-6">
                    <label className="form-label" htmlFor="pref-pro-reach">Service Area</label>
                    <select
                      id="pref-pro-reach"
                      className="form-control"
                      value={prefForm.serviceReach}
                      onChange={(e) => setPrefForm((p) => ({ ...p, serviceReach: e.target.value }))}
                    >
                      <option value="">Select area...</option>
                      {PATH_C_SERVICE_REACH.map((r) => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mb-3">
                  <div className="form-label">Services Provided</div>
                  <div className="d-flex flex-wrap gap-2 mb-2">
                    {Array.from(
                      new Set([
                        ...(PATH_C_SERVICE_SUGGESTIONS[prefForm.profession] || PATH_C_SERVICE_SUGGESTIONS.Other),
                        ...prefForm.professionalServices
                      ])
                    ).map((srv) => {
                      const active = prefForm.professionalServices.includes(srv);
                      return (
                        <button
                          key={srv}
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline bg-white'}`}
                          onClick={() => togglePrefList('professionalServices', srv)}
                        >
                          {active && <Check size={13} />} {srv}
                        </button>
                      );
                    })}
                  </div>
                  <div className="input-group" style={{ maxWidth: 380 }}>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Add another service..."
                      value={customProService}
                      onChange={(e) => setCustomProService(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-outline bg-white"
                      onClick={() => {
                        const val = customProService.trim();
                        if (val && !prefForm.professionalServices.includes(val)) {
                          setPrefForm((p) => ({ ...p, professionalServices: [...p.professionalServices, val] }));
                        }
                        setCustomProService('');
                      }}
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div>
                  <div className="form-label">Goals</div>
                  <div className="d-flex flex-wrap gap-2">
                    {PATH_C_GOALS.map((g) => {
                      const active = prefForm.professionalGoals.includes(g);
                      return (
                        <button
                          key={g}
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline bg-white'}`}
                          onClick={() => togglePrefList('professionalGoals', g)}
                        >
                          {active && <Check size={13} />} {g}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="form-group mb-3" style={{ maxWidth: 420 }}>
              <label className="form-label" htmlFor="pref-ref">How Did You Hear About KovaiGrowth?</label>
              <select
                id="pref-ref"
                className="form-control"
                value={prefForm.referralSource}
                onChange={(e) => setPrefForm((p) => ({ ...p, referralSource: e.target.value }))}
              >
                <option value="">Select source...</option>
                {ONBOARDING_HEARD_FROM_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>

            <button type="submit" className="btn btn-primary" disabled={savingPrefs}>
              {savingPrefs ? 'Saving Preferences...' : 'Save Preferences'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'submissions' && (
        <div className="card card-body">
          <div className="flex-between flex-wrap gap-2" style={{ marginBottom: '1rem' }}>
            <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
              My Business Submissions ({submittedBusinesses.length})
            </h2>
            <div className="d-flex gap-2">
              <Link to="/business-dashboard" className="btn btn-outline btn-sm">
                Manage Listings
              </Link>
              <Link to="/register-business" className="btn btn-primary btn-sm">
                <Plus size={14} /> Add Business
              </Link>
            </div>
          </div>

          {submittedBusinesses.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No Business Submissions Yet"
              description="Submit a new business listing for admin review. Existing pre-listed businesses stay unchanged until ownership verification launches."
              actionLabel="Submit a Business"
              onAction={() => navigate('/register-business')}
            />
          ) : (
            <>
              <div className="d-flex flex-column gap-3">
                {submittedBusinesses
                  .slice(
                    (Math.min(tabPage, Math.max(1, Math.ceil(submittedBusinesses.length / DASH_PAGE_SIZE))) - 1) * DASH_PAGE_SIZE,
                    Math.min(tabPage, Math.max(1, Math.ceil(submittedBusinesses.length / DASH_PAGE_SIZE))) * DASH_PAGE_SIZE
                  )
                  .map((comp) => (
                    <div key={comp.id} className="card card-body" style={{ backgroundColor: 'var(--color-bg-light)' }}>
                      <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                        <div>
                          <div className="d-flex align-items-center gap-2 flex-wrap mb-1">
                            <span className="fw-600">{comp.name}</span>
                            <StatusBadge status={comp.status} />
                          </div>
                          <div className="text-xs text-muted">
                            {comp.businessType} | {comp.primaryBranch?.city || 'Coimbatore'} | Submitted {formatDate(comp.createdAt)}
                          </div>
                          {comp.status === 'rejected' && comp.rejectionReason && (
                            <div className="text-xs text-danger fw-600 mt-2">
                              Rejection Reason: {comp.rejectionReason}
                            </div>
                          )}
                          {comp.correctionsRequested && comp.correctionNotes && (
                            <div className="text-xs text-warning fw-600 mt-2">
                              Corrections Requested: {comp.correctionNotes}
                            </div>
                          )}
                        </div>
                        <div className="d-flex gap-2">
                          {comp.status === 'approved' && (
                            <Link to={`/company/${comp.slug}`} className="btn btn-outline btn-sm">
                              View Public Listing
                            </Link>
                          )}
                          <Link to="/business-dashboard" className="btn btn-primary btn-sm">
                            Manage
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
              <Pagination
                page={Math.min(tabPage, Math.max(1, Math.ceil(submittedBusinesses.length / DASH_PAGE_SIZE)))}
                totalPages={Math.max(1, Math.ceil(submittedBusinesses.length / DASH_PAGE_SIZE))}
                totalCount={submittedBusinesses.length}
                pageSize={DASH_PAGE_SIZE}
                itemLabel="submissions"
                onPageChange={setTabPage}
                compact
              />
            </>
          )}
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
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {favourites
                  .slice(
                    (Math.min(tabPage, Math.max(1, Math.ceil(favourites.length / DASH_PAGE_SIZE))) - 1) * DASH_PAGE_SIZE,
                    Math.min(tabPage, Math.max(1, Math.ceil(favourites.length / DASH_PAGE_SIZE))) * DASH_PAGE_SIZE
                  )
                  .map((comp) => (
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
              <Pagination
                page={Math.min(tabPage, Math.max(1, Math.ceil(favourites.length / DASH_PAGE_SIZE)))}
                totalPages={Math.max(1, Math.ceil(favourites.length / DASH_PAGE_SIZE))}
                totalCount={favourites.length}
                pageSize={DASH_PAGE_SIZE}
                itemLabel="favourites"
                onPageChange={setTabPage}
                compact
              />
            </>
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
            {isLiveBackend ? 'My Enquiry History' : 'My Enquiry History (Preview)'} ({enquiries.length})
          </h2>
          {enquiries.length === 0 ? (
            <EmptyState
              icon={MessageSquare}
              title="No Enquiries Submitted Yet"
              description="Submit an enquiry on any company or product page to track it here."
            />
          ) : (
            <>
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
                    {enquiries
                      .slice(
                        (Math.min(tabPage, Math.max(1, Math.ceil(enquiries.length / DASH_PAGE_SIZE))) - 1) * DASH_PAGE_SIZE,
                        Math.min(tabPage, Math.max(1, Math.ceil(enquiries.length / DASH_PAGE_SIZE))) * DASH_PAGE_SIZE
                      )
                      .map((enq) => (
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
              <Pagination
                page={Math.min(tabPage, Math.max(1, Math.ceil(enquiries.length / DASH_PAGE_SIZE)))}
                totalPages={Math.max(1, Math.ceil(enquiries.length / DASH_PAGE_SIZE))}
                totalCount={enquiries.length}
                pageSize={DASH_PAGE_SIZE}
                itemLabel="enquiries"
                onPageChange={setTabPage}
                compact
              />
            </>
          )}
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="card card-body">
          <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Account Settings</h2>
          <form onSubmit={handleProfileSave} style={{ maxWidth: 480 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="cust-email">
                {user?.authProvider === 'google' ? 'Google Account Email' : 'Email Address (Optional)'}
              </label>
              <input
                id="cust-email"
                type="email"
                className="form-control"
                value={user?.email || (user?.authProvider === 'google' ? '' : 'Not linked (Mobile Signup)')}
                readOnly
                disabled
              />
              <div className="text-xs text-muted mt-1">
                {user?.authProvider === 'google'
                  ? 'Verified by Google Sign-In.'
                  : 'Registered with your mobile number.'}
              </div>
            </div>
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
              <label className="form-label" htmlFor="cust-mobile">Contact Mobile Number (Optional)</label>
              <input
                id="cust-mobile"
                type="tel"
                className="form-control"
                value={profileForm.mobile}
                onChange={(e) => setProfileForm((p) => ({ ...p, mobile: e.target.value }))}
                placeholder="10-digit Indian mobile (e.g. 9842211002)"
              />
              <div className="text-xs text-muted mt-1">
                Optional +91 callback number for your enquiries. Saving a number never auto-claims existing directory businesses.
              </div>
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
            <button type="submit" className="btn btn-primary">
              {isLiveBackend ? 'Save Settings' : 'Save Settings (Preview)'}
            </button>
          </form>

          <div style={{ borderTop: '1px solid var(--color-border)', marginTop: '2rem', paddingTop: '1.5rem' }}>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '0.5rem' }}>Your Data &amp; Privacy Rights</h3>
            <p className="text-sm text-muted mb-3">
              You may update your contact name, optional mobile number, and city directly above. To request export or deletion of your account and submitted enquiries, review our{' '}
              <Link to="/privacy-policy">Privacy Policy</Link> or submit a deletion request via{' '}
              <Link to="/contact">Contact Support</Link>.
            </p>
          </div>
        </div>
      )}

      <EnquiryModal
        isOpen={Boolean(enquiryTarget)}
        onClose={() => setEnquiryTarget(null)}
        company={enquiryTarget}
      />
      </DashboardLayout>
    </AuthGate>
  );
}
