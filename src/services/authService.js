import {
  generateUuid,
  mockDataService,
  simulateDelay
} from './mockDataService';
import { USER_ROLES } from '../utils/constants';

/**
 * Mock authentication service for frontend demonstration.
 * Designed to be replaced cleanly by Supabase Auth without modifying UI views.
 * Never persists credentials or tokens in browser storage.
 */
export const authService = {
  getCurrentUserSync() {
    const store = mockDataService.getStore();
    if (!store.currentUserId) return null;
    const raw = store.users.find((u) => u.id === store.currentUserId);
    return mockDataService.hydrateUser(raw);
  },

  async loginDemo({ email, role }) {
    await simulateDelay(160);
    const store = mockDataService.getStore();
    let matched = null;

    if (role) {
      matched = store.users.find((u) => u.role === role);
    } else if (email) {
      matched =
        store.users.find(
          (u) => u.email.toLowerCase() === email.trim().toLowerCase()
        ) || store.users.find((u) => u.role === USER_ROLES.CUSTOMER);
    }

    if (!matched) {
      throw new Error('Demo account not found.');
    }

    store.currentUserId = matched.id;
    mockDataService.notify();
    return mockDataService.hydrateUser(matched);
  },

  async registerDemoAccount({ fullName, email, mobile, role = USER_ROLES.CUSTOMER, city = 'Chennai' }) {
    await simulateDelay(180);
    const store = mockDataService.getStore();
    const newUser = {
      id: generateUuid('usr'),
      fullName: fullName.trim(),
      email: email.trim(),
      mobile: mobile.trim(),
      role,
      city,
      companyId: null,
      isActive: true,
      createdAt: new Date().toISOString()
    };
    store.users.push(newUser);
    store.currentUserId = newUser.id;
    mockDataService.notify();
    return mockDataService.hydrateUser(newUser);
  },

  async requestPasswordResetDemo(email) {
    await simulateDelay(180);
    return {
      sent: true,
      message: `Frontend demo: Password reset instructions simulated for ${email}. No email was sent.`
    };
  },

  async switchDemoRole(role) {
    return this.loginDemo({ role });
  },

  logout() {
    const store = mockDataService.getStore();
    store.currentUserId = null;
    mockDataService.notify();
  },

  async updateCurrentUserProfile(updates) {
    await simulateDelay(140);
    const store = mockDataService.getStore();
    if (!store.currentUserId) throw new Error('Not signed in');
    const user = store.users.find((u) => u.id === store.currentUserId);
    if (!user) throw new Error('User not found');
    Object.assign(user, updates);
    mockDataService.notify();
    return mockDataService.hydrateUser(user);
  },

  async getAllUsers() {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    return store.users.map((u) => mockDataService.hydrateUser(u));
  },

  getFavouriteIdsSync() {
    return [...mockDataService.getStore().favourites];
  },

  async getFavouriteCompanies() {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    return store.favourites
      .map((id) => store.companies.find((c) => c.id === id))
      .filter(Boolean)
      .map((raw) => mockDataService.hydrateCompany(raw));
  },

  toggleFavourite(companyId) {
    const store = mockDataService.getStore();
    const exists = store.favourites.includes(companyId);
    if (exists) {
      store.favourites = store.favourites.filter((id) => id !== companyId);
    } else {
      store.favourites = [companyId, ...store.favourites];
    }
    mockDataService.notify();
    return !exists;
  }
};
