import { enquiryService } from '../services/enquiryService';
import { validateEnquiryForm } from '../utils/validationHelper';

export const EnquiryController = {
  validate(values) {
    return validateEnquiryForm(values);
  },

  async submit(values) {
    const errors = validateEnquiryForm(values);
    if (Object.keys(errors).length > 0) {
      const err = new Error('Please fix the highlighted enquiry fields.');
      err.validationErrors = errors;
      throw err;
    }
    return enquiryService.submitEnquiry(values);
  },

  async loadForCompany(companyId) {
    return enquiryService.getEnquiriesByCompany(companyId);
  },

  async loadForCustomer(customerId, email) {
    return enquiryService.getEnquiriesByCustomer(customerId, email);
  },

  async loadAll() {
    return enquiryService.getAllEnquiries();
  },

  async loadEnquiriesPage(filters) {
    return enquiryService.getEnquiriesPage(filters);
  },

  async changeStatus(enquiryId, status) {
    return enquiryService.updateEnquiryStatus(enquiryId, status);
  }
};
