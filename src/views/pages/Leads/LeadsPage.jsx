import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, MessageSquare, Phone } from 'lucide-react';
import { CompanyController } from '../../../controllers/CompanyController';
import { EnquiryController } from '../../../controllers/EnquiryController';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { ENQUIRY_STATUSES, USER_ROLES } from '../../../utils/constants';
import { formatDate } from '../../../utils/formatHelper';
import { AuthGate } from '../../components/common/AuthGate';
import { AILeadBadge, StatusBadge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { ListSkeleton } from '../../components/common/LoadingSkeleton';
import { Pagination } from '../../components/common/Pagination';
import { Modal } from '../../components/modals/Modal';

const LEADS_PAGE_SIZE = 12;

export function LeadsPage() {
  useSEO('Customer Leads — KovaiGrowth', 'Clean view of incoming customer leads and enquiry status.');
  const { user } = useAuth();
  const { showToast } = useToast();

  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [selectedLead, setSelectedLead] = useState(null);

  const loadLeads = useCallback(async () => {
    if (!user?.id) {
      setLeads([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      let list = [];
      if ([USER_ROLES.ADMIN, USER_ROLES.STAFF].includes(user.role)) {
        list = await EnquiryController.loadAll();
      } else if (user.role === USER_ROLES.OWNER) {
        const myCompanies = await CompanyController.loadOwnerCompanies(user.id);
        const batches = await Promise.all(
          myCompanies.map((c) => EnquiryController.loadForCompany(c.id))
        );
        list = batches.flat();
      } else {
        list = await EnquiryController.loadForCustomer(user.id, user.email);
      }
      setLeads(list || []);
    } catch (err) {
      setLeads([]);
      setLoadError(err?.message || 'Unable to load leads from the database.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.role, user?.email]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const handleStatusChange = async (leadId, status) => {
    try {
      await EnquiryController.changeStatus(leadId, status);
      setLeads((prev) => prev.map((item) => (item.id === leadId ? { ...item, status } : item)));
      showToast({ type: 'success', message: 'Lead status updated.' });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Unable to update lead status.' });
    }
  };

  const visibleLeads = leads.filter((l) =>
    statusFilter === 'all' ? true : l.status === statusFilter
  );
  const totalPages = Math.max(1, Math.ceil(visibleLeads.length / LEADS_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pagedLeads = visibleLeads.slice(
    (safePage - 1) * LEADS_PAGE_SIZE,
    safePage * LEADS_PAGE_SIZE
  );

  return (
    <AuthGate title="Customer Leads">
      <div className="section" style={{ backgroundColor: 'var(--color-bg-light)', minHeight: 'calc(100vh - 140px)' }}>
        <div className="container" style={{ maxWidth: 960 }}>
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
            <div>
              <h1 style={{ fontSize: '1.65rem', marginBottom: '0.2rem' }}>Customer Leads</h1>
              <p className="text-sm text-muted mb-0">
                AI-scored enquiries for your KovaiGrowth account and listings.
              </p>
            </div>

            <div className="d-flex align-items-center gap-2">
              <select
                className="form-control"
                style={{ width: 'auto', backgroundColor: '#FFFFFF' }}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter leads by status"
              >
                <option value="all">All Statuses ({leads.length})</option>
                <option value={ENQUIRY_STATUSES.NEW}>New</option>
                <option value={ENQUIRY_STATUSES.CONTACTED}>Contacted</option>
                <option value={ENQUIRY_STATUSES.IN_PROGRESS}>In Progress</option>
                <option value={ENQUIRY_STATUSES.CLOSED}>Closed</option>
              </select>

              <Link
                to={user?.role === USER_ROLES.OWNER ? '/business-dashboard' : '/dashboard'}
                className="btn btn-outline btn-sm bg-white"
              >
                Open Full Profile
              </Link>
            </div>
          </div>

          {loadError && (
            <div className="alert alert-danger d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3" role="alert">
              <span className="small"><strong>Database Error:</strong> {loadError}</span>
              <button type="button" className="btn btn-outline btn-sm bg-white" onClick={loadLeads}>
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <ListSkeleton count={3} />
          ) : !loadError && visibleLeads.length === 0 ? (
            <EmptyState
              title="No leads match this filter"
              description="New enquiries sent or received on your KovaiGrowth listings will appear here."
              actionLabel="Browse Businesses"
              onAction={() => setStatusFilter('all')}
            />
          ) : (
            <>
              <div className="d-flex flex-column gap-3">
                {pagedLeads.map((lead) => (
                  <div key={lead.id} className="card p-4">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
                      <div>
                        <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
                          <h2 style={{ fontSize: '1.05rem', margin: 0 }}>{lead.subject}</h2>
                          <AILeadBadge priority={lead.aiPriority || 'Standard'} score={lead.aiLeadScore ?? 50} />
                          <StatusBadge status={lead.status} />
                        </div>
                        <div className="text-xs text-muted mb-2">
                          For <strong>{lead.companyName}</strong>, {formatDate(lead.createdAt)}
                        </div>
                        <p className="text-sm mb-2">{lead.message}</p>
                        <div className="d-flex flex-wrap gap-3 text-xs text-muted">
                          <span><strong>From:</strong> {lead.customerName}</span>
                          <span className="flex-center"><Phone size={12} /> {lead.phone}</span>
                          {lead.email && <span className="flex-center"><Mail size={12} /> {lead.email}</span>}
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-2">
                        {(user?.role === USER_ROLES.OWNER || [USER_ROLES.ADMIN, USER_ROLES.STAFF].includes(user?.role)) && (
                          <select
                            className="form-control"
                            style={{ width: 'auto', fontSize: '0.82rem', padding: '0.32rem 0.6rem' }}
                            value={lead.status}
                            onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                            aria-label="Update lead status"
                          >
                            <option value={ENQUIRY_STATUSES.NEW}>New</option>
                            <option value={ENQUIRY_STATUSES.CONTACTED}>Contacted</option>
                            <option value={ENQUIRY_STATUSES.IN_PROGRESS}>In Progress</option>
                            <option value={ENQUIRY_STATUSES.CLOSED}>Closed</option>
                          </select>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setSelectedLead(lead)}
                        >
                          <MessageSquare size={14} /> View
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <Pagination
                page={safePage}
                totalPages={totalPages}
                totalCount={visibleLeads.length}
                pageSize={LEADS_PAGE_SIZE}
                itemLabel="leads"
                onPageChange={(nextPage) => {
                  setPage(nextPage);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </>
          )}
        </div>

        <Modal
          isOpen={Boolean(selectedLead)}
          onClose={() => setSelectedLead(null)}
          title={`Lead from ${selectedLead?.customerName || ''}`}
          maxWidth={520}
        >
          {selectedLead && (
            <div className="d-flex flex-column gap-2 text-sm">
              <div><strong>Business:</strong> {selectedLead.companyName}</div>
              {selectedLead.productName && <div><strong>Item:</strong> {selectedLead.productName}</div>}
              <div><strong>Subject:</strong> {selectedLead.subject}</div>
              <div>
                <strong>AI Lead Score:</strong>{' '}
                <AILeadBadge priority={selectedLead.aiPriority || 'Standard'} score={selectedLead.aiLeadScore ?? 50} />
              </div>
              <div><strong>Phone:</strong> {selectedLead.phone}</div>
              <div><strong>Email:</strong> {selectedLead.email || '—'}</div>
              <div className="p-3 bg-light rounded border mt-2">{selectedLead.message}</div>
            </div>
          )}
        </Modal>
      </div>
    </AuthGate>
  );
}
