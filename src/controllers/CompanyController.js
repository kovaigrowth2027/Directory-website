import { companyService } from '../services/companyService';
import { LISTING_STATUSES } from '../utils/constants';

export const CompanyController = {
  getTotalDirectoryViews() {
    return companyService.getTotalDirectoryViewsSync();
  },

  async loadHomepageShowcase() {
    const [featured, recent, popularProducts] = await Promise.all([
      companyService.getFeaturedCompanies(6),
      companyService.getRecentCompanies(6),
      companyService.getPopularProducts(8)
    ]);
    return { featured, recent, popularProducts };
  },

  async loadCompanyProfile(slug) {
    const company = await companyService.getCompanyBySlug(slug);
    if (!company) return null;
    companyService.recordRecentlyViewed(company.id);
    const similarCompanies = await companyService.getSimilarCompanies(company, 3);
    return { company, similarCompanies };
  },

  async loadOwnerWorkspace(ownerId) {
    const list = await companyService.getCompaniesByOwner(ownerId);
    if (list.length > 0) return list[0];
    const all = await companyService.getAllCompanies({ includeUnapproved: true });
    return all[0] || null;
  },

  async submitBusinessRegistration(wizardData) {
    return companyService.registerBusinessDemo(wizardData);
  },

  async updateCompany(companyId, updates) {
    return companyService.updateCompanyProfile(companyId, updates);
  },

  async saveBranch(companyId, branch) {
    return companyService.saveBranch(companyId, branch);
  },

  async removeBranch(companyId, branchId) {
    return companyService.deleteBranch(companyId, branchId);
  },

  async saveContact(companyId, contact) {
    return companyService.saveContactPerson(companyId, contact);
  },

  async removeContact(companyId, contactId) {
    return companyService.deleteContactPerson(companyId, contactId);
  },

  async saveProduct(companyId, product) {
    return companyService.saveProduct(companyId, product);
  },

  async removeProduct(companyId, productId) {
    return companyService.deleteProduct(companyId, productId);
  },

  async saveCertification(companyId, cert) {
    return companyService.saveCertification(companyId, cert);
  },

  async removeCertification(companyId, certId) {
    return companyService.deleteCertification(companyId, certId);
  },

  // Admin Operations
  async loadAdminCompanies() {
    return companyService.getAllCompanies({ includeUnapproved: true });
  },

  async loadAllProducts() {
    return companyService.getAllProductsWithCompany();
  },

  async approveCompany(companyId, verify = true) {
    return companyService.moderateCompany(companyId, {
      status: LISTING_STATUSES.APPROVED,
      isVerified: verify,
      rejectionReason: ''
    });
  },

  async rejectCompany(companyId, reason) {
    return companyService.moderateCompany(companyId, {
      status: LISTING_STATUSES.REJECTED,
      isVerified: false,
      rejectionReason: reason || 'Rejected by directory moderator.'
    });
  },

  async suspendCompany(companyId, reason) {
    return companyService.moderateCompany(companyId, {
      status: LISTING_STATUSES.SUSPENDED,
      rejectionReason: reason || 'Listing temporarily suspended.'
    });
  },

  async toggleFeatured(companyId, isFeatured) {
    return companyService.moderateCompany(companyId, { isFeatured });
  },

  async toggleVerified(companyId, isVerified) {
    return companyService.moderateCompany(companyId, { isVerified });
  },

  async setPaymentPlan(companyId, paymentPlan) {
    return companyService.moderateCompany(companyId, { paymentPlan });
  },

  async loadKeywordPlacements() {
    return companyService.getKeywordPlacements();
  },

  async saveKeywordPlacement(placement) {
    return companyService.saveKeywordPlacement(placement);
  },

  async removeKeywordPlacement(id) {
    return companyService.deleteKeywordPlacement(id);
  }
};
