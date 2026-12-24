import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, Award, Building2, Clock, Edit, ExternalLink, Eye, Image as ImageIcon, LayoutDashboard, MapPin, MessageSquare, Package, Plus, RefreshCw, Settings, ShieldCheck, Trash2, Upload, UserCheck } from 'lucide-react';
import { AIController } from '../../../controllers/AIController';
import { CategoryController } from '../../../controllers/CategoryController';
import { CompanyController } from '../../../controllers/CompanyController';
import { EnquiryController } from '../../../controllers/EnquiryController';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { BUSINESS_TYPES, ENQUIRY_STATUSES, LISTING_STATUSES, TN_CITIES, USER_ROLES } from '../../../utils/constants';
import { formatDate } from '../../../utils/formatHelper';
import { AILeadBadge, PaidPlanBadge, StatusBadge, VerifiedBadge } from '../../components/common/Badge';
import { AuthGate } from '../../components/common/AuthGate';
import { EmptyState } from '../../components/common/EmptyState';
import { KeywordTierEditor } from '../../components/forms/KeywordTierEditor';
import { ListSkeleton } from '../../components/common/LoadingSkeleton';
import { Pagination } from '../../components/common/Pagination';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { StatCard } from '../../components/dashboard/StatCard';
import { ConfirmModal } from '../../components/modals/ConfirmModal';
import { ImageLightboxModal } from '../../components/modals/ImageLightboxModal';
import { Modal } from '../../components/modals/Modal';

import { validateImageUpload } from '../../../utils/validationHelper';

const OWNER_LIST_PAGE_SIZE = 10;

export function BusinessDashboardPage() {
  useSEO('Business Owner Dashboard — KovaiGrowth', 'Manage company profile, branches, products, certifications, gallery, office timings, claim status, and enquiries.');
  const { user, isLiveBackend, updateProfile } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || 'overview');
  const [productsPage, setProductsPage] = useState(1);
  const [enquiriesPage, setEnquiriesPage] = useState(1);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) setActiveTab(tabParam);
  }, [searchParams]);
  const [ownedCompanies, setOwnedCompanies] = useState([]);
  const [claimRequests, setClaimRequests] = useState([]);
  const [company, setCompany] = useState(null);
  const [categories, setCategories] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [clickStats, setClickStats] = useState({ callClicks: 0, whatsappClicks: 0, totalClicks: 0 });
  const [loading, setLoading] = useState(true);

  // Forms & modals
  const [profileForm, setProfileForm] = useState({});
  const [timingsDraft, setTimingsDraft] = useState([]);
  const [branchModal, setBranchModal] = useState(null);
  const [contactModal, setContactModal] = useState(null);
  const [productModal, setProductModal] = useState(null);
  const [productPreview, setProductPreview] = useState(null);
  const [certModal, setCertModal] = useState(null);
  const [enquiryDetail, setEnquiryDetail] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const [ownerSettings, setOwnerSettings] = useState({ fullName: '', mobile: '' });

  const syncSelectedCompany = useCallback(async (selected) => {
    setCompany(selected);
    if (!selected) {
      setEnquiries([]);
      setClickStats({ callClicks: 0, whatsappClicks: 0, totalClicks: 0 });
      return;
    }
    setProfileForm({
      name: selected.name,
      shortProfile: selected.shortProfile,
      description: selected.description,
      yearEstablished: selected.yearEstablished,
      businessType: selected.businessType,
      employeeCount: selected.employeeCount,
      website: selected.website,
      email: selected.email,
      phone: selected.phone,
      whatsapp: selected.whatsapp
    });
    setTimingsDraft((selected.timings || []).map((t) => ({ ...t })));
    const [enqs, clicks] = await Promise.all([
      EnquiryController.loadForCompany(selected.id),
      CompanyController.loadCompanyClickStats(selected.id)
    ]);
    setEnquiries(enqs);
    setClickStats(clicks || { callClicks: 0, whatsappClicks: 0, totalClicks: 0 });
  }, []);

  const applyCompanyUpdate = useCallback((updated) => {
    if (!updated) return;
    setCompany(updated);
    setOwnedCompanies((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }, []);

  const loadWorkspace = useCallback(async () => {
    if (!user?.id) {
      setOwnedCompanies([]);
      setClaimRequests([]);
      setCompany(null);
      setEnquiries([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [list, cats, claims] = await Promise.all([
        CompanyController.loadOwnerCompanies(user.id),
        CategoryController.loadCategories(),
        CompanyController.loadMyClaimRequests(user.id)
      ]);
      setOwnedCompanies(list);
      setCategories(cats);
      setClaimRequests(claims);
      await syncSelectedCompany(list[0] || null);
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could Not Load Owner Workspace',
        message: err?.message || 'Unable to load your business listings.'
      });
    } finally {
      setLoading(false);
    }
  }, [user?.id, syncSelectedCompany, showToast]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (user) {
      setOwnerSettings({ fullName: user.fullName || '', mobile: user.mobile || '' });
    }
  }, [user]);

  const handleFileUpload = (file, cb) => {
    if (!file) return;
    const validation = validateImageUpload(file);
    if (!validation.valid) {
      showToast({ type: 'error', title: 'Invalid Image File', message: validation.error });
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await cb(reader.result);
      } catch (err) {
        showToast({ type: 'error', message: err?.message || 'Image upload failed.' });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCompanyProfile = async (e) => {
    e.preventDefault();
    try {
      const updated = await CompanyController.updateCompany(company.id, {
        ...profileForm,
        yearEstablished: profileForm.yearEstablished ? Number(profileForm.yearEstablished) : null
      });
      applyCompanyUpdate(updated);
      showToast({
        type: 'success',
        title: 'Company Updated',
        message: isLiveBackend ? 'Company profile saved.' : 'Changes updated in active session state.'
      });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Could not update company profile.' });
    }
  };

  const handleToggleCategory = async (catId) => {
    const exists = company.categoryIds.includes(catId);
    const nextIds = exists
      ? company.categoryIds.filter((id) => id !== catId)
      : [...company.categoryIds, catId];
    if (nextIds.length === 0) {
      showToast({ type: 'error', message: 'Company must belong to at least one category.' });
      return;
    }
    try {
      const updated = await CompanyController.updateCompany(company.id, { categoryIds: nextIds });
      applyCompanyUpdate(updated);
      showToast({ type: 'success', message: 'Business categories updated.' });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Failed to update categories.' });
    }
  };

  const handleSaveBranch = async (e) => {
    e.preventDefault();
    try {
      const updated = await CompanyController.saveBranch(company.id, branchModal);
      applyCompanyUpdate(updated);
      setBranchModal(null);
      showToast({ type: 'success', message: 'Branch saved.' });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Failed to save branch.' });
    }
  };

  const handleSaveContact = async (e) => {
    e.preventDefault();
    try {
      const updated = await CompanyController.saveContact(company.id, contactModal);
      applyCompanyUpdate(updated);
      setContactModal(null);
      showToast({ type: 'success', message: 'Contact person updated.' });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Failed to save contact person.' });
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!productModal.name?.trim()) {
      showToast({ type: 'error', message: 'Product/service name is required.' });
      return;
    }
    try {
      const updated = await CompanyController.saveProduct(company.id, productModal);
      applyCompanyUpdate(updated);
      setProductModal(null);
      showToast({ type: 'success', message: 'Product/service saved.' });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Failed to save product/service.' });
    }
  };

  const handleSaveCert = async (e) => {
    e.preventDefault();
    if (!certModal.name?.trim()) {
      showToast({ type: 'error', message: 'Certification name is required.' });
      return;
    }
    try {
      const updated = await CompanyController.saveCertification(company.id, certModal);
      applyCompanyUpdate(updated);
      setCertModal(null);
      showToast({ type: 'success', message: 'Certification saved.' });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Failed to save certification.' });
    }
  };

  const handleSaveTimings = async (e) => {
    e.preventDefault();
    try {
      const updated = await CompanyController.updateCompany(company.id, { timings: timingsDraft });
      applyCompanyUpdate(updated);
      showToast({ type: 'success', message: 'Office timings updated.' });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Failed to save office timings.' });
    }
  };

  const handleEnquiryStatus = async (enquiryId, status) => {
    try {
      await EnquiryController.changeStatus(enquiryId, status);
      const refreshed = await EnquiryController.loadForCompany(company.id);
      setEnquiries(refreshed);
      if (enquiryDetail?.id === enquiryId) {
        setEnquiryDetail((prev) => ({ ...prev, status }));
      }
      showToast({ type: 'success', message: `Enquiry marked as ${status.replace('_', ' ')}.` });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Failed to update enquiry status.' });
    }
  };

  const handleResubmitListing = async () => {
    if (!company) return;
    try {
      const updated = await CompanyController.resubmitCompanyForReview(company.id);
      applyCompanyUpdate(updated);
      showToast({
        type: 'success',
        title: 'Resubmitted for Review',
        message: 'Your updated listing is back in the admin moderation queue.'
      });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Unable to resubmit listing.' });
    }
  };

  const unreadEnquiryCount = enquiries.filter((e) => e.status === ENQUIRY_STATUSES.NEW).length;

  const isPlanExpired = (() => {
    if (!company?.paymentPlan || company.paymentPlan === 'free' || !company.paidUntil) {
      return false;
    }
    try {
      const todayIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
      return String(company.paidUntil).slice(0, 10) < todayIst;
    } catch {
      return String(company.paidUntil).slice(0, 10) < new Date().toISOString().slice(0, 10);
    }
  })();

  const isPromotedActive = Boolean(
    company?.paymentPlan && company.paymentPlan !== 'free' && !isPlanExpired
  );

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'company', label: 'My Businesses', icon: Building2, badge: ownedCompanies.length },
    { id: 'claims', label: 'Claim Status', icon: ShieldCheck, badge: claimRequests.length },
    { id: 'edit_profile', label: 'Edit Company Profile', icon: Edit },
    { id: 'branches', label: 'Addresses / Branches', icon: MapPin, badge: company?.branches?.length || 0 },
    { id: 'products', label: 'Products & Services', icon: Package, badge: company?.products?.length || 0 },
    { id: 'gallery', label: 'Image Gallery', icon: ImageIcon },
    { id: 'certifications', label: 'Certifications', icon: Award, badge: company?.certifications?.length || 0 },
    { id: 'timings', label: 'Office Timings', icon: Clock },
    { id: 'enquiries', label: 'Enquiries', icon: MessageSquare, badge: unreadEnquiryCount },
    { id: 'preview', label: 'Profile Preview', icon: Eye },
    { id: 'settings', label: 'Account Settings', icon: Settings }
  ];

  return (
    <AuthGate
      allowedRoles={[USER_ROLES.CUSTOMER, USER_ROLES.OWNER, USER_ROLES.ADMIN, 'staff']}
      title="Business Owner Dashboard"
    >
      <DashboardLayout
        title={company ? `${company.name}` : 'Business Owner Dashboard'}
        subtitle="Manage your Tamil Nadu company listing, catalog, branches, and customer enquiries."
        roleLabel="Business Owner Portal"
        navItems={navItems}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      >
        {ownedCompanies.length > 1 && (
          <div className="card card-body mb-3" style={{ padding: '0.85rem 1.15rem' }}>
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
              <label htmlFor="owner-company-select" className="text-xs fw-600 text-muted mb-0">
                ACTIVE LISTING ({ownedCompanies.length} OWNED COMPANIES)
              </label>
              <select
                id="owner-company-select"
                className="form-control"
                style={{ maxWidth: 360 }}
                value={company?.id || ''}
                onChange={(e) => {
                  const next = ownedCompanies.find((c) => c.id === e.target.value);
                  if (next) syncSelectedCompany(next);
                }}
              >
                {ownedCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.status})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {loading ? (
          <ListSkeleton count={3} />
        ) : activeTab === 'claims' ? (
          <div className="card card-body">
            <div className="flex-between flex-wrap gap-2 mb-3">
              <div>
                <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Business Ownership Verification ({claimRequests.length})</h2>
                <p className="text-xs text-muted mb-0">
                  Pre-listed imported companies remain separate from Google accounts. Business ownership verification requires admin review or future phone OTP confirmation.
                </p>
              </div>
              <Link to="/register-business" className="btn btn-outline-primary btn-sm">
                Submit New Business
              </Link>
            </div>
            {claimRequests.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title="Ownership Verification Coming Later"
                description="Business ownership verification for existing imported directory listings stays separate from Google account signup and is reviewed by administrators. You can submit a new business listing now if your firm is not listed."
                action={
                  <Link to="/register-business" className="btn btn-primary btn-sm">
                    Register New Business
                  </Link>
                }
              />
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Company</th>
                      <th>Verification</th>
                      <th>Status</th>
                      <th>Notes</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {claimRequests.map((cl) => (
                      <tr key={cl.id}>
                        <td className="fw-600">
                          {cl.companySlug ? (
                            <Link to={`/company/${cl.companySlug}`}>{cl.companyName}</Link>
                          ) : (
                            cl.companyName
                          )}
                          {cl.isDisputed && (
                            <div className="text-xs text-warning fw-600">Disputed Claim (Admin Review)</div>
                          )}
                        </td>
                        <td className="text-xs">{cl.verificationMethod === 'phone_otp_match' ? 'OTP Phone Match' : 'Admin Review'}</td>
                        <td><StatusBadge status={cl.status} /></td>
                        <td className="text-xs text-muted">{cl.adminNotes || cl.evidenceNotes || '—'}</td>
                        <td className="text-xs">{formatDate(cl.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : !company && activeTab !== 'settings' ? (
          <EmptyState
            icon={Building2}
            title="No Business Listing Linked to Your Account"
            description="Submit a new business for admin approval. Existing directory listings remain unchanged until business ownership verification opens later."
            action={
              <div className="d-flex gap-2 justify-content-center flex-wrap">
                <Link to="/search" className="btn btn-outline-primary">
                  Browse Existing Directory
                </Link>
                <Link to="/register-business" className="btn btn-primary">
                  <Plus size={16} /> Register New Business
                </Link>
              </div>
            }
          />
        ) : (
          <>
            {/* OVERVIEW */}
            {activeTab === 'overview' && (
              <>
                <div className="stat-cards-grid">
                  <StatCard label="Total Profile Views" value={company.profileViews} icon={Eye} />
                  <StatCard
                    label="Enquiries"
                    value={enquiries.length}
                    hint={unreadEnquiryCount > 0 ? `${unreadEnquiryCount} new unread` : 'All enquiries reviewed'}
                    icon={MessageSquare}
                    accentColor="var(--color-accent-coral)"
                  />
                  <StatCard
                    label="Contact Clicks"
                    value={clickStats.totalClicks}
                    hint={`Call clicks: ${clickStats.callClicks} | WhatsApp clicks: ${clickStats.whatsappClicks}`}
                    icon={UserCheck}
                    accentColor="var(--color-primary)"
                  />
                  <StatCard label="Total Products" value={company.products.length} icon={Package} />
                  <StatCard label="Profile Completion" value={`${company.completionPercentage}%`} icon={UserCheck} accentColor="var(--color-success)" />
                </div>

                {company.correctionsRequested && (
                  <div className="alert alert-warning d-flex justify-content-between align-items-start flex-wrap gap-2" role="alert">
                    <div className="d-flex gap-2 align-items-start">
                      <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div className="small">
                        <strong>Corrections Requested by Admin:</strong>{' '}
                        {company.correctionNotes || company.rejectionReason}
                      </div>
                    </div>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleResubmitListing}>
                      <RefreshCw size={14} /> Resubmit for Review
                    </button>
                  </div>
                )}

                {company.status === LISTING_STATUSES.PENDING && !company.correctionsRequested && (
                  <div className="alert alert-warning d-flex gap-2 align-items-start" role="status">
                    <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div className="small">
                      <strong>Pending approval:</strong> Your business listing is saved and awaits staff/admin review before appearing in public search results.
                    </div>
                  </div>
                )}

                {company.status === LISTING_STATUSES.APPROVED && (
                  <div className="alert alert-success d-flex justify-content-between align-items-center flex-wrap gap-2" role="status">
                    <div className="d-flex gap-2 align-items-center small">
                      <ShieldCheck size={18} style={{ flexShrink: 0 }} />
                      <span>
                        <strong>Live:</strong> Your business listing is approved and visible to customers in public directory search.
                      </span>
                    </div>
                    <Link to={`/company/${company.slug}`} className="btn btn-outline-primary btn-sm bg-white">
                      <ExternalLink size={14} /> View Live Listing
                    </Link>
                  </div>
                )}

                {company.status === LISTING_STATUSES.REJECTED && (
                  <div className="alert alert-danger d-flex justify-content-between align-items-start flex-wrap gap-2" role="alert">
                    <div className="d-flex gap-2 align-items-start">
                      <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div className="small">
                        <strong>Listing Rejected:</strong>{' '}
                        {company.rejectionReason || 'Please update your company profile details and resubmit for review.'}
                      </div>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={handleResubmitListing}>
                      <RefreshCw size={14} /> Resubmit for Review
                    </button>
                  </div>
                )}

                {company.status === LISTING_STATUSES.SUSPENDED && (
                  <div className="alert alert-danger d-flex gap-2 align-items-start" role="alert">
                    <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div className="small">
                      <strong>Listing Suspended:</strong>{' '}
                      {company.rejectionReason || 'This listing is currently suspended by administrators and hidden from public search.'}
                    </div>
                  </div>
                )}

                <div className="card card-body">
                  <div className="flex-between" style={{ flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                    <div>
                      <div className="text-xs text-muted fw-600">LISTING, CLAIM &amp; PROMOTION STATUS</div>
                      <div className="flex-center flex-wrap gap-2" style={{ marginTop: '0.35rem' }}>
                        <StatusBadge status={company.status} />
                        <span className={`badge ${company.isClaimed ? 'badge-primary' : 'badge-neutral'}`}>
                          {company.isClaimed
                            ? `Claimed${company.claimedAt ? ` (${formatDate(company.claimedAt)})` : ''}`
                            : 'Unclaimed'}
                        </span>
                        {company.isVerified && <VerifiedBadge />}
                        {isPromotedActive && <PaidPlanBadge paymentPlan={company.paymentPlan} />}
                        {isPlanExpired && (
                          <span className="badge badge-neutral">
                            Promotion Expired ({formatDate(company.paidUntil)})
                          </span>
                        )}
                      </div>
                      {isPromotedActive && (
                        <div className="text-xs text-primary fw-600 mt-1">
                          {company.paidUntil
                            ? `Promoted expiry date: ${formatDate(company.paidUntil)}`
                            : 'Promoted placement active (no expiry date set)'}
                        </div>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                      {company.status === LISTING_STATUSES.APPROVED && (
                        <Link to={`/company/${company.slug}`} className="btn btn-outline-primary btn-sm">
                          <ExternalLink size={14} /> View Public Profile
                        </Link>
                      )}
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('products')}>
                        Manage Products
                      </button>
                    </div>
                  </div>

                <div style={{ marginTop: '0.75rem' }}>
                  <div className="flex-between text-xs fw-600" style={{ marginBottom: '0.35rem' }}>
                    <span>Profile Completion Strength</span>
                    <span>{company.completionPercentage}%</span>
                  </div>
                  <div style={{ height: 10, backgroundColor: 'var(--color-bg-muted)', borderRadius: 999, overflow: 'hidden' }}>
                    <div style={{ width: `${company.completionPercentage}%`, height: '100%', backgroundColor: 'var(--color-primary)' }} />
                  </div>
                </div>
              </div>

              <div className="card card-body">
                <div className="flex-between" style={{ marginBottom: '0.75rem' }}>
                  <h2 style={{ fontSize: '1.1rem', margin: 0 }}>Recent Customer Enquiries</h2>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setActiveTab('enquiries')}>
                    View All
                  </button>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Subject</th>
                        <th>Date</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {enquiries.slice(0, 4).map((enq) => (
                        <tr key={enq.id}>
                          <td>
                            <div className="fw-600">{enq.customerName}</div>
                            <div className="text-xs text-muted">{enq.phone}</div>
                          </td>
                          <td>{enq.subject}</td>
                          <td>{formatDate(enq.createdAt)}</td>
                          <td><StatusBadge status={enq.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* MY COMPANY (Contacts & Categories) */}
          {activeTab === 'company' && (
            <>
              <div className="card card-body">
                <div className="flex-between" style={{ marginBottom: '1rem' }}>
                  <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Company Snapshot</h2>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setActiveTab('edit_profile')}>
                    <Edit size={14} /> Edit Details
                  </button>
                </div>
                <p className="text-sm">{company.description}</p>
                <div className="grid-3 text-sm">
                  <div><span className="text-muted">Type:</span> <strong>{company.businessType}</strong></div>
                  <div><span className="text-muted">Established:</span> <strong>{company.yearEstablished}</strong></div>
                  <div><span className="text-muted">Phone:</span> <strong>{company.phone}</strong></div>
                </div>
              </div>

              <div className="card card-body">
                <div className="flex-between" style={{ marginBottom: '1rem' }}>
                  <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Contact Persons ({company.contacts.length})</h2>
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() =>
                      setContactModal({ name: '', designation: '', phone: '', email: '', isPrimary: false })
                    }
                  >
                    <Plus size={14} /> Add Contact Person
                  </button>
                </div>
                <div className="grid-2">
                  {company.contacts.map((cp) => (
                    <div key={cp.id} className="card card-body" style={{ padding: '1rem' }}>
                      <div className="flex-between">
                        <span className="fw-600">{cp.name}</span>
                        {cp.isPrimary && <span className="badge badge-primary">Primary</span>}
                      </div>
                      <div className="text-xs text-muted">{cp.designation}</div>
                      <div className="text-xs" style={{ marginTop: 6 }}>{[cp.phone, cp.email].filter(Boolean).join(' | ')}</div>
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setContactModal({ ...cp })}>
                          Edit
                        </button>
                        {company.contacts.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() =>
                              setConfirmDelete({
                                title: 'Delete Contact Person',
                                message: `Remove ${cp.name} from contact persons?`,
                                onConfirm: async () => {
                                  const updated = await CompanyController.removeContact(company.id, cp.id);
                                  applyCompanyUpdate(updated);
                                }
                              })
                            }
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card card-body">
                <h2 style={{ fontSize: '1.15rem', marginBottom: '0.4rem' }}>Manage Business Categories</h2>
                <p className="text-xs text-muted" style={{ marginBottom: '1rem' }}>
                  Select all Tamil Nadu directory categories applicable to your company.
                </p>
                <div className="grid-3" style={{ gap: '0.6rem' }}>
                  {categories.map((cat) => {
                    const checked = company.categoryIds.includes(cat.id);
                    return (
                      <label
                        key={cat.id}
                        className="filter-checkbox"
                        style={{
                          padding: '0.55rem 0.75rem',
                          borderRadius: 6,
                          border: `1px solid ${checked ? 'var(--color-primary)' : 'var(--color-border)'}`,
                          backgroundColor: checked ? 'var(--color-primary-tint)' : '#FFFFFF'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleCategory(cat.id)}
                        />
                        <span>{cat.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="card card-body">
                <div className="flex-between flex-wrap gap-2" style={{ marginBottom: '0.5rem' }}>
                  <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Listing Plan &amp; Search Keywords</h2>
                  {company.isPaid ? (
                    <PaidPlanBadge paymentPlan={company.paymentPlan} />
                  ) : (
                    <span className="badge badge-neutral">Free Standard Plan</span>
                  )}
                </div>
                <p className="text-xs text-muted mb-2">
                  Primary (max 3), Secondary (max 5), and Third (max 10) keywords power KovaiGrowth AI Search matching for your profile.
                </p>
                <KeywordTierEditor
                  keywords={company.keywords}
                  onChange={async (nextKeywords) => {
                    try {
                      const updated = await CompanyController.updateCompany(company.id, {
                        keywords: nextKeywords
                      });
                      applyCompanyUpdate(updated);
                      showToast({ type: 'success', message: '3-tier search keywords saved.' });
                    } catch (err) {
                      showToast({ type: 'error', message: err?.message || 'Could not update keywords.' });
                    }
                  }}
                  onSuggestKeywords={async () => {
                    const draft = AIController.suggestListingDetails({
                      companyName: company.name,
                      businessType: company.businessType,
                      area: company.primaryBranch?.area || company.primaryBranch?.city || 'Coimbatore',
                      selectedCategoryNames: company.categories.map((c) => c.name),
                      productNames: company.products.map((p) => p.name),
                      allCategories: categories
                    });
                    const updated = await CompanyController.updateCompany(company.id, {
                      keywords: draft.keywords
                    });
                    setCompany(updated);
                    showToast({
                      type: 'success',
                      title: 'AI Keywords Applied',
                      message: 'Updated Primary, Secondary, and Third keywords.'
                    });
                  }}
                />
              </div>
            </>
          )}

          {/* EDIT COMPANY PROFILE */}
          {activeTab === 'edit_profile' && (
            <div className="card card-body">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Edit Company Profile</h2>
              <form onSubmit={handleSaveCompanyProfile}>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Company Name</label>
                    <input
                      type="text"
                      className="form-control"
                      value={profileForm.name || ''}
                      onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Business Type</label>
                    <select
                      className="form-control"
                      value={profileForm.businessType || 'Manufacturer'}
                      onChange={(e) => setProfileForm((p) => ({ ...p, businessType: e.target.value }))}
                    >
                      {BUSINESS_TYPES.map((bt) => <option key={bt} value={bt}>{bt}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Short Company Profile</label>
                  <input
                    type="text"
                    className="form-control"
                    value={profileForm.shortProfile || ''}
                    onChange={(e) => setProfileForm((p) => ({ ...p, shortProfile: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Detailed Description</label>
                  <textarea
                    rows={4}
                    className="form-control"
                    value={profileForm.description || ''}
                    onChange={(e) => setProfileForm((p) => ({ ...p, description: e.target.value }))}
                  />
                </div>
                <div className="grid-3">
                  <div className="form-group">
                    <label className="form-label">Year Established</label>
                    <input
                      type="number"
                      className="form-control"
                      value={profileForm.yearEstablished || ''}
                      onChange={(e) => setProfileForm((p) => ({ ...p, yearEstablished: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Team Size</label>
                    <input
                      type="text"
                      className="form-control"
                      value={profileForm.employeeCount || ''}
                      onChange={(e) => setProfileForm((p) => ({ ...p, employeeCount: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Website</label>
                    <input
                      type="url"
                      className="form-control"
                      value={profileForm.website || ''}
                      onChange={(e) => setProfileForm((p) => ({ ...p, website: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="grid-3">
                  <div className="form-group">
                    <label className="form-label">Company Email</label>
                    <input
                      type="email"
                      className="form-control"
                      value={profileForm.email || ''}
                      onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Company Phone</label>
                    <input
                      type="tel"
                      className="form-control"
                      value={profileForm.phone || ''}
                      onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">WhatsApp</label>
                    <input
                      type="tel"
                      className="form-control"
                      value={profileForm.whatsapp || ''}
                      onChange={(e) => setProfileForm((p) => ({ ...p, whatsapp: e.target.value }))}
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary">Save Company Changes (Demo)</button>
              </form>
            </div>
          )}

          {/* BRANCHES */}
          {activeTab === 'branches' && (
            <div className="card card-body">
              <div className="flex-between" style={{ marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Addresses &amp; Branches ({company.branches.length})</h2>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    setBranchModal({
                      branchLabel: '',
                      isPrimary: false,
                      addressLine: '',
                      area: '',
                      city: 'Chennai',
                      district: 'Chennai',
                      state: 'Tamil Nadu',
                      pincode: ''
                    })
                  }
                >
                  <Plus size={15} /> Add Branch
                </button>
              </div>
              <div className="grid-2">
                {company.branches.map((br) => (
                  <div key={br.id} className="card card-body" style={{ padding: '1rem' }}>
                    <div className="flex-between">
                      <span className="fw-600">{br.branchLabel}</span>
                      {br.isPrimary && <span className="badge badge-primary">Primary</span>}
                    </div>
                    <p className="text-sm" style={{ margin: '0.4rem 0' }}>
                      {br.addressLine}, {br.area}<br />
                      {br.city}, {br.district} — {br.pincode}
                    </p>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setBranchModal({ ...br })}>
                        Edit
                      </button>
                      {company.branches.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() =>
                            setConfirmDelete({
                              title: 'Remove Branch',
                              message: `Delete branch "${br.branchLabel}"?`,
                              onConfirm: async () => {
                                const updated = await CompanyController.removeBranch(company.id, br.id);
                                applyCompanyUpdate(updated);
                              }
                            })
                          }
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PRODUCTS & SERVICES */}
          {activeTab === 'products' && (
            <div className="card card-body">
              <div className="flex-between" style={{ marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Products &amp; Services ({company.products.length})</h2>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    setProductModal({ type: 'Product', name: '', description: '', priceRange: '', moq: '', imageUrl: '' })
                  }
                >
                  <Plus size={15} /> Add Product / Service
                </button>
              </div>
              <div className="grid-2">
                {company.products
                  .slice(
                    (Math.min(productsPage, Math.max(1, Math.ceil(company.products.length / OWNER_LIST_PAGE_SIZE))) - 1) * OWNER_LIST_PAGE_SIZE,
                    Math.min(productsPage, Math.max(1, Math.ceil(company.products.length / OWNER_LIST_PAGE_SIZE))) * OWNER_LIST_PAGE_SIZE
                  )
                  .map((prod) => (
                    <div key={prod.id} className="card card-body" style={{ display: 'flex', gap: '1rem', padding: '1rem' }}>
                      <img
                        src={prod.imageUrl}
                        alt={prod.name}
                        style={{ width: 76, height: 76, borderRadius: 6, objectFit: 'cover', flexShrink: 0, border: '1px solid var(--color-border)' }}
                      />
                      <div style={{ flex: 1 }}>
                        <div className="flex-between">
                          <span className="fw-600 text-sm">{prod.name}</span>
                          <span className="badge badge-neutral">{prod.type}</span>
                        </div>
                        <div className="text-xs text-primary fw-600" style={{ margin: '0.2rem 0' }}>{prod.priceRange || 'Price on Request'}</div>
                        <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setProductPreview(prod)}>
                            Preview
                          </button>
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setProductModal({ ...prod })}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() =>
                              setConfirmDelete({
                                title: 'Delete Product',
                                message: `Remove "${prod.name}" from catalog?`,
                                onConfirm: async () => {
                                  const updated = await CompanyController.removeProduct(company.id, prod.id);
                                  applyCompanyUpdate(updated);
                                }
                              })
                            }
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
              <Pagination
                page={Math.min(productsPage, Math.max(1, Math.ceil(company.products.length / OWNER_LIST_PAGE_SIZE)))}
                totalPages={Math.max(1, Math.ceil(company.products.length / OWNER_LIST_PAGE_SIZE))}
                totalCount={company.products.length}
                pageSize={OWNER_LIST_PAGE_SIZE}
                itemLabel="items"
                onPageChange={setProductsPage}
                compact
              />
            </div>
          )}

          {/* IMAGE GALLERY */}
          {activeTab === 'gallery' && (
            <div className="card card-body">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Image Gallery Management</h2>
              <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
                <div className="card card-body">
                  <div className="fw-600 text-sm" style={{ marginBottom: '0.5rem' }}>Company Logo</div>
                  <div className="flex-center">
                    <img src={company.logoUrl} alt="Logo" style={{ width: 64, height: 64, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--color-border)' }} />
                    <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                      <Upload size={14} /> Replace Logo
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                        hidden
                        onChange={(e) =>
                          handleFileUpload(e.target.files?.[0], async (url) => {
                            const updated = await CompanyController.updateCompany(company.id, { logoUrl: url });
                            applyCompanyUpdate(updated);
                            showToast({ type: 'success', message: 'Logo updated.' });
                          })
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="card card-body">
                  <div className="fw-600 text-sm" style={{ marginBottom: '0.5rem' }}>Cover Banner</div>
                  <div className="flex-center">
                    <img src={company.coverUrl} alt="Cover" style={{ width: 110, height: 64, borderRadius: 6, objectFit: 'cover', border: '1px solid var(--color-border)' }} />
                    <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                      <Upload size={14} /> Replace Cover
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                        hidden
                        onChange={(e) =>
                          handleFileUpload(e.target.files?.[0], async (url) => {
                            const updated = await CompanyController.updateCompany(company.id, { coverUrl: url });
                            applyCompanyUpdate(updated);
                            showToast({ type: 'success', message: 'Cover banner updated.' });
                          })
                        }
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex-between" style={{ marginBottom: '0.75rem' }}>
                <h3 style={{ fontSize: '1rem', margin: 0 }}>Gallery Photos ({company.galleryImages.length})</h3>
                <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
                  <Plus size={14} /> Add Gallery Image
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                    hidden
                    onChange={(e) =>
                      handleFileUpload(e.target.files?.[0], async (url) => {
                        const updated = await CompanyController.updateCompany(company.id, {
                          galleryImages: [...company.galleryImages, url]
                        });
                        applyCompanyUpdate(updated);
                        showToast({ type: 'success', message: 'Image added to gallery.' });
                      })
                    }
                  />
                </label>
              </div>
              <div className="gallery-grid">
                {company.galleryImages.map((img, idx) => (
                  <div key={idx} className="card" style={{ overflow: 'hidden' }}>
                    <img
                      src={img}
                      alt={`Gallery ${idx + 1}`}
                      style={{ width: '100%', height: 120, objectFit: 'cover', cursor: 'pointer' }}
                      onClick={() => setLightbox({ url: img, caption: `Gallery Image ${idx + 1}` })}
                    />
                    <div style={{ padding: '0.45rem', textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--color-danger)' }}
                        onClick={async () => {
                          try {
                            const updated = await CompanyController.updateCompany(company.id, {
                              galleryImages: company.galleryImages.filter((_, i) => i !== idx)
                            });
                            applyCompanyUpdate(updated);
                            showToast({ type: 'success', message: 'Gallery photo removed.' });
                          } catch (err) {
                            showToast({ type: 'error', message: err?.message || 'Failed to remove gallery photo.' });
                          }
                        }}
                      >
                        <Trash2 size={14} /> Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CERTIFICATIONS */}
          {activeTab === 'certifications' && (
            <div className="card card-body">
              <div className="flex-between" style={{ marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Certifications ({company.certifications.length})</h2>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    setCertModal({ name: '', certificateNumber: '', issuingAuthority: '', issueDate: '', expiryDate: '', imageUrl: '' })
                  }
                >
                  <Plus size={15} /> Add Certification
                </button>
              </div>
              <div className="grid-2">
                {company.certifications.map((cert) => (
                  <div key={cert.id} className="card card-body" style={{ padding: '1rem' }}>
                    <div className="fw-600">{cert.name}</div>
                    <div className="text-xs text-muted">{cert.issuingAuthority}, #{cert.certificateNumber}</div>
                    <div className="text-xs text-muted" style={{ margin: '0.35rem 0 0.75rem' }}>
                      Valid: {formatDate(cert.issueDate)} – {formatDate(cert.expiryDate)}
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {cert.imageUrl && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setLightbox({ url: cert.imageUrl, caption: cert.name })}
                        >
                          View Image
                        </button>
                      )}
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setCertModal({ ...cert })}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--color-danger)' }}
                        onClick={() =>
                          setConfirmDelete({
                            title: 'Delete Certificate',
                            message: `Remove ${cert.name}?`,
                            onConfirm: async () => {
                              const updated = await CompanyController.removeCertification(company.id, cert.id);
                              applyCompanyUpdate(updated);
                            }
                          })
                        }
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* OFFICE TIMINGS */}
          {activeTab === 'timings' && (
            <div className="card card-body">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Office Timings (Monday – Sunday)</h2>
              <form onSubmit={handleSaveTimings}>
                <div className="table-wrap" style={{ marginBottom: '1rem' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Day</th>
                        <th>Opening</th>
                        <th>Closing</th>
                        <th>Closed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {timingsDraft.map((slot, idx) => (
                        <tr key={slot.day}>
                          <td className="fw-600">{slot.day}</td>
                          <td>
                            <input
                              type="time"
                              className="form-control"
                              disabled={slot.isClosed}
                              value={slot.openTime}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTimingsDraft((prev) => prev.map((t, i) => (i === idx ? { ...t, openTime: val } : t)));
                              }}
                            />
                          </td>
                          <td>
                            <input
                              type="time"
                              className="form-control"
                              disabled={slot.isClosed}
                              value={slot.closeTime}
                              onChange={(e) => {
                                const val = e.target.value;
                                setTimingsDraft((prev) => prev.map((t, i) => (i === idx ? { ...t, closeTime: val } : t)));
                              }}
                            />
                          </td>
                          <td>
                            <label className="filter-checkbox">
                              <input
                                type="checkbox"
                                checked={slot.isClosed}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setTimingsDraft((prev) => prev.map((t, i) => (i === idx ? { ...t, isClosed: checked } : t)));
                                }}
                              />
                              <span>Closed</span>
                            </label>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <button type="submit" className="btn btn-primary">Save Office Timings</button>
              </form>
            </div>
          )}

          {/* ENQUIRIES */}
          {activeTab === 'enquiries' && (
            <div className="card card-body">
              <div className="flex-between flex-wrap gap-2" style={{ marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                  Customer Enquiries ({enquiries.length})
                </h2>
                <span className={`badge ${unreadEnquiryCount > 0 ? 'badge-primary' : 'badge-neutral'}`}>
                  {unreadEnquiryCount} Unread (New first)
                </span>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Contact</th>
                      <th>Message Preview</th>
                      <th>AI Lead Intent</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enquiries
                      .slice(
                        (Math.min(enquiriesPage, Math.max(1, Math.ceil(enquiries.length / OWNER_LIST_PAGE_SIZE))) - 1) * OWNER_LIST_PAGE_SIZE,
                        Math.min(enquiriesPage, Math.max(1, Math.ceil(enquiries.length / OWNER_LIST_PAGE_SIZE))) * OWNER_LIST_PAGE_SIZE
                      )
                      .map((enq) => (
                        <tr key={enq.id}>
                          <td className="fw-600">{enq.customerName}</td>
                          <td>
                            <div className="text-xs">{enq.phone}</div>
                            <div className="text-xs text-muted">{enq.email}</div>
                          </td>
                          <td style={{ maxWidth: 240 }}>
                            <div className="fw-600 text-xs">{enq.subject}</div>
                            <div className="text-xs text-muted">{enq.message.slice(0, 70)}...</div>
                          </td>
                          <td>
                            <AILeadBadge
                              priority={enq.aiPriority || 'Standard'}
                              score={enq.aiLeadScore ?? 50}
                            />
                            <div className="d-flex flex-wrap gap-1 mt-1">
                              {(enq.aiTags || []).slice(0, 2).map((tag) => (
                                <span
                                  key={tag}
                                  className="text-xs"
                                  style={{
                                    backgroundColor: '#F2F2F2',
                                    padding: '0.08rem 0.4rem',
                                    borderRadius: 4,
                                    color: 'var(--color-text-secondary)'
                                  }}
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td>{formatDate(enq.createdAt)}</td>
                          <td><StatusBadge status={enq.status} /></td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => setEnquiryDetail(enq)}>
                                Details
                              </button>
                              <select
                                className="form-control"
                                style={{ width: 'auto', padding: '0.25rem 0.45rem', fontSize: '0.78rem' }}
                                value={enq.status}
                                onChange={(e) => handleEnquiryStatus(enq.id, e.target.value)}
                                aria-label="Update enquiry status"
                              >
                                <option value={ENQUIRY_STATUSES.NEW}>New</option>
                                <option value={ENQUIRY_STATUSES.CONTACTED}>Contacted</option>
                                <option value={ENQUIRY_STATUSES.IN_PROGRESS}>In Progress</option>
                                <option value={ENQUIRY_STATUSES.CLOSED}>Closed</option>
                              </select>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={Math.min(enquiriesPage, Math.max(1, Math.ceil(enquiries.length / OWNER_LIST_PAGE_SIZE)))}
                totalPages={Math.max(1, Math.ceil(enquiries.length / OWNER_LIST_PAGE_SIZE))}
                totalCount={enquiries.length}
                pageSize={OWNER_LIST_PAGE_SIZE}
                itemLabel="enquiries"
                onPageChange={setEnquiriesPage}
                compact
              />
            </div>
          )}

          {/* PROFILE PREVIEW */}
          {activeTab === 'preview' && (
            <div className="card card-body">
              <div className="flex-between" style={{ marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                  <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Live Directory Profile Preview</h2>
                  <p className="text-xs text-muted mb-0">Reflects your latest session edits immediately.</p>
                </div>
                <Link to={`/company/${company.slug}`} className="btn btn-primary btn-sm">
                  <ExternalLink size={14} /> Open Full Public Profile
                </Link>
              </div>

              <div className="card card-body" style={{ backgroundColor: 'var(--color-bg-light)' }}>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1rem' }}>
                  <img src={company.logoUrl} alt={company.name} style={{ width: 64, height: 64, borderRadius: 8 }} />
                  <div>
                    <h3 style={{ margin: 0 }}>{company.name}</h3>
                    <div className="text-sm text-muted">
                      {company.primaryBranch.city}, {company.primaryBranch.district} | {company.businessType}
                    </div>
                  </div>
                </div>
                <p className="text-sm">{company.shortProfile}</p>
                <div className="text-xs text-muted">
                  Products: {company.products.length} | Branches: {company.branches.length} | Certifications: {company.certifications.length}
                </div>
              </div>
            </div>
          )}

          {/* ACCOUNT SETTINGS */}
          {activeTab === 'settings' && (
            <div className="card card-body">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Business Owner Account Settings</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await updateProfile(ownerSettings);
                    showToast({ type: 'success', message: 'Account settings updated.' });
                  } catch (err) {
                    showToast({ type: 'error', message: err?.message || 'Failed to update account settings.' });
                  }
                }}
                style={{ maxWidth: 460 }}
              >
                <div className="form-group">
                  <label className="form-label">Google Account Email</label>
                  <input
                    type="email"
                    className="form-control"
                    value={user?.email || ''}
                    readOnly
                    disabled
                  />
                  <div className="text-xs text-muted mt-1">
                    Verified by Google Sign-In.
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Owner Name</label>
                  <input
                    type="text"
                    className="form-control"
                    value={ownerSettings.fullName}
                    onChange={(e) => setOwnerSettings((p) => ({ ...p, fullName: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Contact Mobile Number (Optional)</label>
                  <input
                    type="tel"
                    className="form-control"
                    value={ownerSettings.mobile}
                    onChange={(e) => setOwnerSettings((p) => ({ ...p, mobile: e.target.value }))}
                    placeholder="10-digit Indian mobile (e.g. 9842211002)"
                  />
                  <div className="text-xs text-muted mt-1">
                    Optional +91 callback number for your owner profile.
                  </div>
                </div>
                <button type="submit" className="btn btn-primary">
                  {isLiveBackend ? 'Save Settings' : 'Save Settings (Demo)'}
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {/* Branch Modal */}
      <Modal
        isOpen={Boolean(branchModal)}
        onClose={() => setBranchModal(null)}
        title={branchModal?.id ? 'Edit Branch Address' : 'Add Branch Address'}
      >
        {branchModal && (
          <form onSubmit={handleSaveBranch}>
            <div className="form-group">
              <label className="form-label">Branch Label</label>
              <input
                type="text"
                className="form-control"
                required
                value={branchModal.branchLabel}
                onChange={(e) => setBranchModal((b) => ({ ...b, branchLabel: e.target.value }))}
                placeholder="e.g. Chennai Regional Office"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Address Line</label>
              <input
                type="text"
                className="form-control"
                required
                value={branchModal.addressLine}
                onChange={(e) => setBranchModal((b) => ({ ...b, addressLine: e.target.value }))}
              />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Area</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={branchModal.area}
                  onChange={(e) => setBranchModal((b) => ({ ...b, area: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">City</label>
                <select
                  className="form-control"
                  value={branchModal.city}
                  onChange={(e) => {
                    const cityName = e.target.value;
                    const found = TN_CITIES.find((c) => c.name === cityName);
                    setBranchModal((b) => ({
                      ...b,
                      city: cityName,
                      district: found ? found.district : b.district
                    }));
                  }}
                >
                  {TN_CITIES.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">District</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={branchModal.district}
                  onChange={(e) => setBranchModal((b) => ({ ...b, district: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Pincode</label>
                <input
                  type="text"
                  maxLength={6}
                  className="form-control"
                  required
                  value={branchModal.pincode}
                  onChange={(e) => setBranchModal((b) => ({ ...b, pincode: e.target.value }))}
                />
              </div>
            </div>
            <label className="filter-checkbox" style={{ marginBottom: '1rem' }}>
              <input
                type="checkbox"
                checked={Boolean(branchModal.isPrimary)}
                onChange={(e) => setBranchModal((b) => ({ ...b, isPrimary: e.target.checked }))}
              />
              <span>Set as Primary Head Office</span>
            </label>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Save Branch</button>
          </form>
        )}
      </Modal>

      {/* Contact Modal */}
      <Modal
        isOpen={Boolean(contactModal)}
        onClose={() => setContactModal(null)}
        title={contactModal?.id ? 'Edit Contact Person' : 'Add Contact Person'}
      >
        {contactModal && (
          <form onSubmit={handleSaveContact}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                type="text"
                className="form-control"
                required
                value={contactModal.name}
                onChange={(e) => setContactModal((c) => ({ ...c, name: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Designation</label>
              <input
                type="text"
                className="form-control"
                required
                value={contactModal.designation}
                onChange={(e) => setContactModal((c) => ({ ...c, designation: e.target.value }))}
              />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input
                  type="tel"
                  className="form-control"
                  required
                  value={contactModal.phone}
                  onChange={(e) => setContactModal((c) => ({ ...c, phone: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-control"
                  required
                  value={contactModal.email}
                  onChange={(e) => setContactModal((c) => ({ ...c, email: e.target.value }))}
                />
              </div>
            </div>
            <label className="filter-checkbox" style={{ marginBottom: '1rem' }}>
              <input
                type="checkbox"
                checked={Boolean(contactModal.isPrimary)}
                onChange={(e) => setContactModal((c) => ({ ...c, isPrimary: e.target.checked }))}
              />
              <span>Set as Primary Contact</span>
            </label>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Save Contact</button>
          </form>
        )}
      </Modal>

      {/* Product Modal */}
      <Modal
        isOpen={Boolean(productModal)}
        onClose={() => setProductModal(null)}
        title={productModal?.id ? 'Edit Product / Service' : 'Add Product / Service'}
      >
        {productModal && (
          <form onSubmit={handleSaveProduct}>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Item Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={productModal.name}
                  onChange={(e) => setProductModal((p) => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Type</label>
                <select
                  className="form-control"
                  value={productModal.type}
                  onChange={(e) => setProductModal((p) => ({ ...p, type: e.target.value }))}
                >
                  <option value="Product">Product</option>
                  <option value="Service">Service</option>
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Price / Range</label>
                <input
                  type="text"
                  className="form-control"
                  value={productModal.priceRange}
                  onChange={(e) => setProductModal((p) => ({ ...p, priceRange: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">MOQ</label>
                <input
                  type="text"
                  className="form-control"
                  value={productModal.moq}
                  onChange={(e) => setProductModal((p) => ({ ...p, moq: e.target.value }))}
                />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea
                rows={3}
                className="form-control"
                required
                value={productModal.description}
                onChange={(e) => setProductModal((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Upload Image
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                  hidden
                  onChange={(e) =>
                    handleFileUpload(e.target.files?.[0], (url) => setProductModal((p) => ({ ...p, imageUrl: url })))
                  }
                />
              </label>
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Save Item</button>
          </form>
        )}
      </Modal>

      {/* Product Preview Modal */}
      <Modal
        isOpen={Boolean(productPreview)}
        onClose={() => setProductPreview(null)}
        title={productPreview?.name || 'Product Preview'}
      >
        {productPreview && (
          <div>
            <img src={productPreview.imageUrl} alt={productPreview.name} style={{ width: '100%', maxHeight: 240, objectFit: 'cover', borderRadius: 8, marginBottom: '1rem' }} />
            <div className="flex-between" style={{ marginBottom: '0.5rem' }}>
              <span className="badge badge-neutral">{productPreview.type}</span>
              <span className="fw-600 text-primary">{productPreview.priceRange || 'Price on Request'}</span>
            </div>
            <p className="text-sm">{productPreview.description}</p>
            {productPreview.moq && <div className="text-xs text-muted">Minimum Order Quantity: {productPreview.moq}</div>}
          </div>
        )}
      </Modal>

      {/* Certification Modal */}
      <Modal
        isOpen={Boolean(certModal)}
        onClose={() => setCertModal(null)}
        title={certModal?.id ? 'Edit Certification' : 'Add Certification'}
      >
        {certModal && (
          <form onSubmit={handleSaveCert}>
            <div className="form-group">
              <label className="form-label">Certification Name</label>
              <input
                type="text"
                className="form-control"
                required
                value={certModal.name}
                onChange={(e) => setCertModal((c) => ({ ...c, name: e.target.value }))}
              />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Certificate Number</label>
                <input
                  type="text"
                  className="form-control"
                  value={certModal.certificateNumber}
                  onChange={(e) => setCertModal((c) => ({ ...c, certificateNumber: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Issuing Authority</label>
                <input
                  type="text"
                  className="form-control"
                  value={certModal.issuingAuthority}
                  onChange={(e) => setCertModal((c) => ({ ...c, issuingAuthority: e.target.value }))}
                />
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Issue Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={certModal.issueDate}
                  onChange={(e) => setCertModal((c) => ({ ...c, issueDate: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Expiry Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={certModal.expiryDate}
                  onChange={(e) => setCertModal((c) => ({ ...c, expiryDate: e.target.value }))}
                />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Save Certification</button>
          </form>
        )}
      </Modal>

      {/* Enquiry Details Modal */}
      <Modal
        isOpen={Boolean(enquiryDetail)}
        onClose={() => setEnquiryDetail(null)}
        title="Enquiry Details"
      >
        {enquiryDetail && (
          <div>
            <div className="flex-between" style={{ marginBottom: '0.75rem' }}>
              <div>
                <div className="fw-600">{enquiryDetail.customerName}</div>
                <div className="text-xs text-muted">{[enquiryDetail.phone, enquiryDetail.email].filter(Boolean).join(' | ')}</div>
              </div>
              <StatusBadge status={enquiryDetail.status} />
            </div>
            <div className="card card-body" style={{ backgroundColor: 'var(--color-bg-light)', marginBottom: '1rem' }}>
              <div className="fw-600 text-sm" style={{ marginBottom: '0.35rem' }}>{enquiryDetail.subject}</div>
              <p className="text-sm mb-0">{enquiryDetail.message}</p>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => handleEnquiryStatus(enquiryDetail.id, ENQUIRY_STATUSES.CONTACTED)}>
                Mark Contacted
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => handleEnquiryStatus(enquiryDetail.id, ENQUIRY_STATUSES.IN_PROGRESS)}>
                Mark In Progress
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleEnquiryStatus(enquiryDetail.id, ENQUIRY_STATUSES.CLOSED)}>
                Mark Closed
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title={confirmDelete?.title}
        message={confirmDelete?.message}
        confirmLabel="Delete"
        confirmVariant="btn-danger"
        onConfirm={async () => {
          try {
            await confirmDelete?.onConfirm();
            setConfirmDelete(null);
          } catch (err) {
            showToast({ type: 'error', message: err?.message || 'Delete operation failed.' });
          }
        }}
      />

      <ImageLightboxModal
        isOpen={Boolean(lightbox)}
        onClose={() => setLightbox(null)}
        imageUrl={lightbox?.url}
        caption={lightbox?.caption}
      />
      </DashboardLayout>
    </AuthGate>
  );
}
