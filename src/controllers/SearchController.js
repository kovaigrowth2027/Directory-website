import { searchService } from '../services/searchService';

export const SearchController = {
  async executeSearch(filters) {
    return searchService.searchBusinesses(filters);
  },

  async fetchSuggestions(term, mode = 'firm') {
    return searchService.getSuggestions(term, mode);
  },

  async fetchFacets() {
    return searchService.getFilterFacets();
  }
};
