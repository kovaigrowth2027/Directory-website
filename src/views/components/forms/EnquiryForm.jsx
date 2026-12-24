import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send } from 'lucide-react';
import { EnquiryController } from '../../../controllers/EnquiryController';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { isSupabaseConfigured } from '../../../services/supabaseClient';
import { QuickProfileGateCard } from '../common/QuickProfileGateCard';

export function EnquiryForm({ company, product = null, onSuccess }) {
  const { user, needsProfileCompletion } = useAuth();
  const { showToast } = useToast();

  const isLiveBackend = isSupabaseConfigured();

  const [values, setValues] = useState({
    customerName: user?.fullName || '',
    phone: user?.mobile || '',
    email: user?.email || '',
    subject: product ? `Enquiry for ${product.name}` : '',
    message: ''
  });

  useEffect(() => {
    setValues((prev) => ({
      ...prev,
      customerName: prev.customerName || user?.fullName || '',
      phone: prev.phone || user?.mobile || '',
      email: prev.email || user?.email || '',
      subject: product ? prev.subject || `Enquiry for ${product.name}` : prev.subject
    }));
  }, [user?.fullName, user?.mobile, user?.email, product]);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState(null);

  const handleChange = (field, val) => {
    setValues((prev) => ({ ...prev, [field]: val }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validation = EnquiryController.validate(values);
    if (!consentAccepted) {
      validation.consent = 'Please confirm consent to share your contact details for this enquiry.';
    }
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }

    setSubmitting(true);
    try {
      const created = await EnquiryController.submit({
        ...values,
        companyId: company.id,
        companyName: company.name,
        productId: product?.id || null,
        productName: product?.name || ''
      });
      setSubmittedRecord(created);
      showToast({
        type: 'success',
        title: isLiveBackend ? 'Enquiry Sent' : 'Enquiry Recorded (Mock)',
        message: isLiveBackend
          ? `Your enquiry has been sent to ${company.name}.`
          : `Enquiry recorded for ${company.name} in local preview state.`
      });
      if (onSuccess) onSuccess(created);
    } catch (err) {
      if (err.validationErrors) {
        setErrors(err.validationErrors);
      } else {
        showToast({
          type: 'error',
          title: 'Submission Error',
          message: err.message || 'Unable to submit enquiry.'
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRecord) {
    return (
      <div
        style={{
          backgroundColor: 'var(--color-success-bg)',
          border: '1px solid #86EFAC',
          borderRadius: 'var(--radius-md)',
          padding: '1.25rem'
        }}
      >
        <h4 style={{ color: '#14532D', marginBottom: '0.4rem' }}>
          {isLiveBackend ? 'Enquiry Sent Successfully' : 'Enquiry Recorded (Mock)'}
        </h4>
        <p style={{ color: '#166534', fontSize: '0.9rem', marginBottom: '0.85rem' }}>
          {isLiveBackend
            ? <>Your enquiry for <strong>{company.name}</strong> has been saved to their business enquiry inbox.</>
            : <>Your enquiry for <strong>{company.name}</strong> has been added to local preview state.</>}
        </p>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => {
            setSubmittedRecord(null);
            setValues((prev) => ({ ...prev, subject: '', message: '' }));
          }}
        >
          Send Another Enquiry
        </button>
      </div>
    );
  }

  if (user && needsProfileCompletion) {
    return <QuickProfileGateCard actionLabel="send enquiries to businesses" />;
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {!user && (
        <div
          className="alert alert-info py-2 px-3 small mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2"
        >
          <span>
            Fill your details below to send this enquiry, or sign in to auto-fill everywhere.
          </span>
          <Link to="/login" className="fw-600 text-primary">
            Sign In / Register
          </Link>
        </div>
      )}

      <div className="grid-2" style={{ gap: '0.85rem' }}>
        <div className="form-group">
          <label className="form-label" htmlFor="enq-name">
            Your Name <span className="form-required">*</span>
          </label>
          <input
            id="enq-name"
            type="text"
            className={`form-control ${errors.customerName ? 'is-invalid' : ''}`}
            value={values.customerName}
            onChange={(e) => handleChange('customerName', e.target.value)}
            placeholder="e.g. Karthik Venkat"
          />
          {errors.customerName && <div className="form-error">{errors.customerName}</div>}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="enq-phone">
            Phone Number <span className="form-required">*</span>
          </label>
          <input
            id="enq-phone"
            type="tel"
            className={`form-control ${errors.phone ? 'is-invalid' : ''}`}
            value={values.phone}
            onChange={(e) => handleChange('phone', e.target.value)}
            placeholder="+91 98400 12345"
          />
          {errors.phone && <div className="form-error">{errors.phone}</div>}
        </div>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="enq-email">
          Email Address <span className="form-required">*</span>
        </label>
        <input
          id="enq-email"
          type="email"
          className={`form-control ${errors.email ? 'is-invalid' : ''}`}
          value={values.email}
          onChange={(e) => handleChange('email', e.target.value)}
          placeholder="procurement@company.in"
        />
        {errors.email && <div className="form-error">{errors.email}</div>}
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="enq-subject">
          Subject <span className="form-required">*</span>
        </label>
        <input
          id="enq-subject"
          type="text"
          className={`form-control ${errors.subject ? 'is-invalid' : ''}`}
          value={values.subject}
          onChange={(e) => handleChange('subject', e.target.value)}
          placeholder="e.g. Request for Quotation — Bulk Order"
        />
        {errors.subject && <div className="form-error">{errors.subject}</div>}
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="enq-message">
          Requirement Details <span className="form-required">*</span>
        </label>
        <textarea
          id="enq-message"
          rows={4}
          className={`form-control ${errors.message ? 'is-invalid' : ''}`}
          value={values.message}
          onChange={(e) => handleChange('message', e.target.value)}
          placeholder="Describe product specifications, quantity, delivery city in Tamil Nadu..."
        />
        {errors.message && <div className="form-error">{errors.message}</div>}
      </div>

      <div className="form-group">
        <label className="d-flex align-items-start gap-2 text-xs text-muted" style={{ cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={consentAccepted}
            onChange={(e) => {
              setConsentAccepted(e.target.checked);
              if (errors.consent) setErrors((prev) => ({ ...prev, consent: '' }));
            }}
            style={{ marginTop: 2 }}
          />
          <span>
            I consent to share my contact details and requirement with <strong>{company.name}</strong> to respond to this enquiry under the{' '}
            <Link to="/privacy-policy">KovaiGrowth Privacy Policy</Link>.
          </span>
        </label>
        {errors.consent && <div className="form-error">{errors.consent}</div>}
      </div>

      <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%' }}>
        <Send size={16} />
        {submitting ? 'Submitting...' : 'Submit Enquiry'}
      </button>
      {!isLiveBackend && (
        <p className="text-xs text-muted" style={{ marginTop: '0.6rem', marginBottom: 0, textAlign: 'center' }}>
          Preview mode: enquiry is saved in local state only.
        </p>
      )}
    </form>
  );
}
