import { ENQUIRY_STATUSES } from '../utils/constants';

export class EnquiryModel {
  constructor(data = {}) {
    this.id = data.id || `enq-${Date.now()}`;
    this.companyId = data.companyId || '';
    this.companyName = data.companyName || '';
    this.productId = data.productId || null;
    this.productName = data.productName || '';
    this.customerId = data.customerId || null;
    this.customerName = data.customerName || '';
    this.phone = data.phone || '';
    this.email = data.email || '';
    this.subject = data.subject || '';
    this.message = data.message || '';
    this.status = data.status || ENQUIRY_STATUSES.NEW;
    this.aiLeadScore = typeof data.aiLeadScore === 'number' ? data.aiLeadScore : 65;
    this.aiPriority = data.aiPriority || 'Standard';
    this.aiTags = Array.isArray(data.aiTags) ? data.aiTags : [];
    this.createdAt = data.createdAt || new Date().toISOString();
  }
}
