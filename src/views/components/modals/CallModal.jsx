import React from 'react';
import { Copy, MessageSquare, Phone, UserCheck } from 'lucide-react';
import { useToast } from '../../../hooks/useToast';
import { Modal } from './Modal';

export function CallModal({ isOpen, onClose, company }) {
  const { showToast } = useToast();
  if (!company) return null;

  const contact = company.primaryContact;
  const phone = company.phone || contact?.phone || '';

  const handleCopy = () => {
    if (!phone) return;
    navigator.clipboard?.writeText(phone);
    showToast({ type: 'success', message: `Copied ${phone}` });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Call ${company.name}`}
      maxWidth={440}
    >
      <div className="d-flex flex-column gap-3">
        {contact?.name && (
          <div className="d-flex align-items-center gap-2 text-sm">
            <UserCheck size={16} className="text-primary" />
            <span>
              <strong>{contact.name}</strong>
              {contact.designation ? ` — ${contact.designation}` : ''}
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
          <div className="text-xs text-muted mb-1">Business Phone Number</div>
          <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--color-primary)' }}>
            {phone || 'Phone number not provided'}
          </div>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          {phone && (
            <>
              <a href={`tel:${phone}`} className="btn btn-green flex-fill">
                <Phone size={16} /> Dial Now
              </a>
              <button type="button" className="btn btn-outline" onClick={handleCopy}>
                <Copy size={15} /> Copy
              </button>
            </>
          )}
          {company.whatsapp && (
            <a
              href={`https://wa.me/${company.whatsapp.replace(/\D/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-outline-primary flex-fill"
            >
              <MessageSquare size={15} /> WhatsApp
            </a>
          )}
        </div>
      </div>
    </Modal>
  );
}
