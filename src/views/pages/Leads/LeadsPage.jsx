import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, MessageSquare, Phone } from 'lucide-react';
import { EnquiryController } from '../../../controllers/EnquiryController';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { ENQUIRY_STATUSES } from '../../../utils/constants';
import { formatDate } from '../../../utils/formatHelper';
import { AILeadBadge, StatusBadge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { ListSkeleton } from '../../components/common/LoadingSkeleton';
import { Modal } from '../../components/modals/Modal';

export function LeadsPage() {
  useSEO('Customer Leads — KovaiGrowth', 'Clean view of incoming customer leads and enquiry status.');
  const { user } = useAuth();
  const { showToast } = useToast();

  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedLead, setSelectedLead] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadLeads() {
      setLoading(true);
      try {
        const list = user?.companyId
          ? await EnquiryController.loadForCompany(user.companyId)
          : await EnquiryController.loadAll();
        if (active) setLeads(list);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadLeads();
    return () => {
      active = false;
    };
  }, [user?.companyId]);

  const handleStatusChange = async (leadId, status) => {
    await EnquiryController.changeStatus(leadId, status);
    setLeads((prev) => prev.map((item) => (item.id === leadId ? { ...item, status } : item)));
    showToast({ type: 'success', message: 'Lead status updated.' });
  };

  const visibleLeads = leads.filter((l) =>
    statusFilter === 'all' ? true : l.status === statusFilter
  );

  return (
    <div className="section" style={{ backgroundColor: 'var(--color-bg-light)', minHeight: 'calc(100vh - 140px)' }}>
      <div className="container" style={{ maxWidth: 960 }}>
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
          <div>
            <h1 style={{ fontSize: '1.65rem', marginBottom: '0.2rem' }}>Customer Leads</h1>
            <p className="text-sm text-muted mb-0">
              AI-scored incoming enquiries for your Coimbatore business listings.
            </p>
          </div>

          <div className="d-flex align-items-center gap-2">
            <select
              className="form-control"
              style={{ width: 'auto', backgroundColor: '#FFFFFF' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter leads by status"
            >
              <option value="all">All Statuses ({leads.length})</option>
              <option value={ENQUIRY_STATUSES.NEW}>New</option>
              <option value={ENQUIRY_STATUSES.CONTACTED}>Contacted</option>
              <option value={ENQUIRY_STATUSES.IN_PROGRESS}>In Progress</option>
              <option value={ENQUIRY_STATUSES.CLOSED}>Closed</option>
            </select>

            <Link
              to={user?.companyId ? '/business-dashboard' : '/dashboard'}
              className="btn btn-outline btn-sm bg-white"
            >
              Open Full Profile <ArrowRight size={14} />
            </Link>
          </div>
        </div>

        {loading ? (
          <ListSkeleton count={3} />
        ) : visibleLeads.length === 0 ? (
          <EmptyState
            title="No leads match this filter"
            description="New customer enquiries submitted from Coimbatore listings will appear here."
            actionLabel="Show All Leads"
            onAction={() => setStatusFilter('all')}
          />
        ) : (
          <div className="d-flex flex-column gap-3">
            {visibleLeads.map((lead) => (
              <div key={lead.id} className="card p-4">
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
                  <div>
                    <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
                      <h2 style={{ fontSize: '1.05rem', margin: 0 }}>{lead.subject}</h2>
                      <AILeadBadge priority={lead.aiPriority || 'Standard'} score={lead.aiLeadScore ?? 50} />
                      <StatusBadge status={lead.status} />
                    </div>
                    <div className="text-xs text-muted mb-2">
                      For <strong>{lead.companyName}</strong> • {formatDate(lead.createdAt)}
                    </div>
                    <p className="text-sm mb-2">{lead.message}</p>
                    <div className="d-flex flex-wrap gap-3 text-xs text-muted">
                      <span><strong>From:</strong> {lead.customerName}</span>
                      <span className="flex-center"><Phone size={12} /> {lead.phone}</span>
                      <span className="flex-center"><Mail size={12} /> {lead.email}</span>
                    </div>
                  </div>

                  <div className="d-flex align-items-center gap-2">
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
            <div><strong>Email:</strong> {selectedLead.email}</div>
            <div className="p-3 bg-light rounded border mt-2">{selectedLead.message}</div>
          </div>
        )}
      </Modal>
    </div>
  );
}
