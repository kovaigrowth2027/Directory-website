import React from 'react';
import { CheckCircle2, Crown, ShieldCheck, Star, TrendingUp } from 'lucide-react';
import { PAYMENT_PLANS } from '../../../utils/constants';

export function PaidPlanBadge({ paymentPlan }) {
  const plan = PAYMENT_PLANS[paymentPlan];
  if (!plan || paymentPlan === 'free') return null;

  const palette = {
    platinum: { bg: '#FEF3C7', color: '#92400E', border: 'rgba(217, 119, 6, 0.4)' },
    gold: { bg: '#FFF8E1', color: '#B45309', border: 'rgba(245, 158, 11, 0.35)' },
    silver: { bg: '#E6F4EA', color: '#15803D', border: 'rgba(21, 128, 61, 0.3)' }
  };
  const style = palette[paymentPlan] || palette.silver;

  return (
    <span
      className="badge"
      title={`Promoted ${plan.label} Listing`}
      style={{
        backgroundColor: style.bg,
        color: style.color,
        border: `1px solid ${style.border}`
      }}
    >
      <Crown size={12} aria-hidden="true" />
      Promoted ({plan.label})
    </span>
  );
}

export function AILeadBadge({ priority, score }) {
  const isHigh = priority === 'High Intent';
  const isMedium = priority === 'Medium Intent';
  return (
    <span
      className="badge"
      title={`AI Lead Priority Score: ${score}/100`}
      style={{
        backgroundColor: isHigh ? '#EAF3FC' : isMedium ? '#FEF8E7' : '#ECF1F7',
        color: isHigh ? '#0F4C81' : isMedium ? '#B45309' : '#475569',
        border: `1px solid ${
          isHigh ? 'rgba(15, 76, 129, 0.3)' : isMedium ? 'rgba(180, 83, 9, 0.3)' : '#CBD5E1'
        }`
      }}
    >
      <TrendingUp size={11} aria-hidden="true" />
      {priority} ({score})
    </span>
  );
}

export function VerifiedBadge({ size = 'sm' }) {
  return (
    <span className="badge badge-verified" title="Verified Business Profile">
      <CheckCircle2 size={size === 'sm' ? 13 : 15} aria-hidden="true" />
      Verified
    </span>
  );
}

export function TrustedBadge({ size = 'sm' }) {
  return (
    <span
      className="badge"
      title="Trusted Directory Listing"
      style={{
        backgroundColor: '#EAF3FC',
        color: '#0A2E4D',
        border: '1px solid rgba(15, 76, 129, 0.25)'
      }}
    >
      <ShieldCheck size={size === 'sm' ? 13 : 15} aria-hidden="true" />
      Trusted
    </span>
  );
}

export function FeaturedBadge() {
  return (
    <span className="badge badge-featured" title="Featured Listing">
      <Star size={12} fill="currentColor" aria-hidden="true" />
      Featured
    </span>
  );
}

export function StatusBadge({ status }) {
  const normalized = String(status || '').toLowerCase();
  const map = {
    approved: { cls: 'badge-verified', label: 'Approved' },
    pending: { cls: 'badge-warning', label: 'Pending Approval' },
    rejected: { cls: 'badge-danger', label: 'Rejected' },
    suspended: { cls: 'badge-danger', label: 'Suspended' },
    new: { cls: 'badge-primary', label: 'New' },
    contacted: { cls: 'badge-warning', label: 'Contacted' },
    in_progress: { cls: 'badge-primary', label: 'In Progress' },
    closed: { cls: 'badge-neutral', label: 'Closed' },
    active: { cls: 'badge-verified', label: 'Active' },
    inactive: { cls: 'badge-neutral', label: 'Inactive' }
  };

  const info = map[normalized] || { cls: 'badge-neutral', label: status || 'Unknown' };
  return <span className={`badge ${info.cls}`}>{info.label}</span>;
}
