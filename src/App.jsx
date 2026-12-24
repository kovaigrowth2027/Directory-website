import React, { useEffect } from 'react';
import { BrowserRouter, useLocation, useNavigate } from 'react-router-dom';
import AOS from 'aos';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ToastProvider } from './hooks/useToast';
import { AppRoutes } from './routes/AppRoutes';
import { Header } from './views/components/header/Header';
import { Footer } from './views/components/footer/Footer';
import { ToastContainer } from './views/components/common/ToastContainer';
import { NetworkStatusBanner } from './views/components/common/NetworkStatusBanner';
import { ErrorBoundary } from './views/components/common/ErrorBoundary';

import { UserController } from './controllers/UserController';

function AppLayoutShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, authLoading, needsOnboarding } = useAuth();
  const isBlankShellRoute = pathname === '/onboarding';

  useEffect(() => {
    if (typeof window !== 'undefined') {
      AOS.init({
        duration: 520,
        easing: 'ease-out-cubic',
        once: true,
        offset: 36,
        disable: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
      });
    }
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (typeof window !== 'undefined') {
      const timer = setTimeout(() => AOS.refresh(), 60);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [pathname]);

  useEffect(() => {
    if (
      !authLoading &&
      user &&
      needsOnboarding &&
      !['/onboarding', '/login', '/register', '/terms-and-conditions', '/privacy-policy'].includes(pathname)
    ) {
      navigate('/onboarding', { replace: true });
    }
  }, [authLoading, user, needsOnboarding, pathname, navigate]);

  return (
    <div className="app-shell">
      {!isBlankShellRoute && (
        <>
          <a href="#main-content" className="skip-link">
            Skip to main content
          </a>
          <NetworkStatusBanner />
          <Header />
        </>
      )}
      <main id="main-content" className="app-main">
        <ErrorBoundary>
          <AppRoutes />
        </ErrorBoundary>
      </main>
      {!isBlankShellRoute && <Footer />}
      <ToastContainer />
    </div>
  );
}

function BackendConfigErrorView({ status }) {
  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-4 bg-light">
      <div className="card border-0 shadow-sm p-4 p-md-5" style={{ maxWidth: 640 }}>
        <span className="badge bg-danger-subtle text-danger align-self-start mb-3">
          Supabase Configuration Required
        </span>
        <h1 className="h4 fw-bold text-dark mb-2">KovaiGrowth Backend Not Configured</h1>
        <p className="text-secondary mb-3">
          {status.errorMessage ||
            'Valid Supabase client environment variables are required. KovaiGrowth does not silently substitute mock listings.'}
        </p>
        {status.missingVars?.length > 0 && (
          <div className="bg-light rounded p-3 mb-3 border">
            <div className="small fw-semibold text-dark mb-1">Missing or placeholder environment variable(s):</div>
            <ul className="mb-0 ps-3 small text-secondary">
              {status.missingVars.map((envVar) => (
                <li key={envVar}>
                  <code>{envVar}</code>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="bg-white rounded p-3 mb-3 border small text-secondary">
          <div className="fw-semibold text-dark mb-1">Add to your <code>.env.local</code> file and restart the dev server:</div>
          <pre className="mb-0 text-dark" style={{ whiteSpace: 'pre-wrap' }}>
{`VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`}
          </pre>
        </div>
        <p className="small text-muted mb-0">
          Use only the public publishable key in frontend <code>VITE_*</code> variables. Never expose{' '}
          <code>service_role</code> or secret keys in client code.
        </p>
      </div>
    </div>
  );
}

export function App() {
  const configStatus = UserController.getConfigStatus();
  if (configStatus.hasError) {
    return <BackendConfigErrorView status={configStatus} />;
  }

  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <AuthProvider>
          <AppLayoutShell />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
