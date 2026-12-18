import {
  generateUuid,
  mockDataService,
  simulateDelay
} from './mockDataService';
import { ENQUIRY_STATUSES } from '../utils/constants';
import { aiEnrichmentService } from './aiEnrichmentService';

export const enquiryService = {
  async submitEnquiry(payload) {
    await simulateDelay(200);
    const store = mockDataService.getStore();
    const company = store.companies.find((c) => c.id === payload.companyId);

    const leadAnalysis = aiEnrichmentService.scoreEnquiryLead({
      subject: payload.subject || '',
      message: payload.message || '',
      productName: payload.productName || ''
    });

    const newEnquiry = {
      id: generateUuid('enq'),
      companyId: payload.companyId,
      companyName: company?.name || payload.companyName || 'Business Listing',
      productId: payload.productId || null,
      productName: payload.productName || '',
      customerId: store.currentUserId || null,
      customerName: payload.customerName.trim(),
      phone: payload.phone.trim(),
      email: payload.email.trim(),
      subject: payload.subject.trim(),
      message: payload.message.trim(),
      status: ENQUIRY_STATUSES.NEW,
      aiLeadScore: leadAnalysis.aiLeadScore,
      aiPriority: leadAnalysis.aiPriority,
      aiTags: leadAnalysis.aiTags,
      createdAt: new Date().toISOString()
    };

    store.enquiries.unshift(newEnquiry);
    mockDataService.notify();
    return mockDataService.hydrateEnquiry(newEnquiry);
  },

  async getEnquiriesByCompany(companyId) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    return store.enquiries
      .filter((e) => e.companyId === companyId)
      .map((e) => mockDataService.hydrateEnquiry(e));
  },

  async getEnquiriesByCustomer(customerId, email) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    return store.enquiries
      .filter(
        (e) =>
          (customerId && e.customerId === customerId) ||
          (email && e.email.toLowerCase() === email.toLowerCase())
      )
      .map((e) => mockDataService.hydrateEnquiry(e));
  },

  async getAllEnquiries() {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    return store.enquiries.map((e) => mockDataService.hydrateEnquiry(e));
  },

  async updateEnquiryStatus(enquiryId, status) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    const target = store.enquiries.find((e) => e.id === enquiryId);
    if (!target) throw new Error('Enquiry not found');
    target.status = status;
    mockDataService.notify();
    return mockDataService.hydrateEnquiry(target);
  }
};
