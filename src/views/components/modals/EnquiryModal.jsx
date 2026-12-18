import React from 'react';
import { Modal } from './Modal';
import { EnquiryForm } from '../forms/EnquiryForm';

export function EnquiryModal({ isOpen, onClose, company, product = null }) {
  if (!company) return null;
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Send Enquiry to ${company.name}`}
      maxWidth={580}
    >
      <EnquiryForm company={company} product={product} />
    </Modal>
  );
}
