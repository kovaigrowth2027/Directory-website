import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useSEO } from '../../../hooks/useSEO';

export function TermsConditionsPage() {
  useSEO('Terms & Conditions — KovaiGrowth', 'Terms of use for KovaiGrowth Coimbatore Business Directory Platform.');

  return (
    <div style={{ backgroundColor: 'var(--color-bg-page)' }}>
      <section className="page-hero">
        <div className="container">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} />
            <span>Terms &amp; Conditions</span>
          </nav>
          <h1 className="page-title mb-2">Terms &amp; Conditions</h1>
          <p className="page-lead mb-0">
            Last updated: December 2026 | Directory usage and listing submission terms.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="row g-4 align-items-start">
            <aside className="col-12 col-lg-3">
              <nav className="kg-card p-3 legal-toc" aria-label="Terms sections">
                <div className="small fw-bold text-uppercase text-muted px-2 mb-2">Contents</div>
                <ul className="d-flex flex-column gap-1">
                  <li><a className="toc-link" href="#purpose">Platform Purpose</a></li>
                  <li><a className="toc-link" href="#moderation">Listing Moderation</a></li>
                  <li><a className="toc-link" href="#promoted">Promoted Plans</a></li>
                  <li><a className="toc-link" href="#enquiries">Privacy &amp; Enquiries</a></li>
                </ul>
              </nav>
            </aside>

            <div className="col-12 col-lg-9">
              <article className="kg-card p-4 p-md-5" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <section id="purpose">
                  <h2 style={{ fontSize: '1.2rem' }}>Platform Purpose</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    KovaiGrowth provides a commercial business directory for manufacturers, suppliers, distributors, healthcare institutions, educational centers, and service providers operating across Coimbatore and Tamil Nadu.
                  </p>
                </section>

                <section id="moderation" className="pt-3 border-top">
                  <h2 style={{ fontSize: '1.2rem' }}>Listing Submission and Moderation</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    New business submissions enter Pending Approval status until reviewed by KovaiGrowth staff or administrators. Business owners submitting profiles confirm that company names, branch addresses, office timings, product pricing ranges, and quality certifications are accurate and authorized for commercial publication.
                  </p>
                </section>

                <section id="promoted" className="pt-3 border-top">
                  <h2 style={{ fontSize: '1.2rem' }}>Promoted Plans and Ranking</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    Promoted plans (Silver, Gold, and Platinum) and verified badges are managed by authorized KovaiGrowth administrators with explicit expiry dates. Once a promoted plan passes its expiry date, standard directory ordering resumes automatically.
                  </p>
                </section>

                <section id="enquiries" className="pt-3 border-top">
                  <h2 style={{ fontSize: '1.2rem' }}>Privacy and Enquiries</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    Enquiries submitted through business profiles must be legitimate commercial or service requests. Personal data handling and deletion rights are governed by our{' '}
                    <Link to="/privacy-policy">Privacy Policy</Link>.
                  </p>
                </section>
              </article>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
