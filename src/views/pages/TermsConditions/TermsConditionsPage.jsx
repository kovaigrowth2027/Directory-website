import React from 'react';
import { useSEO } from '../../../hooks/useSEO';

export function TermsConditionsPage() {
  useSEO('Terms & Conditions — KovaiGrowth', 'Terms of use for KovaiGrowth Coimbatore Business Directory Platform.');

  return (
    <div className="section">
      <div className="container" style={{ maxWidth: 840 }}>
        <h1 style={{ fontSize: '1.85rem', marginBottom: '0.5rem' }}>Terms &amp; Conditions</h1>
        <p className="text-xs text-muted" style={{ marginBottom: '2rem' }}>Last updated: December 2026 (Frontend Prototype Terms)</p>

        <div className="card card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <section>
            <h2 style={{ fontSize: '1.15rem' }}>1. Platform Purpose</h2>
            <p className="text-sm mb-0">
              KovaiGrowth provides a business discovery directory for manufacturers, suppliers, distributors, and service providers operating in Coimbatore. All sample businesses, prices, and certificates currently displayed are structured mock records for interface demonstration.
            </p>
          </section>
          <section>
            <h2 style={{ fontSize: '1.15rem' }}>2. Business Owner Responsibilities</h2>
            <p className="text-sm mb-0">
              Business owners submitting profiles confirm that company names, branch addresses, office timings, product pricing ranges, and quality certifications are accurate and authorized for commercial publication.
            </p>
          </section>
          <section>
            <h2 style={{ fontSize: '1.15rem' }}>3. Featured &amp; Sponsored Placements</h2>
            <p className="text-sm mb-0">
              Any featured listing or keyword ranking management screen included in the admin console is a frontend structural preview only. No payment gateway or commercial paid placement contract is active in this build.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
