import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, Globe2, ShieldCheck } from 'lucide-react';
import { useSEO } from '../../../hooks/useSEO';

export function AboutPage() {
  useSEO('About Us — KovaiGrowth', 'Learn about KovaiGrowth, Coimbatore B2B and commercial business directory.');

  return (
    <div className="section">
      <div className="container" style={{ maxWidth: 920 }}>
        <div style={{ marginBottom: '2rem' }}>
          <span className="badge badge-primary" style={{ marginBottom: '0.65rem' }}>About KovaiGrowth</span>
          <h1 style={{ fontSize: '2rem', marginBottom: '0.75rem' }}>
            Connecting Coimbatore’s Industrial &amp; Commercial Ecosystem
          </h1>
          <p style={{ fontSize: '1.05rem', lineHeight: 1.7 }}>
            KovaiGrowth is designed as a structured commercial directory serving buyers, procurement managers, manufacturers, MSMEs, exporters, and professional service providers across Coimbatore.
          </p>
        </div>

        <div className="grid-3" style={{ marginBottom: '2.5rem' }}>
          <div className="card card-body">
            <Building2 size={24} className="text-primary" style={{ marginBottom: '0.75rem' }} />
            <h2 style={{ fontSize: '1.05rem' }}>Statewide Industrial Coverage</h2>
            <p className="text-sm mb-0">
              From precision machining in Coimbatore and knitwear in Tiruppur to EV components in Hosur and electronics in Chennai.
            </p>
          </div>
          <div className="card card-body">
            <ShieldCheck size={24} className="text-primary" style={{ marginBottom: '0.75rem' }} />
            <h2 style={{ fontSize: '1.05rem' }}>Structured Supplier Profiles</h2>
            <p className="text-sm mb-0">
              Transparent product catalogs, branch addresses, ISO certificates, working hours, and direct contact channels.
            </p>
          </div>
          <div className="card card-body">
            <Globe2 size={24} className="text-primary" style={{ marginBottom: '0.75rem' }} />
            <h2 style={{ fontSize: '1.05rem' }}>Built for Scale</h2>
            <p className="text-sm mb-0">
              Clean MVC-inspired service architecture ready to connect seamlessly to a relational backend like Supabase.
            </p>
          </div>
        </div>

        <div className="card card-body" style={{ backgroundColor: 'var(--color-bg-light)' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>Our Directory Standards</h2>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.94rem', marginBottom: '1.5rem' }}>
            <li className="flex-center">
              <CheckCircle2 size={16} color="var(--color-success)" />
              Multi-branch and multi-category support for growing enterprises.
            </li>
            <li className="flex-center">
              <CheckCircle2 size={16} color="var(--color-success)" />
              Dedicated verification workflows and certification documentation display.
            </li>
            <li className="flex-center">
              <CheckCircle2 size={16} color="var(--color-success)" />
              Direct buyer-to-business enquiry tracking without middlemen friction.
            </li>
          </ul>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link to="/search" className="btn btn-primary">Explore Directory</Link>
            <Link to="/register-business" className="btn btn-accent">List Your Business</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
