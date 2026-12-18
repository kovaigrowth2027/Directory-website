import React, { useState } from 'react';
import { CheckCircle2, Info, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useSEO } from '../../../hooks/useSEO';
import { useToast } from '../../../hooks/useToast';
import { isValidEmail, isValidPhone } from '../../../utils/validationHelper';

export function ContactPage() {
  useSEO('Contact Us — KovaiGrowth', 'Reach out to the KovaiGrowth support team for directory assistance.');
  const { showToast } = useToast();

  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const err = {};
    if (!form.name.trim()) err.name = 'Name is required.';
    if (!isValidEmail(form.email)) err.email = 'Valid email is required.';
    if (!isValidPhone(form.phone)) err.phone = 'Valid 10-digit phone number is required.';
    if (!form.subject.trim()) err.subject = 'Subject is required.';
    if (!form.message.trim() || form.message.length < 10) err.message = 'Message must be at least 10 characters.';

    if (Object.keys(err).length > 0) {
      setErrors(err);
      return;
    }

    setSubmitted(true);
    showToast({
      type: 'success',
      title: 'Demo Message Recorded',
      message: 'Support form submitted in frontend preview mode.'
    });
  };

  return (
    <div className="section" style={{ backgroundColor: 'var(--color-bg-light)' }}>
      <div className="container">
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.85rem', marginBottom: '0.35rem' }}>Contact KovaiGrowth</h1>
          <p className="mb-0">Have questions about listing your Tamil Nadu company or verifying your profile?</p>
        </div>

        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div className="card card-body">
            <h2 style={{ fontSize: '1.2rem', marginBottom: '1rem' }}>Send Us a Message</h2>
            <div className="demo-banner" style={{ marginBottom: '1rem' }}>
              <Info size={16} style={{ flexShrink: 0 }} />
              <span>Frontend demonstration form — no message is transmitted to a mail server.</span>
            </div>

            {submitted ? (
              <div style={{ padding: '1.5rem 0', textAlign: 'center' }}>
                <CheckCircle2 size={42} color="var(--color-success)" style={{ margin: '0 auto 0.75rem' }} />
                <h3>Thank You for Reaching Out</h3>
                <p className="text-sm">Your demo contact request has been acknowledged in the UI.</p>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    setSubmitted(false);
                    setForm({ name: '', email: '', phone: '', subject: '', message: '' });
                  }}
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                <div className="form-group">
                  <label className="form-label" htmlFor="ct-name">Full Name</label>
                  <input
                    id="ct-name"
                    type="text"
                    className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                    value={form.name}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, name: e.target.value }));
                      setErrors((er) => ({ ...er, name: '' }));
                    }}
                  />
                  {errors.name && <div className="form-error">{errors.name}</div>}
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="ct-email">Email</label>
                    <input
                      id="ct-email"
                      type="email"
                      className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                      value={form.email}
                      onChange={(e) => {
                        setForm((f) => ({ ...f, email: e.target.value }));
                        setErrors((er) => ({ ...er, email: '' }));
                      }}
                    />
                    {errors.email && <div className="form-error">{errors.email}</div>}
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="ct-phone">Phone</label>
                    <input
                      id="ct-phone"
                      type="tel"
                      className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
                      value={form.phone}
                      onChange={(e) => {
                        setForm((f) => ({ ...f, phone: e.target.value }));
                        setErrors((er) => ({ ...er, phone: '' }));
                      }}
                    />
                    {errors.phone && <div className="form-error">{errors.phone}</div>}
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="ct-subj">Subject</label>
                  <input
                    id="ct-subj"
                    type="text"
                    className={`form-control ${errors.subject ? 'is-invalid' : ''}`}
                    value={form.subject}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, subject: e.target.value }));
                      setErrors((er) => ({ ...er, subject: '' }));
                    }}
                  />
                  {errors.subject && <div className="form-error">{errors.subject}</div>}
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="ct-msg">Message</label>
                  <textarea
                    id="ct-msg"
                    rows={4}
                    className={`form-control ${errors.message ? 'is-invalid' : ''}`}
                    value={form.message}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, message: e.target.value }));
                      setErrors((er) => ({ ...er, message: '' }));
                    }}
                  />
                  {errors.message && <div className="form-error">{errors.message}</div>}
                </div>
                <button type="submit" className="btn btn-primary">
                  <Send size={15} /> Submit Message (Demo)
                </button>
              </form>
            )}
          </div>

          <div className="card card-body">
            <h2 style={{ fontSize: '1.2rem', marginBottom: '1rem' }}>Directory Support Offices</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', fontSize: '0.92rem' }}>
              <div className="flex-center" style={{ alignItems: 'flex-start' }}>
                <MapPin size={18} className="text-primary" style={{ marginTop: 3, flexShrink: 0 }} />
                <div>
                  <div className="fw-600">Chennai Headquarters (Placeholder)</div>
                  <div className="text-muted">SIDCO Industrial Estate, Guindy, Chennai — 600032, Tamil Nadu</div>
                </div>
              </div>
              <div className="flex-center" style={{ alignItems: 'flex-start' }}>
                <MapPin size={18} className="text-primary" style={{ marginTop: 3, flexShrink: 0 }} />
                <div>
                  <div className="fw-600">Coimbatore Regional Desk (Placeholder)</div>
                  <div className="text-muted">Avinashi Road, Peelamedu, Coimbatore — 641004, Tamil Nadu</div>
                </div>
              </div>
              <div className="flex-center">
                <Phone size={18} className="text-primary" />
                <span>+91 44 2250 0199 (Mon–Sat, 9:30 AM – 6:00 PM)</span>
              </div>
              <div className="flex-center">
                <Mail size={18} className="text-primary" />
                <span>support@kovaigrowth.example.in</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
