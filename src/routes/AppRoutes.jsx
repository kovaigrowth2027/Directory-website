import React, { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { HomePage } from '../views/pages/Home/HomePage';
import { EmptyState } from '../views/components/common/EmptyState';
import { ListSkeleton } from '../views/components/common/LoadingSkeleton';

// Lazy-load secondary routes for faster initial page load
const SearchPage = lazy(() =>
  import('../views/pages/Search/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const CategoriesPage = lazy(() =>
  import('../views/pages/Categories/CategoriesPage').then((m) => ({ default: m.CategoriesPage }))
);
const CompanyDetailsPage = lazy(() =>
  import('../views/pages/CompanyDetails/CompanyDetailsPage').then((m) => ({ default: m.CompanyDetailsPage }))
);
const RegisterBusinessPage = lazy(() =>
  import('../views/pages/RegisterBusiness/RegisterBusinessPage').then((m) => ({ default: m.RegisterBusinessPage }))
);
const OnboardingPage = lazy(() =>
  import('../views/pages/Onboarding/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);
const LoginPage = lazy(() =>
  import('../views/pages/Login/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('../views/pages/Login/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('../views/pages/Login/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const UserDashboardPage = lazy(() =>
  import('../views/pages/UserDashboard/UserDashboardPage').then((m) => ({ default: m.UserDashboardPage }))
);
const BusinessDashboardPage = lazy(() =>
  import('../views/pages/BusinessDashboard/BusinessDashboardPage').then((m) => ({ default: m.BusinessDashboardPage }))
);
const AdminDashboardPage = lazy(() =>
  import('../views/pages/AdminDashboard/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AboutPage = lazy(() =>
  import('../views/pages/About/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('../views/pages/Contact/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const PrivacyPolicyPage = lazy(() =>
  import('../views/pages/PrivacyPolicy/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsConditionsPage = lazy(() =>
  import('../views/pages/TermsConditions/TermsConditionsPage').then((m) => ({ default: m.TermsConditionsPage }))
);
const LeadsPage = lazy(() =>
  import('../views/pages/Leads/LeadsPage').then((m) => ({ default: m.LeadsPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="section">
      <div className="container">
        <ListSkeleton count={3} />
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/categories/:slug" element={<CategoriesPage />} />
        <Route path="/leads" element={<LeadsPage />} />
        <Route path="/company/:slug" element={<CompanyDetailsPage />} />
        <Route path="/register-business" element={<RegisterBusinessPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/dashboard" element={<UserDashboardPage />} />
        <Route path="/business-dashboard" element={<BusinessDashboardPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms-and-conditions" element={<TermsConditionsPage />} />
        <Route
          path="*"
          element={
            <div
              className="section d-flex align-items-center"
              style={{
                minHeight: 'calc(100vh - 180px)',
                background: 'linear-gradient(155deg, var(--hero-tint-start) 0%, #FFFFFF 55%, var(--hero-tint-end) 100%)'
              }}
            >
              <div className="container text-center">
                <div className="mx-auto" style={{ maxWidth: 560 }}>
                  <svg
                    viewBox="0 0 420 220"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    role="img"
                    aria-label="404 illustration showing a map pin searching Coimbatore"
                    style={{ maxWidth: 340, width: '100%', height: 'auto', margin: '0 auto 1.25rem' }}
                  >
                    <circle cx="210" cy="110" r="92" fill="var(--color-primary-tint)" />
                    <path d="M135 162C160 144 260 144 285 162" stroke="var(--color-border-strong)" strokeWidth="4" strokeLinecap="round" strokeDasharray="6 8" />
                    <text x="64" y="138" fontFamily="DM Sans, Arial, sans-serif" fontSize="88" fontWeight="800" fill="var(--color-primary-dark)">4</text>
                    <text x="304" y="138" fontFamily="DM Sans, Arial, sans-serif" fontSize="88" fontWeight="800" fill="var(--color-primary-dark)">4</text>
                    <path d="M210 42C176 42 150 68 150 100C150 142 210 184 210 184C210 184 270 142 270 100C270 68 244 42 210 42Z" fill="var(--color-primary)" stroke="#FFFFFF" strokeWidth="6" />
                    <circle cx="210" cy="99" r="24" fill="#FFFFFF" />
                    <text x="210" y="108" fontFamily="DM Sans, Arial, sans-serif" fontSize="26" fontWeight="800" fill="var(--color-primary-dark)" textAnchor="middle">?</text>
                    <circle cx="122" cy="60" r="8" fill="var(--color-accent)" />
                    <circle cx="305" cy="68" r="6" fill="var(--color-primary)" fillOpacity="0.35" />
                    <circle cx="288" cy="176" r="5" fill="var(--color-accent)" fillOpacity="0.8" />
                  </svg>
                  <h1 className="page-title mb-2">Page Not Found</h1>
                  <p className="page-lead mx-auto mb-4">
                    This route isn&apos;t on our Coimbatore directory map. Explore active categories or return to the homepage.
                  </p>
                  <div className="d-flex flex-wrap justify-content-center gap-3">
                    <Link to="/" className="btn btn-primary btn-lg">Back to Home</Link>
                    <Link to="/categories" className="btn btn-outline btn-lg">Explore Categories</Link>
                  </div>
                </div>
              </div>
            </div>
          }
        />
      </Routes>
    </Suspense>
  );
}
