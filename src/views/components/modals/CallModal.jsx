import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Lock, MessageSquare, Phone, UserCheck } from 'lucide-react';
import { CompanyController } from '../../../controllers/CompanyController';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { formatWhatsAppDigits, isValidIndianMobile } from '../../../utils/validationHelper';
import { QuickProfileGateCard } from '../common/QuickProfileGateCard';
import { Modal } from './Modal';

export function CallModal({ isOpen, onClose, company, initialChannel = 'call' }) {
  const { user, isLiveBackend, needsProfileCompletion } = useAuth();
  const { showToast } = useToast();
  const [revealed, setRevealed] = useState(null);
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState('');

  useEffect(() => {
    let active = true;
    setRevealed(null);
    setRevealError('');
    if (!isOpen || !company?.id) return () => { active = false; };

    // Require authenticated user with completed details before revealing full phone in live mode
    if ((!isLiveBackend && !needsProfileCompletion) || (user?.id && !needsProfileCompletion)) {
      setRevealing(true);
      CompanyController.revealCompanyContact(company.id)
        .then((res) => {
          if (active) setRevealed(res);
        })
        .catch((err) => {
          if (active) setRevealError(err?.message || 'Unable to reveal contact number.');
        })
        .finally(() => {
          if (active) setRevealing(false);
        });
    }

    return () => {
      active = false;
    };
  }, [isOpen, company?.id, isLiveBackend, user?.id, needsProfileCompletion]);

  if (!company) return null;

  const contact = company.primaryContact;
  const displayName = revealed?.contactName || contact?.name || '';
  const displayDesig = revealed?.contactDesignation || contact?.designation || '';
  const fullPhone = revealed?.phone || '';
  const isMaskedOnly = !fullPhone || String(fullPhone).includes('X');
  const shownPhone = fullPhone || company.phone || contact?.phone || '';
  const rawWhatsapp = revealed?.whatsapp || company.whatsapp || '';
  const derivedWhatsappDigits =
    formatWhatsAppDigits(rawWhatsapp) ||
    (!isMaskedOnly && isValidIndianMobile(fullPhone) ? formatWhatsAppDigits(fullPhone) : '');
  const whatsappHref = derivedWhatsappDigits ? `https://wa.me/${derivedWhatsappDigits}` : '';
  const isWhatsappIntent = initialChannel === 'whatsapp';

  const handleCopy = () => {
    if (!fullPhone || isMaskedOnly) return;
    navigator.clipboard?.writeText(fullPhone);
    showToast({ type: 'success', message: `Copied ${fullPhone}` });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isWhatsappIntent ? `WhatsApp ${company.name}` : `Call ${company.name}`}
      maxWidth={440}
    >
      <div className="d-flex flex-column gap-3">
        {displayName && (
          <div className="d-flex align-items-center gap-2 text-sm">
            <UserCheck size={16} className="text-primary" />
            <span>
              <strong>{displayName}</strong>
              {displayDesig ? ` — ${displayDesig}` : ''}
            </span>
          </div>
        )}

        <div
          style={{
            backgroundColor: 'var(--color-primary-tint)',
            border: '1px solid rgba(15, 76, 129, 0.22)',
            borderRadius: 'var(--radius-md)',
            padding: '1rem',
            textAlign: 'center'
          }}
        >
          <div className="text-xs text-muted mb-1">
            {isWhatsappIntent ? 'Business Phone / WhatsApp Number' : 'Business Phone Number'}
          </div>
          {revealing ? (
            <div className="text-sm text-muted">Loading contact number...</div>
          ) : (
            <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--color-primary)' }}>
              {shownPhone || 'Phone number protected'}
            </div>
          )}
        </div>

        {isLiveBackend && !user && (
          <div className="alert alert-info small mb-0 d-flex flex-column gap-2">
            <div className="d-flex align-items-center gap-1 fw-600">
              <Lock size={14} /> Direct Contact Protected
            </div>
            <span>
              Fill your details via quick Sign In or Create Account to reveal the direct phone number and connect immediately.
            </span>
            <div className="d-flex gap-2 flex-wrap">
              <Link to="/login" className="btn btn-primary btn-sm" onClick={onClose}>
                Sign In (Mobile / Google)
              </Link>
              <Link to="/register" className="btn btn-outline btn-sm bg-white" onClick={onClose}>
                Create Account
              </Link>
            </div>
          </div>
        )}

        {user && needsProfileCompletion && (
          <QuickProfileGateCard actionLabel="reveal direct phone & call this business" />
        )}

        {revealError && !needsProfileCompletion && (
          <div className="alert alert-warning small mb-0">{revealError}</div>
        )}

        <div className="d-flex gap-2 flex-wrap">
          {!needsProfileCompletion && !isMaskedOnly && fullPhone && (
            <>
              <a href={`tel:${fullPhone}`} className="btn btn-green flex-fill">
                <Phone size={16} /> Dial Now
              </a>
              <button type="button" className="btn btn-outline" onClick={handleCopy}>
                <Copy size={15} /> Copy
              </button>
            </>
          )}
          {!needsProfileCompletion && whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              className="btn btn-whatsapp flex-fill"
              onClick={() => CompanyController.recordClick(company.id, 'whatsapp')}
            >
              <MessageSquare size={15} /> WhatsApp
            </a>
          )}
        </div>
      </div>
    </Modal>
  );
}
