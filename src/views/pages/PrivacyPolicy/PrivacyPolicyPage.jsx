import React from 'react';
import { useSEO } from '../../../hooks/useSEO';

export function PrivacyPolicyPage() {
  useSEO('Privacy Policy — KovaiGrowth', 'Privacy policy for the KovaiGrowth Coimbatore Business Directory Platform.');

  return (
    <div className="section">
      <div className="container" style={{ maxWidth: 840 }}>
        <h1 style={{ fontSize: '1.85rem', marginBottom: '0.5rem' }}>Privacy Policy</h1>
        <p className="text-xs text-muted" style={{ marginBottom: '2rem' }}>Last updated: December 2026 (Frontend Prototype Policy)</p>

        <div className="card card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <section>
            <h2 style={{ fontSize: '1.15rem' }}>1. Frontend Demonstration Architecture</h2>
            <p className="text-sm mb-0">
              This version of KovaiGrowth operates strictly as a frontend demonstration application. No personal information, passwords, business documents, or enquiries entered in forms are transmitted to external servers, databases, or browser storage (`localStorage` / `sessionStorage`).
            </p>
          </section>
          <section>
            <h2 style={{ fontSize: '1.15rem' }}>2. Business Listing Information</h2>
            <p className="text-sm mb-0">
              In production deployment, commercial contact details, branch locations, product descriptions, and certification documents submitted by business owners are displayed publicly so buyers across Tamil Nadu can discover and contact verified suppliers.
            </p>
          </section>
          <section>
            <h2 style={{ fontSize: '1.15rem' }}>3. Enquiry Handling</h2>
            <p className="text-sm mb-0">
              Customer enquiry fields (name, phone number, email, and requirement message) are collected solely to route quotation requests to the chosen business listing.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
