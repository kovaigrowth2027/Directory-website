import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, Info, Lock, Phone, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { USER_ROLES } from '../../../utils/constants';
import { shouldShowOnboardingForUser } from '../../../models/UserModel';
import { BrandMark } from '../../components/common/BrandMark';

function GoogleLogoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function LoginPage() {
  useSEO('Sign In — KovaiGrowth', 'Sign in to KovaiGrowth using your mobile number and password or Google account.');
  const {
    user,
    authLoading,
    isLiveBackend,
    isMockAllowed,
    authError,
    clearAuthError,
    loginWithGoogle,
    loginWithMobilePassword,
    logout
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const navigateAfterAuth = (signedUser) => {
    if (!signedUser) return;
    if (shouldShowOnboardingForUser(signedUser)) {
      navigate('/onboarding', { replace: true });
      return;
    }
    if ([USER_ROLES.ADMIN, USER_ROLES.STAFF].includes(signedUser.role)) {
      navigate('/admin', { replace: true });
    } else if (signedUser.role === USER_ROLES.OWNER) {
      navigate('/business-dashboard', { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  };

  useEffect(() => {
    if (!authLoading && user) {
      navigateAfterAuth(user);
    }
  }, [authLoading, user]);

  const handleMobileLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    clearAuthError();
    setLoading(true);
    try {
      const res = await loginWithMobilePassword({ mobile, password });
      if (res?.user) {
        showToast({
          type: 'success',
          title: 'Signed In',
          message: `Welcome back${res.user?.fullName ? `, ${res.user.fullName}` : ''}!`
        });
        navigateAfterAuth(res.user);
      }
    } catch (err) {
      const msg = err?.message || 'Unable to sign in.';
      setErrorMsg(msg);
      showToast({ type: 'error', title: 'Sign In Failed', message: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    clearAuthError();
    setLoading(true);
    try {
      const res = await loginWithGoogle({ redirectPath: '/login' });
      if (res?.user) {
        showToast({
          type: 'success',
          title: 'Signed In',
          message: `Welcome back${res.user?.fullName ? `, ${res.user.fullName}` : ''}!`
        });
        navigateAfterAuth(res.user);
      } else if (!res?.url) {
        setLoading(false);
      }
    } catch (err) {
      const msg = err?.message || 'Unable to start Google Sign In right now.';
      setErrorMsg(msg);
      showToast({ type: 'error', title: 'Google Sign In Failed', message: msg });
      setLoading(false);
    }
  };

  if (user) {
    return (
      <div className="section" style={{ background: 'linear-gradient(155deg, var(--hero-tint-start) 0%, var(--color-bg-page) 55%, var(--hero-tint-end) 100%)', minHeight: 'calc(100vh - 180px)' }}>
        <div className="container" style={{ maxWidth: 460 }}>
          <div className="kg-card text-center" style={{ padding: '2.25rem' }}>
            <CheckCircle2 size={44} color="var(--color-success)" style={{ margin: '0 auto 0.75rem' }} />
            <h1 style={{ fontSize: '1.35rem', marginBottom: '0.35rem' }}>Signed In</h1>
            <p className="text-sm text-muted mb-3">
              Signed in as <strong>{user.fullName || user.mobile || user.email}</strong>.
            </p>
            <div className="d-flex gap-2 justify-content-center flex-wrap">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => navigateAfterAuth(user)}>
                Continue
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => logout()}>
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="section d-flex align-items-center"
      style={{
        minHeight: 'calc(100vh - 160px)',
        background: 'linear-gradient(155deg, var(--hero-tint-start) 0%, var(--color-bg-page) 52%, var(--hero-tint-end) 100%)'
      }}
    >
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-12 col-xl-9">
            <div
              data-aos="fade-up"
              className="kg-card overflow-hidden row g-0"
              style={{ boxShadow: 'var(--shadow-lg)', borderRadius: 'var(--radius-xl)' }}
            >
              <div
                className="col-12 col-lg-5 d-flex flex-column justify-content-between p-4 p-lg-5"
                style={{
                  background: 'linear-gradient(160deg, var(--color-primary-darker) 0%, var(--color-primary-dark) 55%, var(--color-primary) 100%)',
                  color: '#FFFFFF'
                }}
              >
                <div>
                  <Link to="/" className="d-inline-flex align-items-center gap-2 mb-4 text-decoration-none">
                    <BrandMark size={24} light />
                    <span className="brand-name" style={{ color: '#FFFFFF' }}>
                      Kovai<span style={{ color: 'var(--color-accent)' }}>Growth</span>
                    </span>
                  </Link>
                  <h2 className="h3 fw-bold mb-3" style={{ color: '#FFFFFF' }}>
                    Discover Local.<br />Grow Local.
                  </h2>
                  <p className="small mb-0" style={{ color: 'var(--color-text-on-dark-muted)', lineHeight: 1.65 }}>
                    Connect directly with verified Coimbatore businesses, manufacturers, clinics, and service providers using one account.
                  </p>
                </div>
                <div className="pt-4 mt-4 border-top" style={{ borderColor: 'var(--footer-divider)' }}>
                  <div className="d-flex align-items-center gap-2 small" style={{ color: 'var(--color-text-on-dark-muted)' }}>
                    <ShieldCheck size={16} color="var(--color-accent)" aria-hidden="true" />
                    <span>Your data is Protected by KovaiGrowth</span>
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-7 p-4 p-lg-5 bg-white">
                <h1 className="h3 fw-bold mb-1">Welcome back</h1>
                <p className="text-sm text-muted mb-4">
                  Sign in using your Mobile Number or Google account.
                </p>

                {!isLiveBackend && isMockAllowed && (
                  <div className="demo-banner mb-3">
                    <Info size={16} style={{ flexShrink: 0 }} />
                    <span>Explicit mock mode enabled in local dev.</span>
                  </div>
                )}

                {(errorMsg || authError) && (
                  <div className="alert alert-danger py-2 px-3 small mb-3" role="alert">
                    {errorMsg || authError}
                  </div>
                )}

                <form onSubmit={handleMobileLogin} className="mb-3" noValidate>
                  <div className="form-group mb-3">
                    <label className="form-label" htmlFor="login-mobile">
                      Mobile Number
                    </label>
                    <div className="input-group">
                      <span className="input-group-text bg-light fw-600 text-secondary" style={{ fontSize: '0.88rem' }}>
                        <Phone size={14} className="me-1 text-primary" /> +91
                      </span>
                      <input
                        id="login-mobile"
                        type="tel"
                        inputMode="numeric"
                        maxLength={14}
                        className="form-control"
                        placeholder="98422 12345"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-group mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label className="form-label mb-0" htmlFor="login-password">
                        Password
                      </label>
                      <Link to="/forgot-password" className="text-xs fw-600">
                        Need help?
                      </Link>
                    </div>
                    <div className="input-group">
                      <span className="input-group-text bg-light text-secondary">
                        <Lock size={14} className="text-primary" />
                      </span>
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        className="form-control"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || authLoading}
                    className="btn btn-primary w-100 fw-600"
                    style={{ minHeight: 46 }}
                  >
                    {loading ? 'Signing in...' : 'Sign In with Mobile'}
                  </button>
                </form>

                <div className="d-flex align-items-center gap-2 my-3">
                  <hr className="flex-grow-1 m-0" />
                  <span className="text-xs text-muted fw-600 px-2">OR</span>
                  <hr className="flex-grow-1 m-0" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading || authLoading}
                  className="btn btn-outline w-100 d-flex align-items-center justify-content-center gap-2 py-2 fw-600"
                  style={{
                    backgroundColor: '#FFFFFF',
                    color: 'var(--color-text-primary)',
                    borderColor: 'var(--color-border-strong)',
                    minHeight: 46,
                    fontSize: '0.94rem'
                  }}
                >
                  <GoogleLogoIcon />
                  <span>{loading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
                </button>

                <div className="d-flex justify-content-between align-items-center text-xs text-muted mt-4 pt-3 border-top">
                  <Link to="/forgot-password">Sign-in help</Link>
                  <span>
                    New to KovaiGrowth? <Link to="/register" className="fw-600">Create account</Link>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
