import { mockDataService, simulateDelay } from './mockDataService';
import { LISTING_STATUSES, PAYMENT_PLANS } from '../utils/constants';
import { getBusinessOpenStatus } from '../utils/timeHelper';
import { aiSearchService } from './aiSearchService';

function seededUnitRandom(seed, idStr) {
  const input = `${seed}:${idStr}`;
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function isActivePaidCompany(company) {
  return Boolean(
    company.isPaid &&
      company.paymentPlan &&
      company.paymentPlan !== 'free' &&
      (PAYMENT_PLANS[company.paymentPlan]?.weight || 0) > 0
  );
}

/**
 * Search & discovery service structured around paginated queries so it can later
 * be swapped with Supabase full-text + PostgREST RPC queries without changing views.
 */
export const searchService = {
  async searchBusinesses({
    query = '',
    location = '',
    categoryId = '',
    subcategoryId = '',
    city = '',
    district = '',
    pincode = '',
    businessType = '',
    verifiedOnly = false,
    trustedOnly = false,
    productServiceQuery = '',
    minRating = 0,
    openNowOnly = false,
    sortBy = 'relevance',
    shuffleSeed = 1,
    useAIIntent = true,
    page = 1,
    pageSize = 6
  } = {}) {
    await simulateDelay(160);

    const store = mockDataService.getStore();
    const allCompanies = mockDataService
      .hydrateAllCompanies()
      .filter((c) => c.status === LISTING_STATUSES.APPROVED);

    const q = query.trim().toLowerCase();
    const loc = location.trim().toLowerCase();
    const prodQ = productServiceQuery.trim().toLowerCase();

    const aiIntent = useAIIntent
      ? aiSearchService.parseSearchIntent(query, store.categories)
      : aiSearchService.parseSearchIntent('', store.categories);

    const filtered = [];

    for (const company of allCompanies) {
      const aiMatch = q
        ? aiSearchService.scoreCompanyMatch(company, aiIntent)
        : {
            matched: true,
            score: 0,
            keywordTier: null,
            keywordTierWeight: 0,
            matchReasons: []
          };

      if (q) {
        const inName = company.name.toLowerCase().includes(q);
        const inProfile = company.shortProfile.toLowerCase().includes(q);
        const inDesc = company.description.toLowerCase().includes(q);
        const inCat = company.categories.some((cat) =>
          cat.name.toLowerCase().includes(q)
        );
        const inProducts = company.products.some(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q)
        );
        const inKeywords = company.allKeywords.some((kw) =>
          kw.toLowerCase().includes(q)
        );
        if (
          !aiMatch.matched &&
          !inName &&
          !inProfile &&
          !inDesc &&
          !inCat &&
          !inProducts &&
          !inKeywords
        ) {
          continue;
        }
      }

      if (loc) {
        const matchesLoc = company.branches.some(
          (b) =>
            b.city.toLowerCase().includes(loc) ||
            b.district.toLowerCase().includes(loc) ||
            b.area.toLowerCase().includes(loc) ||
            b.pincode.includes(loc) ||
            (loc.includes('trichy') &&
              b.city.toLowerCase().includes('tiruchirappalli'))
        );
        if (!matchesLoc) continue;
      }

      if (categoryId && !company.categoryIds.includes(categoryId)) continue;
      if (subcategoryId && !company.subcategoryIds.includes(subcategoryId)) continue;

      if (city) {
        const cityNorm = city.toLowerCase();
        const hasCity = company.branches.some(
          (b) => b.city.toLowerCase() === cityNorm
        );
        if (!hasCity) continue;
      }

      if (district) {
        const distNorm = district.toLowerCase();
        const hasDist = company.branches.some(
          (b) => b.district.toLowerCase() === distNorm
        );
        if (!hasDist) continue;
      }

      if (pincode) {
        const pinNorm = pincode.trim();
        const hasPin = company.branches.some((b) =>
          b.pincode.includes(pinNorm)
        );
        if (!hasPin) continue;
      }

      if (businessType && company.businessType !== businessType) continue;
      if (verifiedOnly && !company.isVerified) continue;

      if (
        trustedOnly &&
        !(company.isTrusted || (company.isVerified && company.isFeatured))
      ) {
        continue;
      }

      if (prodQ) {
        const hasProd = company.products.some(
          (p) =>
            p.name.toLowerCase().includes(prodQ) ||
            p.description.toLowerCase().includes(prodQ)
        );
        if (!hasProd) continue;
      }

      if (minRating > 0 && (company.rating === null || company.rating < minRating)) {
        continue;
      }

      if (openNowOnly && !getBusinessOpenStatus(company.timings).isOpen) {
        continue;
      }

      // Preserve CompanyModel prototype getters while attaching transient AI match explanation
      Object.assign(company, { _aiMatch: aiMatch });
      filtered.push(company);
    }

    // Paid Front-Placement & Weighted Shuffle on Relevance
    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'recent':
          return new Date(b.createdAt) - new Date(a.createdAt);
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'rating_desc':
          return (b.rating || 0) - (a.rating || 0);
        case 'relevance':
        default: {
          const paidA = isActivePaidCompany(a);
          const paidB = isActivePaidCompany(b);

          // Paid businesses ALWAYS stay in front of Free listings
          if (paidA !== paidB) {
            return paidB ? 1 : -1;
          }

          if (paidA && paidB) {
            const planWeightA = PAYMENT_PLANS[a.paymentPlan]?.weight || 1;
            const planWeightB = PAYMENT_PLANS[b.paymentPlan]?.weight || 1;
            const kwWeightA = a._aiMatch?.keywordTierWeight || 0;
            const kwWeightB = b._aiMatch?.keywordTierWeight || 0;

            const rankA =
              planWeightA * 14 +
              kwWeightA * 18 +
              (a._aiMatch?.score || 0) * 0.45 +
              seededUnitRandom(shuffleSeed, a.id) * 38;
            const rankB =
              planWeightB * 14 +
              kwWeightB * 18 +
              (b._aiMatch?.score || 0) * 0.45 +
              seededUnitRandom(shuffleSeed, b.id) * 38;

            return rankB - rankA;
          }

          // Free Pool: user-entered session listings + keyword tier + verified/featured trust
          const freeScoreA =
            (a.isSessionEntry ? 60 : 0) +
            (a._aiMatch?.keywordTierWeight || 0) * 20 +
            (a._aiMatch?.score || 0) * 0.5 +
            (a.isFeatured ? 10 : 0) +
            (a.isVerified ? 5 : 0) +
            (a.rating || 0);
          const freeScoreB =
            (b.isSessionEntry ? 60 : 0) +
            (b._aiMatch?.keywordTierWeight || 0) * 20 +
            (b._aiMatch?.score || 0) * 0.5 +
            (b.isFeatured ? 10 : 0) +
            (b.isVerified ? 5 : 0) +
            (b.rating || 0);
          return freeScoreB - freeScoreA;
        }
      }
    });

    const paidCount = sorted.filter((c) => isActivePaidCompany(c)).length;
    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize;
    const items = sorted.slice(start, start + pageSize);

    return {
      items,
      total,
      page: safePage,
      pageSize,
      totalPages,
      aiIntent,
      paidCount
    };
  },

  async getSuggestions(keyword = '') {
    await simulateDelay(50);
    const term = keyword.trim().toLowerCase();
    if (!term) return [];

    const store = mockDataService.getStore();
    const suggestions = new Set();

    store.categories.forEach((cat) => {
      if (cat.name.toLowerCase().includes(term)) suggestions.add(cat.name);
      (cat.subcategories || []).forEach((sub) => {
        if (sub.name.toLowerCase().includes(term)) suggestions.add(sub.name);
      });
    });

    store.products.forEach((p) => {
      if (p.name.toLowerCase().includes(term)) suggestions.add(p.name);
    });

    store.companies
      .filter((c) => c.status === LISTING_STATUSES.APPROVED)
      .forEach((c) => {
        if (c.name.toLowerCase().includes(term)) suggestions.add(c.name);
        (c.keywords?.primary || []).forEach((kw) => {
          if (kw.toLowerCase().includes(term)) suggestions.add(kw);
        });
      });

    return Array.from(suggestions).slice(0, 7);
  },

  async getFilterFacets() {
    await simulateDelay(60);
    const store = mockDataService.getStore();
    const approvedIds = new Set(
      store.companies
        .filter((c) => c.status === LISTING_STATUSES.APPROVED)
        .map((c) => c.id)
    );
    const approvedBranches = store.branches.filter((b) =>
      approvedIds.has(b.companyId)
    );

    const cities = Array.from(
      new Set(approvedBranches.map((b) => b.city).filter(Boolean))
    ).sort();
    const districts = Array.from(
      new Set(approvedBranches.map((b) => b.district).filter(Boolean))
    ).sort();

    return { cities, districts };
  }
};
