import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Eye, EyeOff, Info, Lock, Phone, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { shouldShowOnboardingForUser } from '../../../models/UserModel';
import { USER_ROLES } from '../../../utils/constants';
import { normalizeIndianPhoneE164 } from '../../../utils/validationHelper';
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

export function RegisterPage() {
  useSEO('Create Account — KovaiGrowth', 'Create a free KovaiGrowth account with your Mobile Number & Password or Google.');
  const {
    user,
    authLoading,
    isLiveBackend,
    isMockAllowed,
    authError,
    clearAuthError,
    loginWithGoogle,
    registerWithMobilePassword,
    checkMobileInDirectory,
    logout
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [mobileCheck, setMobileCheck] = useState({
    checking: false,
    checkedPhone: '',
    accountExists: false,
    companyListed: false
  });

  const routeSignedInUser = (signedUser) => {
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
    clearAuthError();
  }, [clearAuthError]);

  useEffect(() => {
    if (!authLoading && user) {
      routeSignedInUser(user);
    }
  }, [authLoading, user]);

  useEffect(() => {
    const norm = normalizeIndianPhoneE164(mobile);
    if (!norm) {
      setMobileCheck({ checking: false, checkedPhone: '', accountExists: false, companyListed: false });
      return undefined;
    }
    let active = true;
    setMobileCheck((prev) => ({ ...prev, checking: true }));
    const timer = setTimeout(async () => {
      try {
        const res = await checkMobileInDirectory(norm);
        if (!active) return;
        setMobileCheck({
          checking: false,
          checkedPhone: res?.normalized || norm,
          accountExists: Boolean(res?.accountExists),
          companyListed: Boolean(res?.companyListed)
        });
      } catch {
        if (active) {
          setMobileCheck({ checking: false, checkedPhone: norm, accountExists: false, companyListed: false });
        }
      }
    }, 280);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [mobile, checkMobileInDirectory]);

  const handleMobileSignup = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    clearAuthError();

    const normPhone = normalizeIndianPhoneE164(mobile);
    if (!normPhone) {
      const msg = 'Enter a valid 10-digit Indian mobile number.';
      setErrorMsg(msg);
      showToast({ type: 'error', title: 'Invalid Mobile Number', message: msg });
      return;
    }
    if (password.length < 6) {
      const msg = 'Password must be at least 6 characters.';
      setErrorMsg(msg);
      showToast({ type: 'error', title: 'Password Too Short', message: msg });
      return;
    }
    if (password !== confirmPassword) {
      const msg = 'Passwords do not match.';
      setErrorMsg(msg);
      showToast({ type: 'error', title: 'Mismatch', message: msg });
      return;
    }

    setLoading(true);
    try {
      const dupCheck = await checkMobileInDirectory(normPhone);
      if (dupCheck?.accountExists) {
        setMobileCheck({
          checking: false,
          checkedPhone: normPhone,
          accountExists: true,
          companyListed: Boolean(dupCheck?.companyListed)
        });
        const warnMsg = 'This mobile number is already registered in KovaiGrowth. Sign in instead or use a different mobile number.';
        setErrorMsg(warnMsg);
        showToast({ type: 'warning', title: 'Number Already Registered', message: warnMsg });
        setLoading(false);
        return;
      }

      const res = await registerWithMobilePassword({
        fullName,
        mobile: normPhone,
        password
      });
      if (res?.user) {
        showToast({
          type: 'success',
          title: 'Account Created',
          message: 'Select how you plan to use KovaiGrowth to finish setup.'
        });
        navigate('/onboarding', { replace: true });
      }
    } catch (err) {
      const msg = err?.message || 'Unable to create account right now.';
      setErrorMsg(msg);
      showToast({ type: 'error', title: 'Sign Up Failed', message: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleContinue = async () => {
    setErrorMsg('');
    clearAuthError();
    setLoading(true);
    try {
      const res = await loginWithGoogle({ redirectPath: '/register' });
      if (res?.user) {
        routeSignedInUser(res.user);
      } else if (!res?.url) {
        setLoading(false);
      }
    } catch (err) {
      const msg = err?.message || 'Unable to continue with Google right now.';
      setErrorMsg(msg);
      showToast({ type: 'error', title: 'Sign Up Failed', message: msg });
      setLoading(false);
    }
  };

  if (user) {
    return (
      <div className="section" style={{ background: 'linear-gradient(155deg, var(--hero-tint-start) 0%, var(--color-bg-page) 55%, var(--hero-tint-end) 100%)', minHeight: 'calc(100vh - 180px)' }}>
        <div className="container" style={{ maxWidth: 460 }}>
          <div className="kg-card text-center" style={{ padding: '2.25rem' }}>
            <CheckCircle2 size={44} color="var(--color-success)" style={{ margin: '0 auto 0.75rem' }} />
            <h1 style={{ fontSize: '1.35rem', marginBottom: '0.35rem' }}>Account Active</h1>
            <p className="text-sm text-muted mb-3">
              Signed in as <strong>{user.fullName || user.mobile || user.email}</strong>.
            </p>
            <div className="d-flex gap-2 justify-content-center flex-wrap">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => routeSignedInUser(user)}>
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
                    Join Coimbatore&apos;s Local Community.
                  </h2>
                  <ul className="list-unstyled d-flex flex-column gap-3 small mb-0" style={{ color: 'var(--color-text-on-dark-muted)' }}>
                    <li className="d-flex gap-2 align-items-start">
                      <CheckCircle2 size={16} color="var(--color-accent)" className="mt-1 flex-shrink-0" />
                      <span>Save shortlisted businesses to Favourites across devices</span>
                    </li>
                    <li className="d-flex gap-2 align-items-start">
                      <CheckCircle2 size={16} color="var(--color-accent)" className="mt-1 flex-shrink-0" />
                      <span>Unlock full business contact numbers &amp; instant Call Now</span>
                    </li>
                    <li className="d-flex gap-2 align-items-start">
                      <CheckCircle2 size={16} color="var(--color-accent)" className="mt-1 flex-shrink-0" />
                      <span>Track sent enquiries and submit a listing for review</span>
                    </li>
                  </ul>
                </div>
                <div className="pt-4 mt-4 border-top" style={{ borderColor: 'var(--footer-divider)' }}>
                  <div className="d-flex align-items-center gap-2 small" style={{ color: 'var(--color-text-on-dark-muted)' }}>
                    <ShieldCheck size={16} color="var(--color-accent)" aria-hidden="true" />
                    <span>Your data is Protected by KovaiGrowth</span>
                  </div>
                </div>
              </div>

              <div className="col-12 col-lg-7 p-4 p-lg-5 bg-white">
                <h1 className="h3 fw-bold mb-1">Create Account</h1>
                <p className="text-sm text-muted mb-4">
                  Sign up using Mobile Number &amp; Password or continue with Google.
                </p>

                {!isLiveBackend && isMockAllowed && (
                  <div className="demo-banner mb-3">
                    <Info size={16} style={{ flexShrink: 0 }} />
                    <span>Explicit mock mode enabled in local dev.</span>
                  </div>
                )}

                {errorMsg && (
                  <p className="form-error mb-3" role="status">
                    {errorMsg}
                  </p>
                )}

                <form onSubmit={handleMobileSignup} className="mb-3" noValidate>
                  <div className="form-group mb-2">
                    <label className="form-label" htmlFor="reg-fullname">
                      Full Name (Optional now)
                    </label>
                    <div className="input-group">
                      <span className="input-group-text bg-light text-secondary">
                        <User size={14} className="text-primary" />
                      </span>
                      <input
                        id="reg-fullname"
                        type="text"
                        className="form-control"
                        placeholder="e.g. Karthik Venkat"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-group mb-2">
                    <label className="form-label" htmlFor="reg-mobile">
                      Mobile Number <span className="form-required">*</span>
                    </label>
                    <div className="input-group">
                      <span className="input-group-text bg-light fw-600 text-secondary" style={{ fontSize: '0.88rem' }}>
                        <Phone size={14} className="me-1 text-primary" /> +91
                      </span>
                      <input
                        id="reg-mobile"
                        type="tel"
                        inputMode="numeric"
                        maxLength={14}
                        className="form-control"
                        placeholder="98422 12345"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                      />
                    </div>
                    {mobileCheck.checking && (
                      <p className="text-xs text-muted mt-1 mb-0">
                        Checking mobile number in database...
                      </p>
                    )}
                    {!mobileCheck.checking && mobileCheck.accountExists && (
                      <div
                        className="mt-2 p-2 px-3 small d-flex align-items-start gap-2"
                        role="status"
                        style={{
                          backgroundColor: '#FEF8E7',
                          border: '1px solid #F2B50F',
                          color: '#7A5600',
                          borderRadius: '10px'
                        }}
                      >
                        <AlertTriangle size={16} className="flex-shrink-0 mt-1" />
                        <div>
                          <div className="fw-600">Mobile number already registered</div>
                          <div>
                            An account already exists for this number.{' '}
                            <Link to="/login" className="fw-600 text-decoration-underline" style={{ color: '#0F4C81' }}>
                              Sign in instead
                            </Link>{' '}
                            or use another mobile number.
                          </div>
                        </div>
                      </div>
                    )}
                    {!mobileCheck.checking && !mobileCheck.accountExists && mobileCheck.companyListed && (
                      <div
                        className="mt-2 p-2 px-3 small d-flex align-items-start gap-2"
                        role="status"
                        style={{
                          backgroundColor: '#EAF3FC',
                          border: '1px solid #B5D0EA',
                          color: '#0A2E4D',
                          borderRadius: '10px'
                        }}
                      >
                        <Info size={16} className="flex-shrink-0 mt-1 text-primary" />
                        <div>
                          <div className="fw-600">Directory listing detected</div>
                          <div>
                            This phone number is already associated with a listed Coimbatore business. You can create your login account here and choose Business Owner in the next step.
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="row g-2 mb-3">
                    <div className="col-12 col-sm-6">
                      <label className="form-label" htmlFor="reg-password">
                        Password <span className="form-required">*</span>
                      </label>
                      <div className="input-group">
                        <span className="input-group-text bg-light text-secondary">
                          <Lock size={14} className="text-primary" />
                        </span>
                        <input
                          id="reg-password"
                          type={showPassword ? 'text' : 'password'}
                          className="form-control"
                          placeholder="Min 6 characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      </div>
                    </div>
                    <div className="col-12 col-sm-6">
                      <label className="form-label" htmlFor="reg-confirm-password">
                        Confirm Password <span className="form-required">*</span>
                      </label>
                      <input
                        id="reg-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        className="form-control"
                        placeholder="Repeat password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || authLoading}
                    className="btn btn-primary w-100 fw-600"
                    style={{ minHeight: 46 }}
                  >
                    {loading ? 'Creating account...' : 'Create Account with Mobile'}
                  </button>
                </form>

                <div className="d-flex align-items-center gap-2 my-3">
                  <hr className="flex-grow-1 m-0" />
                  <span className="text-xs text-muted fw-600 px-2">OR</span>
                  <hr className="flex-grow-1 m-0" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleContinue}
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

                <p className="text-center text-sm text-muted mt-4 pt-3 border-top mb-0">
                  Already have an account? <Link to="/login" className="fw-600">Sign In</Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
