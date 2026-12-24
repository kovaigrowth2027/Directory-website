import { categoriesData } from '../data/categories';
import {
  companiesData,
  companyBranchesData,
  companyCertificationsData,
  companyContactsData,
  keywordPlacementsData
} from '../data/companies';
import { productsData } from '../data/products';
import {
  initialFavouritesData,
  initialRecentlyViewedIds,
  mockEnquiriesData,
  mockUsersData
} from '../data/mockUsers';
import {
  AddressModel,
  CertificationModel,
  CompanyModel,
  ContactPersonModel
} from '../models/CompanyModel';
import { CategoryModel } from '../models/CategoryModel';
import { ProductModel } from '../models/ProductModel';
import { EnquiryModel } from '../models/EnquiryModel';
import { UserModel } from '../models/UserModel';
import { aiEnrichmentService } from './aiEnrichmentService';
import { assertMockAllowed } from './supabaseClient';

/**
 * In-memory state store simulating a relational database for frontend demo mode.
 * Replace implementations in domain services with Supabase client calls later.
 */
const store = {
  companies: companiesData.map((c) => ({ ...c })),
  branches: companyBranchesData.map((b) => ({ ...b })),
  contacts: companyContactsData.map((c) => ({ ...c })),
  certifications: companyCertificationsData.map((cert) => ({ ...cert })),
  categories: categoriesData.map((cat) => ({
    ...cat,
    subcategories: (cat.subcategories || []).map((s) => ({ ...s }))
  })),
  products: productsData.map((p) => ({ ...p })),
  users: mockUsersData.map((u) => ({ ...u })),
  enquiries: mockEnquiriesData.map((e) => ({ ...e })),
  keywordPlacements: keywordPlacementsData.map((k) => ({ ...k })),
  stagingCsv: [],
  clickEvents: [],
  claimRequests: [],
  importBatches: [],
  adminAuditLogs: [],
  favourites: [...initialFavouritesData],
  recentlyViewedIds: [...initialRecentlyViewedIds],
  currentUserId: null, // Logged out initially; users can demo-login or switch roles
  subscribers: new Set()
};

export function simulateDelay(ms = 140) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function generateUuid(prefix = 'rec') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const mockDataService = {
  getStore(context = 'mock directory store') {
    assertMockAllowed(context);
    return store;
  },

  subscribe(listener) {
    store.subscribers.add(listener);
    return () => store.subscribers.delete(listener);
  },

  notify() {
    store.subscribers.forEach((fn) => fn());
  },

  hydrateCompany(rawCompany) {
    if (!rawCompany) return null;
    const branches = Array.isArray(rawCompany.branches)
      ? rawCompany.branches.map((b) => (b instanceof AddressModel ? b : new AddressModel(b)))
      : store.branches
          .filter((b) => b.companyId === rawCompany.id)
          .map((b) => new AddressModel(b));
    const contacts = Array.isArray(rawCompany.contacts)
      ? rawCompany.contacts.map((c) => (c instanceof ContactPersonModel ? c : new ContactPersonModel(c)))
      : store.contacts
          .filter((c) => c.companyId === rawCompany.id)
          .map((c) => new ContactPersonModel(c));
    const certifications = Array.isArray(rawCompany.certifications)
      ? rawCompany.certifications.map((cert) =>
          cert instanceof CertificationModel ? cert : new CertificationModel(cert)
        )
      : store.certifications
          .filter((cert) => cert.companyId === rawCompany.id)
          .map((cert) => new CertificationModel(cert));
    const products = Array.isArray(rawCompany.products)
      ? rawCompany.products.map((p) => (p instanceof ProductModel ? p : new ProductModel(p)))
      : store.products
          .filter((p) => p.companyId === rawCompany.id)
          .map((p) => new ProductModel(p));
    const categories = Array.isArray(rawCompany.categories)
      ? rawCompany.categories.map((cat) => (cat instanceof CategoryModel ? cat : new CategoryModel(cat)))
      : store.categories
          .filter((cat) => rawCompany.categoryIds?.includes(cat.id))
          .map((cat) => new CategoryModel(cat));

    return new CompanyModel({
      ...rawCompany,
      branches,
      contacts,
      certifications,
      products,
      categories
    });
  },

  hydrateAllCompanies() {
    return store.companies.map((raw) => this.hydrateCompany(raw));
  },

  hydrateCategory(rawCat) {
    if (!rawCat) return null;
    const businessCount = store.companies.filter(
      (c) => c.status === 'approved' && c.categoryIds?.includes(rawCat.id)
    ).length;
    return new CategoryModel({ ...rawCat, businessCount });
  },

  hydrateEnquiry(rawEnquiry) {
    if (!rawEnquiry) return null;
    const leadAnalysis =
      typeof rawEnquiry.aiLeadScore === 'number'
        ? {
            aiLeadScore: rawEnquiry.aiLeadScore,
            aiPriority: rawEnquiry.aiPriority || 'Standard',
            aiTags: rawEnquiry.aiTags || []
          }
        : aiEnrichmentService.scoreEnquiryLead({
            subject: rawEnquiry.subject || '',
            message: rawEnquiry.message || '',
            productName: rawEnquiry.productName || ''
          });
    return new EnquiryModel({
      ...rawEnquiry,
      ...leadAnalysis
    });
  },

  hydrateUser(rawUser) {
    return rawUser ? new UserModel(rawUser) : null;
  }
};
