import { mockDataService, simulateDelay } from './mockDataService';
import {
  buildSupabaseError,
  isMissingRpcError,
  isSupabaseConfigured,
  logSupabaseError,
  supabase
} from './supabaseClient';
import { CompanyModel } from '../models/CompanyModel';
import { LISTING_STATUSES, PAYMENT_PLANS } from '../utils/constants';
import { slugify } from '../utils/formatHelper';
import { createBannerSvg, createLogoSvg } from '../utils/imageHelper';
import { getBusinessOpenStatus } from '../utils/timeHelper';
import { aiSearchService } from './aiSearchService';
import { sanitizeImportCell } from '../utils/csvImportHelper';

function seededUnitRandom(seed, idStr) {
  const input = `${seed}:${idStr}`;
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

function getTodayIstDateString() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function isActivePaidCompany(company) {
  if (!company.paymentPlan || company.paymentPlan === 'free') return false;
  if ((PAYMENT_PLANS[company.paymentPlan]?.weight || 0) <= 0) return false;
  if (company.paidUntil) {
    const expiryIso = String(company.paidUntil).slice(0, 10);
    if (expiryIso && expiryIso < getTodayIstDateString()) {
      return false;
    }
  }
  return Boolean(company.isPaid);
}

/**
 * Search & discovery service:
 * - Calls Supabase `search_companies_v2` RPC with Dual Search (`firm` vs `keyword`)
 *   and Shared Rotating Positions 1..5 keyword placements.
 * - Runs matching dual-mode & Position 1..5 ranking over local mock records in preview mode.
 */
export const searchService = {
  async searchBusinesses({
    query = '',
    keyword = '',
    searchMode = 'firm',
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
    const requestedPage = Math.max(1, Number(page) || 1);
    const safePageSize = Math.max(1, Math.min(100, Number(pageSize) || 6));
    const normalizedMode = searchMode === 'keyword' ? 'keyword' : 'firm';
    const rawQuery = String(query || '').trim();
    const rawKeyword = String(keyword || '').trim() || (normalizedMode === 'keyword' ? rawQuery : '');
    const effectiveFirmQuery = normalizedMode === 'keyword' ? '' : rawQuery;
    const intentInput = rawKeyword || effectiveFirmQuery;

    if (isSupabaseConfigured() && supabase) {
      const { data: catRows, error: catErr } = await supabase.from('categories').select('id, name, slug');
      if (catErr) {
        throw buildSupabaseError('table:categories', catErr, { op: 'searchBusinesses.categories' });
      }
      const cats = catRows || [];
      const aiIntent = useAIIntent
        ? aiSearchService.parseSearchIntent(intentInput, cats)
        : aiSearchService.parseSearchIntent('', cats);

      const effectiveCategoryId =
        categoryId ||
        (!subcategoryId && normalizedMode === 'firm' && aiIntent.matchedCategoryIds.length === 1
          ? aiIntent.matchedCategoryIds[0]
          : null);

      const executeSearchRpc = async (targetPage) => {
        const rpcContext = {
          page: targetPage,
          pageSize: safePageSize,
          sortBy,
          searchMode: normalizedMode,
          verifiedOnly: Boolean(verifiedOnly),
          hasQuery: Boolean(effectiveFirmQuery),
          hasKeyword: Boolean(rawKeyword),
          hasCategory: Boolean(effectiveCategoryId || subcategoryId)
        };

        let { data: rpcRows, error } = await supabase.rpc('search_companies_v2', {
          p_query: effectiveFirmQuery,
          p_location: String(location || '').trim(),
          p_category_id: effectiveCategoryId || null,
          p_subcategory_id: subcategoryId || null,
          p_city: String(city || '').trim(),
          p_district: String(district || '').trim(),
          p_area: '',
          p_pincode: String(pincode || '').trim(),
          p_business_type: businessType || null,
          p_verified_only: Boolean(verifiedOnly || aiIntent.wantsCertified),
          p_trusted_only: Boolean(trustedOnly),
          p_product_query: productServiceQuery.trim(),
          p_min_rating: Number(minRating) || 0,
          p_open_now_only: Boolean(openNowOnly),
          p_sort_by: sortBy || 'relevance',
          p_shuffle_seed: String(shuffleSeed || 1),
          p_page: targetPage,
          p_page_size: safePageSize,
          p_keyword: rawKeyword,
          p_search_mode: normalizedMode
        });

        // Graceful fallback if 002_keyword_positions_and_dual_search.sql is pending in Supabase
        if (error && isMissingRpcError(error)) {
          logSupabaseError(
            'rpc:search_companies_v2 (20-param signature missing; falling back to 18-param RPC — run supabase/002_keyword_positions_and_dual_search.sql)',
            error,
            rpcContext
          );
          const legacyQuery = rawKeyword || effectiveFirmQuery;
          const legacyRes = await supabase.rpc('search_companies_v2', {
            p_query: legacyQuery,
            p_location: String(location || '').trim(),
            p_category_id: effectiveCategoryId || null,
            p_subcategory_id: subcategoryId || null,
            p_city: String(city || '').trim(),
            p_district: String(district || '').trim(),
            p_area: '',
            p_pincode: String(pincode || '').trim(),
            p_business_type: businessType || null,
            p_verified_only: Boolean(verifiedOnly || aiIntent.wantsCertified),
            p_trusted_only: Boolean(trustedOnly),
            p_product_query: productServiceQuery.trim(),
            p_min_rating: Number(minRating) || 0,
            p_open_now_only: Boolean(openNowOnly),
            p_sort_by: sortBy || 'relevance',
            p_shuffle_seed: String(shuffleSeed || 1),
            p_page: targetPage,
            p_page_size: safePageSize
          });
          rpcRows = legacyRes.data;
          error = legacyRes.error;
        }

        if (error && isMissingRpcError(error)) {
          logSupabaseError('rpc:search_companies_v2 (fallback to search_companies)', error, rpcContext);
          const v1Location = [
            location.trim(),
            city.trim(),
            district.trim(),
            pincode.trim()
          ]
            .filter(Boolean)
            .join(' ');
          const v1Query = [rawKeyword || effectiveFirmQuery, productServiceQuery.trim()]
            .filter(Boolean)
            .join(' ');

          const v1 = await supabase.rpc('search_companies', {
            p_query: v1Query,
            p_location: v1Location,
            p_category_id: effectiveCategoryId || subcategoryId || null,
            p_business_type: businessType || null,
            p_verified_only: Boolean(verifiedOnly || aiIntent.wantsCertified),
            p_min_rating: Number(minRating) || 0,
            p_sort_by: sortBy || 'relevance',
            p_shuffle_seed: String(shuffleSeed || 1),
            p_page: targetPage,
            p_page_size: safePageSize
          });
          rpcRows = v1.data;
          error = v1.error;
        }

        if (error) {
          const errTarget = isMissingRpcError(error) ? 'rpc:search_companies' : 'rpc:search_companies_v2';
          throw buildSupabaseError(errTarget, error, rpcContext);
        }

        return rpcRows || [];
      };

      let rows = await executeSearchRpc(requestedPage);
      let safePage = requestedPage;

      // Recover real count & clamp back to the last valid page if an out-of-range page was requested
      if (requestedPage > 1 && rows.length === 0) {
        const probeRows = await executeSearchRpc(1);
        const probeTotal = probeRows.length > 0 ? Number(probeRows[0].total_count || probeRows.length) : 0;
        const clampedTotalPages = Math.max(1, Math.ceil(probeTotal / safePageSize));
        safePage = clampedTotalPages;
        rows = clampedTotalPages === 1 ? probeRows : await executeSearchRpc(clampedTotalPages);
      }

      const total = rows.length > 0 ? Number(rows[0].total_count || rows.length) : 0;
      const totalPages = Math.max(1, Math.ceil(total / safePageSize));
      safePage = Math.min(safePage, totalPages);

      const items = rows.map((row) => {
        const comp = new CompanyModel({
          id: row.id,
          name: row.name,
          slug: row.slug,
          shortProfile: row.short_profile || '',
          businessType: row.business_type,
          logoUrl: row.logo_url || createLogoSvg(row.name),
          coverUrl: row.cover_url || createBannerSvg(row.name, row.business_type, row.id),
          phone: row.masked_phone || '',
          isVerified: row.is_verified,
          isTrusted: Boolean(row.is_trusted),
          isFeatured: Boolean(row.is_featured),
          rating: row.rating !== null ? Number(row.rating) : null,
          reviewCount: row.review_count || 0,
          profileViews: row.profile_views || 0,
          status: LISTING_STATUSES.APPROVED,
          branches: [
            {
              companyId: row.id,
              isPrimary: true,
              area: sanitizeImportCell(row.area),
              city: sanitizeImportCell(row.city),
              district: sanitizeImportCell(row.district),
              pincode: /^\d{6}$/.test(sanitizeImportCell(row.pincode)) ? sanitizeImportCell(row.pincode) : ''
            }
          ],
          categories: row.primary_category_name
            ? [
                {
                  id: row.primary_category_id || row.id,
                  name: row.primary_category_name,
                  slug: slugify(row.primary_category_name)
                }
              ]
            : []
        });

        const reasons = [];
        if (row.matched_kw_tier) {
          reasons.push(`${row.matched_kw_tier.toUpperCase()} Keyword Match`);
        }
        Object.assign(comp, {
          _placedPosition: row.placed_position ? Number(row.placed_position) : null,
          _aiMatch: {
            matched: true,
            score: row.placed_position ? 50 - Number(row.placed_position) : row.matched_kw_tier ? 30 : 10,
            keywordTier: row.matched_kw_tier || null,
            keywordTierWeight:
              row.matched_kw_tier === 'primary'
                ? 3
                : row.matched_kw_tier === 'secondary'
                ? 2
                : row.matched_kw_tier === 'third'
                ? 1
                : 0,
            matchReasons: reasons
          }
        });
        return comp;
      });

      return {
        items,
        total,
        page: safePage,
        pageSize: safePageSize,
        totalPages,
        aiIntent,
        paidCount: 0
      };
    }

    await simulateDelay(160);

    const store = mockDataService.getStore();
    const allCompanies = mockDataService
      .hydrateAllCompanies()
      .filter((c) => c.status === LISTING_STATUSES.APPROVED);

    const q = effectiveFirmQuery.toLowerCase();
    const kwTerm = rawKeyword.toLowerCase();
    const slotLookupTerm = kwTerm || q;
    const todayIst = getTodayIstDateString();
    const loc = location.trim().toLowerCase();
    const prodQ = productServiceQuery.trim().toLowerCase();

    const aiIntent = useAIIntent
      ? aiSearchService.parseSearchIntent(intentInput, store.categories)
      : aiSearchService.parseSearchIntent('', store.categories);

    // Resolve active keyword_placements matching the searched keyword / query
    const activePlacementsByCompany = new Map();
    if (slotLookupTerm) {
      for (const kp of store.keywordPlacements || []) {
        if (!kp.isActive) continue;
        if (kp.startDate && kp.startDate > todayIst) continue;
        if (kp.expiryDate && kp.expiryDate < todayIst) continue;
        const kpNorm = String(kp.keyword || '').trim().toLowerCase();
        if (!kpNorm) continue;
        const exact = kpNorm === slotLookupTerm;
        const partial = kpNorm.includes(slotLookupTerm) || slotLookupTerm.includes(kpNorm);
        if (!exact && !partial) continue;

        const slot = Math.min(5, Math.max(1, Number(kp.positionSlot || kp.priority || 1)));
        const existing = activePlacementsByCompany.get(kp.companyId);
        if (
          !existing ||
          (exact && !existing.exact) ||
          (exact === existing.exact && slot < existing.positionSlot)
        ) {
          activePlacementsByCompany.set(kp.companyId, {
            positionSlot: slot,
            exact,
            tier: kp.tier || (slot === 1 ? 'primary' : 'priority')
          });
        }
      }
    }

    const filtered = [];

    for (const company of allCompanies) {
      const placementMatch = activePlacementsByCompany.get(company.id) || null;
      const aiMatch = slotLookupTerm
        ? aiSearchService.scoreCompanyMatch(company, aiIntent)
        : {
            matched: true,
            score: 0,
            keywordTier: null,
            keywordTierWeight: 0,
            matchReasons: []
          };

      if (normalizedMode === 'keyword' && kwTerm) {
        const inKeywords = company.allKeywords.some((kw) =>
          kw.toLowerCase().includes(kwTerm)
        );
        if (!placementMatch && !inKeywords) {
          continue;
        }
      } else if (q) {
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
        const inBranch = company.branches.some(
          (b) =>
            b.area.toLowerCase().includes(q) ||
            b.city.toLowerCase().includes(q)
        );
        if (
          !placementMatch &&
          !aiMatch.matched &&
          !inName &&
          !inProfile &&
          !inDesc &&
          !inCat &&
          !inProducts &&
          !inKeywords &&
          !inBranch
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

      const placedPos = placementMatch?.positionSlot || null;
      Object.assign(company, {
        _placementMatch: placementMatch,
        _placedPosition: placedPos,
        _aiMatch: placementMatch
          ? {
              ...aiMatch,
              keywordTier: placementMatch.tier,
              keywordTierWeight: Math.max(aiMatch.keywordTierWeight || 0, 10 - placementMatch.positionSlot)
            }
          : aiMatch
      });
      filtered.push(company);
    }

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
          // 1. Active Positions 1..5 keyword placements rank strictly above normal listings
          const posA = a._placedPosition;
          const posB = b._placedPosition;
          if (Boolean(posA) !== Boolean(posB)) {
            return posA ? -1 : 1;
          }
          if (posA && posB) {
            if (Boolean(a._placementMatch?.exact) !== Boolean(b._placementMatch?.exact)) {
              return a._placementMatch?.exact ? -1 : 1;
            }
            if (posA !== posB) return posA - posB;
            // Shared Rotating tie-breaker for companies sharing the same Position (e.g. #1)
            const rotA = seededUnitRandom(`${shuffleSeed}:slot`, a.id);
            const rotB = seededUnitRandom(`${shuffleSeed}:slot`, b.id);
            return rotB - rotA;
          }

          const paidA = isActivePaidCompany(a);
          const paidB = isActivePaidCompany(b);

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
    const totalPages = Math.max(1, Math.ceil(total / safePageSize));
    const safePage = Math.min(requestedPage, totalPages);
    const start = (safePage - 1) * safePageSize;
    const items = sorted.slice(start, start + safePageSize);

    return {
      items,
      total,
      page: safePage,
      pageSize: safePageSize,
      totalPages,
      aiIntent,
      paidCount
    };
  },

  async getSuggestions(keyword = '', mode = 'firm') {
    const term = String(keyword || '').trim().toLowerCase();
    const searchMode = mode === 'keyword' ? 'keyword' : 'firm';
    if (!term) return [];

    if (isSupabaseConfigured() && supabase) {
      let { data, error } = await supabase.rpc('get_search_suggestions', {
        p_term: term,
        p_mode: searchMode
      });
      if (error && isMissingRpcError(error)) {
        const legacy = await supabase.rpc('get_search_suggestions', { p_term: term });
        data = legacy.data;
        error = legacy.error;
      }
      if (error) {
        if (isMissingRpcError(error)) {
          logSupabaseError('rpc:get_search_suggestions (fallback table scan)', error, {
            termLength: term.length,
            mode: searchMode
          });
          const clean = term.replace(/[,%()]/g, ' ').trim();
          if (!clean) return [];
          if (searchMode === 'keyword') {
            const { data: compKw } = await supabase
              .from('companies')
              .select('keywords_primary, keywords_secondary')
              .eq('status', 'approved')
              .limit(60);
            const kwHits = [];
            (compKw || []).forEach((row) => {
              [...(row.keywords_primary || []), ...(row.keywords_secondary || [])].forEach((kw) => {
                if (String(kw || '').toLowerCase().includes(clean)) kwHits.push(kw);
              });
            });
            return Array.from(new Set(kwHits)).slice(0, 7);
          }
          const [{ data: catHits }, { data: compHits }] = await Promise.all([
            supabase.from('categories').select('name').ilike('name', `%${clean}%`).limit(4),
            supabase.from('companies').select('name').eq('status', 'approved').ilike('name', `%${clean}%`).limit(4)
          ]);
          return Array.from(
            new Set([
              ...(catHits || []).map((c) => c.name),
              ...(compHits || []).map((c) => c.name)
            ])
          ).slice(0, 7);
        }
        throw buildSupabaseError('rpc:get_search_suggestions', error, { termLength: term.length });
      }
      return Array.isArray(data) ? data.slice(0, 7) : [];
    }

    await simulateDelay(50);
    const store = mockDataService.getStore('search suggestions');
    const suggestions = new Set();

    if (searchMode === 'keyword') {
      const todayIst = getTodayIstDateString();
      (store.keywordPlacements || []).forEach((kp) => {
        if (
          kp.isActive &&
          (!kp.startDate || kp.startDate <= todayIst) &&
          (!kp.expiryDate || kp.expiryDate >= todayIst) &&
          String(kp.keyword || '').toLowerCase().includes(term)
        ) {
          suggestions.add(kp.keyword);
        }
      });

      store.companies
        .filter((c) => c.status === LISTING_STATUSES.APPROVED)
        .forEach((c) => {
          [
            ...(c.keywords?.primary || []),
            ...(c.keywords?.secondary || []),
            ...(c.keywords?.third || [])
          ].forEach((kw) => {
            if (String(kw || '').toLowerCase().includes(term)) suggestions.add(kw);
          });
        });

      return Array.from(suggestions).slice(0, 7);
    }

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
      });

    return Array.from(suggestions).slice(0, 7);
  },

  async getFilterFacets() {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('get_directory_facets');
      if (error) {
        if (isMissingRpcError(error)) {
          logSupabaseError('rpc:get_directory_facets (fallback table scan)', error, { op: 'getFilterFacets' });
          const { data: branchRows, error: brErr } = await supabase
            .from('company_branches')
            .select('city, district, company:companies!inner(status)')
            .eq('company.status', LISTING_STATUSES.APPROVED)
            .limit(1000);
          if (brErr) {
            throw buildSupabaseError('table:company_branches', brErr, { op: 'getFilterFacetsFallback' });
          }
          const rows = branchRows || [];
          return {
            cities: Array.from(new Set(rows.map((r) => String(r.city || '').trim()).filter(Boolean))).sort(),
            districts: Array.from(new Set(rows.map((r) => String(r.district || '').trim()).filter(Boolean))).sort()
          };
        }
        throw buildSupabaseError('rpc:get_directory_facets', error, { op: 'getFilterFacets' });
      }
      return {
        cities: Array.isArray(data?.cities) ? data.cities : [],
        districts: Array.isArray(data?.districts) ? data.districts : []
      };
    }

    await simulateDelay(60);
    const store = mockDataService.getStore('filter facets');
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
