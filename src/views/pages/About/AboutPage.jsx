import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Eye, HeartHandshake, ShieldCheck, Smartphone, Target, TrendingUp } from 'lucide-react';
import industryManufacturingImg from '../../../assets/images/industry-manufacturing.jpg';
import industryTextilesImg from '../../../assets/images/industry-textiles.jpg';
import { useSEO } from '../../../hooks/useSEO';
import { COIMBATORE_AREAS } from '../../../utils/constants';

export function AboutPage() {
  useSEO('About Us — KovaiGrowth', 'Learn about KovaiGrowth, Coimbatore B2B and commercial business directory.');

  return (
    <div>
      <section className="page-hero">
        <div className="container">
          <div className="row align-items-center g-4 g-lg-5">
            <div className="col-12 col-lg-7">
              <h1 className="page-title mb-3">
                Built for Coimbatore&apos;s Local Economy.
              </h1>
              <p className="page-lead mb-4">
                KovaiGrowth is a structured local and B2B discovery directory serving buyers, manufacturers, suppliers, healthcare institutions, and commercial services across Coimbatore.
              </p>
              <div className="d-flex flex-wrap gap-3">
                <Link to="/search" className="btn btn-primary">Explore Businesses</Link>
                <Link to="/register-business" className="btn btn-outline">List Your Business</Link>
              </div>
            </div>
            <div className="col-12 col-lg-5">
              <div
                className="overflow-hidden border"
                style={{ aspectRatio: '4 / 3', borderRadius: 'var(--radius-xl)', boxShadow: 'var(--shadow-lg)' }}
              >
                <img
                  src={industryManufacturingImg}
                  alt="Coimbatore engineering and industrial businesses represented on KovaiGrowth"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white border-bottom" style={{ padding: '2.25rem 0' }}>
        <div className="container">
          <div className="row g-3 g-md-4">
            <div className="col-6 col-lg-3">
              <div className="corp-stat-box">
                <div className="corp-stat-num">Dynamic</div>
                <div className="small text-muted fw-600 mt-1">Database-Driven Categories</div>
              </div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="corp-stat-box">
                <div className="corp-stat-num">{COIMBATORE_AREAS.length}</div>
                <div className="small text-muted fw-600 mt-1">Coimbatore Commercial Hubs</div>
              </div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="corp-stat-box">
                <div className="corp-stat-num">100%</div>
                <div className="small text-muted fw-600 mt-1">Coimbatore Focused</div>
              </div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="corp-stat-box">
                <div className="corp-stat-num">Free</div>
                <div className="small text-muted fw-600 mt-1">Standard Business Listing</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ backgroundColor: 'var(--color-bg-page)' }}>
        <div className="container">
          <div className="row g-4">
            <div className="col-12 col-md-6">
              <article className="kg-card p-4 p-md-5 h-100">
                <div className="feature-icon-box" aria-hidden="true">
                  <Target size={24} />
                </div>
                <h2 className="h4 fw-bold mb-3">Our Mission</h2>
                <p className="text-secondary mb-0" style={{ lineHeight: 1.72 }}>
                  To make discovering reliable Coimbatore suppliers, shops, clinics, schools, and service providers fast and clutter-free, while giving local entrepreneurs a clean digital profile and enquiry channel.
                </p>
              </article>
            </div>
            <div className="col-12 col-md-6">
              <article className="kg-card p-4 p-md-5 h-100">
                <div className="feature-icon-box" aria-hidden="true">
                  <Eye size={24} />
                </div>
                <h2 className="h4 fw-bold mb-3">Our Vision</h2>
                <p className="text-secondary mb-0" style={{ lineHeight: 1.72 }}>
                  To become Coimbatore&apos;s trusted B2B and local discovery hub — connecting Peelamedu tech parks, Kurichi SIDCO units, and RS Puram showrooms in one searchable directory.
                </p>
              </article>
            </div>
          </div>
        </div>
      </section>

      <section className="section bg-white border-top border-bottom">
        <div className="container">
          <div className="text-center mx-auto mb-5" style={{ maxWidth: 640 }}>
            <h2 className="section-title mb-2">Directory Values</h2>
            <p className="section-subtitle mx-auto mb-0">
              Clear standards guiding every business listing, moderation check, and search experience.
            </p>
          </div>
          <div className="row g-4 row-cols-1 row-cols-sm-2 row-cols-lg-4">
            <div className="col">
              <article className="feature-card h-100">
                <div className="feature-icon-box" aria-hidden="true"><ShieldCheck size={22} /></div>
                <h3 className="feature-title">Moderated Quality</h3>
                <p className="feature-text mb-0">Every submission undergoes review before going live across public search.</p>
              </article>
            </div>
            <div className="col">
              <article className="feature-card h-100">
                <div className="feature-icon-box" aria-hidden="true"><HeartHandshake size={22} /></div>
                <h3 className="feature-title">Local Pride</h3>
                <p className="feature-text mb-0">Built specifically around Coimbatore&apos;s industrial corridors, textiles, and local trade.</p>
              </article>
            </div>
            <div className="col">
              <article className="feature-card h-100">
                <div className="feature-icon-box" aria-hidden="true"><Smartphone size={22} /></div>
                <h3 className="feature-title">Accessible Everywhere</h3>
                <p className="feature-text mb-0">Responsive search and business profiles from mobile phones to widescreen displays.</p>
              </article>
            </div>
            <div className="col">
              <article className="feature-card h-100">
                <div className="feature-icon-box" aria-hidden="true"><TrendingUp size={22} /></div>
                <h3 className="feature-title">Shared Growth</h3>
                <p className="feature-text mb-0">Connecting direct buyer enquiries and Call Now leads back to local owners.</p>
              </article>
            </div>
          </div>
        </div>
      </section>

      <section className="section" style={{ backgroundColor: 'var(--color-bg-page)' }}>
        <div className="container">
          <div className="row align-items-center g-5">
            <div className="col-12 col-lg-5">
              <div className="overflow-hidden border" style={{ aspectRatio: '4 / 3', borderRadius: 'var(--radius-xl)' }}>
                <img src={industryTextilesImg} alt="Coimbatore textile business floor" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
            </div>
            <div className="col-12 col-lg-7">
              <h2 className="section-title mb-3">Our Commitment to Coimbatore</h2>
              <p className="text-secondary mb-4" style={{ lineHeight: 1.72 }}>
                From heritage textile machinery suppliers to clinics in Saibaba Colony and commercial services on Avinashi Road, KovaiGrowth brings every verified profile together in one structured platform.
              </p>
              <div className="row g-3">
                <div className="col-12 col-sm-6">
                  <div className="d-flex gap-2 align-items-start small fw-600">
                    <CheckCircle2 size={16} color="var(--color-primary)" className="mt-1 flex-shrink-0" />
                    <span>Multi-branch and multi-category business support</span>
                  </div>
                </div>
                <div className="col-12 col-sm-6">
                  <div className="d-flex gap-2 align-items-start small fw-600">
                    <CheckCircle2 size={16} color="var(--color-primary)" className="mt-1 flex-shrink-0" />
                    <span>Product catalogs, office timings, and ISO certifications</span>
                  </div>
                </div>
                <div className="col-12 col-sm-6">
                  <div className="d-flex gap-2 align-items-start small fw-600">
                    <CheckCircle2 size={16} color="var(--color-primary)" className="mt-1 flex-shrink-0" />
                    <span>Dedicated owner dashboard and lead tracking</span>
                  </div>
                </div>
                <div className="col-12 col-sm-6">
                  <div className="d-flex gap-2 align-items-start small fw-600">
                    <CheckCircle2 size={16} color="var(--color-primary)" className="mt-1 flex-shrink-0" />
                    <span>Privacy-conscious masked search contact display</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
