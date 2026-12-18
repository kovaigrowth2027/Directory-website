import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  FolderTree,
  Info,
  LayoutDashboard,
  MessageSquare,
  Package,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  Users,
  XCircle
} from 'lucide-react';
import { AIController } from '../../../controllers/AIController';
import { CategoryController } from '../../../controllers/CategoryController';
import { CompanyController } from '../../../controllers/CompanyController';
import { EnquiryController } from '../../../controllers/EnquiryController';
import { UserController } from '../../../controllers/UserController';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import {
  BUSINESS_TYPES,
  LISTING_STATUSES,
  PAYMENT_PLANS,
  USER_ROLES
} from '../../../utils/constants';
import { formatDate } from '../../../utils/formatHelper';
import {
  FeaturedBadge,
  PaidPlanBadge,
  StatusBadge,
  TrustedBadge,
  VerifiedBadge
} from '../../components/common/Badge';
import { ListSkeleton } from '../../components/common/LoadingSkeleton';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { StatCard } from '../../components/dashboard/StatCard';
import { ConfirmModal } from '../../components/modals/ConfirmModal';
import { ImageLightboxModal } from '../../components/modals/ImageLightboxModal';
import { Modal } from '../../components/modals/Modal';

export function AdminDashboardPage() {
  useSEO('Admin Dashboard — KovaiGrowth', 'Directory moderation, category management, featured listings, and paid keyword ranking preparation.');
  const { user, switchRole } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('overview');
  const [companies, setCompanies] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [users, setUsers] = useState([]);
  const [placements, setPlacements] = useState([]);
  const [loading, setLoading] = useState(true);

  const [bizSearch, setBizSearch] = useState('');
  const [bizStatusFilter, setBizStatusFilter] = useState('all');

  const [reviewCompany, setReviewCompany] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [editCompanyModal, setEditCompanyModal] = useState(null);
  const [catModal, setCatModal] = useState(null);
  const [placementModal, setPlacementModal] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    if (!user || user.role !== USER_ROLES.ADMIN) {
      switchRole(USER_ROLES.ADMIN);
    }
  }, [user, switchRole]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [comps, cats, prods, enqs, usrList, kws] = await Promise.all([
        CompanyController.loadAdminCompanies(),
        CategoryController.loadCategories(),
        CompanyController.loadAllProducts(),
        EnquiryController.loadAll(),
        UserController.loadAllUsers(),
        CompanyController.loadKeywordPlacements()
      ]);
      setCompanies(comps);
      setCategories(cats);
      setProducts(prods);
      setEnquiries(enqs);
      setUsers(usrList);
      setPlacements(kws);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const pendingList = companies.filter((c) => c.status === LISTING_STATUSES.PENDING);
  const approvedList = companies.filter((c) => c.status === LISTING_STATUSES.APPROVED);
  const rejectedList = companies.filter((c) => c.status === LISTING_STATUSES.REJECTED);
  const customers = users.filter((u) => u.role === USER_ROLES.CUSTOMER);
  const owners = users.filter((u) => u.role === USER_ROLES.OWNER);

  const handleApprove = async (comp) => {
    await CompanyController.approveCompany(comp.id, true);
    await loadAll();
    showToast({ type: 'success', title: 'Business Approved', message: `${comp.name} is now approved and verified in session.` });
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectReason.trim()) {
      showToast({ type: 'error', message: 'Please provide a rejection reason.' });
      return;
    }
    await CompanyController.rejectCompany(rejectTarget.id, rejectReason);
    setRejectTarget(null);
    setRejectReason('');
    await loadAll();
    showToast({ type: 'info', message: `${rejectTarget.name} marked as rejected.` });
  };

  const handleSuspend = async (comp) => {
    await CompanyController.suspendCompany(comp.id, 'Suspended during directory quality review.');
    await loadAll();
    showToast({ type: 'info', message: `${comp.name} suspended.` });
  };

  const handleSaveCompanyEdit = async (e) => {
    e.preventDefault();
    await CompanyController.updateCompany(editCompanyModal.id, {
      name: editCompanyModal.name,
      businessType: editCompanyModal.businessType,
      shortProfile: editCompanyModal.shortProfile,
      status: editCompanyModal.status
    });
    setEditCompanyModal(null);
    await loadAll();
    showToast({ type: 'success', message: 'Company record updated.' });
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!catModal.name?.trim()) return;
    await CategoryController.saveCategory(catModal);
    setCatModal(null);
    await loadAll();
    showToast({ type: 'success', message: 'Category saved in session.' });
  };

  const handleSavePlacement = async (e) => {
    e.preventDefault();
    if (!placementModal.companyId || !placementModal.keyword?.trim()) {
      showToast({ type: 'error', message: 'Company and keyword are required.' });
      return;
    }
    await CompanyController.saveKeywordPlacement(placementModal);
    setPlacementModal(null);
    await loadAll();
    showToast({
      type: 'success',
      title: 'Placement Draft Saved',
      message: 'Frontend keyword ranking preview updated (no live paid placement or billing activated).'
    });
  };

  const navItems = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'businesses', label: 'Businesses', icon: Building2, badge: companies.length },
    { id: 'pending', label: 'Pending Approvals', icon: Clock, badge: pendingList.length },
    { id: 'approved', label: 'Approved Businesses', icon: CheckCircle2, badge: approvedList.length },
    { id: 'rejected', label: 'Rejected Businesses', icon: XCircle, badge: rejectedList.length },
    { id: 'categories', label: 'Categories', icon: FolderTree, badge: categories.length },
    { id: 'products', label: 'Products & Services', icon: Package, badge: products.length },
    { id: 'enquiries', label: 'Enquiries', icon: MessageSquare, badge: enquiries.length },
    { id: 'customers', label: 'Customers', icon: Users, badge: customers.length },
    { id: 'owners', label: 'Business Owners', icon: Briefcase, badge: owners.length },
    { id: 'certifications', label: 'Certifications', icon: Award },
    { id: 'featured', label: 'Featured Listings', icon: Star },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const renderBusinessTable = (list, allowFilter = false) => {
    const filtered = list.filter((c) => {
      const q = bizSearch.trim().toLowerCase();
      const matchesQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.primaryBranch.city.toLowerCase().includes(q);
      const matchesStatus =
        !allowFilter || bizStatusFilter === 'all' || c.status === bizStatusFilter;
      return matchesQ && matchesStatus;
    });

    return (
      <div className="card card-body">
        {allowFilter && (
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
              <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: '2rem' }}
                placeholder="Search by company name or city..."
                value={bizSearch}
                onChange={(e) => setBizSearch(e.target.value)}
              />
            </div>
            <select
              className="form-control"
              style={{ width: 'auto' }}
              value={bizStatusFilter}
              onChange={(e) => setBizStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value={LISTING_STATUSES.APPROVED}>Approved</option>
              <option value={LISTING_STATUSES.PENDING}>Pending</option>
              <option value={LISTING_STATUSES.REJECTED}>Rejected</option>
              <option value={LISTING_STATUSES.SUSPENDED}>Suspended</option>
            </select>
          </div>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Area / City</th>
                <th>Status</th>
                <th>Created &amp; Verification</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((comp) => {
                const trust = AIController.analyzeTrust(comp, companies);
                return (
                <tr key={comp.id}>
                  <td>
                    <div className="fw-600">{comp.name}</div>
                    <div className="text-xs text-muted">
                      {comp.businessType} • Certs: {comp.certifications.length} •{' '}
                      <span
                        style={{
                          fontWeight: 600,
                          color: trust.score >= 80 ? 'var(--color-green)' : 'var(--color-warning)'
                        }}
                      >
                        AI Trust: {trust.score}/100
                      </span>
                    </div>
                    {trust.hasDuplicateWarning && (
                      <div className="text-xs fw-600" style={{ color: 'var(--color-danger)' }}>
                        ⚠ Duplicate phone/name detected
                      </div>
                    )}
                    {comp.rejectionReason && (
                      <div className="text-xs" style={{ color: 'var(--color-danger)' }}>
                        Reason: {comp.rejectionReason}
                      </div>
                    )}
                  </td>
                  <td>{comp.primaryBranch.city || '—'}</td>
                  <td>
                    <StatusBadge status={comp.status} />
                    <div className="mt-1">
                      <select
                        className="form-control"
                        aria-label={`Payment tier for ${comp.name}`}
                        style={{ width: 'auto', padding: '0.18rem 0.4rem', fontSize: '0.75rem' }}
                        value={comp.paymentPlan || 'free'}
                        onChange={async (e) => {
                          await CompanyController.setPaymentPlan(comp.id, e.target.value);
                          await loadAll();
                          showToast({
                            type: 'success',
                            message: `${comp.name} placement set to ${PAYMENT_PLANS[e.target.value]?.label || 'Free'}.`
                          });
                        }}
                      >
                        {Object.entries(PAYMENT_PLANS).map(([k, cfg]) => (
                          <option key={k} value={k}>
                            Plan: {cfg.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: 4 }}>
                      {comp.isPaid && <PaidPlanBadge paymentPlan={comp.paymentPlan} />}
                      {comp.isVerified && <VerifiedBadge />}
                      {comp.isTrusted && <TrustedBadge />}
                      {comp.isFeatured && <FeaturedBadge />}
                    </div>
                    <div className="text-xs text-muted">Created: {formatDate(comp.createdAt)}</div>
                    {comp.isVerified && comp.verifiedBy && (
                      <div className="text-xs" style={{ color: 'var(--color-green)' }}>
                        By {comp.verifiedBy} ({formatDate(comp.verifiedAt)})
                      </div>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setReviewCompany(comp)}>
                        Review
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditCompanyModal({ ...comp })}>
                        Edit
                      </button>
                      {comp.status !== LISTING_STATUSES.APPROVED && (
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => handleApprove(comp)}>
                          Approve
                        </button>
                      )}
                      {comp.status !== LISTING_STATUSES.REJECTED && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => {
                            setRejectTarget(comp);
                            setRejectReason('');
                          }}
                        >
                          Reject
                        </button>
                      )}
                      {comp.status === LISTING_STATUSES.APPROVED && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => handleSuspend(comp)}>
                          Suspend
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Collect all certificates across directory
  const allCertRows = companies.flatMap((c) =>
    c.certifications.map((cert) => ({ ...cert, companyName: c.name, companyCity: c.primaryBranch.city }))
  );

  // City counts for Reports
  const cityCounts = approvedList.reduce((acc, c) => {
    const city = c.primaryBranch.city || 'Other';
    acc[city] = (acc[city] || 0) + 1;
    return acc;
  }, {});

  return (
    <DashboardLayout
      title="Directory Admin Dashboard"
      subtitle="Moderate business submissions, manage industry taxonomy, and configure featured & keyword previews."
      roleLabel="Admin Portal"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {loading ? (
        <ListSkeleton count={4} />
      ) : (
        <>
          {/* OVERVIEW */}
          {activeTab === 'overview' && (
            <>
              <div className="stat-cards-grid">
                <StatCard label="Total Businesses" value={companies.length} icon={Building2} />
                <StatCard label="Pending Approvals" value={pendingList.length} icon={Clock} accentColor="var(--color-warning)" />
                <StatCard label="Approved" value={approvedList.length} icon={CheckCircle2} accentColor="var(--color-success)" />
                <StatCard label="Rejected" value={rejectedList.length} icon={XCircle} accentColor="var(--color-danger)" />
                <StatCard label="Total Customers" value={customers.length} icon={Users} />
                <StatCard label="Total Enquiries" value={enquiries.length} icon={MessageSquare} />
              </div>

              <div className="card card-body">
                <div className="flex-between" style={{ marginBottom: '0.75rem' }}>
                  <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                    Pending Moderation Queue ({pendingList.length})
                  </h2>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setActiveTab('pending')}>
                    Open Moderation View
                  </button>
                </div>
                {pendingList.length === 0 ? (
                  <p className="text-sm text-muted mb-0">All submitted listings have been reviewed.</p>
                ) : (
                  renderBusinessTable(pendingList)
                )}
              </div>
            </>
          )}

          {activeTab === 'businesses' && renderBusinessTable(companies, true)}
          {activeTab === 'pending' && renderBusinessTable(pendingList)}
          {activeTab === 'approved' && renderBusinessTable(approvedList)}
          {activeTab === 'rejected' && renderBusinessTable(rejectedList)}

          {/* CATEGORIES */}
          {activeTab === 'categories' && (
            <div className="card card-body">
              <div className="flex-between" style={{ marginBottom: '1rem' }}>
                <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Category &amp; Subcategory Management</h2>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setCatModal({ name: '', description: '', iconName: 'Factory', parentId: null })}
                >
                  <Plus size={15} /> Add Parent Category
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                {categories.map((cat) => (
                  <div key={cat.id} className="card card-body" style={{ padding: '1rem' }}>
                    <div className="flex-between" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
                      <div>
                        <span className="fw-600">{cat.name}</span>
                        <span className="badge badge-primary" style={{ marginLeft: 8 }}>
                          {cat.businessCount} businesses
                        </span>
                        <div className="text-xs text-muted">{cat.description}</div>
                      </div>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm"
                          onClick={() => setCatModal({ name: '', parentId: cat.id })}
                        >
                          <Plus size={13} /> Add Subcategory
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setCatModal({ ...cat })}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() =>
                            setConfirmAction({
                              title: 'Delete Category',
                              message: `Delete "${cat.name}" and its subcategories in demo session?`,
                              onConfirm: async () => {
                                await CategoryController.deleteCategory(cat.id);
                                await loadAll();
                              }
                            })
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {cat.subcategories?.length > 0 && (
                      <div style={{ marginTop: '0.75rem', paddingTop: '0.65rem', borderTop: '1px solid var(--color-bg-muted)', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                        {cat.subcategories.map((sub) => (
                          <div key={sub.id} className="filter-chip" style={{ backgroundColor: 'var(--color-bg-light)', color: 'var(--color-text-primary)', borderColor: 'var(--color-border)' }}>
                            <span>{sub.name}</span>
                            <button
                              type="button"
                              onClick={() => setCatModal({ ...sub, parentId: cat.id })}
                              style={{ background: 'none', border: 'none', fontSize: '0.72rem', color: 'var(--color-primary)' }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await CategoryController.deleteCategory(sub.id, cat.id);
                                await loadAll();
                              }}
                              style={{ background: 'none', border: 'none', fontSize: '0.72rem', color: 'var(--color-danger)' }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PRODUCTS & SERVICES */}
          {activeTab === 'products' && (
            <div className="card card-body">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>All Listed Products &amp; Services ({products.length})</h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Product / Service</th>
                      <th>Company</th>
                      <th>Type</th>
                      <th>Price Range</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="fw-600">{p.name}</td>
                        <td><Link to={`/company/${p.companySlug}`}>{p.companyName}</Link></td>
                        <td><span className="badge badge-neutral">{p.type}</span></td>
                        <td>{p.priceRange || 'On Request'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ENQUIRIES */}
          {activeTab === 'enquiries' && (
            <div className="card card-body">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Platform Enquiries ({enquiries.length})</h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Target Company</th>
                      <th>Subject</th>
                      <th>Date</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enquiries.map((e) => (
                      <tr key={e.id}>
                        <td>
                          <div className="fw-600">{e.customerName}</div>
                          <div className="text-xs text-muted">{e.email}</div>
                        </td>
                        <td>{e.companyName}</td>
                        <td>{e.subject}</td>
                        <td>{formatDate(e.createdAt)}</td>
                        <td><StatusBadge status={e.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CUSTOMERS & BUSINESS OWNERS */}
          {(activeTab === 'customers' || activeTab === 'owners') && (
            <div className="card card-body">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>
                {activeTab === 'customers' ? `Customers (${customers.length})` : `Business Owners (${owners.length})`}
              </h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Mobile</th>
                      <th>City</th>
                      <th>Joined</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activeTab === 'customers' ? customers : owners).map((u) => (
                      <tr key={u.id}>
                        <td className="fw-600">{u.fullName}</td>
                        <td>{u.email}</td>
                        <td>{u.mobile}</td>
                        <td>{u.city}</td>
                        <td>{formatDate(u.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CERTIFICATIONS */}
          {activeTab === 'certifications' && (
            <div className="card card-body">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Submitted Certifications ({allCertRows.length})</h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Certificate</th>
                      <th>Company</th>
                      <th>Number</th>
                      <th>Issuer</th>
                      <th>Validity</th>
                      <th>Preview</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allCertRows.map((cert) => (
                      <tr key={cert.id}>
                        <td className="fw-600">{cert.name}</td>
                        <td>{cert.companyName}</td>
                        <td>{cert.certificateNumber}</td>
                        <td>{cert.issuingAuthority}</td>
                        <td className="text-xs">{formatDate(cert.issueDate)} – {formatDate(cert.expiryDate)}</td>
                        <td>
                          {cert.imageUrl && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setLightbox({ url: cert.imageUrl, caption: `${cert.companyName} — ${cert.name}` })}
                            >
                              View
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* FEATURED LISTINGS & PAID KEYWORD RANKING PREPARATION */}
          {activeTab === 'featured' && (
            <>
              <div className="card card-body">
                <h2 style={{ fontSize: '1.15rem', marginBottom: '0.4rem' }}>Featured Listings Management</h2>
                <p className="text-xs text-muted" style={{ marginBottom: '1rem' }}>
                  Toggle featured status in mock data to preview highlighted placement on the Homepage and Search results.
                </p>

                <div className="table-wrap" style={{ marginBottom: '1.25rem' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Business Name</th>
                        <th>City</th>
                        <th>Verified</th>
                        <th>Featured Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {approvedList.map((c) => (
                        <tr key={c.id}>
                          <td className="fw-600">{c.name}</td>
                          <td>{c.primaryBranch.city}</td>
                          <td>
                            <button
                              type="button"
                              className={`btn btn-sm ${c.isVerified ? 'btn-primary' : 'btn-outline'}`}
                              onClick={async () => {
                                await CompanyController.toggleVerified(c.id, !c.isVerified);
                                await loadAll();
                              }}
                            >
                              {c.isVerified ? 'Verified ✓' : 'Mark Verified'}
                            </button>
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`btn btn-sm ${c.isFeatured ? 'btn-accent' : 'btn-outline'}`}
                              onClick={async () => {
                                await CompanyController.toggleFeatured(c.id, !c.isFeatured);
                                await loadAll();
                                showToast({ type: 'info', message: `Updated featured placement for ${c.name}.` });
                              }}
                            >
                              {c.isFeatured ? 'Featured ★' : 'Set Featured'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ padding: '1rem', backgroundColor: 'var(--color-bg-light)', borderRadius: 8 }}>
                  <div className="text-xs fw-600 text-primary" style={{ marginBottom: '0.5rem' }}>
                    HOMEPAGE FEATURED PLACEMENT PREVIEW ({approvedList.filter((c) => c.isFeatured).length} ACTIVE)
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {approvedList.filter((c) => c.isFeatured).map((fc) => (
                      <span key={fc.id} className="badge badge-featured">
                        {fc.name} ({fc.primaryBranch.city})
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="card card-body">
                <div className="flex-between" style={{ marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                      Paid Keyword Ranking Preparation (UI Only)
                    </h2>
                    <p className="text-xs text-muted mb-0">
                      Frontend schema &amp; management console prepared for future sponsored search ranking. No payment gateway or live billing is active.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      setPlacementModal({
                        companyId: approvedList[0]?.id || '',
                        keyword: '',
                        priority: 1,
                        startDate: '2026-12-18',
                        expiryDate: '2027-06-18',
                        isActive: true
                      })
                    }
                  >
                    <Plus size={15} /> Add Keyword Placement
                  </button>
                </div>

                <div className="demo-banner" style={{ marginBottom: '1rem' }}>
                  <Info size={16} style={{ flexShrink: 0 }} />
                  <span>
                    Preparation Screen Only: Changes below model future Supabase sponsored-ranking rows. No real paid ranking has been activated and no payment is processed.
                  </span>
                </div>

                <div className="table-wrap" style={{ marginBottom: '1.25rem' }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Priority</th>
                        <th>Company</th>
                        <th>Target Keyword</th>
                        <th>Window</th>
                        <th>Active Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {placements.map((pl) => (
                        <tr key={pl.id}>
                          <td className="fw-600">#{pl.priority}</td>
                          <td>
                            <div className="fw-600">{pl.companyName}</div>
                            <div className="text-xs text-muted">{pl.city}</div>
                          </td>
                          <td><span className="badge badge-primary">{pl.keyword}</span></td>
                          <td className="text-xs">{formatDate(pl.startDate)} → {formatDate(pl.expiryDate)}</td>
                          <td><StatusBadge status={pl.isActive ? 'active' : 'inactive'} /></td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                              <button type="button" className="btn btn-outline btn-sm" onClick={() => setPlacementModal({ ...pl })}>
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ color: 'var(--color-danger)' }}
                                onClick={async () => {
                                  await CompanyController.removeKeywordPlacement(pl.id);
                                  await loadAll();
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ padding: '1rem', backgroundColor: 'var(--color-bg-light)', borderRadius: 8 }}>
                  <div className="text-xs fw-600 text-primary" style={{ marginBottom: '0.5rem' }}>
                    RANKING PLACEMENT ORDER PREVIEW (ACTIVE SLOTS)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                    {placements.filter((p) => p.isActive).map((p) => (
                      <div key={p.id} className="flex-between text-sm" style={{ backgroundColor: '#fff', padding: '0.5rem 0.75rem', borderRadius: 6, border: '1px solid var(--color-border)' }}>
                        <span>
                          <strong>Rank #{p.priority}:</strong> {p.companyName} — Keyword: <em>&ldquo;{p.keyword}&rdquo;</em>
                        </span>
                        <span className="badge badge-neutral">Preview Only</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* REPORTS */}
          {activeTab === 'reports' && (
            <div className="card card-body">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Tamil Nadu Directory Distribution Report</h2>
              <div className="grid-2">
                <div>
                  <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>Approved Listings by City</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr><th>City</th><th>Approved Businesses</th></tr>
                      </thead>
                      <tbody>
                        {Object.entries(cityCounts).map(([city, count]) => (
                          <tr key={city}>
                            <td className="fw-600">{city}</td>
                            <td>{count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>Listings by Category</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr><th>Category</th><th>Count</th></tr>
                      </thead>
                      <tbody>
                        {categories.map((cat) => (
                          <tr key={cat.id}>
                            <td className="fw-600">{cat.name}</td>
                            <td>{cat.businessCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {activeTab === 'settings' && (
            <div className="card card-body">
              <h2 style={{ fontSize: '1.15rem', marginBottom: '0.75rem' }}>Platform Admin Settings (Frontend Demo)</h2>
              <p className="text-sm">
                This frontend repository is cleanly decoupled behind `src/services/*` and `src/models/*` so Supabase Auth, PostgREST queries, and Row-Level Security policies can be dropped in without changing view components.
              </p>
              <div className="demo-banner">
                <ShieldCheck size={16} />
                <span>Admin moderation actions operate in active session memory only and reset upon full browser refresh.</span>
              </div>
            </div>
          )}
        </>
      )}

      {/* Review Full Profile Modal */}
      <Modal
        isOpen={Boolean(reviewCompany)}
        onClose={() => setReviewCompany(null)}
        title={`Review Profile: ${reviewCompany?.name || ''}`}
        maxWidth={680}
      >
        {reviewCompany && (
          <div>
            <div className="flex-between" style={{ marginBottom: '0.85rem' }}>
              <StatusBadge status={reviewCompany.status} />
              <Link to={`/company/${reviewCompany.slug}`} target="_blank" className="text-sm fw-600">
                Open Public View
              </Link>
            </div>
            <p className="text-sm"><strong>Profile:</strong> {reviewCompany.shortProfile}</p>
            <p className="text-sm">{reviewCompany.description}</p>
            <div className="grid-2 text-sm" style={{ marginBottom: '1rem' }}>
              <div><strong>Email:</strong> {reviewCompany.email}</div>
              <div><strong>Phone:</strong> {reviewCompany.phone}</div>
              <div><strong>Address:</strong> {reviewCompany.primaryBranch.addressLine}, {reviewCompany.primaryBranch.city}</div>
              <div><strong>Contact:</strong> {reviewCompany.primaryContact.name} ({reviewCompany.primaryContact.designation})</div>
              <div><strong>Created At:</strong> {formatDate(reviewCompany.createdAt)}</div>
              <div>
                <strong>Verified:</strong>{' '}
                {reviewCompany.isVerified && reviewCompany.verifiedBy
                  ? `${reviewCompany.verifiedBy} (${formatDate(reviewCompany.verifiedAt)})`
                  : 'Not yet verified'}
              </div>
            </div>
            <div className="text-sm" style={{ marginBottom: '1rem' }}>
              <strong>Submitted Certificates ({reviewCompany.certifications.length}):</strong>{' '}
              {reviewCompany.certifications.map((c) => c.name).join(', ') || 'None'}
            </div>
            {(() => {
              const trust = AIController.analyzeTrust(reviewCompany, companies);
              return (
                <div
                  style={{
                    backgroundColor: '#F8FAFC',
                    border: '1px solid var(--color-border)',
                    borderRadius: 8,
                    padding: '0.85rem',
                    marginBottom: '1rem'
                  }}
                >
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="fw-600 text-sm">AI Trust &amp; Duplicate Audit</span>
                    <span
                      className="badge"
                      style={{
                        backgroundColor: trust.score >= 80 ? '#E6F4EA' : '#FEF3C7',
                        color: trust.score >= 80 ? '#15803D' : '#B45309'
                      }}
                    >
                      Score: {trust.score} / 100
                    </span>
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {trust.checks.map((chk) => (
                      <span
                        key={chk.label}
                        className="text-xs"
                        style={{
                          padding: '0.18rem 0.5rem',
                          borderRadius: 4,
                          backgroundColor: chk.ok ? '#E6F4EA' : '#FEF2F2',
                          color: chk.ok ? '#15803D' : '#B91C1C'
                        }}
                      >
                        {chk.ok ? '✓' : '✕'} {chk.label}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()}
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  await handleApprove(reviewCompany);
                  setReviewCompany(null);
                }}
              >
                Approve &amp; Verify
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  setRejectTarget(reviewCompany);
                  setReviewCompany(null);
                }}
              >
                Reject
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Reason Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={`Reject ${rejectTarget?.name || 'Business'}`}
        maxWidth={460}
      >
        <form onSubmit={handleRejectSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="reject-reason">Rejection Reason</label>
            <textarea
              id="reject-reason"
              rows={3}
              className="form-control"
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain missing documents or validation issue..."
            />
          </div>
          <button type="submit" className="btn btn-danger" style={{ width: '100%' }}>
            Confirm Rejection
          </button>
        </form>
      </Modal>

      {/* Quick Edit Company Modal */}
      <Modal
        isOpen={Boolean(editCompanyModal)}
        onClose={() => setEditCompanyModal(null)}
        title="Edit Business Record"
      >
        {editCompanyModal && (
          <form onSubmit={handleSaveCompanyEdit}>
            <div className="form-group">
              <label className="form-label">Company Name</label>
              <input
                type="text"
                className="form-control"
                value={editCompanyModal.name}
                onChange={(e) => setEditCompanyModal((c) => ({ ...c, name: e.target.value }))}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Business Type</label>
              <select
                className="form-control"
                value={editCompanyModal.businessType}
                onChange={(e) => setEditCompanyModal((c) => ({ ...c, businessType: e.target.value }))}
              >
                {BUSINESS_TYPES.map((bt) => <option key={bt} value={bt}>{bt}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Short Profile</label>
              <textarea
                rows={2}
                className="form-control"
                value={editCompanyModal.shortProfile}
                onChange={(e) => setEditCompanyModal((c) => ({ ...c, shortProfile: e.target.value }))}
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Update Business
            </button>
          </form>
        )}
      </Modal>

      {/* Category Modal */}
      <Modal
        isOpen={Boolean(catModal)}
        onClose={() => setCatModal(null)}
        title={catModal?.parentId ? 'Subcategory Details' : catModal?.id ? 'Edit Category' : 'Add Category'}
      >
        {catModal && (
          <form onSubmit={handleSaveCategory}>
            <div className="form-group">
              <label className="form-label">Name</label>
              <input
                type="text"
                className="form-control"
                required
                value={catModal.name}
                onChange={(e) => setCatModal((c) => ({ ...c, name: e.target.value }))}
              />
            </div>
            {!catModal.parentId && (
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  rows={2}
                  className="form-control"
                  value={catModal.description || ''}
                  onChange={(e) => setCatModal((c) => ({ ...c, description: e.target.value }))}
                />
              </div>
            )}
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Save Category
            </button>
          </form>
        )}
      </Modal>

      {/* Paid Keyword Placement Modal */}
      <Modal
        isOpen={Boolean(placementModal)}
        onClose={() => setPlacementModal(null)}
        title="Keyword Ranking Placement (Frontend Prep)"
      >
        {placementModal && (
          <form onSubmit={handleSavePlacement}>
            <div className="form-group">
              <label className="form-label">Company</label>
              <select
                className="form-control"
                value={placementModal.companyId}
                onChange={(e) => setPlacementModal((p) => ({ ...p, companyId: e.target.value }))}
              >
                {approvedList.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Keyword</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={placementModal.keyword}
                  onChange={(e) => setPlacementModal((p) => ({ ...p, keyword: e.target.value }))}
                  placeholder="e.g. Corrugated Boxes Chennai"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Priority Rank</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  className="form-control"
                  value={placementModal.priority}
                  onChange={(e) => setPlacementModal((p) => ({ ...p, priority: Number(e.target.value) }))}
                />
              </div>
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Start Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={placementModal.startDate}
                  onChange={(e) => setPlacementModal((p) => ({ ...p, startDate: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Expiry Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={placementModal.expiryDate}
                  onChange={(e) => setPlacementModal((p) => ({ ...p, expiryDate: e.target.value }))}
                />
              </div>
            </div>
            <label className="filter-checkbox" style={{ marginBottom: '1rem' }}>
              <input
                type="checkbox"
                checked={Boolean(placementModal.isActive)}
                onChange={(e) => setPlacementModal((p) => ({ ...p, isActive: e.target.checked }))}
              />
              <span>Active in Placement Preview</span>
            </label>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Save Placement Draft
            </button>
          </form>
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel="Delete"
        confirmVariant="btn-danger"
        onConfirm={() => confirmAction?.onConfirm()}
      />

      <ImageLightboxModal
        isOpen={Boolean(lightbox)}
        onClose={() => setLightbox(null)}
        imageUrl={lightbox?.url}
        caption={lightbox?.caption}
      />
    </DashboardLayout>
  );
}
