import { aiEnrichmentService } from '../services/aiEnrichmentService';
import { aiSearchService } from '../services/aiSearchService';

export const AIController = {
  suggestListingDetails(payload) {
    return aiEnrichmentService.generateListingDraft(payload);
  },

  parseSearchIntent(query, categories) {
    return aiSearchService.parseSearchIntent(query, categories);
  },

  analyzeTrust(company, allCompanies) {
    return aiEnrichmentService.analyzeListingTrust(company, allCompanies);
  },

  scoreLead(payload) {
    return aiEnrichmentService.scoreEnquiryLead(payload);
  }
};
