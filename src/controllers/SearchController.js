import { searchService } from '../services/searchService';

export const SearchController = {
  async executeSearch(filters) {
    return searchService.searchBusinesses(filters);
  },

  async fetchSuggestions(keyword) {
    return searchService.getSuggestions(keyword);
  },

  async fetchFacets() {
    return searchService.getFilterFacets();
  }
};
