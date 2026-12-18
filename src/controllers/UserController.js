import { authService } from '../services/authService';
import { companyService } from '../services/companyService';
import { mockDataService } from '../services/mockDataService';

export const UserController = {
  subscribe(listener) {
    return mockDataService.subscribe(listener);
  },

  getCurrentUser() {
    return authService.getCurrentUserSync();
  },

  async login(credentials) {
    return authService.loginDemo(credentials);
  },

  async register(payload) {
    return authService.registerDemoAccount(payload);
  },

  async requestPasswordReset(email) {
    return authService.requestPasswordResetDemo(email);
  },

  async switchRole(role) {
    return authService.switchDemoRole(role);
  },

  logout() {
    authService.logout();
  },

  async updateProfile(updates) {
    return authService.updateCurrentUserProfile(updates);
  },

  async loadAllUsers() {
    return authService.getAllUsers();
  },

  getFavouriteIds() {
    return authService.getFavouriteIdsSync();
  },

  async loadFavouriteCompanies() {
    return authService.getFavouriteCompanies();
  },

  async loadRecentlyViewed() {
    return companyService.getRecentlyViewedCompanies();
  },

  toggleFavourite(companyId) {
    return authService.toggleFavourite(companyId);
  }
};
