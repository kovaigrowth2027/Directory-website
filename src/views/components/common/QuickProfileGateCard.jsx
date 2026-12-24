import React, { useEffect, useState } from 'react';
import { Phone, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { REFERRAL_SOURCE_OPTIONS } from '../../../utils/constants';
import { normalizeIndianPhoneE164 } from '../../../utils/validationHelper';

/**
 * Inline gate shown inside Call / Enquiry modals when a signed-in user skipped
 * their onboarding profile details, prompting them to fill minimal details once.
 */
export function QuickProfileGateCard({
  actionLabel = 'continue',
  onCompleted
}) {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [referralSource, setReferralSource] = useState(user?.referralSource || '');
  const [referralDetail, setReferralDetail] = useState(user?.referralDetail || '');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || user.fullName || '');
      setMobile((prev) => prev || user.mobile || '');
      setReferralSource((prev) => prev || user.referralSource || '');
      setReferralDetail((prev) => prev || user.referralDetail || '');
    }
  }, [user]);

  const showStaffField = [
    'Business Referral',
    'Field Staff Visit',
    'Telecaller / Phone Call',
    'Other'
  ].includes(referralSource);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanName = fullName.trim();
    const normPhone = normalizeIndianPhoneE164(mobile);
    if (!cleanName) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (!normPhone) {
      setErrorMsg('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!referralSource) {
      setErrorMsg('Please select how you heard about us.');
      return;
    }

    setSaving(true);
    try {
      const updated = await updateProfile({
        fullName: cleanName,
        mobile: normPhone,
        referralSource,
        referralDetail: showStaffField ? referralDetail.trim() : '',
        profileCompleted: true,
        onboardingDismissed: true,
        termsAcceptedAt: user?.termsAcceptedAt || new Date().toISOString()
      });
      showToast({
        type: 'success',
        title: 'Details Saved',
        message: 'Access unlocked for direct calls and enquiries.'
      });
      if (onCompleted) onCompleted(updated);
    } catch (err) {
      setErrorMsg(err?.message || 'Could not save your details.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-3 rounded"
      style={{
        backgroundColor: 'var(--color-primary-tint)',
        border: '1px solid rgba(15, 76, 129, 0.25)'
      }}
      noValidate
    >
      <div className="d-flex align-items-center gap-2 fw-700 text-sm mb-1" style={{ color: 'var(--color-primary-dark)' }}>
        <ShieldCheck size={16} className="text-primary" />
        <span>Fill your details first to {actionLabel}</span>
      </div>
      <p className="text-xs text-muted mb-3">
        Complete these quick details once to unlock full access across KovaiGrowth.
      </p>

      {errorMsg && (
        <div className="alert alert-danger py-2 px-3 small mb-2" role="alert">
          {errorMsg}
        </div>
      )}

      <div className="form-group mb-2">
        <label className="form-label text-xs mb-1" htmlFor="gate-name">
          Full Name <span className="form-required">*</span>
        </label>
        <div className="input-group input-group-sm">
          <span className="input-group-text bg-white">
            <User size={13} className="text-primary" />
          </span>
          <input
            id="gate-name"
            type="text"
            className="form-control"
            placeholder="Your full name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>
      </div>

      <div className="form-group mb-2">
        <label className="form-label text-xs mb-1" htmlFor="gate-mobile">
          Mobile Number <span className="form-required">*</span>
        </label>
        <div className="input-group input-group-sm">
          <span className="input-group-text bg-white fw-600">
            <Phone size={12} className="me-1 text-primary" /> +91
          </span>
          <input
            id="gate-mobile"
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

      <div className="form-group mb-2">
        <label className="form-label text-xs mb-1" htmlFor="gate-referral">
          How did you know about us? <span className="form-required">*</span>
        </label>
        <select
          id="gate-referral"
          className="form-control form-control-sm"
          value={referralSource}
          onChange={(e) => setReferralSource(e.target.value)}
        >
          <option value="">Select an option...</option>
          {REFERRAL_SOURCE_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>

      {showStaffField && (
        <div className="form-group mb-2">
          <label className="form-label text-xs mb-1" htmlFor="gate-staff">
            Staff / Telecaller Name (Optional)
          </label>
          <input
            id="gate-staff"
            type="text"
            className="form-control form-control-sm"
            placeholder="Name if remembered"
            value={referralDetail}
            onChange={(e) => setReferralDetail(e.target.value)}
          />
        </div>
      )}

      <button type="submit" className="btn btn-primary btn-sm w-100 mt-1" disabled={saving}>
        {saving ? 'Saving...' : 'Save Details & Unlock'}
      </button>
    </form>
  );
}
