import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, KeyRound } from 'lucide-react';
import { UserController } from '../../../controllers/UserController';
import { useSEO } from '../../../hooks/useSEO';
import { isValidEmail } from '../../../utils/validationHelper';

export function ForgotPasswordPage() {
  useSEO('Forgot Password — KovaiGrowth', 'Simulated password reset flow for KovaiGrowth.');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [resultMsg, setResultMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    try {
      const res = await UserController.requestPasswordReset(email);
      setResultMsg(res.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="section" style={{ backgroundColor: 'var(--color-bg-light)', minHeight: 'calc(100vh - 200px)' }}>
      <div className="container" style={{ maxWidth: 460 }}>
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
              <KeyRound size={22} />
            </div>
            <h1 style={{ fontSize: '1.45rem', marginBottom: '0.25rem' }}>Reset Password (Demo)</h1>
            <p className="text-sm mb-0">Enter your account email to preview the reset confirmation.</p>
          </div>

          {resultMsg ? (
            <div style={{ textAlign: 'center' }}>
              <CheckCircle2 size={38} color="var(--color-success)" style={{ margin: '0 auto 0.75rem' }} />
              <p className="text-sm">{resultMsg}</p>
              <Link to="/login" className="btn btn-primary" style={{ width: '100%' }}>
                Return to Login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label className="form-label" htmlFor="fp-email">Email Address</label>
                <input
                  id="fp-email"
                  type="email"
                  className={`form-control ${error ? 'is-invalid' : ''}`}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="user@company.in"
                />
                {error && <div className="form-error">{error}</div>}
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
                {loading ? 'Processing...' : 'Send Reset Link (Demo)'}
              </button>

              <p className="text-sm text-muted" style={{ textAlign: 'center', marginTop: '1rem', marginBottom: 0 }}>
                Remembered your password? <Link to="/login">Back to Sign In</Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
