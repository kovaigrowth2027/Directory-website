import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useSEO } from '../../../hooks/useSEO';

export function PrivacyPolicyPage() {
  useSEO('Privacy Policy — KovaiGrowth', 'Privacy policy and data protection commitments for KovaiGrowth Coimbatore Business Directory.');

  return (
    <div style={{ backgroundColor: 'var(--color-bg-page)' }}>
      <section className="page-hero">
        <div className="container">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} />
            <span>Privacy Policy</span>
          </nav>
          <h1 className="page-title mb-2">Privacy Policy</h1>
          <p className="page-lead mb-0">
            Last updated: December 2026 | Data protection and user consent standards for KovaiGrowth.
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="row g-4 align-items-start">
            <aside className="col-12 col-lg-3">
              <nav className="kg-card p-3 legal-toc" aria-label="Privacy policy sections">
                <div className="small fw-bold text-uppercase text-muted px-2 mb-2">Contents</div>
                <ul className="d-flex flex-column gap-1">
                  <li><a className="toc-link" href="#data-collected">Personal Data Collected</a></li>
                  <li><a className="toc-link" href="#consent">User Consent &amp; Legal Basis</a></li>
                  <li><a className="toc-link" href="#cookies">Cookies &amp; Storage</a></li>
                  <li><a className="toc-link" href="#security">Data Security</a></li>
                  <li><a className="toc-link" href="#retention">Retention &amp; Deletion</a></li>
                  <li><a className="toc-link" href="#rights">Customer Rights</a></li>
                  <li><a className="toc-link" href="#breach">Data Breach Notification</a></li>
                  <li><a className="toc-link" href="#providers">Service Providers</a></li>
                </ul>
              </nav>
            </aside>

            <div className="col-12 col-lg-9">
              <article className="kg-card p-4 p-md-5" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <section id="data-collected">
                  <h2 style={{ fontSize: '1.2rem' }}>Personal Data We Collect and Why</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    When you sign in with Google, submit a business listing, or send an enquiry to a Coimbatore supplier, KovaiGrowth collects the information you provide such as your full name, email address, optional mobile number, business contact details, branch address, product descriptions, and enquiry messages. We use this information strictly to operate your account, display approved commercial listings, and route buyer enquiries to the selected business.
                  </p>
                </section>

                <section id="consent" className="pt-3 border-top">
                  <h2 style={{ fontSize: '1.2rem' }}>User Consent and Legal Basis</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    We process enquiry submissions, business profile submissions, and account details on the basis of your explicit consent and your request to use directory services. You may decline optional fields such as your contact mobile number at any time, and consent checkboxes appear before submitting customer enquiry or support forms.
                  </p>
                </section>

                <section id="cookies" className="pt-3 border-top">
                  <h2 style={{ fontSize: '1.2rem' }}>Cookies, Session Storage, and Analytics</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    KovaiGrowth does not run third-party advertising pixels, behavioral tracking cookies, or external analytics scripts. Browser storage is used only for essential authentication session management when you sign in via Google OAuth through Supabase Auth.
                  </p>
                </section>

                <section id="security" className="pt-3 border-top">
                  <h2 style={{ fontSize: '1.2rem' }}>Data Security</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    Data transmitted between your browser and our platform is encrypted over HTTPS. Database access is governed by PostgreSQL Row Level Security (RLS) policies so private user profiles, customer enquiries, Call Now and WhatsApp click logs, and business contact records remain restricted to authorized owners and moderators. Public search views mask portions of business phone numbers until an explicit contact action is taken.
                  </p>
                </section>

                <section id="retention" className="pt-3 border-top">
                  <h2 style={{ fontSize: '1.2rem' }}>Data Retention and Deletion</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    Personal account data, saved bookmarks, and business enquiries are retained only for as long as your account remains active or as required to resolve customer enquiries and comply with applicable Indian legal obligations. Once an account deletion request is verified or data is no longer required for its stated purpose, personal records are deleted or anonymized without undue delay.
                  </p>
                </section>

                <section id="rights" className="pt-3 border-top">
                  <h2 style={{ fontSize: '1.2rem' }}>Customer Rights (Access, Correction, Updating, and Deletion)</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    You have the right to review, correct, update, or request deletion of your personal data at any time. Signed-in users can update their name, contact number, and city directly in their{' '}
                    <Link to="/dashboard">Account Dashboard</Link>, business owners can update listings in the{' '}
                    <Link to="/business-dashboard">Business Dashboard</Link>, and anyone can submit an access or deletion request through our{' '}
                    <Link to="/contact">Contact Support</Link> page.
                  </p>
                </section>

                <section id="breach" className="pt-3 border-top">
                  <h2 style={{ fontSize: '1.2rem' }}>Data Breach Notification</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    In the event of a personal data breach affecting user accounts or stored contact information, KovaiGrowth will investigate immediately, notify affected individuals without undue delay, and complete prescribed regulatory notifications, including submitting a detailed update within 72 hours to the Data Protection Board of India where required by law.
                  </p>
                </section>

                <section id="providers" className="pt-3 border-top">
                  <h2 style={{ fontSize: '1.2rem' }}>Third-Party Service Providers</h2>
                  <p className="text-sm mb-0" style={{ lineHeight: 1.72 }}>
                    KovaiGrowth relies on trusted infrastructure and authentication providers to operate securely: Supabase (database hosting, Row Level Security, and media storage), Google OAuth (account sign-in), Google Fonts (typeface delivery), and web hosting infrastructure. Each provider processes data solely as necessary to deliver its underlying service.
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
