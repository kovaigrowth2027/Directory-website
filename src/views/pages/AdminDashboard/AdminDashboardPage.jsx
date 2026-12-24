import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Ban,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck,
  FolderTree,
  History,
  Info,
  LayoutDashboard,
  MessageCircle,
  MessageSquare,
  MousePointerClick,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  UserCheck,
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
import {
  buildStagingCsvTemplate,
  parseCsvText,
  STAGING_CSV_COLUMNS,
  validateStagingCsv
} from '../../../utils/csvImportHelper';
import { formatDate } from '../../../utils/formatHelper';
import { AuthGate } from '../../components/common/AuthGate';
import {
  FeaturedBadge,
  PaidPlanBadge,
  StatusBadge,
  TrustedBadge,
  VerifiedBadge
} from '../../components/common/Badge';
import { ListSkeleton } from '../../components/common/LoadingSkeleton';
import { Pagination } from '../../components/common/Pagination';
import { DashboardLayout } from '../../components/dashboard/DashboardLayout';
import { StatCard } from '../../components/dashboard/StatCard';
import { ConfirmModal } from '../../components/modals/ConfirmModal';
import { ImageLightboxModal } from '../../components/modals/ImageLightboxModal';
import { Modal } from '../../components/modals/Modal';

const PAGE_SIZE = 15;

function AdminPaginationBar({ page, totalPages, totalCount, label = 'records', onPageChange }) {
  return (
    <Pagination
      page={page}
      totalPages={totalPages}
      totalCount={totalCount}
      pageSize={
        label === 'audit entries'
          ? 25
          : ['businesses', 'claim requests', 'staged rows'].includes(label)
          ? PAGE_SIZE
          : 20
      }
      itemLabel={label}
      onPageChange={onPageChange}
      compact
    />
  );
}

export function AdminDashboardPage() {
  useSEO(
    'Admin Dashboard — KovaiGrowth',
    'Moderation queues, ownership claims, categories, products, certifications, CSV bulk import, and audit logs.'
  );
  const { user, isLiveBackend } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('pending');
  const [selectedCompanyIds, setSelectedCompanyIds] = useState([]);
  const [stats, setStats] = useState({
    totalBusinesses: 0,
    pendingApprovals: 0,
    approvedBusinesses: 0,
    rejectedBusinesses: 0,
    suspendedBusinesses: 0,
    featuredBusinesses: 0,
    totalCustomers: 0,
    totalOwners: 0,
    totalEnquiries: 0,
    totalProducts: 0,
    totalCertifications: 0,
    pendingClaims: 0,
    totalImportBatches: 0,
    totalCallClicks: 0,
    totalWhatsappClicks: 0
  });

  const [companyPageData, setCompanyPageData] = useState({
    items: [],
    totalCount: 0,
    page: 1,
    totalPages: 1
  });
  const [claimPageData, setClaimPageData] = useState({
    items: [],
    totalCount: 0,
    page: 1,
    totalPages: 1
  });
  const [categories, setCategories] = useState([]);
  const [productsPageData, setProductsPageData] = useState({
    items: [],
    totalCount: 0,
    page: 1,
    totalPages: 1
  });
  const [enquiriesPageData, setEnquiriesPageData] = useState({
    items: [],
    totalCount: 0,
    page: 1,
    totalPages: 1
  });
  const [usersPageData, setUsersPageData] = useState({
    items: [],
    totalCount: 0,
    page: 1,
    totalPages: 1
  });
  const [certsPageData, setCertsPageData] = useState({
    items: [],
    totalCount: 0,
    page: 1,
    totalPages: 1
  });
  const [importBatchesData, setImportBatchesData] = useState({
    items: [],
    totalCount: 0,
    page: 1,
    totalPages: 1
  });
  const [auditLogsData, setAuditLogsData] = useState({
    items: [],
    totalCount: 0,
    page: 1,
    totalPages: 1
  });
  const [stagingPageData, setStagingPageData] = useState({
    items: [],
    pendingCount: 0,
    importedCount: 0,
    totalCount: 0,
    filteredCount: 0,
    page: 1,
    totalPages: 1
  });
  const [clickAnalyticsData, setClickAnalyticsData] = useState({
    totalCallClicks: 0,
    totalWhatsappClicks: 0,
    totalClicks: 0,
    uniqueCompaniesClicked: 0,
    topCompanies: [],
    recentEvents: [],
    totalCompaniesCount: 0,
    page: 1,
    totalPages: 1
  });
  const [placements, setPlacements] = useState([]);
  const [cityCounts, setCityCounts] = useState({});
  const [featuredApprovedOptions, setFeaturedApprovedOptions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Pagination & filters
  const [bizSearch, setBizSearch] = useState('');
  const [bizStatusFilter, setBizStatusFilter] = useState('all');
  const [bizPage, setBizPage] = useState(1);
  const [claimStatusFilter, setClaimStatusFilter] = useState('pending');
  const [claimPage, setClaimPage] = useState(1);
  const [prodPage, setProdPage] = useState(1);
  const [enqPage, setEnqPage] = useState(1);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [userPage, setUserPage] = useState(1);
  const [certPage, setCertPage] = useState(1);
  const [batchPage, setBatchPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);
  const [stagingFilter, setStagingFilter] = useState('all');
  const [stagingSearch, setStagingSearch] = useState('');
  const [stagingPage, setStagingPage] = useState(1);
  const [clickPage, setClickPage] = useState(1);

  // Modals & CSV state
  const [reviewCompany, setReviewCompany] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [correctionTarget, setCorrectionTarget] = useState(null);
  const [correctionNotes, setCorrectionNotes] = useState('');
  const [claimDecisionModal, setClaimDecisionModal] = useState(null); // { claim, decision, notes }
  const [editCompanyModal, setEditCompanyModal] = useState(null);
  const [catModal, setCatModal] = useState(null);
  const [placementModal, setPlacementModal] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [lightbox, setLightbox] = useState(null);

  const [csvValidation, setCsvValidation] = useState(null);
  const [csvFileName, setCsvFileName] = useState('');
  const [csvBatchName, setCsvBatchName] = useState('CSV Bulk Upload Batch');
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvResult, setCsvResult] = useState(null);
  const [stagingSummary, setStagingSummary] = useState({
    pendingCount: 0,
    importedCount: 0,
    totalCount: 0,
    samples: []
  });
  const [stagingProcessing, setStagingProcessing] = useState(false);

  const resolveCompanyStatusForTab = useCallback(() => {
    if (activeTab === 'overview' || activeTab === 'pending') return LISTING_STATUSES.PENDING;
    if (activeTab === 'approved' || activeTab === 'featured') return LISTING_STATUSES.APPROVED;
    if (activeTab === 'rejected') return LISTING_STATUSES.REJECTED;
    if (activeTab === 'suspended') return LISTING_STATUSES.SUSPENDED;
    return bizStatusFilter;
  }, [activeTab, bizStatusFilter]);

  const loadCoreAndActiveTab = useCallback(async () => {
    if (!user?.id || ![USER_ROLES.ADMIN, USER_ROLES.STAFF].includes(user.role)) return;
    setLoading(true);
    setLoadError('');
    try {
      const corePromise = Promise.all([
        CompanyController.loadAdminDashboardStats(),
        CategoryController.loadCategories(),
        CompanyController.loadStagingCsvSummary()
      ]);

      const effectiveStatus = resolveCompanyStatusForTab();
      let tabPromise = Promise.resolve();

      if (['overview', 'businesses', 'pending', 'approved', 'rejected', 'suspended'].includes(activeTab)) {
        const listPromise = CompanyController.loadAdminCompaniesPage({
          status: effectiveStatus,
          query: activeTab === 'businesses' ? bizSearch : '',
          page: bizPage,
          pageSize: PAGE_SIZE
        }).then((res) => setCompanyPageData(res));
        if (activeTab === 'overview') {
          tabPromise = Promise.all([
            listPromise,
            CompanyController.loadAdminClickAnalytics({ page: 1, pageSize: 5 }).then((res) =>
              setClickAnalyticsData(res)
            )
          ]);
        } else {
          tabPromise = listPromise;
        }
      } else if (activeTab === 'claims') {
        tabPromise = CompanyController.loadAdminClaimRequestsPage({
          status: claimStatusFilter,
          page: claimPage,
          pageSize: PAGE_SIZE
        }).then((res) => setClaimPageData(res));
      } else if (activeTab === 'featured') {
        tabPromise = Promise.all([
          CompanyController.loadAdminCompaniesPage({
            status: LISTING_STATUSES.APPROVED,
            query: bizSearch,
            page: bizPage,
            pageSize: PAGE_SIZE
          }),
          CompanyController.loadKeywordPlacements(),
          CompanyController.loadAdminCompaniesPage({
            status: LISTING_STATUSES.APPROVED,
            page: 1,
            pageSize: 50
          })
        ]).then(([compRes, kwRes, approvedOpts]) => {
          setCompanyPageData(compRes);
          setPlacements(kwRes);
          setFeaturedApprovedOptions(approvedOpts.items || []);
        });
      } else if (activeTab === 'products') {
        tabPromise = CompanyController.loadAdminProductsPage({
          page: prodPage,
          pageSize: 20
        }).then((res) => setProductsPageData(res));
      } else if (activeTab === 'enquiries') {
        tabPromise = EnquiryController.loadEnquiriesPage({
          page: enqPage,
          pageSize: 20
        }).then((res) => setEnquiriesPageData(res));
      } else if (activeTab === 'users') {
        tabPromise = UserController.loadUsersPage({
          role: userRoleFilter,
          query: userSearch,
          page: userPage,
          pageSize: 20
        }).then((res) => setUsersPageData(res));
      } else if (activeTab === 'certifications') {
        tabPromise = CompanyController.loadAdminCertificationsPage({
          page: certPage,
          pageSize: 20
        }).then((res) => setCertsPageData(res));
      } else if (activeTab === 'import_history') {
        tabPromise = CompanyController.loadImportBatchesPage({
          page: batchPage,
          pageSize: 20
        }).then((res) => setImportBatchesData(res));
      } else if (activeTab === 'audit_logs') {
        tabPromise = CompanyController.loadAdminAuditLogsPage({
          page: auditPage,
          pageSize: 25
        }).then((res) => setAuditLogsData(res));
      } else if (activeTab === 'bulk_import') {
        tabPromise = CompanyController.loadStagingCsvPage({
          filter: stagingFilter,
          search: stagingSearch,
          page: stagingPage,
          pageSize: PAGE_SIZE
        }).then((res) => setStagingPageData(res));
      } else if (activeTab === 'clicks') {
        tabPromise = CompanyController.loadAdminClickAnalytics({
          page: clickPage,
          pageSize: PAGE_SIZE
        }).then((res) => setClickAnalyticsData(res));
      } else if (activeTab === 'reports') {
        tabPromise = Promise.all([
          CompanyController.loadAdminCitySummary().then((summary) => setCityCounts(summary)),
          CompanyController.loadAdminClickAnalytics({ page: 1, pageSize: 10 }).then((res) =>
            setClickAnalyticsData(res)
          )
        ]);
      }

      const [[nextStats, nextCats, nextStaging]] = await Promise.all([corePromise, tabPromise]);
      setStats(nextStats);
      setCategories(nextCats);
      setStagingSummary(
        nextStaging || { pendingCount: 0, importedCount: 0, totalCount: 0, samples: [] }
      );
    } catch (err) {
      const msg = err?.message || 'Database permission or connection error while loading admin console.';
      setLoadError(msg);
      showToast({
        type: 'error',
        title: 'Admin Load Failed',
        message: msg
      });
    } finally {
      setLoading(false);
    }
  }, [
    user?.id,
    user?.role,
    activeTab,
    resolveCompanyStatusForTab,
    bizSearch,
    bizPage,
    claimStatusFilter,
    claimPage,
    prodPage,
    enqPage,
    userSearch,
    userRoleFilter,
    userPage,
    certPage,
    batchPage,
    auditPage,
    stagingFilter,
    stagingSearch,
    stagingPage,
    clickPage,
    showToast
  ]);

  useEffect(() => {
    loadCoreAndActiveTab();
  }, [loadCoreAndActiveTab]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setSelectedCompanyIds([]);
    setBizPage(1);
    setClaimPage(1);
    setProdPage(1);
    setEnqPage(1);
    setUserPage(1);
    setCertPage(1);
    setBatchPage(1);
    setAuditPage(1);
    setStagingPage(1);
    setClickPage(1);
  };

  const actionLockRef = useRef(false);

  const runAdminAction = async (fn, successMsg, title = 'Success') => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    try {
      await fn();
      await loadCoreAndActiveTab();
      if (successMsg) {
        showToast({ type: 'success', title, message: successMsg });
      }
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Operation Denied or Failed',
        message: err?.message || 'Database permissions or validation blocked this operation.'
      });
    } finally {
      actionLockRef.current = false;
    }
  };

  const handleApprove = async (comp) => {
    await runAdminAction(
      () => CompanyController.approveCompany(comp.id, true),
      `${comp.name} approved and verified.`,
      'Business Approved'
    );
  };

  const handleBulkApprove = async (ids) => {
    const cleanIds = Array.from(new Set((ids || []).filter(Boolean)));
    if (cleanIds.length === 0) return;
    await runAdminAction(
      async () => {
        const count = await CompanyController.bulkApproveCompanies(cleanIds, true);
        setSelectedCompanyIds((prev) => prev.filter((id) => !cleanIds.includes(id)));
        return count;
      },
      `Approved and verified ${cleanIds.length} selected listing(s).`,
      'Bulk Approval Complete'
    );
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectReason.trim()) {
      showToast({ type: 'error', message: 'Rejection reason is required.' });
      return;
    }
    const targetName = rejectTarget?.name || 'Business';
    await runAdminAction(
      async () => {
        await CompanyController.rejectCompany(rejectTarget.id, rejectReason.trim());
        setRejectTarget(null);
        setRejectReason('');
      },
      `${targetName} marked as rejected.`,
      'Listing Rejected'
    );
  };

  const handleCorrectionsSubmit = async (e) => {
    e.preventDefault();
    if (!correctionNotes.trim()) {
      showToast({ type: 'error', message: 'Please specify what needs to be corrected.' });
      return;
    }
    const targetName = correctionTarget?.name || 'Business';
    await runAdminAction(
      async () => {
        await CompanyController.requestCompanyCorrections(correctionTarget.id, correctionNotes.trim());
        setCorrectionTarget(null);
        setCorrectionNotes('');
      },
      `Correction request sent to ${targetName}.`,
      'Corrections Requested'
    );
  };

  const handleSuspend = async (comp) => {
    await runAdminAction(
      () => CompanyController.suspendCompany(comp.id, 'Suspended during directory quality review.'),
      `${comp.name} suspended.`,
      'Listing Suspended'
    );
  };

  const handleClaimModerationSubmit = async (e) => {
    e.preventDefault();
    const { claim, decision, notes } = claimDecisionModal;
    await runAdminAction(
      async () => {
        if (decision === 'approved') {
          await CompanyController.approveClaimRequest(claim.id, notes.trim());
        } else {
          await CompanyController.rejectClaimRequest(claim.id, notes.trim());
        }
        setClaimDecisionModal(null);
      },
      `Claim request ${decision}.`,
      decision === 'approved' ? 'Claim Approved' : 'Claim Rejected'
    );
  };

  const handleSaveCompanyEdit = async (e) => {
    e.preventDefault();
    await runAdminAction(
      async () => {
        await CompanyController.updateCompanyByAdmin(editCompanyModal.id, {
          name: editCompanyModal.name,
          businessType: editCompanyModal.businessType,
          shortProfile: editCompanyModal.shortProfile,
          status: editCompanyModal.status,
          paymentPlan: editCompanyModal.paymentPlan || 'free',
          paidUntil:
            editCompanyModal.paymentPlan === 'free'
              ? null
              : editCompanyModal.paidUntil || null
        });
        setEditCompanyModal(null);
      },
      'Company record updated.'
    );
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!catModal.name?.trim()) return;
    await runAdminAction(
      async () => {
        await CategoryController.saveCategory(catModal);
        setCatModal(null);
      },
      'Category updated.'
    );
  };

  const handleSavePlacement = async (e) => {
    e.preventDefault();
    if (!placementModal.companyId || !placementModal.keyword?.trim()) {
      showToast({ type: 'error', message: 'Company and keyword are required.' });
      return;
    }
    await runAdminAction(
      async () => {
        await CompanyController.saveKeywordPlacement(placementModal);
        setPlacementModal(null);
      },
      'Keyword ranking placement saved.',
      'Placement Draft Saved'
    );
  };

  const handleCsvFileSelect = (file) => {
    if (!file) return;
    setCsvResult(null);
    setCsvFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCsvText(String(reader.result || ''));
      const validated = validateStagingCsv(parsed);
      setCsvValidation(validated);
      if (!validated.isHeaderValid) {
        showToast({
          type: 'error',
          title: 'CSV Headers Incomplete',
          message: `Missing required columns: ${validated.missingHeaders.join(', ')}`
        });
      }
    };
    reader.readAsText(file);
  };

  const navItems = [
    { id: 'pending', label: '1. Pending Approvals', icon: Clock, badge: stats.pendingApprovals },
    { id: 'overview', label: '2. Dashboard Overview', icon: LayoutDashboard },
    { id: 'approved', label: '3. Approved Businesses', icon: CheckCircle2, badge: stats.approvedBusinesses },
    { id: 'rejected', label: '4. Rejected Businesses', icon: XCircle, badge: stats.rejectedBusinesses },
    { id: 'suspended', label: '5. Suspended Businesses', icon: Ban, badge: stats.suspendedBusinesses },
    { id: 'claims', label: '6. Business Claim Requests', icon: UserCheck, badge: stats.pendingClaims },
    { id: 'businesses', label: '7. Business Management', icon: Building2, badge: stats.totalBusinesses },
    { id: 'categories', label: '8. Category Management', icon: FolderTree, badge: categories.length },
    { id: 'products', label: '9. Products & Services', icon: Package, badge: stats.totalProducts },
    { id: 'certifications', label: '10. Certifications', icon: Award, badge: stats.totalCertifications },
    { id: 'bulk_import', label: '11. CSV Bulk Import', icon: Upload },
    { id: 'import_history', label: '12. Import History', icon: FileCheck, badge: stats.totalImportBatches },
    { id: 'enquiries', label: '13. Customer Enquiries', icon: MessageSquare, badge: stats.totalEnquiries },
    { id: 'users', label: '14. User Management', icon: Users, badge: stats.totalCustomers + stats.totalOwners },
    { id: 'audit_logs', label: '15. Admin Audit History', icon: History },
    {
      id: 'clicks',
      label: '16. Click Analytics (Calls & WA)',
      icon: MousePointerClick,
      badge: (stats.totalCallClicks || 0) + (stats.totalWhatsappClicks || 0)
    },
    { id: 'featured', label: 'Featured & Keywords', icon: Star, badge: stats.featuredBusinesses },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Security & Settings', icon: Settings }
  ];

  const renderBusinessTable = (pageObj, allowFilter = false) => {
    const list = pageObj?.items || [];
    const todayIst = (() => {
      try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
      } catch {
        return new Date().toISOString().slice(0, 10);
      }
    })();
    const selectableIds = list
      .filter((c) => c.status !== LISTING_STATUSES.APPROVED)
      .map((c) => c.id);
    const selectedInPage = selectableIds.filter((id) => selectedCompanyIds.includes(id));

    return (
      <div className="card card-body">
        {selectableIds.length > 0 && (
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 pb-2 border-bottom">
            <label className="filter-checkbox mb-0 small fw-600">
              <input
                type="checkbox"
                checked={selectableIds.length > 0 && selectedInPage.length === selectableIds.length}
                onChange={(e) => {
                  if (e.target.checked) {
                    setSelectedCompanyIds((prev) => Array.from(new Set([...prev, ...selectableIds])));
                  } else {
                    setSelectedCompanyIds((prev) => prev.filter((id) => !selectableIds.includes(id)));
                  }
                }}
              />
              <span>Select all unapproved on page ({selectableIds.length})</span>
            </label>
            <button
              type="button"
              className="btn btn-green btn-sm"
              disabled={selectedInPage.length === 0}
              onClick={() => handleBulkApprove(selectedInPage)}
            >
              <CheckCircle2 size={14} /> Approve selected ({selectedInPage.length})
            </button>
          </div>
        )}
        {allowFilter && (
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--color-text-muted)'
                }}
              />
              <input
                type="text"
                className="form-control"
                style={{ paddingLeft: '2rem' }}
                placeholder="Search by company name, summary, or email..."
                value={bizSearch}
                onChange={(e) => {
                  setBizSearch(e.target.value);
                  setBizPage(1);
                }}
              />
            </div>
            <select
              className="form-control"
              style={{ width: 'auto' }}
              value={bizStatusFilter}
              onChange={(e) => {
                setBizStatusFilter(e.target.value);
                setBizPage(1);
              }}
            >
              <option value="all">All Statuses</option>
              <option value={LISTING_STATUSES.PENDING}>Pending</option>
              <option value={LISTING_STATUSES.APPROVED}>Approved</option>
              <option value={LISTING_STATUSES.REJECTED}>Rejected</option>
              <option value={LISTING_STATUSES.SUSPENDED}>Suspended</option>
            </select>
          </div>
        )}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 34 }} aria-label="Select row" />
                <th>Company &amp; Ownership</th>
                <th>City / District</th>
                <th>Status &amp; Plan</th>
                <th>Created &amp; Verification</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-sm text-muted py-4">
                    {stats.totalBusinesses === 0 ? (
                      <div className="d-flex flex-column align-items-center gap-2 py-2">
                        <div className="fw-600" style={{ color: 'var(--color-text-primary)' }}>
                          No business records in your Supabase database yet.
                        </div>
                        <div className="text-xs text-muted" style={{ maxWidth: 520 }}>
                          Businesses only appear here after someone submits <strong>List Your Business</strong> or you bulk-import your client&apos;s 23-column CSV into <code>staging_companies_csv</code> and run <code>process_csv_import_batch()</code>.
                        </div>
                        <div className="d-flex gap-2 flex-wrap mt-1">
                          <Link to="/register-business" className="btn btn-primary btn-sm">
                            Add First Business
                          </Link>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => handleTabChange('bulk_import')}
                          >
                            Open CSV Bulk Import
                          </button>
                        </div>
                      </div>
                    ) : (
                      'No matching business listings on this page.'
                    )}
                  </td>
                </tr>
              ) : (
                list.map((comp) => {
                  const trust = AIController.analyzeTrust(comp, list);
                  const isExpired = Boolean(
                    comp.paymentPlan &&
                      comp.paymentPlan !== 'free' &&
                      comp.paidUntil &&
                      String(comp.paidUntil).slice(0, 10) < todayIst
                  );
                  const isSelected = selectedCompanyIds.includes(comp.id);
                  return (
                    <tr key={comp.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${comp.name}`}
                          disabled={comp.status === LISTING_STATUSES.APPROVED}
                          checked={isSelected}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCompanyIds((prev) => Array.from(new Set([...prev, comp.id])));
                            } else {
                              setSelectedCompanyIds((prev) => prev.filter((id) => id !== comp.id));
                            }
                          }}
                        />
                      </td>
                      <td>
                        <div className="fw-600">{comp.name}</div>
                        <div className="text-xs text-muted">
                          {comp.businessType} |{' '}
                          <span className={comp.isClaimed ? 'text-primary fw-600' : 'text-muted'}>
                            {comp.isClaimed ? 'Claimed / Owned' : 'Unclaimed'}
                          </span>{' '}
                          | Certs: {comp.certifications.length} | AI Trust: {trust.score}/100
                        </div>
                        {comp.correctionsRequested && (
                          <div className="text-xs fw-600 text-warning">
                            Corrections requested: {comp.correctionNotes}
                          </div>
                        )}
                        {comp.rejectionReason && !comp.correctionsRequested && (
                          <div className="text-xs" style={{ color: 'var(--color-danger)' }}>
                            Reason: {comp.rejectionReason}
                          </div>
                        )}
                      </td>
                      <td>
                        {[comp.primaryBranch.city, comp.primaryBranch.district]
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </td>
                      <td>
                        <StatusBadge status={comp.status} />
                        <div className="mt-1 d-flex flex-column gap-1">
                          <select
                            className="form-control"
                            aria-label={`Payment tier for ${comp.name}`}
                            style={{ width: 'auto', padding: '0.18rem 0.4rem', fontSize: '0.75rem' }}
                            value={comp.paymentPlan || 'free'}
                            onChange={(e) => {
                              const nextPlan = e.target.value;
                              const defaultExpiry = new Date(Date.now() + 90 * 86400000)
                                .toISOString()
                                .slice(0, 10);
                              const nextExpiry =
                                nextPlan === 'free'
                                  ? null
                                  : comp.paidUntil
                                  ? String(comp.paidUntil).slice(0, 10)
                                  : defaultExpiry;
                              runAdminAction(
                                () => CompanyController.setPaymentPlan(comp.id, nextPlan, nextExpiry),
                                `${comp.name} placement set to ${PAYMENT_PLANS[nextPlan]?.label || 'Free'}.`
                              );
                            }}
                          >
                            {Object.entries(PAYMENT_PLANS).map(([k, cfg]) => (
                              <option key={k} value={k}>
                                Plan: {cfg.label}
                              </option>
                            ))}
                          </select>
                          {comp.paymentPlan && comp.paymentPlan !== 'free' && (
                            <input
                              type="date"
                              className="form-control"
                              aria-label={`Plan expiry date for ${comp.name}`}
                              style={{ width: 'auto', padding: '0.14rem 0.38rem', fontSize: '0.74rem' }}
                              value={comp.paidUntil ? String(comp.paidUntil).slice(0, 10) : ''}
                              onChange={(e) => {
                                const val = e.target.value || null;
                                runAdminAction(
                                  () => CompanyController.setPaymentPlan(comp.id, comp.paymentPlan, val),
                                  `${comp.name} promotion expiry updated.`
                                );
                              }}
                            />
                          )}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: 4 }}>
                          {comp.isPaid && !isExpired && <PaidPlanBadge paymentPlan={comp.paymentPlan} />}
                          {comp.isPaid && isExpired && (
                            <span className="badge badge-neutral">Plan Expired ({formatDate(comp.paidUntil)})</span>
                          )}
                          {comp.isVerified && <VerifiedBadge />}
                          {comp.isTrusted && <TrustedBadge />}
                          {comp.isFeatured && <FeaturedBadge />}
                        </div>
                        {comp.paymentPlan && comp.paymentPlan !== 'free' && comp.paidUntil && !isExpired && (
                          <div className="text-xs text-primary fw-600">
                            Expires: {formatDate(comp.paidUntil)}
                          </div>
                        )}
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
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setCorrectionTarget(comp);
                              setCorrectionNotes(comp.correctionNotes || '');
                            }}
                          >
                            Corrections
                          </button>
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
                })
              )}
            </tbody>
          </table>
        </div>

        <AdminPaginationBar
          page={pageObj.page}
          totalPages={pageObj.totalPages}
          totalCount={pageObj.totalCount}
          label="businesses"
          onPageChange={setBizPage}
        />
      </div>
    );
  };

  return (
    <AuthGate
      allowedRoles={[USER_ROLES.ADMIN, USER_ROLES.STAFF]}
      title="Moderation & Admin Console"
    >
      <DashboardLayout
        title="Directory Admin Console"
        subtitle="Moderation queues, ownership claims, promoted plans, CSV bulk import, and audit logs."
        roleLabel={user?.role === USER_ROLES.STAFF ? 'Marketing Staff Access' : 'Restricted Admin Access'}
        navItems={navItems}
        activeTab={activeTab}
        onTabChange={handleTabChange}
      >
        {loadError && (
          <div className="alert alert-danger d-flex align-items-center justify-content-between gap-2 mb-3" role="alert">
            <div className="small">
              <AlertTriangle size={16} className="me-1" />
              <strong>Database Error:</strong> {loadError}
            </div>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadCoreAndActiveTab}>
              Retry
            </button>
          </div>
        )}

        {stagingSummary.pendingCount > 0 && (
          <div className="alert alert-warning d-flex align-items-center justify-content-between flex-wrap gap-3 mb-3">
            <div className="small">
              <strong>
                {stagingSummary.pendingCount} unprocessed CSV row(s) sitting in{' '}
                <code>staging_companies_csv</code>:
              </strong>{' '}
              Move them into <code>companies</code> now so they appear in Pending Approvals or directly in Explore Businesses.
            </div>
            <div className="d-flex gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-outline btn-sm bg-white"
                disabled={stagingProcessing}
                onClick={async () => {
                  setStagingProcessing(true);
                  try {
                    const res = await CompanyController.processExistingStagingCsv({
                      batchName: 'Staged Table Import',
                      autoApprove: false
                    });
                    await loadCoreAndActiveTab();
                    showToast({
                      type: 'success',
                      title: 'Moved to Pending Approvals',
                      message: `${res.importedCount} row(s) moved into Pending Approvals.`
                    });
                  } catch (err) {
                    showToast({
                      type: 'error',
                      title: 'Staging Import Failed',
                      message: err?.message || 'Unable to process staging rows.'
                    });
                  } finally {
                    setStagingProcessing(false);
                  }
                }}
              >
                Move to Pending Approvals
              </button>
              <button
                type="button"
                className="btn btn-green btn-sm"
                disabled={stagingProcessing}
                onClick={async () => {
                  setStagingProcessing(true);
                  try {
                    const res = await CompanyController.processExistingStagingCsv({
                      batchName: 'Staged Table Publish',
                      autoApprove: true
                    });
                    await loadCoreAndActiveTab();
                    showToast({
                      type: 'success',
                      title: 'Imported & Approved Live',
                      message: `${res.importedCount} listing(s) imported and approved for Explore Businesses.`
                    });
                  } catch (err) {
                    showToast({
                      type: 'error',
                      title: 'Staging Publish Failed',
                      message: err?.message || 'Unable to import and publish staging rows.'
                    });
                  } finally {
                    setStagingProcessing(false);
                  }
                }}
              >
                Import &amp; Approve Now (Show in Explore Businesses)
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <ListSkeleton count={4} />
        ) : (
          <>
            {/* 1. OVERVIEW */}
            {activeTab === 'overview' && (
              <>
                <div className="stat-cards-grid">
                  <StatCard label="Total Businesses" value={stats.totalBusinesses} icon={Building2} />
                  <StatCard label="Pending Approvals" value={stats.pendingApprovals} icon={Clock} accentColor="var(--color-warning)" />
                  <StatCard label="Approved Live" value={stats.approvedBusinesses} icon={CheckCircle2} accentColor="var(--color-success)" />
                  <StatCard label="Staging CSV Pending" value={stagingSummary.pendingCount} icon={Upload} accentColor="var(--color-primary)" />
                  <StatCard label="Call Clicks" value={stats.totalCallClicks} icon={Phone} accentColor="var(--color-primary)" />
                  <StatCard label="WhatsApp Clicks" value={stats.totalWhatsappClicks} icon={MessageCircle} accentColor="var(--color-whatsapp)" />
                  <StatCard label="Total Enquiries" value={stats.totalEnquiries} icon={MessageSquare} />
                  <StatCard label="Pending Claims" value={stats.pendingClaims} icon={UserCheck} accentColor="var(--color-primary)" />
                </div>

                <div className="card card-body">
                  <div className="flex-between" style={{ marginBottom: '0.75rem' }}>
                    <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                      Pending Moderation Queue ({stats.pendingApprovals})
                    </h2>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleTabChange('pending')}>
                      Open Full Queue
                    </button>
                  </div>
                  {companyPageData.items.length === 0 ? (
                    <p className="text-sm text-muted mb-0">No pending business approvals.</p>
                  ) : (
                    renderBusinessTable(companyPageData)
                  )}
                </div>

                <div className="card card-body">
                  <div className="flex-between flex-wrap gap-2 mb-3">
                    <div>
                      <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                        Recent Call &amp; WhatsApp Click Events ({clickAnalyticsData.totalClicks})
                      </h2>
                      <p className="text-xs text-muted mb-0">
                        Live activity from <code>company_click_events</code> when signed-in buyers click Call Now or WhatsApp.
                      </p>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => handleTabChange('clicks')}>
                      View Click Analytics
                    </button>
                  </div>
                  {clickAnalyticsData.recentEvents.length === 0 ? (
                    <p className="text-sm text-muted mb-0">No Call Now or WhatsApp click events recorded yet.</p>
                  ) : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Target Business</th>
                            <th>Action Channel</th>
                            <th>User</th>
                            <th>Timestamp</th>
                          </tr>
                        </thead>
                        <tbody>
                          {clickAnalyticsData.recentEvents.slice(0, 6).map((ev) => (
                            <tr key={ev.id}>
                              <td className="fw-600">
                                {ev.companySlug ? (
                                  <Link to={`/company/${ev.companySlug}`}>{ev.companyName}</Link>
                                ) : (
                                  ev.companyName
                                )}
                              </td>
                              <td>
                                <span className={`badge ${ev.channel === 'whatsapp' ? 'badge-verified' : 'badge-primary'}`}>
                                  {ev.channel === 'whatsapp' ? 'WhatsApp' : 'Call Now'}
                                </span>
                              </td>
                              <td>{ev.userName}</td>
                              <td className="text-xs text-muted">{formatDate(ev.createdAt)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* 2–5 & 7: BUSINESS QUEUES */}
            {activeTab === 'businesses' && renderBusinessTable(companyPageData, true)}
            {activeTab === 'pending' && renderBusinessTable(companyPageData)}
            {activeTab === 'approved' && renderBusinessTable(companyPageData)}
            {activeTab === 'rejected' && renderBusinessTable(companyPageData)}
            {activeTab === 'suspended' && renderBusinessTable(companyPageData)}

            {/* 6. EXISTING BUSINESS CLAIM REQUESTS */}
            {activeTab === 'claims' && (
              <div className="card card-body">
                <div className="flex-between flex-wrap gap-2 mb-3">
                  <div>
                    <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                      Existing Business Claim Requests ({claimPageData.totalCount})
                    </h2>
                    <p className="text-xs text-muted mb-0">
                      Disputed or alternate-number claims require explicit admin verification before changing `owner_id`.
                    </p>
                  </div>
                  <select
                    className="form-control"
                    style={{ width: 'auto' }}
                    value={claimStatusFilter}
                    onChange={(e) => {
                      setClaimStatusFilter(e.target.value);
                      setClaimPage(1);
                    }}
                  >
                    <option value="pending">Pending Claims</option>
                    <option value="approved">Approved Claims</option>
                    <option value="rejected">Rejected Claims</option>
                    <option value="all">All Claims</option>
                  </select>
                </div>

                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Target Business</th>
                        <th>Requester (Verified OTP)</th>
                        <th>Evidence Notes</th>
                        <th>Method &amp; Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {claimPageData.items.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="text-center text-sm text-muted py-4">
                            No ownership claim requests matching this filter.
                          </td>
                        </tr>
                      ) : (
                        claimPageData.items.map((cl) => (
                          <tr key={cl.id}>
                            <td>
                              <div className="fw-600">
                                {cl.companySlug ? (
                                  <Link to={`/company/${cl.companySlug}`} target="_blank">{cl.companyName}</Link>
                                ) : (
                                  cl.companyName
                                )}
                              </div>
                              <div className="text-xs text-muted">
                                Stored Phone: {cl.companyPhone || '—'}
                              </div>
                              {(cl.isDisputed || cl.companyAlreadyClaimed) && (
                                <span className="badge badge-danger mt-1">Disputed / Already Claimed</span>
                              )}
                            </td>
                            <td>
                              <div className="fw-600">{cl.requesterName || 'Account'}</div>
                              <div className="text-xs text-muted">
                                Mobile: {cl.requesterPhone || '—'} | {cl.requesterDesignation || '—'}
                              </div>
                            </td>
                            <td className="text-xs">{cl.evidenceNotes || cl.adminNotes || '—'}</td>
                            <td>
                              <StatusBadge status={cl.status} />
                              <div className="text-xs text-muted mt-1">
                                {cl.verificationMethod === 'phone_otp_match' ? 'OTP Phone Match' : 'Admin Review'}
                              </div>
                            </td>
                            <td>
                              {cl.status === 'pending' ? (
                                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() =>
                                      setClaimDecisionModal({
                                        claim: cl,
                                        decision: 'approved',
                                        notes: 'Ownership documents and mobile contact verified.'
                                      })
                                    }
                                  >
                                    Approve Claim
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    style={{ color: 'var(--color-danger)' }}
                                    onClick={() =>
                                      setClaimDecisionModal({
                                        claim: cl,
                                        decision: 'rejected',
                                        notes: ''
                                      })
                                    }
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs text-muted">{formatDate(cl.createdAt)}</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <AdminPaginationBar
                  page={claimPageData.page}
                  totalPages={claimPageData.totalPages}
                  totalCount={claimPageData.totalCount}
                  label="claims"
                  onPageChange={setClaimPage}
                />
              </div>
            )}

            {/* 8. CATEGORIES */}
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
                                message: `Delete "${cat.name}" and its subcategories?`,
                                onConfirm: () =>
                                  runAdminAction(
                                    () => CategoryController.deleteCategory(cat.id),
                                    `Deleted category "${cat.name}".`
                                  )
                              })
                            }
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      {cat.subcategories?.length > 0 && (
                        <div
                          style={{
                            marginTop: '0.75rem',
                            paddingTop: '0.65rem',
                            borderTop: '1px solid var(--color-bg-muted)',
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '0.5rem'
                          }}
                        >
                          {cat.subcategories.map((sub) => (
                            <div
                              key={sub.id}
                              className="filter-chip"
                              style={{
                                backgroundColor: 'var(--color-bg-light)',
                                color: 'var(--color-text-primary)',
                                borderColor: 'var(--color-border)'
                              }}
                            >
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
                                onClick={() =>
                                  runAdminAction(
                                    () => CategoryController.deleteCategory(sub.id, cat.id),
                                    `Removed subcategory "${sub.name}".`
                                  )
                                }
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

            {/* 9. PRODUCTS & SERVICES */}
            {activeTab === 'products' && (
              <div className="card card-body">
                <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>
                  Listed Products &amp; Services ({productsPageData.totalCount})
                </h2>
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
                      {productsPageData.items.map((p) => (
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
                <AdminPaginationBar
                  page={productsPageData.page}
                  totalPages={productsPageData.totalPages}
                  totalCount={productsPageData.totalCount}
                  label="products"
                  onPageChange={setProdPage}
                />
              </div>
            )}

            {/* 10. CERTIFICATIONS */}
            {activeTab === 'certifications' && (
              <div className="card card-body">
                <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>
                  Submitted Certifications ({certsPageData.totalCount})
                </h2>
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
                      {certsPageData.items.map((cert) => (
                        <tr key={cert.id}>
                          <td className="fw-600">{cert.name}</td>
                          <td>{cert.companyName}</td>
                          <td>{cert.certificateNumber || '—'}</td>
                          <td>{cert.issuingAuthority || '—'}</td>
                          <td className="text-xs">
                            {formatDate(cert.issueDate)} – {formatDate(cert.expiryDate)}
                          </td>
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
                <AdminPaginationBar
                  page={certsPageData.page}
                  totalPages={certsPageData.totalPages}
                  totalCount={certsPageData.totalCount}
                  label="certifications"
                  onPageChange={setCertPage}
                />
              </div>
            )}

            {/* 11. CSV BULK IMPORT */}
            {activeTab === 'bulk_import' && (
              <div className="card card-body">
                <div className="flex-between flex-wrap gap-2 mb-3">
                  <div>
                    <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                      CSV Bulk Import (staging_companies_csv — {STAGING_CSV_COLUMNS.length} Columns)
                    </h2>
                    <p className="text-xs text-muted mb-0">
                      Validates headers &amp; rows, cleans &quot;Not provided&quot; placeholders, flags outstation/corrupted rows, parses <code>certifications</code>, and routes imported listings into the <strong>Pending Approval</strong> queue.
                    </p>
                  </div>
                  <div className="d-flex gap-2 flex-wrap">
                    <span className="badge badge-neutral" style={{ alignSelf: 'center' }}>
                      Tip: Save .xlsx as CSV UTF-8 before upload
                    </span>
                    <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      const csv = buildStagingCsvTemplate();
                      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'kovaigrowth_staging_template.csv';
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    Download Exact 23-Column CSV Template
                  </button>
                  </div>
                </div>

                {isLiveBackend && (
                  <div className="alert alert-info small mb-3">
                    <strong>Server-Verified Admin Import:</strong> Runs through the authenticated{' '}
                    <code>admin-bulk-import</code> Supabase Edge Function (which verifies your active Google Admin session in PostgreSQL and inserts{' '}
                    <code>pending</code> companies for approval review).
                  </div>
                )}

                <div className="grid-2 mb-3">
                  <div className="form-group mb-0">
                    <label className="form-label" htmlFor="csv-batch-name">Batch Label</label>
                    <input
                      id="csv-batch-name"
                      type="text"
                      className="form-control"
                      value={csvBatchName}
                      onChange={(e) => setCsvBatchName(e.target.value)}
                    />
                  </div>
                  <div className="form-group mb-0">
                    <label className="form-label" htmlFor="csv-file-input">Select CSV File</label>
                    <input
                      id="csv-file-input"
                      type="file"
                      accept=".csv,text/csv"
                      className="form-control"
                      onChange={(e) => handleCsvFileSelect(e.target.files?.[0])}
                    />
                  </div>
                </div>

                <div className="text-xs text-muted mb-3">
                  <strong>Expected Columns ({STAGING_CSV_COLUMNS.length}):</strong>{' '}
                  <code>{STAGING_CSV_COLUMNS.join(', ')}</code>
                </div>

                {csvValidation && (
                  <div>
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 p-3 rounded border bg-light">
                      <div className="small">
                        <strong>{csvFileName || 'CSV File'}</strong>: {csvValidation.totalRows} total |{' '}
                        <span className="text-success fw-600">{csvValidation.validRows.length} valid</span> |{' '}
                        <span className="text-danger fw-600">{csvValidation.invalidRows.length} skipped/invalid</span> |{' '}
                        <span className="text-warning fw-600">{csvValidation.duplicateRows.length} duplicates</span>
                        {csvValidation.warningRows?.length > 0 && (
                          <>
                            {' '}| <span className="text-info fw-600">{csvValidation.warningRows.length} cleaned/warnings</span>
                          </>
                        )}
                      </div>
                      <div className="d-flex gap-2 flex-wrap">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={csvImporting}
                          onClick={() => {
                            setCsvValidation(null);
                            setCsvFileName('');
                            setCsvResult(null);
                          }}
                        >
                          Cancel Preview
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-primary btn-sm"
                          disabled={csvImporting || !csvValidation.isHeaderValid || csvValidation.validRows.length === 0}
                          onClick={async () => {
                            setCsvImporting(true);
                            setCsvResult(null);
                            try {
                              const res = await CompanyController.stageAndImportCsvDirect(
                                csvValidation.validRows,
                                csvBatchName,
                                false
                              );
                              setCsvResult(res);
                              await loadCoreAndActiveTab();
                              showToast({
                                type: 'success',
                                title: 'Imported to Pending Approvals',
                                message: `Imported ${res.importedCount} listing(s) into 1. Pending Approvals.`
                              });
                            } catch (err) {
                              showToast({
                                type: 'error',
                                title: 'Direct Database Import Failed',
                                message: err?.message || 'Ensure COMPLETE_SINGLE_FIX.sql has been executed.'
                              });
                            } finally {
                              setCsvImporting(false);
                            }
                          }}
                        >
                          <Upload size={14} />{' '}
                          {csvImporting
                            ? 'Importing...'
                            : `Import ${csvValidation.validRows.length} to Pending`}
                        </button>
                        <button
                          type="button"
                          className="btn btn-green btn-sm"
                          disabled={csvImporting || !csvValidation.isHeaderValid || csvValidation.validRows.length === 0}
                          onClick={async () => {
                            setCsvImporting(true);
                            setCsvResult(null);
                            try {
                              const res = await CompanyController.stageAndImportCsvDirect(
                                csvValidation.validRows,
                                csvBatchName,
                                true
                              );
                              setCsvResult(res);
                              await loadCoreAndActiveTab();
                              showToast({
                                type: 'success',
                                title: 'Imported & Live in Explore Businesses',
                                message: `Imported and approved ${res.importedCount} listing(s). They now appear in Explore Businesses.`
                              });
                            } catch (err) {
                              showToast({
                                type: 'error',
                                title: 'Bulk Import Failed',
                                message: err?.message || 'Ensure COMPLETE_SINGLE_FIX.sql has been executed.'
                              });
                            } finally {
                              setCsvImporting(false);
                            }
                          }}
                        >
                          <CheckCircle2 size={14} />{' '}
                          {csvImporting
                            ? 'Processing...'
                            : `Import & Show in Explore Businesses (${csvValidation.validRows.length})`}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={csvImporting || !csvValidation.isHeaderValid || csvValidation.validRows.length === 0}
                          onClick={async () => {
                            setCsvImporting(true);
                            setCsvResult(null);
                            try {
                              const res = await CompanyController.bulkImportCsv(
                                csvValidation.validRows,
                                csvBatchName
                              );
                              setCsvResult(res);
                              await loadCoreAndActiveTab();
                              showToast({
                                type: 'success',
                                title: 'Edge Function Import Processed',
                                message: `Imported ${res.importedCount} listing(s) into Pending Approval queue.`
                              });
                            } catch (err) {
                              showToast({
                                type: 'error',
                                title: 'Edge Function Unavailable',
                                message: err?.message || 'Unable to reach admin-bulk-import Edge Function.'
                              });
                            } finally {
                              setCsvImporting(false);
                            }
                          }}
                        >
                          Via Edge Function
                        </button>
                      </div>
                    </div>

                    {csvValidation.missingTemplateHeaders.length > 0 && (
                      <div className="alert alert-warning small py-2 mb-3">
                        Template columns absent in file:{' '}
                        <code>{csvValidation.missingTemplateHeaders.join(', ')}</code>
                      </div>
                    )}

                    {csvValidation.invalidRows.length > 0 && (
                      <div className="alert alert-danger small mb-3">
                        <div className="fw-600 mb-1">
                          Invalid Rows ({csvValidation.invalidRows.length} — not submitted):
                        </div>
                        <ul className="mb-0 ps-3">
                          {csvValidation.invalidRows.slice(0, 15).map((inv) => (
                            <li key={inv.rowNumber}>
                              Row #{inv.rowNumber} ({inv.name}): {inv.issues.join(' ')}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {csvValidation.duplicateRows.length > 0 && (
                      <div className="alert alert-warning small mb-3">
                        <div className="fw-600 mb-1">
                          Duplicate Warnings ({csvValidation.duplicateRows.length}):
                        </div>
                        <ul className="mb-0 ps-3">
                          {csvValidation.duplicateRows.slice(0, 10).map((dup) => (
                            <li key={dup.rowNumber}>
                              Row #{dup.rowNumber} ({dup.name}): {dup.reason}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {csvValidation.warningRows?.length > 0 && (
                      <div className="alert alert-info small mb-3">
                        <div className="fw-600 mb-1">
                          Data Cleaned &amp; Non-Coimbatore Review Notes ({csvValidation.warningRows.length} rows — still ready to import):
                        </div>
                        <ul className="mb-0 ps-3">
                          {csvValidation.warningRows.slice(0, 15).map((warn) => (
                            <li key={warn.rowNumber}>
                              Row #{warn.rowNumber} ({warn.name}): {warn.warnings.join(' ')}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {csvValidation.validRows.length > 0 && (
                      <div className="table-wrap mb-3">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Name</th>
                              <th>Category</th>
                              <th>City / District</th>
                              <th>Certifications</th>
                              <th>Phone</th>
                              <th>Plan</th>
                            </tr>
                          </thead>
                          <tbody>
                            {csvValidation.validRows.slice(0, 8).map((r, i) => (
                              <tr key={i}>
                                <td className="fw-600">{r.name}</td>
                                <td>{r.category_name || '—'}</td>
                                <td>{[r.city, r.district].filter(Boolean).join(', ') || '—'}</td>
                                <td>{r.certifications || '—'}</td>
                                <td>{r.phone || '—'}</td>
                                <td>{r.payment_plan || 'free'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {csvResult && (
                  <div className="card card-body bg-light mt-3">
                    <div className="fw-600 mb-2">
                      Import Batch Completed — Summary
                    </div>
                    <div className="small mb-2">
                      {csvResult.autoApproved ? 'Imported & Approved Live:' : 'Imported (Pending Admin Approval):'}{' '}
                      <strong>{csvResult.importedCount}</strong> |
                      Duplicates Skipped: <strong>{csvResult.skippedDuplicates || 0}</strong> |
                      Failed on Server: <strong>{csvResult.failedRows?.length || 0}</strong>
                    </div>
                    {csvResult.failedRows?.length > 0 && (
                      <div className="alert alert-danger small mb-0">
                        <div className="fw-600 mb-1">Preserved Failed Rows:</div>
                        <ul className="mb-0 ps-3">
                          {csvResult.failedRows.map((fr, idx) => (
                            <li key={idx}>
                              Row #{fr.index} ({fr.name}): {fr.error}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                <hr className="my-4" />

                {/* Live Supabase Staging Table Browser */}
                <div>
                  <div className="flex-between flex-wrap gap-2 mb-3">
                    <div>
                      <h3 style={{ fontSize: '1.05rem', margin: 0 }}>
                        Supabase Staging Table (<code>staging_companies_csv</code>)
                      </h3>
                      <p className="text-xs text-muted mb-0">
                        Rows uploaded directly in Supabase Table Editor land here with <code>imported = false</code>, then move via <code>import_batches</code> into <code>companies</code> (<code>companies.import_batch_id</code> + <code>imported_company_id</code>).
                      </p>
                    </div>
                    <div className="d-flex gap-2 flex-wrap">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={loadCoreAndActiveTab}
                      >
                        <RefreshCw size={14} /> Refresh Staging
                      </button>
                      {stagingPageData.pendingCount > 0 && (
                        <>
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            disabled={stagingProcessing}
                            onClick={async () => {
                              setStagingProcessing(true);
                              try {
                                const res = await CompanyController.processExistingStagingCsv({
                                  batchName: csvBatchName || 'Staged Table Import',
                                  autoApprove: false
                                });
                                await loadCoreAndActiveTab();
                                showToast({
                                  type: 'success',
                                  title: 'Moved to Pending Approvals',
                                  message: `${res.importedCount} row(s) moved from staging_companies_csv to companies (pending).`
                                });
                              } catch (err) {
                                showToast({
                                  type: 'error',
                                  title: 'Staging Processing Failed',
                                  message: err?.message || 'Unable to process staged rows.'
                                });
                              } finally {
                                setStagingProcessing(false);
                              }
                            }}
                          >
                            Move Pending to Review ({stagingPageData.pendingCount})
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={stagingProcessing}
                            onClick={async () => {
                              setStagingProcessing(true);
                              try {
                                const res = await CompanyController.processExistingStagingCsv({
                                  batchName: csvBatchName || 'Staged Table Publish',
                                  autoApprove: true
                                });
                                await loadCoreAndActiveTab();
                                showToast({
                                  type: 'success',
                                  title: 'Imported & Approved Live',
                                  message: `${res.importedCount} listing(s) moved from staging_companies_csv and published live.`
                                });
                              } catch (err) {
                                showToast({
                                  type: 'error',
                                  title: 'Staging Publish Failed',
                                  message: err?.message || 'Unable to publish staged rows.'
                                });
                              } finally {
                                setStagingProcessing(false);
                              }
                            }}
                          >
                            Import &amp; Approve All ({stagingPageData.pendingCount})
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                    <div className="d-flex gap-2 flex-wrap">
                      {[
                        { key: 'all', label: `All (${stagingPageData.totalCount})` },
                        { key: 'pending', label: `Pending Staging (${stagingPageData.pendingCount})` },
                        { key: 'imported', label: `Moved to Companies (${stagingPageData.importedCount})` }
                      ].map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          className={`btn btn-sm ${stagingFilter === opt.key ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => {
                            setStagingFilter(opt.key);
                            setStagingPage(1);
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      className="form-control"
                      style={{ width: 250 }}
                      placeholder="Filter staged name, city, phone..."
                      value={stagingSearch}
                      onChange={(e) => {
                        setStagingSearch(e.target.value);
                        setStagingPage(1);
                      }}
                    />
                  </div>

                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Row UUID</th>
                          <th>Staged Business</th>
                          <th>City / District</th>
                          <th>Phone &amp; Plan</th>
                          <th>Staging Status</th>
                          <th>Connected Listing (<code>companies</code>)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stagingPageData.items.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center text-sm text-muted py-4">
                              No rows found in <code>staging_companies_csv</code> for this filter. Upload a CSV above or insert rows into Supabase <code>staging_companies_csv</code>.
                            </td>
                          </tr>
                        ) : (
                          stagingPageData.items.map((st) => (
                            <tr key={st.rowUuid}>
                              <td className="text-xs text-muted">
                                <code>{String(st.rowUuid || '').slice(0, 8)}</code>
                              </td>
                              <td>
                                <div className="fw-600">{st.name}</div>
                                <div className="text-xs text-muted">
                                  {st.categoryName || st.businessType || '—'}
                                </div>
                              </td>
                              <td className="text-sm">
                                {[st.city, st.district].filter(Boolean).join(', ') || '—'}
                              </td>
                              <td className="text-xs">
                                <div>{st.phone || '—'}</div>
                                <span className="badge badge-neutral text-capitalize mt-1">
                                  {st.paymentPlan || 'free'}
                                </span>
                              </td>
                              <td>
                                {st.imported ? (
                                  <span className="badge badge-verified">Imported to Companies</span>
                                ) : (
                                  <span className="badge badge-warning">Pending Import</span>
                                )}
                              </td>
                              <td className="text-xs">
                                {st.importedCompanySlug ? (
                                  <div className="d-flex flex-column gap-1 align-items-start">
                                    <Link to={`/company/${st.importedCompanySlug}`} className="fw-600">
                                      {st.importedCompanyName || st.name}
                                    </Link>
                                    {st.importedCompanyStatus && (
                                      <StatusBadge status={st.importedCompanyStatus} />
                                    )}
                                  </div>
                                ) : st.imported ? (
                                  <span className="text-muted">Processed (Skipped duplicate / invalid)</span>
                                ) : (
                                  <span className="text-muted">Waiting in staging</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <AdminPaginationBar
                    page={stagingPageData.page}
                    totalPages={stagingPageData.totalPages}
                    totalCount={stagingPageData.filteredCount}
                    label="staged rows"
                    onPageChange={setStagingPage}
                  />
                </div>
              </div>
            )}

            {/* 12. IMPORT HISTORY */}
            {activeTab === 'import_history' && (
              <div className="card card-body">
                <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>
                  CSV Import History ({importBatchesData.totalCount})
                </h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Batch Name</th>
                        <th>Source</th>
                        <th>Total Rows</th>
                        <th>Imported Rows</th>
                        <th>Uploaded By</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {importBatchesData.items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center text-sm text-muted py-4">
                            No bulk import batches recorded yet.
                          </td>
                        </tr>
                      ) : (
                        importBatchesData.items.map((b) => (
                          <tr key={b.id}>
                            <td className="fw-600">{b.batchName}</td>
                            <td className="text-xs">{b.sourceFile}</td>
                            <td>{b.totalRows}</td>
                            <td>{b.importedRows}</td>
                            <td>{b.uploaderName || 'Admin'}</td>
                            <td className="text-xs">{formatDate(b.createdAt)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <AdminPaginationBar
                  page={importBatchesData.page}
                  totalPages={importBatchesData.totalPages}
                  totalCount={importBatchesData.totalCount}
                  label="import batches"
                  onPageChange={setBatchPage}
                />
              </div>
            )}

            {/* 13. CUSTOMER ENQUIRIES */}
            {activeTab === 'enquiries' && (
              <div className="card card-body">
                <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>
                  Customer Enquiries ({enquiriesPageData.totalCount})
                </h2>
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
                      {enquiriesPageData.items.map((e) => (
                        <tr key={e.id}>
                          <td>
                            <div className="fw-600">{e.customerName}</div>
                            <div className="text-xs text-muted">{e.phone}</div>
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
                <AdminPaginationBar
                  page={enquiriesPageData.page}
                  totalPages={enquiriesPageData.totalPages}
                  totalCount={enquiriesPageData.totalCount}
                  label="enquiries"
                  onPageChange={setEnqPage}
                />
              </div>
            )}

            {/* 14. USER MANAGEMENT */}
            {activeTab === 'users' && (
              <div className="card card-body">
                <div className="flex-between flex-wrap gap-2 mb-3">
                  <div>
                    <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                      User Management ({usersPageData.totalCount})
                    </h2>
                    <p className="text-xs text-muted mb-0">
                      All public accounts start as Customers. Keep Admin role strictly limited to authorized operators.
                    </p>
                  </div>
                  <div className="d-flex gap-2 flex-wrap">
                    <input
                      type="text"
                      className="form-control"
                      style={{ width: 220 }}
                      placeholder="Search name or mobile..."
                      value={userSearch}
                      onChange={(e) => {
                        setUserSearch(e.target.value);
                        setUserPage(1);
                      }}
                    />
                    <select
                      className="form-control"
                      style={{ width: 'auto' }}
                      value={userRoleFilter}
                      onChange={(e) => {
                        setUserRoleFilter(e.target.value);
                        setUserPage(1);
                      }}
                    >
                      <option value="all">All Roles</option>
                      <option value={USER_ROLES.CUSTOMER}>Customer</option>
                      <option value={USER_ROLES.OWNER}>Owner</option>
                      <option value="staff">Staff</option>
                      <option value={USER_ROLES.ADMIN}>Admin</option>
                    </select>
                  </div>
                </div>

                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Mobile &amp; Source</th>
                        <th>Role</th>
                        <th>Active</th>
                        <th>Joined</th>
                        <th>Admin Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usersPageData.items.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <div className="fw-600">{u.fullName || 'Unnamed User'}</div>
                            {u.email && <div className="text-xs text-muted">{u.email}</div>}
                          </td>
                          <td>
                            <div>{u.mobile || '—'}</div>
                            {u.referralSource && (
                              <div className="text-xs text-primary fw-600">
                                Source: {u.referralSource}
                                {u.referralDetail ? ` (${u.referralDetail})` : ''}
                              </div>
                            )}
                          </td>
                          <td>
                            <select
                              className="form-control"
                              style={{ width: 'auto', padding: '0.18rem 0.45rem', fontSize: '0.78rem' }}
                              value={u.role}
                              disabled={u.id === user?.id}
                              onChange={(e) => {
                                const nextRole = e.target.value;
                                runAdminAction(
                                  () => UserController.adminUpdateUser(u.id, { role: nextRole }),
                                  `Updated ${u.fullName || u.mobile} role to ${nextRole}.`
                                );
                              }}
                            >
                              <option value={USER_ROLES.CUSTOMER}>Customer</option>
                              <option value={USER_ROLES.OWNER}>Owner</option>
                              <option value="staff">Staff</option>
                              <option value={USER_ROLES.ADMIN}>Admin</option>
                            </select>
                          </td>
                          <td>
                            <StatusBadge status={u.isActive ? 'active' : 'suspended'} />
                          </td>
                          <td className="text-xs">{formatDate(u.createdAt)}</td>
                          <td>
                            {u.id !== user?.id && (
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                onClick={() =>
                                  runAdminAction(
                                    () => UserController.adminUpdateUser(u.id, { isActive: !u.isActive }),
                                    `User account ${u.isActive ? 'deactivated' : 'activated'}.`
                                  )
                                }
                              >
                                {u.isActive ? 'Deactivate' : 'Activate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <AdminPaginationBar
                  page={usersPageData.page}
                  totalPages={usersPageData.totalPages}
                  totalCount={usersPageData.totalCount}
                  label="users"
                  onPageChange={setUserPage}
                />
              </div>
            )}

            {/* 15. ADMIN ACTIVITY / AUDIT HISTORY */}
            {activeTab === 'audit_logs' && (
              <div className="card card-body">
                <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>
                  Admin Activity &amp; Audit History ({auditLogsData.totalCount})
                </h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Timestamp</th>
                        <th>Admin / Actor</th>
                        <th>Action</th>
                        <th>Target</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditLogsData.items.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="text-center text-sm text-muted py-4">
                            No admin activity logged yet.
                          </td>
                        </tr>
                      ) : (
                        auditLogsData.items.map((log) => (
                          <tr key={log.id}>
                            <td className="text-xs">{formatDate(log.createdAt)}</td>
                            <td className="fw-600">{log.adminName}</td>
                            <td><span className="badge badge-neutral">{log.action}</span></td>
                            <td>
                              <div className="fw-600 text-sm">{log.targetName || log.targetId}</div>
                              <div className="text-xs text-muted">{log.targetType}</div>
                            </td>
                            <td className="text-xs text-muted">
                              <code>{JSON.stringify(log.details)}</code>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                <AdminPaginationBar
                  page={auditLogsData.page}
                  totalPages={auditLogsData.totalPages}
                  totalCount={auditLogsData.totalCount}
                  label="audit entries"
                  onPageChange={setAuditPage}
                />
              </div>
            )}

            {/* 16. CLICK ANALYTICS (company_click_events) */}
            {activeTab === 'clicks' && (
              <>
                <div className="stat-cards-grid">
                  <StatCard label="Call Now Clicks" value={clickAnalyticsData.totalCallClicks} icon={Phone} accentColor="var(--color-primary)" />
                  <StatCard label="WhatsApp Clicks" value={clickAnalyticsData.totalWhatsappClicks} icon={MessageCircle} accentColor="var(--color-whatsapp)" />
                  <StatCard label="Total Tracked Clicks" value={clickAnalyticsData.totalClicks} icon={MousePointerClick} accentColor="var(--color-accent-hover)" />
                  <StatCard label="Businesses Clicked" value={clickAnalyticsData.uniqueCompaniesClicked} icon={Building2} />
                </div>

                <div className="card card-body">
                  <div className="flex-between flex-wrap gap-2 mb-3">
                    <div>
                      <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                        Clicks by Business (<code>company_click_events</code>)
                      </h2>
                      <p className="text-xs text-muted mb-0">
                        Tracks authenticated customer clicks on Call Now and WhatsApp buttons (insert-only RLS for signed-in users; measures intent clicks, not telecom call duration).
                      </p>
                    </div>
                    <button type="button" className="btn btn-outline btn-sm" onClick={loadCoreAndActiveTab}>
                      <RefreshCw size={14} /> Refresh
                    </button>
                  </div>

                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Business Name</th>
                          <th>City / Area</th>
                          <th>Call Clicks</th>
                          <th>WhatsApp Clicks</th>
                          <th>Total Clicks</th>
                          <th>Last Clicked</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clickAnalyticsData.topCompanies.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center text-sm text-muted py-4">
                              No click events logged yet. Signed-in clicks on Call Now or WhatsApp buttons will appear here.
                            </td>
                          </tr>
                        ) : (
                          clickAnalyticsData.topCompanies.map((item) => (
                            <tr key={item.companyId}>
                              <td className="fw-600">
                                {item.companySlug ? (
                                  <Link to={`/company/${item.companySlug}`}>{item.companyName}</Link>
                                ) : (
                                  item.companyName
                                )}
                              </td>
                              <td className="text-sm">
                                {[item.area, item.city].filter(Boolean).join(', ') || 'Coimbatore'}
                              </td>
                              <td>
                                <span className="badge badge-primary">{item.callClicks}</span>
                              </td>
                              <td>
                                <span className="badge badge-verified">{item.whatsappClicks}</span>
                              </td>
                              <td className="fw-700">{item.totalClicks}</td>
                              <td className="text-xs text-muted">{formatDate(item.lastClickedAt)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <AdminPaginationBar
                    page={clickAnalyticsData.page}
                    totalPages={clickAnalyticsData.totalPages}
                    totalCount={clickAnalyticsData.totalCompaniesCount}
                    label="businesses"
                    onPageChange={setClickPage}
                  />
                </div>

                <div className="card card-body">
                  <h2 style={{ fontSize: '1.1rem', marginBottom: '0.75rem' }}>
                    Recent Individual Click Log (Latest 25)
                  </h2>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Timestamp</th>
                          <th>Target Business</th>
                          <th>Channel</th>
                          <th>Signed-in User</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clickAnalyticsData.recentEvents.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="text-center text-sm text-muted py-4">
                              No recent click events recorded.
                            </td>
                          </tr>
                        ) : (
                          clickAnalyticsData.recentEvents.map((ev) => (
                            <tr key={ev.id}>
                              <td className="text-xs text-muted">{formatDate(ev.createdAt)}</td>
                              <td className="fw-600">
                                {ev.companySlug ? (
                                  <Link to={`/company/${ev.companySlug}`}>{ev.companyName}</Link>
                                ) : (
                                  ev.companyName
                                )}
                              </td>
                              <td>
                                <span className={`badge ${ev.channel === 'whatsapp' ? 'badge-verified' : 'badge-primary'}`}>
                                  {ev.channel === 'whatsapp' ? 'WhatsApp' : 'Call Now'}
                                </span>
                              </td>
                              <td className="text-sm">{ev.userName}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* FEATURED & KEYWORD PLACEMENTS */}
            {activeTab === 'featured' && (
              <>
                <div className="card card-body">
                  <h2 style={{ fontSize: '1.15rem', marginBottom: '0.4rem' }}>Featured &amp; Verified Listings Management</h2>
                  <p className="text-xs text-muted" style={{ marginBottom: '1rem' }}>
                    Manage verification and featured placement for approved listings ({stats.featuredBusinesses} featured).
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
                        {companyPageData.items.map((c) => (
                          <tr key={c.id}>
                            <td className="fw-600">{c.name}</td>
                            <td>{c.primaryBranch.city || '—'}</td>
                            <td>
                              <button
                                type="button"
                                className={`btn btn-sm ${c.isVerified ? 'btn-primary' : 'btn-outline'}`}
                                onClick={() =>
                                  runAdminAction(
                                    () => CompanyController.toggleVerified(c.id, !c.isVerified),
                                    `Updated verification status for ${c.name}.`
                                  )
                                }
                              >
                                {c.isVerified ? 'Verified ✓' : 'Mark Verified'}
                              </button>
                            </td>
                            <td>
                              <button
                                type="button"
                                className={`btn btn-sm ${c.isFeatured ? 'btn-accent' : 'btn-outline'}`}
                                onClick={() =>
                                  runAdminAction(
                                    () => CompanyController.toggleFeatured(c.id, !c.isFeatured),
                                    `Updated featured placement for ${c.name}.`
                                  )
                                }
                              >
                                {c.isFeatured ? 'Featured ★' : 'Set Featured'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <AdminPaginationBar
                    page={companyPageData.page}
                    totalPages={companyPageData.totalPages}
                    totalCount={companyPageData.totalCount}
                    label="approved businesses"
                    onPageChange={setBizPage}
                  />
                </div>

                <div className="card card-body">
                  <div className="flex-between" style={{ marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <h2 style={{ fontSize: '1.15rem', margin: 0 }}>
                        Keyword Placement Slots (Positions 1 to 5 Shared Rotation)
                      </h2>
                      <p className="text-xs text-muted mb-0 mt-1">
                        Businesses in Position #1 always appear at the top for that keyword. Multiple businesses in the same slot share top visibility via per-search rotation.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        const today = new Date();
                        const startIso = today.toISOString().slice(0, 10);
                        const endObj = new Date(today);
                        endObj.setMonth(endObj.getMonth() + 6);
                        const endIso = endObj.toISOString().slice(0, 10);
                        setPlacementModal({
                          companyId: featuredApprovedOptions[0]?.id || '',
                          keyword: '',
                          positionSlot: 1,
                          priority: 1,
                          tier: 'primary',
                          startDate: startIso,
                          expiryDate: endIso,
                          isActive: true
                        });
                      }}
                    >
                      <Plus size={15} /> Add Keyword Placement
                    </button>
                  </div>

                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Position Slot</th>
                          <th>Tier</th>
                          <th>Company</th>
                          <th>Target Keyword</th>
                          <th>Window</th>
                          <th>Active</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {placements.map((pl) => {
                          const slot = Math.min(5, Math.max(1, Number(pl.positionSlot || pl.priority || 1)));
                          const kwNorm = String(pl.keyword || '').trim().toLowerCase();
                          const sharedCount = placements.filter(
                            (other) =>
                              other.isActive &&
                              String(other.keyword || '').trim().toLowerCase() === kwNorm &&
                              Math.min(5, Math.max(1, Number(other.positionSlot || other.priority || 1))) === slot
                          ).length;
                          return (
                          <tr key={pl.id}>
                            <td className="fw-600">
                              <div>Position #{slot}</div>
                              {pl.isActive && sharedCount > 1 && (
                                <span className="badge badge-neutral mt-1">
                                  Shared Rotating ({sharedCount})
                                </span>
                              )}
                            </td>
                            <td>
                              <span className="badge badge-neutral text-capitalize">
                                {pl.tier || (slot === 1 ? 'primary' : 'priority')}
                              </span>
                            </td>
                            <td>
                              <div className="fw-600">{pl.companyName}</div>
                              <div className="text-xs text-muted">{pl.city || 'Coimbatore'}</div>
                            </td>
                            <td><span className="badge badge-primary">{pl.keyword}</span></td>
                            <td className="text-xs">{formatDate(pl.startDate)} to {formatDate(pl.expiryDate)}</td>
                            <td><StatusBadge status={pl.isActive ? 'active' : 'inactive'} /></td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.4rem' }}>
                                <button
                                  type="button"
                                  className="btn btn-outline btn-sm"
                                  onClick={() =>
                                    setPlacementModal({
                                      ...pl,
                                      positionSlot: slot,
                                      priority: slot,
                                      tier: pl.tier || (slot === 1 ? 'primary' : 'priority')
                                    })
                                  }
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  style={{ color: 'var(--color-danger)' }}
                                  onClick={() =>
                                    runAdminAction(
                                      () => CompanyController.removeKeywordPlacement(pl.id),
                                      'Keyword placement removed.'
                                    )
                                  }
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* REPORTS */}
            {activeTab === 'reports' && (
              <div className="card card-body">
                <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Directory Distribution Report</h2>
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
                <h2 style={{ fontSize: '1.15rem', marginBottom: '0.75rem' }}>Admin Security Controls</h2>
                <div className="demo-banner mb-3">
                  <ShieldCheck size={16} />
                  <span>
                    Admin access is enforced server-side via Supabase Auth (<code>auth.uid()</code>), <code>profiles.role = &apos;admin&apos;</code> AND <code>is_active = true</code>, and Row Level Security. Assign the initial 3–4 operator admins manually via Supabase SQL Editor after they sign in with Google.
                  </span>
                </div>
                <p className="text-sm text-muted mb-0">
                  {isLiveBackend
                    ? 'Connected to live Supabase PostgreSQL database with Google OAuth sign-in, RLS role enforcement, and pending approval workflows.'
                    : 'Running in explicit local mock mode.'}
                </p>
              </div>
            )}
          </>
        )}

        {/* Review Full Submission Modal (Section 6 details) */}
        <Modal
          isOpen={Boolean(reviewCompany)}
          onClose={() => setReviewCompany(null)}
          title={`Review Submission: ${reviewCompany?.name || ''}`}
          maxWidth={720}
        >
          {reviewCompany && (
            <div>
              <div className="flex-between mb-3">
                <div className="d-flex gap-2 flex-wrap">
                  <StatusBadge status={reviewCompany.status} />
                  <span className={`badge ${reviewCompany.isClaimed ? 'badge-primary' : 'badge-neutral'}`}>
                    {reviewCompany.isClaimed ? 'Claimed' : 'Unclaimed'}
                  </span>
                </div>
                <Link to={`/company/${reviewCompany.slug}`} target="_blank" className="text-sm fw-600">
                  Open Public View
                </Link>
              </div>

              <div className="mb-3">
                <div className="text-xs text-muted fw-600">DESCRIPTION</div>
                <p className="text-sm mb-1"><strong>{reviewCompany.shortProfile}</strong></p>
                <p className="text-sm text-muted mb-0">{reviewCompany.description || '—'}</p>
              </div>

              <div className="grid-2 text-sm mb-3">
                <div><strong>Categories:</strong> {reviewCompany.categories?.map((c) => c.name).join(', ') || '—'}</div>
                <div><strong>Owner ID:</strong> <code>{reviewCompany.ownerId || 'Unclaimed (CSV)'}</code></div>
                <div><strong>Phone / WhatsApp:</strong> {reviewCompany.phone || '—'} / {reviewCompany.whatsapp || '—'}</div>
                <div><strong>Email / Website:</strong> {reviewCompany.email || '—'} / {reviewCompany.website || '—'}</div>
                <div>
                  <strong>Address:</strong>{' '}
                  {[reviewCompany.primaryBranch.addressLine, reviewCompany.primaryBranch.area, reviewCompany.primaryBranch.city, reviewCompany.primaryBranch.district, reviewCompany.primaryBranch.pincode]
                    .filter(Boolean)
                    .join(', ') || '—'}
                </div>
                <div>
                  <strong>Contact Person:</strong> {reviewCompany.primaryContact.name || '—'} ({reviewCompany.primaryContact.designation || '—'})
                </div>
                <div><strong>Submitted Date:</strong> {formatDate(reviewCompany.createdAt)}</div>
                <div>
                  <strong>Verified Info:</strong>{' '}
                  {reviewCompany.isVerified && reviewCompany.verifiedBy
                    ? `${reviewCompany.verifiedBy} (${formatDate(reviewCompany.verifiedAt)})`
                    : 'Not yet verified'}
                </div>
              </div>

              <div className="text-sm mb-2">
                <strong>Products &amp; Services ({reviewCompany.products?.length || 0}):</strong>{' '}
                {reviewCompany.products?.map((p) => `${p.name} (${p.priceRange || 'PoR'})`).join(', ') || 'None'}
              </div>

              <div className="text-sm mb-3">
                <strong>Certifications ({reviewCompany.certifications?.length || 0}):</strong>{' '}
                {reviewCompany.certifications?.map((c) => c.name).join(', ') || 'None'}
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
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
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setCorrectionTarget(reviewCompany);
                    setCorrectionNotes(reviewCompany.correctionNotes || '');
                    setReviewCompany(null);
                  }}
                >
                  Request Corrections
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    setRejectTarget(reviewCompany);
                    setRejectReason('');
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
              <label className="form-label" htmlFor="reject-reason">Rejection Reason (Visible to Owner)</label>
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

        {/* Request Corrections Modal */}
        <Modal
          isOpen={Boolean(correctionTarget)}
          onClose={() => setCorrectionTarget(null)}
          title={`Request Corrections: ${correctionTarget?.name || ''}`}
          maxWidth={460}
        >
          <form onSubmit={handleCorrectionsSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="correction-notes">Correction Instructions for Owner</label>
              <textarea
                id="correction-notes"
                rows={3}
                className="form-control"
                required
                value={correctionNotes}
                onChange={(e) => setCorrectionNotes(e.target.value)}
                placeholder="Specify missing certificate details, address updates, or product descriptions..."
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Send Correction Request
            </button>
          </form>
        </Modal>

        {/* Claim Moderation Modal */}
        <Modal
          isOpen={Boolean(claimDecisionModal)}
          onClose={() => setClaimDecisionModal(null)}
          title={
            claimDecisionModal?.decision === 'approved'
              ? `Approve Claim: ${claimDecisionModal?.claim?.companyName}`
              : `Reject Claim: ${claimDecisionModal?.claim?.companyName}`
          }
          maxWidth={480}
        >
          {claimDecisionModal && (
            <form onSubmit={handleClaimModerationSubmit}>
              <div className="small mb-3">
                Requester: <strong>{claimDecisionModal.claim.requesterName}</strong> ({claimDecisionModal.claim.requesterPhone})
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="claim-admin-notes">Admin Verification Notes</label>
                <textarea
                  id="claim-admin-notes"
                  rows={3}
                  className="form-control"
                  required={claimDecisionModal.decision === 'rejected'}
                  value={claimDecisionModal.notes}
                  onChange={(e) => setClaimDecisionModal((p) => ({ ...p, notes: e.target.value }))}
                  placeholder="Document how ownership was verified or why the request was declined..."
                />
              </div>
              <button
                type="submit"
                className={`btn ${claimDecisionModal.decision === 'approved' ? 'btn-primary' : 'btn-danger'}`}
                style={{ width: '100%' }}
              >
                {claimDecisionModal.decision === 'approved' ? 'Confirm Ownership Link' : 'Confirm Claim Rejection'}
              </button>
            </form>
          )}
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
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Payment Plan</label>
                  <select
                    className="form-control"
                    value={editCompanyModal.paymentPlan || 'free'}
                    onChange={(e) => setEditCompanyModal((c) => ({ ...c, paymentPlan: e.target.value }))}
                  >
                    {Object.entries(PAYMENT_PLANS).map(([k, cfg]) => (
                      <option key={k} value={k}>
                        {cfg.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Promoted Until (paid_until)</label>
                  <input
                    type="date"
                    className="form-control"
                    disabled={!editCompanyModal.paymentPlan || editCompanyModal.paymentPlan === 'free'}
                    value={editCompanyModal.paidUntil ? String(editCompanyModal.paidUntil).slice(0, 10) : ''}
                    onChange={(e) => setEditCompanyModal((c) => ({ ...c, paidUntil: e.target.value }))}
                  />
                </div>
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
          title="Keyword Ranking Placement (Positions 1 to 5)"
        >
          {placementModal && (() => {
            const activeSlot = Math.min(5, Math.max(1, Number(placementModal.positionSlot || placementModal.priority || 1)));
            const typedKw = String(placementModal.keyword || '').trim().toLowerCase();
            const sameKeywordHolders = typedKw
              ? placements.filter(
                  (p) =>
                    p.id !== placementModal.id &&
                    p.isActive &&
                    String(p.keyword || '').trim().toLowerCase() === typedKw
                )
              : [];
            const selectedSlotHolders = sameKeywordHolders.filter(
              (p) => Math.min(5, Math.max(1, Number(p.positionSlot || p.priority || 1))) === activeSlot
            );
            return (
            <form onSubmit={handleSavePlacement}>
              <div className="form-group">
                <label className="form-label">Company</label>
                <select
                  className="form-control"
                  value={placementModal.companyId}
                  onChange={(e) => setPlacementModal((p) => ({ ...p, companyId: e.target.value }))}
                >
                  {featuredApprovedOptions.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Target Keyword</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={placementModal.keyword}
                  onChange={(e) => setPlacementModal((p) => ({ ...p, keyword: e.target.value }))}
                  placeholder="e.g. Ladies Hostel or Textile Machinery"
                />
              </div>

              <div className="form-group">
                <label className="form-label">Select Position Slot (1 to 5)</label>
                <div className="d-flex flex-wrap gap-2">
                  {[1, 2, 3, 4, 5].map((slotNum) => {
                    const countInSlot = sameKeywordHolders.filter(
                      (p) => Math.min(5, Math.max(1, Number(p.positionSlot || p.priority || 1))) === slotNum
                    ).length;
                    const isSelected = activeSlot === slotNum;
                    return (
                      <button
                        key={slotNum}
                        type="button"
                        className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() =>
                          setPlacementModal((p) => ({
                            ...p,
                            positionSlot: slotNum,
                            priority: slotNum,
                            tier: slotNum === 1 ? 'primary' : 'priority'
                          }))
                        }
                      >
                        Position #{slotNum}
                        {countInSlot > 0 ? ` (${countInSlot})` : ''}
                      </button>
                    );
                  })}
                </div>
                {typedKw && selectedSlotHolders.length > 0 && (
                  <div className="alert alert-info mt-2 mb-0 py-2 px-3 small">
                    Position #{activeSlot} for <strong>{placementModal.keyword.trim()}</strong> currently has{' '}
                    <strong>{selectedSlotHolders.length}</strong> active{' '}
                    {selectedSlotHolders.length === 1 ? 'company' : 'companies'} (
                    {selectedSlotHolders.map((h) => h.companyName).join(', ')}). Saving will share Position #
                    {activeSlot} fairly via per-search rotation.
                  </div>
                )}
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Keyword Tier</label>
                  <select
                    className="form-control"
                    value={placementModal.tier || (activeSlot === 1 ? 'primary' : 'priority')}
                    onChange={(e) => setPlacementModal((p) => ({ ...p, tier: e.target.value }))}
                  >
                    <option value="primary">primary</option>
                    <option value="priority">priority</option>
                    <option value="free">free</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Priority Value (1–5)</label>
                  <input
                    type="text"
                    readOnly
                    className="form-control"
                    value={`Position #${activeSlot}`}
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
                <span>Active in Keyword Search</span>
              </label>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                Save Keyword Placement
              </button>
            </form>
            );
          })()}
        </Modal>

        <ConfirmModal
          isOpen={Boolean(confirmAction)}
          onClose={() => setConfirmAction(null)}
          title={confirmAction?.title}
          message={confirmAction?.message}
          confirmLabel="Delete"
          confirmVariant="btn-danger"
          onConfirm={async () => {
            await confirmAction?.onConfirm();
            setConfirmAction(null);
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
