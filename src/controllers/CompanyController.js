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

  async revealCompanyContact(companyId) {
    return companyService.revealCompanyContact(companyId);
  },

  async loadOwnerCompanies(ownerId) {
    if (!ownerId) return [];
    return companyService.getCompaniesByOwner(ownerId);
  },

  async loadOwnerWorkspace(ownerId) {
    const list = await this.loadOwnerCompanies(ownerId);
    return list[0] || null;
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
  async loadAdminDashboardStats() {
    return companyService.getAdminDashboardStats();
  },

  async loadAdminCompaniesPage(filters) {
    return companyService.getAdminCompaniesPage(filters);
  },

  async loadAdminProductsPage(filters) {
    return companyService.getAdminProductsPage(filters);
  },

  async loadAdminCertificationsPage(filters) {
    return companyService.getAdminCertificationsPage(filters);
  },

  async loadAdminCitySummary() {
    return companyService.getAdminCitySummary();
  },

  async loadAdminClaimRequestsPage(filters) {
    return companyService.getAdminClaimRequestsPage(filters);
  },

  async loadMyClaimRequests(userId) {
    return companyService.getClaimRequestsByUser(userId);
  },

  async submitBusinessClaim(payload) {
    return companyService.submitBusinessClaim(payload);
  },

  async approveClaimRequest(claimId, adminNotes = '') {
    return companyService.moderateClaimRequest({ claimId, decision: 'approved', adminNotes });
  },

  async rejectClaimRequest(claimId, adminNotes = '') {
    return companyService.moderateClaimRequest({ claimId, decision: 'rejected', adminNotes });
  },

  async loadImportBatchesPage(filters) {
    return companyService.getImportBatchesPage(filters);
  },

  async loadAdminAuditLogsPage(filters) {
    return companyService.getAdminAuditLogsPage(filters);
  },

  async resubmitCompanyForReview(companyId) {
    return companyService.resubmitCompanyForReview(companyId);
  },

  async loadAdminCompanies() {
    return companyService.getAllCompanies({ includeUnapproved: true });
  },

  async loadAllProducts() {
    return companyService.getAllProductsWithCompany();
  },

  async updateCompanyByAdmin(companyId, updates) {
    return companyService.moderateCompany(companyId, updates);
  },

  async approveCompany(companyId, verify = true) {
    return companyService.moderateCompany(companyId, {
      action: 'approve',
      status: LISTING_STATUSES.APPROVED,
      isVerified: verify,
      rejectionReason: ''
    });
  },

  async rejectCompany(companyId, reason) {
    return companyService.moderateCompany(companyId, {
      action: 'reject',
      status: LISTING_STATUSES.REJECTED,
      isVerified: false,
      rejectionReason: reason || 'Rejected by directory moderator.'
    });
  },

  async suspendCompany(companyId, reason) {
    return companyService.moderateCompany(companyId, {
      action: 'suspend',
      status: LISTING_STATUSES.SUSPENDED,
      rejectionReason: reason || 'Listing temporarily suspended.'
    });
  },

  async requestCompanyCorrections(companyId, notes) {
    return companyService.moderateCompany(companyId, {
      action: 'request_corrections',
      status: LISTING_STATUSES.PENDING,
      correctionsRequested: true,
      correctionNotes: notes,
      rejectionReason: notes,
      isVerified: false
    });
  },

  async toggleFeatured(companyId, isFeatured) {
    return companyService.moderateCompany(companyId, { isFeatured });
  },

  async toggleVerified(companyId, isVerified) {
    return companyService.moderateCompany(companyId, { isVerified });
  },

  async bulkApproveCompanies(companyIds, verify = true) {
    return companyService.bulkApproveCompanies(companyIds, verify);
  },

  async setPaymentPlan(companyId, paymentPlan, paidUntil) {
    const patch = { paymentPlan };
    if (paidUntil !== undefined) patch.paidUntil = paidUntil;
    return companyService.moderateCompany(companyId, patch);
  },

  async recordClick(companyId, channel) {
    return companyService.recordClickEvent(companyId, channel);
  },

  async loadCompanyClickStats(companyId) {
    return companyService.getClickStatsByCompany(companyId);
  },

  async bulkImportCsv(rows, batchName) {
    return companyService.bulkImportCsvRows(rows, batchName);
  },

  async loadStagingCsvSummary() {
    return companyService.getStagingCsvSummary();
  },

  async loadStagingCsvPage(params) {
    return companyService.getStagingCsvPage(params);
  },

  async loadAdminClickAnalytics(params) {
    return companyService.getAdminClickAnalytics(params);
  },

  async processExistingStagingCsv(payload) {
    return companyService.processExistingStagingCsv(payload);
  },

  async stageAndImportCsvDirect(rows, batchName, autoApprove = false) {
    return companyService.stageAndProcessCsvViaAdminRpc(rows, batchName, autoApprove);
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
