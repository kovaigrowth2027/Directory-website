import {
  generateUuid,
  mockDataService,
  simulateDelay
} from './mockDataService';
import {
  DEFAULT_TIMINGS,
  KEYWORD_LIMITS,
  LISTING_STATUSES,
  PAYMENT_PLANS
} from '../utils/constants';
import { slugify } from '../utils/formatHelper';
import {
  createBannerSvg,
  createCertificateSvg,
  createLogoSvg,
  createProductSvg
} from '../utils/imageHelper';
import { ProductModel } from '../models/ProductModel';

function normalizeKeywords(rawKeywords = {}) {
  const cleanList = (arr, limit) =>
    Array.from(
      new Set(
        (Array.isArray(arr) ? arr : [])
          .map((item) => String(item || '').trim())
          .filter(Boolean)
      )
    ).slice(0, limit);

  return {
    primary: cleanList(rawKeywords.primary, KEYWORD_LIMITS.primary),
    secondary: cleanList(rawKeywords.secondary, KEYWORD_LIMITS.secondary),
    third: cleanList(rawKeywords.third, KEYWORD_LIMITS.third)
  };
}

export const companyService = {
  async getAllCompanies({ includeUnapproved = false } = {}) {
    await simulateDelay(120);
    const all = mockDataService.hydrateAllCompanies();
    return includeUnapproved
      ? all
      : all.filter((c) => c.status === LISTING_STATUSES.APPROVED);
  },

  async getFeaturedCompanies(limit = 6) {
    await simulateDelay(100);
    const all = mockDataService.hydrateAllCompanies();
    return all
      .filter((c) => c.status === LISTING_STATUSES.APPROVED && c.isFeatured)
      .slice(0, limit);
  },

  async getRecentCompanies(limit = 6) {
    await simulateDelay(100);
    const all = mockDataService.hydrateAllCompanies();
    return all
      .filter((c) => c.status === LISTING_STATUSES.APPROVED)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit);
  },

  async getCompanyBySlug(slug) {
    await simulateDelay(140);
    const store = mockDataService.getStore();
    const match = store.companies.find((c) => c.slug === slug);
    return mockDataService.hydrateCompany(match);
  },

  async getCompanyById(id) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    const match = store.companies.find((c) => c.id === id);
    return mockDataService.hydrateCompany(match);
  },

  async getCompaniesByOwner(ownerId) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    return store.companies
      .filter((c) => c.ownerId === ownerId)
      .map((c) => mockDataService.hydrateCompany(c));
  },

  async getSimilarCompanies(company, limit = 3) {
    await simulateDelay(80);
    if (!company) return [];
    const all = mockDataService.hydrateAllCompanies();
    return all
      .filter(
        (c) =>
          c.id !== company.id &&
          c.status === LISTING_STATUSES.APPROVED &&
          c.categoryIds.some((catId) => company.categoryIds.includes(catId))
      )
      .slice(0, limit);
  },

  recordRecentlyViewed(companyId) {
    const store = mockDataService.getStore();
    if (!companyId) return;
    store.recentlyViewedIds = [
      companyId,
      ...store.recentlyViewedIds.filter((id) => id !== companyId)
    ].slice(0, 8);
    const raw = store.companies.find((c) => c.id === companyId);
    if (raw) raw.profileViews = (raw.profileViews || 0) + 1;
    mockDataService.notify();
  },

  getTotalDirectoryViewsSync() {
    const store = mockDataService.getStore();
    return store.companies.reduce(
      (sum, c) => sum + (Number(c.profileViews) || 0),
      0
    );
  },

  async getRecentlyViewedCompanies() {
    await simulateDelay(80);
    const store = mockDataService.getStore();
    return store.recentlyViewedIds
      .map((id) => store.companies.find((c) => c.id === id))
      .filter(Boolean)
      .map((raw) => mockDataService.hydrateCompany(raw));
  },

  async registerBusinessDemo(wizardPayload) {
    await simulateDelay(180);
    const store = mockDataService.getStore();
    const companyId = generateUuid('comp');
    const safeName =
      wizardPayload.company?.name?.trim() || 'New Tamil Nadu Business';
    const baseSlug = slugify(safeName) || 'business-listing';
    const uniqueSlug = store.companies.some((c) => c.slug === baseSlug)
      ? `${baseSlug}-${Date.now().toString().slice(-4)}`
      : baseSlug;

    const ownerId =
      store.currentUserId || '40000000-0000-4000-8000-000000000002';

    const newCompany = {
      id: companyId,
      ownerId,
      name: safeName,
      slug: uniqueSlug,
      shortProfile: wizardPayload.company?.shortProfile?.trim() || '',
      description: wizardPayload.company?.description?.trim() || '',
      yearEstablished: Number(wizardPayload.company?.yearEstablished) || '',
      businessType: wizardPayload.company?.businessType || 'Manufacturer',
      employeeCount: wizardPayload.company?.employeeCount || '',
      website: wizardPayload.company?.website || '',
      email: wizardPayload.company?.email || '',
      phone: wizardPayload.company?.phone || '',
      whatsapp: wizardPayload.company?.whatsapp || '',
      logoUrl:
        wizardPayload.images?.logoUrl ||
        createLogoSvg(safeName),
      coverUrl:
        wizardPayload.images?.coverUrl ||
        createBannerSvg(
          safeName,
          wizardPayload.address?.city || 'Tamil Nadu',
          companyId
        ),
      officeImages: wizardPayload.images?.officeImages || [],
      galleryImages: wizardPayload.images?.galleryImages || [],
      categoryIds: wizardPayload.categories || [],
      subcategoryIds: wizardPayload.subcategories || [],
      timings:
        wizardPayload.timings && wizardPayload.timings.length === 7
          ? wizardPayload.timings
          : DEFAULT_TIMINGS,
      isVerified: false,
      isTrusted: false,
      verifiedBy: '',
      verifiedAt: null,
      isFeatured: false,
      paymentPlan: wizardPayload.paymentPlan || 'free',
      isPaid: Boolean(
        wizardPayload.isPaid ||
          (wizardPayload.paymentPlan && wizardPayload.paymentPlan !== 'free')
      ),
      paidUntil: wizardPayload.paidUntil || null,
      keywords: normalizeKeywords(wizardPayload.keywords),
      isSessionEntry: true,
      status: LISTING_STATUSES.APPROVED,
      rejectionReason: '',
      rating: null,
      reviewCount: 0,
      profileViews: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    store.companies.unshift(newCompany);

    store.branches.push({
      id: generateUuid('br'),
      companyId,
      branchLabel: 'Head Office',
      isPrimary: true,
      ...wizardPayload.address,
      state: wizardPayload.address.state || 'Tamil Nadu'
    });

    if (
      wizardPayload.contactPerson?.name?.trim() ||
      wizardPayload.contactPerson?.designation?.trim()
    ) {
      store.contacts.push({
        id: generateUuid('cp'),
        companyId,
        isPrimary: true,
        name: wizardPayload.contactPerson.name?.trim() || 'Primary Contact',
        designation: wizardPayload.contactPerson.designation?.trim() || '',
        phone: wizardPayload.contactPerson.phone || wizardPayload.company?.phone || '',
        email: wizardPayload.contactPerson.email || wizardPayload.company?.email || ''
      });
    } else if (wizardPayload.company?.phone || wizardPayload.company?.email) {
      store.contacts.push({
        id: generateUuid('cp'),
        companyId,
        isPrimary: true,
        name: 'Business Enquiry Desk',
        designation: 'Customer Support',
        phone: wizardPayload.company?.phone || '',
        email: wizardPayload.company?.email || ''
      });
    }

    (wizardPayload.products || []).forEach((prod) => {
      if (!prod.name?.trim()) return;
      store.products.push({
        id: generateUuid('prod'),
        companyId,
        categoryId: wizardPayload.categories?.[0] || '',
        type: prod.type || 'Product',
        name: prod.name.trim(),
        description: prod.description?.trim() || `${prod.name.trim()} supplied by ${wizardPayload.company.name}.`,
        priceRange: prod.priceRange || '',
        unit: prod.unit || 'Unit',
        moq: prod.moq || '',
        imageUrl:
          prod.imageUrl || createProductSvg(prod.name, prod.type || 'B2B'),
        isPopular: false
      });
    });

    (wizardPayload.certifications || []).forEach((cert) => {
      if (!cert.name?.trim()) return;
      store.certifications.push({
        id: generateUuid('cert'),
        companyId,
        name: cert.name,
        certificateNumber: cert.certificateNumber || '',
        issuingAuthority: cert.issuingAuthority || '',
        issueDate: cert.issueDate || '',
        expiryDate: cert.expiryDate || '',
        imageUrl:
          cert.imageUrl ||
          createCertificateSvg(
            cert.name,
            cert.issuingAuthority || 'Authority',
            cert.certificateNumber || 'DEMO'
          )
      });
    });

    mockDataService.notify();
    return mockDataService.hydrateCompany(newCompany);
  },

  async updateCompanyProfile(companyId, updates) {
    await simulateDelay(150);
    const store = mockDataService.getStore();
    const target = store.companies.find((c) => c.id === companyId);
    if (!target) throw new Error('Company not found');
    const safeUpdates = { ...updates };
    if (safeUpdates.keywords) {
      safeUpdates.keywords = normalizeKeywords(safeUpdates.keywords);
    }
    if (typeof safeUpdates.paymentPlan === 'string') {
      const validPlan = PAYMENT_PLANS[safeUpdates.paymentPlan]
        ? safeUpdates.paymentPlan
        : 'free';
      safeUpdates.paymentPlan = validPlan;
      safeUpdates.isPaid = validPlan !== 'free';
    }
    Object.assign(target, safeUpdates, { updatedAt: new Date().toISOString() });
    mockDataService.notify();
    return mockDataService.hydrateCompany(target);
  },

  async saveBranch(companyId, branchData) {
    await simulateDelay(120);
    const store = mockDataService.getStore();
    if (branchData.isPrimary) {
      store.branches
        .filter((b) => b.companyId === companyId)
        .forEach((b) => {
          b.isPrimary = false;
        });
    }
    if (branchData.id) {
      const existing = store.branches.find((b) => b.id === branchData.id);
      if (existing) Object.assign(existing, branchData);
    } else {
      store.branches.push({
        ...branchData,
        id: generateUuid('br'),
        companyId,
        state: branchData.state || 'Tamil Nadu'
      });
    }
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async deleteBranch(companyId, branchId) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    store.branches = store.branches.filter((b) => b.id !== branchId);
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async saveContactPerson(companyId, contactData) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    if (contactData.isPrimary) {
      store.contacts
        .filter((c) => c.companyId === companyId)
        .forEach((c) => {
          c.isPrimary = false;
        });
    }
    if (contactData.id) {
      const existing = store.contacts.find((c) => c.id === contactData.id);
      if (existing) Object.assign(existing, contactData);
    } else {
      store.contacts.push({
        ...contactData,
        id: generateUuid('cp'),
        companyId
      });
    }
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async deleteContactPerson(companyId, contactId) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    store.contacts = store.contacts.filter((c) => c.id !== contactId);
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async saveProduct(companyId, productData) {
    await simulateDelay(120);
    const store = mockDataService.getStore();
    if (productData.id) {
      const existing = store.products.find((p) => p.id === productData.id);
      if (existing) Object.assign(existing, productData);
    } else {
      store.products.unshift({
        ...productData,
        id: generateUuid('prod'),
        companyId,
        imageUrl:
          productData.imageUrl ||
          createProductSvg(productData.name, productData.type || 'B2B')
      });
    }
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async deleteProduct(companyId, productId) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    store.products = store.products.filter((p) => p.id !== productId);
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async saveCertification(companyId, certData) {
    await simulateDelay(120);
    const store = mockDataService.getStore();
    if (certData.id) {
      const existing = store.certifications.find((c) => c.id === certData.id);
      if (existing) Object.assign(existing, certData);
    } else {
      store.certifications.push({
        ...certData,
        id: generateUuid('cert'),
        companyId,
        imageUrl:
          certData.imageUrl ||
          createCertificateSvg(
            certData.name,
            certData.issuingAuthority || 'Authority',
            certData.certificateNumber || 'CERT'
          )
      });
    }
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async deleteCertification(companyId, certId) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    store.certifications = store.certifications.filter((c) => c.id !== certId);
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async getPopularProducts(limit = 8) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    const approvedCompanyIds = new Set(
      store.companies
        .filter((c) => c.status === LISTING_STATUSES.APPROVED)
        .map((c) => c.id)
    );
    return store.products
      .filter((p) => approvedCompanyIds.has(p.companyId) && p.isPopular)
      .slice(0, limit)
      .map((p) => {
        const comp = store.companies.find((c) => c.id === p.companyId);
        return {
          ...new ProductModel(p),
          companyName: comp?.name || '',
          companySlug: comp?.slug || ''
        };
      });
  },

  async getAllProductsWithCompany() {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    return store.products.map((p) => {
      const comp = store.companies.find((c) => c.id === p.companyId);
      return {
        ...new ProductModel(p),
        companyName: comp?.name || '',
        companySlug: comp?.slug || ''
      };
    });
  },

  // Admin actions
  async moderateCompany(
    companyId,
    { status, isVerified, isTrusted, isFeatured, rejectionReason, paymentPlan, paidUntil }
  ) {
    await simulateDelay(150);
    const store = mockDataService.getStore();
    const target = store.companies.find((c) => c.id === companyId);
    if (!target) throw new Error('Company not found');

    if (status) target.status = status;
    if (typeof isVerified === 'boolean') {
      target.isVerified = isVerified;
      if (isVerified) {
        const actor = store.users.find((u) => u.id === store.currentUserId);
        target.verifiedBy = actor
          ? `${actor.fullName} (${actor.role})`
          : 'Lakshmi Narayanan (Admin)';
        target.verifiedAt = new Date().toISOString();
      } else {
        target.verifiedBy = '';
        target.verifiedAt = null;
      }
    }
    if (typeof isTrusted === 'boolean') target.isTrusted = isTrusted;
    if (typeof isFeatured === 'boolean') target.isFeatured = isFeatured;
    if (typeof rejectionReason === 'string') target.rejectionReason = rejectionReason;
    if (typeof paymentPlan === 'string') {
      const normalizedPlan = PAYMENT_PLANS[paymentPlan] ? paymentPlan : 'free';
      target.paymentPlan = normalizedPlan;
      target.isPaid = normalizedPlan !== 'free';
      target.paidUntil =
        normalizedPlan !== 'free' ? paidUntil || '2027-12-31' : null;
    }
    target.updatedAt = new Date().toISOString();

    mockDataService.notify();
    return mockDataService.hydrateCompany(target);
  },

  // Paid keyword ranking preparation (frontend management screen only)
  async getKeywordPlacements() {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    return store.keywordPlacements
      .map((kp) => {
        const comp = store.companies.find((c) => c.id === kp.companyId);
        return {
          ...kp,
          companyName: comp?.name || 'Unknown Company',
          companySlug: comp?.slug || '',
          city: store.branches.find((b) => b.companyId === kp.companyId && b.isPrimary)?.city || ''
        };
      })
      .sort((a, b) => a.priority - b.priority);
  },

  async saveKeywordPlacement(placement) {
    await simulateDelay(120);
    const store = mockDataService.getStore();
    if (placement.id) {
      const existing = store.keywordPlacements.find((k) => k.id === placement.id);
      if (existing) Object.assign(existing, placement);
    } else {
      store.keywordPlacements.push({
        ...placement,
        id: generateUuid('kw'),
        priority: Number(placement.priority) || 1
      });
    }
    mockDataService.notify();
    return this.getKeywordPlacements();
  },

  async deleteKeywordPlacement(id) {
    await simulateDelay(100);
    const store = mockDataService.getStore();
    store.keywordPlacements = store.keywordPlacements.filter((k) => k.id !== id);
    mockDataService.notify();
    return this.getKeywordPlacements();
  }
};
