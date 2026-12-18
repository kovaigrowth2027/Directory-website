import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Info, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { USER_ROLES } from '../../../utils/constants';
import { isValidEmail } from '../../../utils/validationHelper';

export function LoginPage() {
  useSEO('Login — KovaiGrowth', 'Sign in to KovaiGrowth demo account to preview Customer, Business Owner, or Admin dashboards.');
  const { login, switchRole } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!isValidEmail(email)) nextErrors.email = 'Enter a valid email address.';
    if (!password || password.length < 4) nextErrors.password = 'Enter at least 4 characters (demo password).';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setLoading(true);
    try {
      const user = await login({ email });
      showToast({
        type: 'success',
        title: 'Demo Login Successful',
        message: `Signed in as ${user.fullName} (${user.role}).`
      });
      if (user.role === USER_ROLES.ADMIN) navigate('/admin');
      else if (user.role === USER_ROLES.OWNER) navigate('/business-dashboard');
      else navigate('/dashboard');
    } catch (err) {
      showToast({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (role, dest) => {
    setLoading(true);
    try {
      const user = await switchRole(role);
      showToast({
        type: 'info',
        title: 'Demo Account Active',
        message: `Entered ${user.role} dashboard as ${user.fullName}.`
      });
      navigate(dest);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="section" style={{ backgroundColor: 'var(--color-bg-light)', minHeight: 'calc(100vh - 200px)' }}>
      <div className="container" style={{ maxWidth: 480 }}>
        <div className="card card-body" style={{ padding: '2rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-primary-tint)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 0.75rem'
              }}
            >
              <LogIn size={22} />
            </div>
            <h1 style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>Sign In to KovaiGrowth</h1>
            <p className="text-sm mb-0">Frontend demo authentication — no real credentials required.</p>
          </div>

          <div className="demo-banner" style={{ marginBottom: '1.25rem' }}>
            <Info size={16} style={{ flexShrink: 0 }} />
            <span>
              Mock Auth Service: Credentials are never validated against a server or saved in browser storage.
            </span>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                type="email"
                className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((p) => ({ ...p, email: '' }));
                }}
                placeholder="buyer@demo.kovaigrowth.in"
              />
              {errors.email && <div className="form-error">{errors.email}</div>}
            </div>

            <div className="form-group">
              <div className="flex-between" style={{ marginBottom: '0.25rem' }}>
                <label className="form-label mb-0" htmlFor="login-password">Password</label>
                <Link to="/forgot-password" className="text-xs">Forgot password?</Link>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrors((p) => ({ ...p, password: '' }));
                  }}
                  placeholder="Enter demo password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--color-text-muted)'
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {errors.password && <div className="form-error">{errors.password}</div>}
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Signing In...' : 'Sign In (Demo)'}
            </button>
          </form>

          <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--color-border)' }}>
            <div className="text-xs fw-600 text-muted flex-center" style={{ marginBottom: '0.65rem' }}>
              <ShieldCheck size={14} className="text-primary" />
              ONE-CLICK DEMO ROLE ACCESS
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleQuickDemo(USER_ROLES.CUSTOMER, '/dashboard')}
              >
                Enter as Demo Customer (buyer@demo.kovaigrowth.in)
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleQuickDemo(USER_ROLES.OWNER, '/business-dashboard')}
              >
                Enter as Demo Business Owner (owner@demo.kovaigrowth.in)
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => handleQuickDemo(USER_ROLES.ADMIN, '/admin')}
              >
                Enter as Demo Admin (admin@demo.kovaigrowth.in)
              </button>
            </div>
          </div>

          <p className="text-sm text-muted" style={{ textAlign: 'center', marginTop: '1.25rem', marginBottom: 0 }}>
            New to KovaiGrowth? <Link to="/register" className="fw-600">Create a Demo Account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
