import { authService } from '../services/authService';
import { companyService } from '../services/companyService';
import { mockDataService } from '../services/mockDataService';

export const UserController = {
  isLiveBackend() {
    return authService.isLiveBackend();
  },

  isMockModeAllowed() {
    return authService.isMockModeAllowed();
  },

  getConfigStatus() {
    return authService.getConfigStatus();
  },

  subscribe(listener) {
    return mockDataService.subscribe(listener);
  },

  getCurrentUser() {
    return authService.getCurrentUserSync();
  },

  getAuthLoading() {
    return authService.getAuthLoadingSync();
  },

  getAuthError() {
    return authService.getAuthErrorSync();
  },

  clearAuthError() {
    authService.clearAuthError();
  },

  async loginWithGoogle(options) {
    return authService.loginWithGoogle(options);
  },

  async loginWithMobilePassword(credentials) {
    return authService.loginWithMobilePassword(credentials);
  },

  async registerWithMobilePassword(payload) {
    return authService.registerWithMobilePassword(payload);
  },

  async checkMobileInDirectory(mobile) {
    return authService.checkMobileInDirectory(mobile);
  },

  async refreshCurrentUser() {
    return authService.refreshCurrentUser();
  },

  async logout() {
    return authService.logout();
  },

  async updateProfile(updates) {
    return authService.updateCurrentUserProfile(updates);
  },

  async adminUpdateUser(userId, updates) {
    return authService.adminUpdateUserAccount(userId, updates);
  },

  async loadAllUsers() {
    return authService.getAllUsers();
  },

  async loadUsersPage(filters) {
    return authService.getUsersPage(filters);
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
