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
            <div className="section">
              <div className="container">
                <EmptyState
                  title="Page Not Found (404)"
                  description="The page you requested could not be found in the Tamil Nadu Business Directory."
                />
                <div style={{ textAlign: 'center', marginTop: '1rem' }}>
                  <Link to="/" className="btn btn-primary">Back to Home</Link>
                </div>
              </div>
            </div>
          }
        />
      </Routes>
    </Suspense>
  );
}
