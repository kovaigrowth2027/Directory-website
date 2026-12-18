import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Info, UserPlus } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { TN_CITIES, USER_ROLES } from '../../../utils/constants';
import { isValidEmail, isValidPhone } from '../../../utils/validationHelper';

export function RegisterPage() {
  useSEO('Create Account — KovaiGrowth', 'Create a frontend demo buyer or business owner account on KovaiGrowth.');
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [values, setValues] = useState({
    fullName: '',
    email: '',
    mobile: '',
    city: 'Chennai',
    role: USER_ROLES.CUSTOMER,
    password: '',
    confirmPassword: ''
  });
  const [showPass, setShowPass] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const handleChange = (field, val) => {
    setValues((prev) => ({ ...prev, [field]: val }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErr = {};
    if (!values.fullName.trim()) nextErr.fullName = 'Full name is required.';
    if (!isValidEmail(values.email)) nextErr.email = 'Valid email is required.';
    if (!isValidPhone(values.mobile)) nextErr.mobile = 'Valid 10-digit mobile number is required.';
    if (!values.password || values.password.length < 6) nextErr.password = 'Password must be at least 6 characters.';
    if (values.password !== values.confirmPassword) nextErr.confirmPassword = 'Passwords do not match.';

    if (Object.keys(nextErr).length > 0) {
      setErrors(nextErr);
      return;
    }

    setLoading(true);
    try {
      const user = await register(values);
      showToast({
        type: 'success',
        title: 'Demo Account Created',
        message: `Welcome ${user.fullName}! Session initialized in memory.`
      });
      navigate(user.role === USER_ROLES.OWNER ? '/register-business' : '/dashboard');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="section" style={{ backgroundColor: 'var(--color-bg-light)', minHeight: 'calc(100vh - 200px)' }}>
      <div className="container" style={{ maxWidth: 540 }}>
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
              <UserPlus size={22} />
            </div>
            <h1 style={{ fontSize: '1.5rem', marginBottom: '0.25rem' }}>Create Demo Account</h1>
            <p className="text-sm mb-0">Register as a Customer or Business Owner in frontend demo mode.</p>
          </div>

          <div className="demo-banner" style={{ marginBottom: '1.25rem' }}>
            <Info size={16} style={{ flexShrink: 0 }} />
            <span>Demo notice: Passwords are validated in the UI only and never stored in browser storage or sent to a server.</span>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-name">Full Name</label>
              <input
                id="reg-name"
                type="text"
                className={`form-control ${errors.fullName ? 'is-invalid' : ''}`}
                value={values.fullName}
                onChange={(e) => handleChange('fullName', e.target.value)}
              />
              {errors.fullName && <div className="form-error">{errors.fullName}</div>}
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="reg-email">Email</label>
                <input
                  id="reg-email"
                  type="email"
                  className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                  value={values.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                />
                {errors.email && <div className="form-error">{errors.email}</div>}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="reg-mobile">Mobile Number</label>
                <input
                  id="reg-mobile"
                  type="tel"
                  className={`form-control ${errors.mobile ? 'is-invalid' : ''}`}
                  value={values.mobile}
                  onChange={(e) => handleChange('mobile', e.target.value)}
                />
                {errors.mobile && <div className="form-error">{errors.mobile}</div>}
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="reg-city">City</label>
                <select
                  id="reg-city"
                  className="form-control"
                  value={values.city}
                  onChange={(e) => handleChange('city', e.target.value)}
                >
                  {TN_CITIES.map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="reg-role">Account Type</label>
                <select
                  id="reg-role"
                  className="form-control"
                  value={values.role}
                  onChange={(e) => handleChange('role', e.target.value)}
                >
                  <option value={USER_ROLES.CUSTOMER}>Buyer / Customer</option>
                  <option value={USER_ROLES.OWNER}>Business Owner</option>
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="reg-pass">Password</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="reg-pass"
                    type={showPass ? 'text' : 'password'}
                    className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                    value={values.password}
                    onChange={(e) => handleChange('password', e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Toggle password visibility"
                    style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--color-text-muted)' }}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && <div className="form-error">{errors.password}</div>}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="reg-cpass">Confirm Password</label>
                <input
                  id="reg-cpass"
                  type={showPass ? 'text' : 'password'}
                  className={`form-control ${errors.confirmPassword ? 'is-invalid' : ''}`}
                  value={values.confirmPassword}
                  onChange={(e) => handleChange('confirmPassword', e.target.value)}
                />
                {errors.confirmPassword && <div className="form-error">{errors.confirmPassword}</div>}
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Creating Demo Account...' : 'Create Account (Demo)'}
            </button>
          </form>

          <p className="text-sm text-muted" style={{ textAlign: 'center', marginTop: '1.25rem', marginBottom: 0 }}>
            Already registered? <Link to="/login" className="fw-600">Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
