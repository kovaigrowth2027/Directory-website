import React, { useState } from 'react';
import { Send } from 'lucide-react';
import { EnquiryController } from '../../../controllers/EnquiryController';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';

export function EnquiryForm({ company, product = null, onSuccess }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [values, setValues] = useState({
    customerName: user?.fullName || '',
    phone: user?.mobile || '',
    email: user?.email || '',
    subject: product ? `Enquiry for ${product.name}` : '',
    message: ''
  });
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
        title: 'Demo Enquiry Recorded',
        message: `Enquiry preview sent to ${company.name} in local session state.`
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
          Demo Enquiry Submitted
        </h4>
        <p style={{ color: '#166534', fontSize: '0.9rem', marginBottom: '0.85rem' }}>
          Your enquiry for <strong>{company.name}</strong> has been added to the
          frontend session inbox. (Frontend demonstration only — no message was sent to a server.)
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

  return (
    <form onSubmit={handleSubmit} noValidate>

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

      <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%' }}>
        <Send size={16} />
        {submitting ? 'Submitting...' : 'Submit Enquiry'}
      </button>
      <p className="text-xs text-muted" style={{ marginTop: '0.6rem', marginBottom: 0, textAlign: 'center' }}>
        Session preview mode — enquiry is stored in local state only.
      </p>
    </form>
  );
}
