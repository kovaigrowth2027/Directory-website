import {
  generateUuid,
  mockDataService,
  simulateDelay
} from './mockDataService';
import {
  buildSupabaseError,
  isMissingRpcError,
  isSupabaseConfigured,
  logSupabaseError,
  supabase
} from './supabaseClient';
import {
  DEFAULT_TIMINGS,
  KEYWORD_LIMITS,
  LISTING_STATUSES,
  PAYMENT_PLANS
} from '../utils/constants';
import { maskPhoneLast5, slugify } from '../utils/formatHelper';
import {
  createBannerSvg,
  createCertificateSvg,
  createLogoSvg,
  createProductSvg
} from '../utils/imageHelper';
import { CompanyModel } from '../models/CompanyModel';
import { ProductModel } from '../models/ProductModel';
import { authService } from './authService';
import { normalizeIndianPhoneE164 } from '../utils/validationHelper';
import {
  parseCertificationsField,
  sanitizeImportCell,
  sanitizeImportWebsite,
  STAGING_CSV_COLUMNS,
  validateStagingCsv
} from '../utils/csvImportHelper';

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

function dataUrlToBlob(dataUrl) {
  const match = String(dataUrl || '').match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const base64 = match[2];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  let ext = mime.split('/')[1] || 'jpg';
  if (ext === 'jpeg') ext = 'jpg';
  if (ext.includes('+')) ext = ext.split('+')[0];
  return { blob, mime, ext };
}

async function uploadMediaIfDataUrl(value, folder, prefix) {
  if (!value || !String(value).startsWith('data:image/') || !supabase) {
    return value || '';
  }

  const parsed = dataUrlToBlob(value);
  if (!parsed) {
    return value;
  }

  // Prefer uploading user images to Supabase Storage ('business-media')
  // using the authenticated user's UID prefix, falling back cleanly to a
  // bounded inline image when Storage policies are not yet configured.
  try {
    const currentUser = authService.getCurrentUserSync();
    let uid = currentUser?.id || '';
    if (!uid) {
      const { data: sessionRes } = await supabase.auth.getSession();
      uid = sessionRes?.session?.user?.id || '';
    }

    if (uid) {
      const safeExt = parsed.ext === 'svg' ? 'png' : parsed.ext;
      const objectPath = `${uid}/${folder}/${prefix}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}.${safeExt}`;

      const { error: uploadError } = await supabase.storage
        .from('business-media')
        .upload(objectPath, parsed.blob, {
          contentType: parsed.mime,
          upsert: false
        });

      if (!uploadError) {
        const { data: urlData } = supabase.storage
          .from('business-media')
          .getPublicUrl(objectPath);
        if (urlData?.publicUrl) {
          return urlData.publicUrl;
        }
      } else {
        logSupabaseError('storage:business-media', uploadError, { folder, prefix });
      }
    }
  } catch (err) {
    logSupabaseError('storage:business-media', err, { folder, prefix });
  }

  if (String(value).length > 650000) {
    throw new Error('Image size is too large and cloud upload failed. Please upload a compressed image under 500 KB.');
  }
  return value;
}

async function uploadMediaArray(values = [], folder, prefix) {
  if (!Array.isArray(values) || values.length === 0) return [];
  return Promise.all(
    values.map((item, idx) => uploadMediaIfDataUrl(item, folder, `${prefix}-${idx + 1}`))
  );
}

function mapSupabaseCompany(row) {
  if (!row) return null;
  const cats = (row.company_categories || []).map((cc) => cc.category).filter(Boolean);
  const parentCatIds = cats.filter((c) => !c.parent_id).map((c) => c.id);
  const subCatIds = cats.filter((c) => c.parent_id).map((c) => c.id);

  return new CompanyModel({
    id: row.id,
    ownerId: row.owner_id || '',
    name: sanitizeImportCell(row.name) || row.name,
    slug: row.slug,
    shortProfile: sanitizeImportCell(row.short_profile),
    description: sanitizeImportCell(row.description),
    yearEstablished: row.year_established || '',
    businessType: sanitizeImportCell(row.business_type) || 'Manufacturer',
    employeeCount: sanitizeImportCell(row.employee_count),
    website: sanitizeImportWebsite(row.website),
    email: sanitizeImportCell(row.email),
    phone: sanitizeImportCell(row.phone),
    whatsapp: sanitizeImportCell(row.whatsapp),
    logoUrl: row.logo_url || createLogoSvg(row.name),
    coverUrl: row.cover_url || createBannerSvg(row.name, row.business_type, row.id),
    officeImages: row.office_images || [],
    galleryImages: row.gallery_images || [],
    categoryIds: parentCatIds.length > 0 ? parentCatIds : cats.map((c) => c.id),
    subcategoryIds: subCatIds,
    categories: cats.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      iconName: c.icon_name || 'Building2'
    })),
    timings:
      Array.isArray(row.timings) && row.timings.length === 7
        ? row.timings
        : DEFAULT_TIMINGS,
    isVerified: Boolean(row.is_verified),
    isTrusted: Boolean(row.is_trusted),
    verifiedBy: row.verified_by_name || '',
    verifiedAt: row.verified_at || null,
    isFeatured: Boolean(row.is_featured),
    paymentPlan: row.payment_plan || 'free',
    isPaid: Boolean(row.is_paid),
    paidUntil: row.paid_until || null,
    keywords: {
      primary: row.keywords_primary || [],
      secondary: row.keywords_secondary || [],
      third: row.keywords_third || []
    },
    aiTrustScore: row.ai_trust_score ?? null,
    isClaimed: Boolean(row.is_claimed ?? Boolean(row.owner_id)),
    claimedAt: row.claimed_at || null,
    importBatchId: row.import_batch_id || null,
    correctionsRequested: Boolean(row.corrections_requested),
    correctionNotes: row.correction_notes || '',
    status: row.status || LISTING_STATUSES.APPROVED,
    rejectionReason: row.rejection_reason || '',
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
    reviewCount: row.review_count || 0,
    profileViews: row.profile_views || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    branches: (row.company_branches || []).map((b) => ({
      id: b.id,
      companyId: b.company_id,
      branchLabel: b.branch_label,
      isPrimary: b.is_primary,
      addressLine: sanitizeImportCell(b.address_line),
      area: sanitizeImportCell(b.area),
      city: sanitizeImportCell(b.city),
      district: sanitizeImportCell(b.district),
      state: sanitizeImportCell(b.state) || 'Tamil Nadu',
      pincode: /^\d{6}$/.test(sanitizeImportCell(b.pincode)) ? sanitizeImportCell(b.pincode) : '',
      latitude: b.latitude,
      longitude: b.longitude,
      mapUrl: b.map_url
    })),
    contacts: (row.company_contacts || []).map((c) => ({
      id: c.id,
      companyId: c.company_id,
      name: sanitizeImportCell(c.name),
      designation: /^\d+$/.test(sanitizeImportCell(c.designation)) ? '' : sanitizeImportCell(c.designation),
      phone: sanitizeImportCell(c.phone),
      email: sanitizeImportCell(c.email),
      isPrimary: c.is_primary
    })),
    certifications: (row.company_certifications || [])
      .map((cert) => ({
        id: cert.id,
        companyId: cert.company_id,
        name: sanitizeImportCell(cert.name),
        certificateNumber: cert.certificate_number,
        issuingAuthority: cert.issuing_authority,
        issueDate: cert.issue_date || '',
        expiryDate: cert.expiry_date || '',
        imageUrl: cert.image_url || ''
      }))
      .filter((cert) => cert.name),
    products: (row.products || []).map(
      (p) =>
        new ProductModel({
          id: p.id,
          companyId: p.company_id,
          categoryId: p.category_id || '',
          type: p.type,
          name: p.name,
          description: p.description,
          priceRange: p.price_range,
          unit: p.unit,
          moq: p.moq,
          imageUrl: p.image_url,
          isPopular: p.is_popular
        })
    )
  });
}

function mapPublicCompanyJson(row) {
  if (!row) return null;
  const cats = Array.isArray(row.categories) ? row.categories : [];
  const parentCatIds = cats.filter((c) => !c.parentId).map((c) => c.id);
  const subCatIds = cats.filter((c) => c.parentId).map((c) => c.id);

  const comp = new CompanyModel({
    id: row.id,
    ownerId: row.owner_id || '',
    name: sanitizeImportCell(row.name) || row.name,
    slug: row.slug,
    shortProfile: sanitizeImportCell(row.short_profile),
    description: sanitizeImportCell(row.description),
    yearEstablished: row.year_established || '',
    businessType: sanitizeImportCell(row.business_type) || 'Manufacturer',
    employeeCount: sanitizeImportCell(row.employee_count),
    website: sanitizeImportWebsite(row.website),
    email: sanitizeImportCell(row.email),
    phone: sanitizeImportCell(row.phone || row.masked_phone),
    whatsapp: sanitizeImportCell(row.whatsapp),
    logoUrl: row.logo_url || createLogoSvg(row.name),
    coverUrl: row.cover_url || createBannerSvg(row.name, row.business_type, row.id),
    officeImages: row.office_images || [],
    galleryImages: row.gallery_images || [],
    categoryIds: parentCatIds.length > 0 ? parentCatIds : cats.map((c) => c.id),
    subcategoryIds: subCatIds,
    categories: cats,
    timings:
      Array.isArray(row.timings) && row.timings.length === 7
        ? row.timings
        : DEFAULT_TIMINGS,
    isVerified: Boolean(row.is_verified),
    isTrusted: Boolean(row.is_trusted),
    verifiedBy: row.verified_by_name || '',
    verifiedAt: row.verified_at || null,
    isFeatured: Boolean(row.is_featured),
    paymentPlan: 'free',
    isPaid: false,
    keywords: {
      primary: row.keywords_primary || [],
      secondary: row.keywords_secondary || [],
      third: row.keywords_third || []
    },
    isClaimed: Boolean(row.is_claimed),
    claimedAt: row.claimed_at || null,
    correctionsRequested: Boolean(row.corrections_requested),
    correctionNotes: row.correction_notes || '',
    rejectionReason: row.rejection_reason || '',
    status: row.status || LISTING_STATUSES.APPROVED,
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
    reviewCount: row.review_count || 0,
    profileViews: row.profile_views || 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    branches: (Array.isArray(row.branches) ? row.branches : []).map((b) => ({
      ...b,
      addressLine: sanitizeImportCell(b.addressLine),
      area: sanitizeImportCell(b.area),
      city: sanitizeImportCell(b.city),
      district: sanitizeImportCell(b.district),
      state: sanitizeImportCell(b.state) || 'Tamil Nadu',
      pincode: /^\d{6}$/.test(sanitizeImportCell(b.pincode)) ? sanitizeImportCell(b.pincode) : ''
    })),
    contacts: (Array.isArray(row.contacts) ? row.contacts : []).map((c) => ({
      ...c,
      name: sanitizeImportCell(c.name),
      designation: /^\d+$/.test(sanitizeImportCell(c.designation)) ? '' : sanitizeImportCell(c.designation),
      phone: sanitizeImportCell(c.phone),
      email: sanitizeImportCell(c.email)
    })),
    certifications: (Array.isArray(row.certifications) ? row.certifications : [])
      .map((cert) => ({ ...cert, name: sanitizeImportCell(cert.name) }))
      .filter((cert) => cert.name),
    products: Array.isArray(row.products) ? row.products.map((p) => new ProductModel(p)) : []
  });
  Object.assign(comp, {
    contactRestricted: Boolean(row.contact_restricted)
  });
  return comp;
}

const SUPABASE_COMPANY_SELECT =
  '*, company_branches(*), company_contacts(*), company_certifications(*), products(*), company_categories(category:categories(*))';

const SUPABASE_PUBLIC_COMPANY_FALLBACK_SELECT =
  'id, name, slug, short_profile, description, year_established, business_type, employee_count, website, logo_url, cover_url, office_images, gallery_images, timings, is_verified, is_trusted, is_featured, keywords_primary, keywords_secondary, keywords_third, rating, review_count, profile_views, status, created_at, updated_at, company_branches(id, company_id, branch_label, is_primary, address_line, area, city, district, state, pincode, latitude, longitude, map_url), company_certifications(*), products(*), company_categories(category:categories(*))';

function isMissingRelationError(error) {
  const code = String(error?.code || '').toUpperCase();
  const msg = String(error?.message || '').toLowerCase();
  return code === '42P01' || code === 'PGRST205' || msg.includes('could not find the table');
}

export const companyService = {
  async getAllCompanies({ includeUnapproved = false } = {}) {
    if (isSupabaseConfigured() && supabase) {
      let q = supabase
        .from('companies')
        .select(SUPABASE_COMPANY_SELECT)
        .order('created_at', { ascending: false });
      if (!includeUnapproved) q = q.eq('status', LISTING_STATUSES.APPROVED);
      const { data, error } = await q;
      if (error) throw buildSupabaseError('table:companies', error, { op: 'getAllCompanies' });
      return (data || []).map(mapSupabaseCompany);
    }

    await simulateDelay(120);
    const all = mockDataService.hydrateAllCompanies();
    return includeUnapproved
      ? all
      : all.filter((c) => c.status === LISTING_STATUSES.APPROVED);
  },

  async getFeaturedCompanies(limit = 6) {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('get_public_companies_feed', {
        p_featured_only: true,
        p_limit: limit
      });
      if (error) {
        if (isMissingRpcError(error)) {
          logSupabaseError('rpc:get_public_companies_feed (fallback table query)', error, { limit });
          const { data: rows, error: tblErr } = await supabase
            .from('companies')
            .select(SUPABASE_PUBLIC_COMPANY_FALLBACK_SELECT)
            .eq('status', LISTING_STATUSES.APPROVED)
            .eq('is_featured', true)
            .order('created_at', { ascending: false })
            .limit(limit);
          if (tblErr) throw buildSupabaseError('table:companies', tblErr, { op: 'getFeaturedCompaniesFallback' });
          return (rows || []).map((row) => mapSupabaseCompany({ ...row, phone: '' }));
        }
        throw buildSupabaseError('rpc:get_public_companies_feed', error, { limit, featuredOnly: true });
      }
      return (Array.isArray(data) ? data : []).map(mapPublicCompanyJson);
    }

    await simulateDelay(100);
    const all = mockDataService.hydrateAllCompanies();
    return all
      .filter((c) => c.status === LISTING_STATUSES.APPROVED && c.isFeatured)
      .slice(0, limit);
  },

  async getRecentCompanies(limit = 6) {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('get_public_companies_feed', {
        p_featured_only: false,
        p_limit: limit
      });
      if (error) {
        if (isMissingRpcError(error)) {
          logSupabaseError('rpc:get_public_companies_feed (recent fallback table query)', error, { limit });
          const { data: rows, error: tblErr } = await supabase
            .from('companies')
            .select(SUPABASE_PUBLIC_COMPANY_FALLBACK_SELECT)
            .eq('status', LISTING_STATUSES.APPROVED)
            .order('created_at', { ascending: false })
            .limit(limit);
          if (tblErr) throw buildSupabaseError('table:companies', tblErr, { op: 'getRecentCompaniesFallback' });
          return (rows || []).map((row) => mapSupabaseCompany({ ...row, phone: '' }));
        }
        throw buildSupabaseError('rpc:get_public_companies_feed', error, { limit, featuredOnly: false });
      }
      return (Array.isArray(data) ? data : []).map(mapPublicCompanyJson);
    }

    await simulateDelay(100);
    const all = mockDataService.hydrateAllCompanies();
    return all
      .filter((c) => c.status === LISTING_STATUSES.APPROVED)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, limit);
  },

  async getCompanyBySlug(slug) {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('get_public_company_by_slug', {
        p_slug: slug
      });
      if (error) {
        if (isMissingRpcError(error)) {
          logSupabaseError('rpc:get_public_company_by_slug (fallback table query)', error, { slug });
          const { data: row, error: tblErr } = await supabase
            .from('companies')
            .select(SUPABASE_PUBLIC_COMPANY_FALLBACK_SELECT)
            .eq('slug', slug)
            .maybeSingle();
          if (tblErr) throw buildSupabaseError('table:companies', tblErr, { op: 'getCompanyBySlugFallback' });
          if (!row) return null;
          return mapSupabaseCompany({
            ...row,
            phone: maskPhoneLast5(row.phone || '')
          });
        }
        throw buildSupabaseError('rpc:get_public_company_by_slug', error, { slug });
      }
      return mapPublicCompanyJson(data);
    }

    await simulateDelay(140);
    const store = mockDataService.getStore('company profile');
    const current = authService.getCurrentUserSync();
    const match = store.companies.find((c) => c.slug === slug);
    if (!match) return null;
    if (
      match.status !== LISTING_STATUSES.APPROVED &&
      match.ownerId !== current?.id &&
      current?.role !== 'admin'
    ) {
      return null;
    }
    return mockDataService.hydrateCompany(match);
  },

  async revealCompanyContact(companyId) {
    if (!companyId) throw new Error('Missing company identifier.');
    if (isSupabaseConfigured() && supabase) {
      const current = authService.getCurrentUserSync();
      let userId = current?.id || '';
      if (!userId) {
        const { data: sessionRes } = await supabase.auth.getSession();
        userId = sessionRes?.session?.user?.id || '';
      }
      if (!userId) {
        throw new Error('Please sign in with Google to reveal the direct business phone number.');
      }
      const { data, error } = await supabase.rpc('reveal_company_contact', {
        p_company_id: companyId
      });
      if (error) {
        throw buildSupabaseError('rpc:reveal_company_contact', error, { op: 'revealCompanyContact', companyId });
      }
      return {
        phone: sanitizeImportCell(data?.phone || ''),
        whatsapp: sanitizeImportCell(data?.whatsapp || ''),
        email: sanitizeImportCell(data?.email || ''),
        contactName: sanitizeImportCell(data?.contactName || ''),
        contactDesignation: sanitizeImportCell(data?.contactDesignation || '')
      };
    }

    await simulateDelay(80);
    const store = mockDataService.getStore('reveal contact');
    const comp = store.companies.find((c) => c.id === companyId);
    if (!comp) throw new Error('Business not found.');
    const contact =
      store.contacts.find((c) => c.companyId === companyId && c.isPrimary) ||
      store.contacts.find((c) => c.companyId === companyId);
    return {
      phone: sanitizeImportCell(comp.phone || contact?.phone || ''),
      whatsapp: sanitizeImportCell(comp.whatsapp || ''),
      email: sanitizeImportCell(comp.email || contact?.email || ''),
      contactName: sanitizeImportCell(contact?.name || ''),
      contactDesignation: sanitizeImportCell(contact?.designation || '')
    };
  },

  async getCompanyById(id) {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase
        .from('companies')
        .select(SUPABASE_COMPANY_SELECT)
        .eq('id', id)
        .maybeSingle();
      if (error) throw buildSupabaseError('table:companies', error, { op: 'getCompanyById', id });
      return data ? mapSupabaseCompany(data) : null;
    }

    await simulateDelay(100);
    const store = mockDataService.getStore();
    const match = store.companies.find((c) => c.id === id);
    return mockDataService.hydrateCompany(match);
  },

  async getCompaniesByOwner(ownerId) {
    if (isSupabaseConfigured() && supabase) {
      let targetOwnerId = ownerId || authService.getCurrentUserSync()?.id || '';
      if (!targetOwnerId) {
        const { data: sessionRes } = await supabase.auth.getSession();
        targetOwnerId = sessionRes?.session?.user?.id || '';
      }
      if (!targetOwnerId) return [];

      const { data, error } = await supabase
        .from('companies')
        .select(SUPABASE_COMPANY_SELECT)
        .eq('owner_id', targetOwnerId)
        .order('created_at', { ascending: false });
      if (error) throw buildSupabaseError('table:companies', error, { op: 'getCompaniesByOwner' });
      return (data || []).map(mapSupabaseCompany);
    }

    await simulateDelay(100);
    const store = mockDataService.getStore();
    return store.companies
      .filter((c) => c.ownerId === ownerId)
      .map((c) => mockDataService.hydrateCompany(c));
  },

  async getSimilarCompanies(company, limit = 3) {
    if (isSupabaseConfigured() && supabase) {
      if (!company?.id) return [];
      const { data, error } = await supabase.rpc('get_public_similar_companies', {
        p_company_id: company.id,
        p_limit: limit
      });
      if (error) {
        if (isMissingRpcError(error)) {
          logSupabaseError('rpc:get_public_similar_companies (fallback)', error, { limit });
          const { data: rows, error: tblErr } = await supabase
            .from('companies')
            .select(SUPABASE_PUBLIC_COMPANY_FALLBACK_SELECT)
            .eq('status', LISTING_STATUSES.APPROVED)
            .neq('id', company.id)
            .order('created_at', { ascending: false })
            .limit(limit);
          if (tblErr) throw buildSupabaseError('table:companies', tblErr, { op: 'getSimilarCompaniesFallback' });
          return (rows || []).map((row) => mapSupabaseCompany({ ...row, phone: '' }));
        }
        throw buildSupabaseError('rpc:get_public_similar_companies', error, { limit });
      }
      return (Array.isArray(data) ? data : []).map(mapPublicCompanyJson);
    }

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
    if (isSupabaseConfigured() && supabase) {
      if (companyId) {
        supabase.rpc('increment_company_views', { p_company_id: companyId }).then(() => {});
      }
      return;
    }

    const store = mockDataService.getStore('record view');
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
    if (isSupabaseConfigured()) return 0;
    try {
      const store = mockDataService.getStore('total directory views');
      return store.companies.reduce(
        (sum, c) => sum + (Number(c.profileViews) || 0),
        0
      );
    } catch {
      return 0;
    }
  },

  async getRecentlyViewedCompanies() {
    if (isSupabaseConfigured()) return [];
    await simulateDelay(80);
    const store = mockDataService.getStore('recently viewed');
    return store.recentlyViewedIds
      .map((id) => store.companies.find((c) => c.id === id))
      .filter(Boolean)
      .map((c) => mockDataService.hydrateCompany(c));
  },

  async registerBusinessDemo(wizardPayload) {
    const safeName = wizardPayload.company?.name?.trim();
    if (!safeName) {
      throw new Error('Company Name is required before submitting a listing.');
    }
    const safeKeywords = normalizeKeywords(wizardPayload.keywords);

    if (isSupabaseConfigured() && supabase) {
      const currentUser = authService.getCurrentUserSync();
      let userId = currentUser?.id || '';
      if (!userId) {
        const { data: sessionRes } = await supabase.auth.getSession();
        userId = sessionRes?.session?.user?.id || '';
      }
      if (!userId) {
        throw new Error('Please sign in with Google first to submit a business listing.');
      }

      const [logoUrl, coverUrl, officeImages, galleryImages] = await Promise.all([
        uploadMediaIfDataUrl(wizardPayload.images?.logoUrl, 'logos', 'logo'),
        uploadMediaIfDataUrl(wizardPayload.images?.coverUrl, 'covers', 'cover'),
        uploadMediaArray(wizardPayload.images?.officeImages, 'office', 'office'),
        uploadMediaArray(wizardPayload.images?.galleryImages, 'gallery', 'gallery')
      ]);

      const productsPayload = await Promise.all(
        (wizardPayload.products || [])
          .filter((p) => p?.name?.trim())
          .map(async (prod) => ({
            ...prod,
            imageUrl: await uploadMediaIfDataUrl(prod.imageUrl, 'products', 'prod')
          }))
      );

      const certsPayload = await Promise.all(
        (wizardPayload.certifications || [])
          .filter((c) => c?.name?.trim())
          .map(async (cert) => ({
            ...cert,
            imageUrl: await uploadMediaIfDataUrl(cert.imageUrl, 'certs', 'cert')
          }))
      );

      const baseSlug = slugify(safeName) || 'business';
      const uniqueSlug = `${baseSlug}-${Date.now().toString(36).slice(-5)}`;
      const parsedYear = Number(wizardPayload.company?.yearEstablished);
      const rawPhone = String(wizardPayload.company?.phone || '').trim();
      const rawWhatsapp = String(wizardPayload.company?.whatsapp || '').trim();

      const canAutoPublish =
        ['admin', 'staff'].includes(currentUser?.role) &&
        Boolean(wizardPayload.publishImmediately);

      const { data: insertedCompany, error: compErr } = await supabase
        .from('companies')
        .insert({
          owner_id: userId,
          name: safeName,
          slug: uniqueSlug,
          short_profile: wizardPayload.company?.shortProfile?.trim() || '',
          description: wizardPayload.company?.description?.trim() || '',
          year_established: Number.isInteger(parsedYear) && parsedYear > 1800 ? parsedYear : null,
          business_type: wizardPayload.company?.businessType || 'Manufacturer',
          employee_count: wizardPayload.company?.employeeCount?.trim() || '',
          website: wizardPayload.company?.website?.trim() || '',
          email: wizardPayload.company?.email?.trim() || '',
          phone: normalizeIndianPhoneE164(rawPhone) || rawPhone,
          whatsapp: normalizeIndianPhoneE164(rawWhatsapp) || rawWhatsapp,
          logo_url: logoUrl || '',
          cover_url: coverUrl || '',
          office_images: officeImages,
          gallery_images: galleryImages,
          timings:
            Array.isArray(wizardPayload.timings) && wizardPayload.timings.length === 7
              ? wizardPayload.timings
              : DEFAULT_TIMINGS,
          keywords_primary: safeKeywords.primary,
          keywords_secondary: safeKeywords.secondary,
          keywords_third: safeKeywords.third,
          status: canAutoPublish ? LISTING_STATUSES.APPROVED : LISTING_STATUSES.PENDING,
          is_verified: canAutoPublish,
          verified_by: canAutoPublish ? userId : null,
          verified_by_name: canAutoPublish
            ? `${currentUser?.fullName || 'Admin'} (${currentUser?.role || 'staff'})`
            : '',
          verified_at: canAutoPublish ? new Date().toISOString() : null,
          is_claimed: true,
          claimed_at: new Date().toISOString()
        })
        .select('id')
        .single();

      if (compErr) {
        throw buildSupabaseError('table:companies', compErr, { op: 'registerBusinessDemo.insertCompany' });
      }

      const companyId = insertedCompany.id;

      try {
        const addr = wizardPayload.address || {};
        const hasAddress = Boolean(
          addr.addressLine?.trim() ||
          addr.area?.trim() ||
          addr.city?.trim() ||
          addr.district?.trim() ||
          addr.pincode?.trim() ||
          addr.mapUrl?.trim()
        );

        if (hasAddress) {
          const latNum = Number(addr.latitude);
          const lngNum = Number(addr.longitude);
          const { error: branchErr } = await supabase.from('company_branches').insert({
            company_id: companyId,
            branch_label: addr.branchLabel?.trim() || 'Head Office',
            is_primary: true,
            address_line: addr.addressLine?.trim() || '',
            area: addr.area?.trim() || '',
            city: addr.city?.trim() || 'Coimbatore',
            district: addr.district?.trim() || 'Coimbatore',
            state: addr.state?.trim() || 'Tamil Nadu',
            pincode: addr.pincode?.trim() || '',
            latitude: addr.latitude !== '' && addr.latitude != null && !Number.isNaN(latNum) ? latNum : null,
            longitude: addr.longitude !== '' && addr.longitude != null && !Number.isNaN(lngNum) ? lngNum : null,
            map_url: addr.mapUrl?.trim() || ''
          });
          if (branchErr) {
            throw buildSupabaseError('table:company_branches', branchErr, { op: 'registerBusinessDemo.branch' });
          }
        }

        const cp = wizardPayload.contactPerson || {};
        if (cp.name?.trim() || cp.phone?.trim() || cp.email?.trim()) {
          const rawCpPhone = String(cp.phone || '').trim();
          const { error: cpErr } = await supabase.from('company_contacts').insert({
            company_id: companyId,
            name: cp.name?.trim() || '',
            designation: cp.designation?.trim() || '',
            phone: normalizeIndianPhoneE164(rawCpPhone) || rawCpPhone,
            email: cp.email?.trim() || '',
            is_primary: true
          });
          if (cpErr) {
            throw buildSupabaseError('table:company_contacts', cpErr, { op: 'registerBusinessDemo.contact' });
          }
        }

        const allCategoryIds = Array.from(
          new Set([...(wizardPayload.categories || []), ...(wizardPayload.subcategories || [])].filter(Boolean))
        );
        if (allCategoryIds.length > 0) {
          const { error: catErr } = await supabase.from('company_categories').insert(
            allCategoryIds.map((catId) => ({
              company_id: companyId,
              category_id: catId
            }))
          );
          if (catErr) {
            throw buildSupabaseError('table:company_categories', catErr, { op: 'registerBusinessDemo.categories' });
          }
        }

        if (productsPayload.length > 0) {
          const { error: prodErr } = await supabase.from('products').insert(
            productsPayload.map((prod) => ({
              company_id: companyId,
              category_id: prod.categoryId || null,
              type: String(prod.type || '').trim().toLowerCase() === 'service' ? 'Service' : 'Product',
              name: prod.name.trim(),
              description: prod.description?.trim() || '',
              price_range: prod.priceRange?.trim() || '',
              unit: prod.unit?.trim() || 'Unit',
              moq: prod.moq?.trim() || '',
              image_url: prod.imageUrl || '',
              is_popular: Boolean(prod.isPopular)
            }))
          );
          if (prodErr) {
            throw buildSupabaseError('table:products', prodErr, { op: 'registerBusinessDemo.products' });
          }
        }

        if (certsPayload.length > 0) {
          const { error: certErr } = await supabase.from('company_certifications').insert(
            certsPayload.map((cert) => ({
              company_id: companyId,
              name: cert.name.trim(),
              certificate_number: cert.certificateNumber?.trim() || '',
              issuing_authority: cert.issuingAuthority?.trim() || '',
              issue_date: cert.issueDate ? cert.issueDate : null,
              expiry_date: cert.expiryDate ? cert.expiryDate : null,
              image_url: cert.imageUrl || ''
            }))
          );
          if (certErr) {
            throw buildSupabaseError('table:company_certifications', certErr, { op: 'registerBusinessDemo.certifications' });
          }
        }

        const { data: hydrated, error: fetchErr } = await supabase
          .from('companies')
          .select(SUPABASE_COMPANY_SELECT)
          .eq('id', companyId)
          .single();

        if (fetchErr) {
          throw buildSupabaseError('table:companies', fetchErr, { op: 'registerBusinessDemo.reload' });
        }
        return mapSupabaseCompany(hydrated);
      } catch (childError) {
        // Avoid leaving partially populated pending records if child inserts fail.
        try {
          await supabase.from('companies').delete().eq('id', companyId);
        } catch {
          // Ignore rollback cleanup failure; original child error is surfaced.
        }
        throw childError;
      }
    }

    await simulateDelay(260);
    const store = mockDataService.getStore('register business');
    const companyId = generateUuid('comp');
    const baseSlug = slugify(safeName);
    const uniqueSlug = store.companies.some((c) => c.slug === baseSlug)
      ? `${baseSlug}-${Date.now().toString().slice(-4)}`
      : baseSlug;

    const ownerId =
      store.currentUserId || '40000000-0000-4000-8000-000000000002';
    const actorUser = store.users.find((u) => u.id === store.currentUserId);
    const mockAutoPublish =
      ['admin', 'staff'].includes(actorUser?.role) &&
      Boolean(wizardPayload.publishImmediately);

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
      logoUrl: wizardPayload.images?.logoUrl || createLogoSvg(safeName),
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
      isVerified: mockAutoPublish,
      isTrusted: false,
      verifiedBy: mockAutoPublish ? actorUser?.fullName || 'Admin' : '',
      verifiedAt: mockAutoPublish ? new Date().toISOString() : null,
      isFeatured: false,
      paymentPlan: 'free',
      isPaid: false,
      paidUntil: null,
      keywords: safeKeywords,
      isSessionEntry: true,
      status: mockAutoPublish ? LISTING_STATUSES.APPROVED : LISTING_STATUSES.PENDING,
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
      latitude: wizardPayload.address?.latitude
        ? Number(wizardPayload.address.latitude)
        : null,
      longitude: wizardPayload.address?.longitude
        ? Number(wizardPayload.address.longitude)
        : null
    });

    if (
      wizardPayload.contactPerson?.name?.trim() ||
      wizardPayload.contactPerson?.phone?.trim() ||
      wizardPayload.contactPerson?.email?.trim()
    ) {
      store.contacts.push({
        id: generateUuid('cp'),
        companyId,
        isPrimary: true,
        ...wizardPayload.contactPerson
      });
    } else {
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

  async getAdminDashboardStats() {
    if (isSupabaseConfigured() && supabase) {
      const safeCount = async (table, apply = (q) => q) => {
        let q = supabase.from(table).select('id', { count: 'exact', head: true });
        q = apply(q);
        const { count, error } = await q;
        if (error) {
          if (isMissingRelationError(error)) return 0;
          throw buildSupabaseError(`table:${table}`, error, { op: 'getAdminDashboardStats.count' });
        }
        return Number(count || 0);
      };

      const [
        totalBusinesses,
        pendingApprovals,
        approvedBusinesses,
        rejectedBusinesses,
        suspendedBusinesses,
        featuredBusinesses,
        totalCustomers,
        totalOwners,
        totalEnquiries,
        totalProducts,
        totalCertifications,
        pendingClaims,
        totalImportBatches,
        totalCallClicks,
        totalWhatsappClicks
      ] = await Promise.all([
        safeCount('companies'),
        safeCount('companies', (q) => q.eq('status', LISTING_STATUSES.PENDING)),
        safeCount('companies', (q) => q.eq('status', LISTING_STATUSES.APPROVED)),
        safeCount('companies', (q) => q.eq('status', LISTING_STATUSES.REJECTED)),
        safeCount('companies', (q) => q.eq('status', LISTING_STATUSES.SUSPENDED)),
        safeCount('companies', (q) => q.eq('status', LISTING_STATUSES.APPROVED).eq('is_featured', true)),
        safeCount('profiles', (q) => q.eq('role', 'customer')),
        safeCount('profiles', (q) => q.eq('role', 'owner')),
        safeCount('enquiries'),
        safeCount('products'),
        safeCount('company_certifications'),
        safeCount('company_claim_requests', (q) => q.eq('status', 'pending')),
        safeCount('import_batches'),
        safeCount('company_click_events', (q) => q.eq('channel', 'call')),
        safeCount('company_click_events', (q) => q.eq('channel', 'whatsapp'))
      ]);

      return {
        totalBusinesses,
        pendingApprovals,
        approvedBusinesses,
        rejectedBusinesses,
        suspendedBusinesses,
        featuredBusinesses,
        totalCustomers,
        totalOwners,
        totalEnquiries,
        totalProducts,
        totalCertifications,
        pendingClaims,
        totalImportBatches,
        totalCallClicks,
        totalWhatsappClicks
      };
    }

    await simulateDelay(80);
    const store = mockDataService.getStore('admin stats');
    return {
      totalBusinesses: store.companies.length,
      pendingApprovals: store.companies.filter((c) => c.status === LISTING_STATUSES.PENDING).length,
      approvedBusinesses: store.companies.filter((c) => c.status === LISTING_STATUSES.APPROVED).length,
      rejectedBusinesses: store.companies.filter((c) => c.status === LISTING_STATUSES.REJECTED).length,
      suspendedBusinesses: store.companies.filter((c) => c.status === LISTING_STATUSES.SUSPENDED).length,
      featuredBusinesses: store.companies.filter(
        (c) => c.status === LISTING_STATUSES.APPROVED && c.isFeatured
      ).length,
      totalCustomers: store.users.filter((u) => u.role === 'customer').length,
      totalOwners: store.users.filter((u) => u.role === 'owner').length,
      totalEnquiries: store.enquiries.length,
      totalProducts: store.products.length,
      totalCertifications: store.certifications.length,
      pendingClaims: store.claimRequests.filter((c) => c.status === 'pending').length,
      totalImportBatches: store.importBatches.length,
      totalCallClicks: store.clickEvents.filter((c) => c.channel === 'call').length,
      totalWhatsappClicks: store.clickEvents.filter((c) => c.channel === 'whatsapp').length
    };
  },

  async getAdminCompaniesPage({ status = 'all', query = '', page = 1, pageSize = 15 } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeSize = Math.max(1, Math.min(100, Number(pageSize) || 15));
    const q = String(query || '').trim();

    if (isSupabaseConfigured() && supabase) {
      const fetchRange = async (targetPage) => {
        const from = (targetPage - 1) * safeSize;
        const to = from + safeSize - 1;
        let builder = supabase
          .from('companies')
          .select(SUPABASE_COMPANY_SELECT, { count: 'exact' })
          .order('created_at', { ascending: false });

        if (status && status !== 'all') {
          builder = builder.eq('status', status);
        }
        if (q) {
          const safeQ = q.replace(/[,()]/g, ' ').trim();
          if (safeQ) {
            builder = builder.or(
              `name.ilike.%${safeQ}%,short_profile.ilike.%${safeQ}%,description.ilike.%${safeQ}%,email.ilike.%${safeQ}%`
            );
          }
        }
        return builder.range(from, to);
      };

      let { data, count, error } = await fetchRange(safePage);
      if (error) {
        throw buildSupabaseError('table:companies', error, { op: 'getAdminCompaniesPage', status, page: safePage });
      }
      const totalCount = Number(count || 0);
      const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
      const resolvedPage = Math.min(safePage, totalPages);
      if (safePage > totalPages && totalCount > 0) {
        const retry = await fetchRange(resolvedPage);
        if (!retry.error) data = retry.data;
      }
      return {
        items: (data || []).map(mapSupabaseCompany),
        totalCount,
        page: resolvedPage,
        pageSize: safeSize,
        totalPages
      };
    }

    await simulateDelay(90);
    let list = mockDataService.hydrateAllCompanies();
    if (status && status !== 'all') {
      list = list.filter((c) => c.status === status);
    }
    if (q) {
      const ql = q.toLowerCase();
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(ql) ||
          c.primaryBranch.city.toLowerCase().includes(ql) ||
          c.primaryBranch.district.toLowerCase().includes(ql) ||
          (c.shortProfile || '').toLowerCase().includes(ql)
      );
    }
    const totalCount = list.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
    const resolvedPage = Math.min(safePage, totalPages);
    const from = (resolvedPage - 1) * safeSize;
    return {
      items: list.slice(from, from + safeSize),
      totalCount,
      page: resolvedPage,
      pageSize: safeSize,
      totalPages
    };
  },

  async getAdminProductsPage({ page = 1, pageSize = 20, query = '' } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeSize = Math.max(1, Math.min(100, Number(pageSize) || 20));
    const q = String(query || '').trim();

    if (isSupabaseConfigured() && supabase) {
      const fetchRange = async (targetPage) => {
        const from = (targetPage - 1) * safeSize;
        const to = from + safeSize - 1;
        let builder = supabase
          .from('products')
          .select('*, company:companies(name, slug)', { count: 'exact' })
          .order('created_at', { ascending: false });
        if (q) {
          builder = builder.ilike('name', `%${q}%`);
        }
        return builder.range(from, to);
      };

      let { data, count, error } = await fetchRange(safePage);
      if (error) {
        throw buildSupabaseError('table:products', error, { op: 'getAdminProductsPage', page: safePage });
      }
      const totalCount = Number(count || 0);
      const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
      const resolvedPage = Math.min(safePage, totalPages);
      if (safePage > totalPages && totalCount > 0) {
        const retry = await fetchRange(resolvedPage);
        if (!retry.error) data = retry.data;
      }
      return {
        items: (data || []).map((p) => ({
          ...new ProductModel({
            id: p.id,
            companyId: p.company_id,
            categoryId: p.category_id || '',
            type: p.type,
            name: p.name,
            description: p.description,
            priceRange: p.price_range,
            unit: p.unit,
            moq: p.moq,
            imageUrl: p.image_url,
            isPopular: p.is_popular
          }),
          companyName: p.company?.name || '',
          companySlug: p.company?.slug || ''
        })),
        totalCount,
        page: resolvedPage,
        pageSize: safeSize,
        totalPages
      };
    }

    await simulateDelay(80);
    const store = mockDataService.getStore('admin products');
    let list = store.products.map((p) => {
      const comp = store.companies.find((c) => c.id === p.companyId);
      return {
        ...new ProductModel(p),
        companyName: comp?.name || '',
        companySlug: comp?.slug || ''
      };
    });
    if (q) {
      const ql = q.toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(ql) || p.companyName.toLowerCase().includes(ql));
    }
    const totalCount = list.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
    const resolvedPage = Math.min(safePage, totalPages);
    const from = (resolvedPage - 1) * safeSize;
    return {
      items: list.slice(from, from + safeSize),
      totalCount,
      page: resolvedPage,
      pageSize: safeSize,
      totalPages
    };
  },

  async getAdminCertificationsPage({ page = 1, pageSize = 20, query = '' } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeSize = Math.max(1, Math.min(100, Number(pageSize) || 20));
    const q = String(query || '').trim();

    if (isSupabaseConfigured() && supabase) {
      const fetchRange = async (targetPage) => {
        const from = (targetPage - 1) * safeSize;
        const to = from + safeSize - 1;
        let builder = supabase
          .from('company_certifications')
          .select('*, company:companies(name, company_branches(city, is_primary))', { count: 'exact' })
          .order('created_at', { ascending: false });
        if (q) {
          builder = builder.ilike('name', `%${q}%`);
        }
        return builder.range(from, to);
      };

      let { data, count, error } = await fetchRange(safePage);
      if (error) {
        throw buildSupabaseError('table:company_certifications', error, { op: 'getAdminCertificationsPage', page: safePage });
      }
      const totalCount = Number(count || 0);
      const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
      const resolvedPage = Math.min(safePage, totalPages);
      if (safePage > totalPages && totalCount > 0) {
        const retry = await fetchRange(resolvedPage);
        if (!retry.error) data = retry.data;
      }
      return {
        items: (data || []).map((cert) => {
          const branches = cert.company?.company_branches || [];
          const primaryBranch = branches.find((b) => b.is_primary) || branches[0];
          return {
            id: cert.id,
            companyId: cert.company_id,
            name: cert.name,
            certificateNumber: cert.certificate_number || '',
            issuingAuthority: cert.issuing_authority || '',
            issueDate: cert.issue_date || '',
            expiryDate: cert.expiry_date || '',
            imageUrl: cert.image_url || '',
            companyName: cert.company?.name || 'Business Listing',
            companyCity: primaryBranch?.city || ''
          };
        }),
        totalCount,
        page: resolvedPage,
        pageSize: safeSize,
        totalPages
      };
    }

    await simulateDelay(80);
    const store = mockDataService.getStore('admin certifications');
    let list = store.certifications.map((cert) => {
      const comp = store.companies.find((c) => c.id === cert.companyId);
      const br = store.branches.find((b) => b.companyId === cert.companyId && b.isPrimary);
      return {
        ...cert,
        companyName: comp?.name || 'Business Listing',
        companyCity: br?.city || ''
      };
    });
    if (q) {
      const ql = q.toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(ql) || c.companyName.toLowerCase().includes(ql));
    }
    const totalCount = list.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
    const resolvedPage = Math.min(safePage, totalPages);
    const from = (resolvedPage - 1) * safeSize;
    return {
      items: list.slice(from, from + safeSize),
      totalCount,
      page: resolvedPage,
      pageSize: safeSize,
      totalPages
    };
  },

  async getAdminCitySummary() {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase
        .from('company_branches')
        .select('company_id, city, is_primary, company:companies!inner(status)')
        .eq('company.status', LISTING_STATUSES.APPROVED)
        .limit(5000);
      if (error) {
        throw buildSupabaseError('table:company_branches', error, { op: 'getAdminCitySummary' });
      }
      const companyCity = new Map();
      (data || []).forEach((b) => {
        if (!companyCity.has(b.company_id) || b.is_primary) {
          companyCity.set(b.company_id, b.city || 'Unspecified');
        }
      });
      const counts = {};
      companyCity.forEach((city) => {
        counts[city] = (counts[city] || 0) + 1;
      });
      return counts;
    }

    await simulateDelay(60);
    const store = mockDataService.getStore('admin reports');
    const approvedIds = new Set(
      store.companies.filter((c) => c.status === LISTING_STATUSES.APPROVED).map((c) => c.id)
    );
    const counts = {};
    store.companies
      .filter((c) => approvedIds.has(c.id))
      .forEach((c) => {
        const br =
          store.branches.find((b) => b.companyId === c.id && b.isPrimary) ||
          store.branches.find((b) => b.companyId === c.id);
        const city = br?.city || 'Unspecified';
        counts[city] = (counts[city] || 0) + 1;
      });
    return counts;
  },

  async bulkImportCsvRows(rows = [], batchName = 'CSV Upload') {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('No CSV rows supplied for import.');
    }

    const validation = validateStagingCsv({ headers: STAGING_CSV_COLUMNS, rows });
    if (validation.validRows.length === 0) {
      const firstIssue =
        validation.invalidRows[0]?.issues?.join('; ') ||
        validation.duplicateRows[0]?.reason ||
        'All supplied CSV rows failed validation.';
      throw new Error(firstIssue);
    }

    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.functions.invoke('admin-bulk-import', {
        body: {
          batchName: String(batchName || 'Admin CSV Upload').trim(),
          rows: validation.validRows
        }
      });

      if (error) {
        let serverMessage = error.message || 'Bulk CSV import request failed.';
        try {
          const ctxBody = await error.context?.json?.();
          if (ctxBody?.error) serverMessage = ctxBody.error;
        } catch {
          // Ignore non-JSON Edge Function error response body.
        }
        logSupabaseError('function:admin-bulk-import', { message: serverMessage, code: error.code || 'EDGE_FN_ERROR' }, {
          op: 'bulkImportCsvRows',
          count: validation.validRows.length
        });
        throw new Error(
          `Admin CSV import unavailable: ${serverMessage} Ensure the 'admin-bulk-import' Supabase Edge Function is deployed and you are signed in with an Admin Google account.`
        );
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      return {
        importedCount: Number(data?.importedCount || 0),
        skippedDuplicates: Number(data?.skippedDuplicates || validation.duplicateRows.length),
        invalidRows: validation.invalidRows,
        warningRows: validation.warningRows,
        failedRows: Array.isArray(data?.failedRows) ? data.failedRows : [],
        batchId: data?.batchId || null
      };
    }

    await simulateDelay(200);
    const store = mockDataService.getStore('csv bulk import');
    const existingSignatures = new Set(
      store.companies.map((c) => {
        const br = store.branches.find((b) => b.companyId === c.id && b.isPrimary);
        const digits = String(c.phone || '').replace(/\D/g, '').slice(-10);
        return `${c.name.trim().toLowerCase()}::${digits || (br?.city || '').trim().toLowerCase()}`;
      })
    );

    const splitCsv = (s, max) =>
      String(s || '')
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, max);

    let count = 0;
    let skippedDuplicates = validation.duplicateRows.length;

    for (const r of validation.validRows) {
      const name = r.name.trim();
      const digits = String(r.phone || '').replace(/\D/g, '').slice(-10);
      const sig = `${name.toLowerCase()}::${digits || (r.city || '').toLowerCase()}`;
      if (existingSignatures.has(sig)) {
        skippedDuplicates += 1;
        continue;
      }
      existingSignatures.add(sig);

      const compId = generateUuid('comp');
      const matchedCat = store.categories.find(
        (c) => c.name.toLowerCase() === String(r.category_name || '').trim().toLowerCase()
      );
      const planKey = PAYMENT_PLANS[r.payment_plan] ? r.payment_plan : 'free';

      store.companies.unshift({
        id: compId,
        ownerId: null,
        name,
        slug: `${slugify(name)}-${compId.slice(-4)}`,
        shortProfile: r.short_profile || '',
        description: r.description || '',
        yearEstablished: Number(r.year_established) || '',
        businessType: r.business_type || 'Manufacturer',
        employeeCount: r.employee_count || '',
        website: r.website || '',
        email: r.email || '',
        phone: r.phone || '',
        whatsapp: r.whatsapp || '',
        logoUrl: createLogoSvg(name),
        coverUrl: createBannerSvg(name, r.city || r.district || 'Tamil Nadu', compId),
        officeImages: [],
        galleryImages: [],
        categoryIds: matchedCat ? [matchedCat.id] : [],
        subcategoryIds: [],
        timings: DEFAULT_TIMINGS,
        isVerified: false,
        isTrusted: false,
        verifiedBy: '',
        verifiedAt: null,
        isFeatured: false,
        paymentPlan: planKey,
        isPaid: planKey !== 'free',
        paidUntil: null,
        keywords: {
          primary: splitCsv(r.keywords_primary, KEYWORD_LIMITS.primary),
          secondary: splitCsv(r.keywords_secondary, KEYWORD_LIMITS.secondary),
          third: splitCsv(r.keywords_third, KEYWORD_LIMITS.third)
        },
        isClaimed: false,
        claimedAt: null,
        status: LISTING_STATUSES.PENDING,
        rejectionReason: '',
        rating: null,
        reviewCount: 0,
        profileViews: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      store.branches.push({
        id: generateUuid('br'),
        companyId: compId,
        branchLabel: 'Head Office',
        isPrimary: true,
        addressLine: r.address_line || '',
        area: r.area || '',
        city: r.city || '',
        district: r.district || '',
        state: 'Tamil Nadu',
        pincode: String(r.pincode || '')
      });

      if (r.contact_person_name || r.phone || r.email) {
        store.contacts.push({
          id: generateUuid('cp'),
          companyId: compId,
          isPrimary: true,
          name: r.contact_person_name || 'Business Enquiry Desk',
          designation: r.contact_person_designation || '',
          phone: r.phone || '',
          email: r.email || ''
        });
      }

      const certNames = parseCertificationsField(r.certifications);
      certNames.forEach((certName) => {
        store.certifications.push({
          id: generateUuid('cert'),
          companyId: compId,
          name: certName,
          certificateNumber: '',
          issuingAuthority: 'Reported via Import',
          issueDate: '',
          expiryDate: '',
          imageUrl: ''
        });
      });

      count += 1;
    }

    store.importBatches.unshift({
      id: generateUuid('batch'),
      batchName: String(batchName || 'Admin CSV Upload').trim(),
      sourceFile: 'staging_companies_csv',
      totalRows: rows.length,
      importedRows: count,
      createdAt: new Date().toISOString()
    });

    mockDataService.notify();
    return {
      importedCount: count,
      skippedDuplicates,
      invalidRows: validation.invalidRows,
      warningRows: validation.warningRows
    };
  },

  async getStagingCsvSummary() {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('get_staging_csv_summary');
      if (error) {
        if (isMissingRpcError(error) || isMissingRelationError(error)) {
          return { pendingCount: 0, importedCount: 0, totalCount: 0, samples: [] };
        }
        logSupabaseError('rpc:get_staging_csv_summary', error, { op: 'getStagingCsvSummary' });
        return { pendingCount: 0, importedCount: 0, totalCount: 0, samples: [] };
      }
      return {
        pendingCount: Number(data?.pendingCount || 0),
        importedCount: Number(data?.importedCount || 0),
        totalCount: Number(data?.totalCount || 0),
        samples: Array.isArray(data?.samples) ? data.samples : []
      };
    }

    return { pendingCount: 0, importedCount: 0, totalCount: 0, samples: [] };
  },

  async getStagingCsvPage({ filter = 'all', search = '', page = 1, pageSize = 15 } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeSize = Math.max(1, Math.min(100, Number(pageSize) || 15));
    const normalizedFilter = ['pending', 'imported', 'all'].includes(filter) ? filter : 'all';
    const q = String(search || '').trim();

    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('get_staging_csv_page', {
        p_filter: normalizedFilter,
        p_search: q,
        p_page: safePage,
        p_page_size: safeSize
      });

      if (!error && data) {
        return {
          items: Array.isArray(data.items) ? data.items : [],
          pendingCount: Number(data.pendingCount || 0),
          importedCount: Number(data.importedCount || 0),
          totalCount: Number(data.totalCount || 0),
          filteredCount: Number(data.filteredCount || 0),
          page: Number(data.page || safePage),
          pageSize: Number(data.pageSize || safeSize),
          totalPages: Math.max(1, Number(data.totalPages || 1))
        };
      }

      if (error && !isMissingRpcError(error)) {
        if (isMissingRelationError(error)) {
          return {
            items: [],
            pendingCount: 0,
            importedCount: 0,
            totalCount: 0,
            filteredCount: 0,
            page: 1,
            pageSize: safeSize,
            totalPages: 1
          };
        }
        throw buildSupabaseError('rpc:get_staging_csv_page', error, { op: 'getStagingCsvPage' });
      }

      // Fallback before 004_staging_and_click_analytics.sql runs: query staging_companies_csv directly via Admin RLS
      const from = (safePage - 1) * safeSize;
      const to = from + safeSize - 1;
      let builder = supabase
        .from('staging_companies_csv')
        .select('id, row_uuid, name, business_type, category_name, city, district, phone, email, payment_plan, imported, created_at', { count: 'exact' })
        .order('imported', { ascending: true })
        .order('created_at', { ascending: false });

      if (normalizedFilter === 'pending') builder = builder.eq('imported', false);
      if (normalizedFilter === 'imported') builder = builder.eq('imported', true);
      if (q) {
        const safeQ = q.replace(/[,()]/g, ' ').trim();
        if (safeQ) {
          builder = builder.or(`name.ilike.%${safeQ}%,category_name.ilike.%${safeQ}%,city.ilike.%${safeQ}%,phone.ilike.%${safeQ}%`);
        }
      }

      const [listRes, summary] = await Promise.all([
        builder.range(from, to),
        this.getStagingCsvSummary()
      ]);

      if (listRes.error) {
        // Retry without row_uuid if 003 not applied yet
        const retryErrMsg = String(listRes.error.message || '').toLowerCase();
        if (retryErrMsg.includes('row_uuid')) {
          let basicBuilder = supabase
            .from('staging_companies_csv')
            .select('id, name, business_type, category_name, city, district, phone, email, payment_plan, imported, created_at', { count: 'exact' })
            .order('imported', { ascending: true })
            .order('created_at', { ascending: false });
          if (normalizedFilter === 'pending') basicBuilder = basicBuilder.eq('imported', false);
          if (normalizedFilter === 'imported') basicBuilder = basicBuilder.eq('imported', true);
          const basicRes = await basicBuilder.range(from, to);
          if (basicRes.error) {
            throw buildSupabaseError('table:staging_companies_csv', basicRes.error, { op: 'getStagingCsvPage.fallback' });
          }
          const filteredCount = Number(basicRes.count || 0);
          return {
            items: (basicRes.data || []).map((r) => ({
              rowUuid: String(r.id),
              name: sanitizeImportCell(r.name) || '(Blank Row)',
              businessType: sanitizeImportCell(r.business_type) || 'Manufacturer',
              categoryName: sanitizeImportCell(r.category_name),
              city: sanitizeImportCell(r.city),
              district: sanitizeImportCell(r.district),
              phone: sanitizeImportCell(r.phone),
              email: sanitizeImportCell(r.email),
              paymentPlan: (sanitizeImportCell(r.payment_plan) || 'free').toLowerCase(),
              imported: Boolean(r.imported),
              importedCompanyId: null,
              importedCompanyName: '',
              importedCompanySlug: '',
              importedCompanyStatus: '',
              createdAt: r.created_at
            })),
            pendingCount: summary.pendingCount,
            importedCount: summary.importedCount,
            totalCount: summary.totalCount,
            filteredCount,
            page: safePage,
            pageSize: safeSize,
            totalPages: Math.max(1, Math.ceil(filteredCount / safeSize))
          };
        }
        throw buildSupabaseError('table:staging_companies_csv', listRes.error, { op: 'getStagingCsvPage.direct' });
      }

      const filteredCount = Number(listRes.count || 0);
      return {
        items: (listRes.data || []).map((r) => ({
          rowUuid: r.row_uuid || String(r.id),
          name: sanitizeImportCell(r.name) || '(Blank Row)',
          businessType: sanitizeImportCell(r.business_type) || 'Manufacturer',
          categoryName: sanitizeImportCell(r.category_name),
          city: sanitizeImportCell(r.city),
          district: sanitizeImportCell(r.district),
          phone: sanitizeImportCell(r.phone),
          email: sanitizeImportCell(r.email),
          paymentPlan: (sanitizeImportCell(r.payment_plan) || 'free').toLowerCase(),
          imported: Boolean(r.imported),
          importedCompanyId: null,
          importedCompanyName: '',
          importedCompanySlug: '',
          importedCompanyStatus: '',
          createdAt: r.created_at
        })),
        pendingCount: summary.pendingCount,
        importedCount: summary.importedCount,
        totalCount: summary.totalCount,
        filteredCount,
        page: safePage,
        pageSize: safeSize,
        totalPages: Math.max(1, Math.ceil(filteredCount / safeSize))
      };
    }

    await simulateDelay(50);
    const store = mockDataService.getStore('staging csv page');
    const allItems = store.stagingCsv || [];
    const pendingCount = allItems.filter((r) => !r.imported).length;
    const importedCount = allItems.filter((r) => r.imported).length;
    let filtered = allItems.filter((r) =>
      normalizedFilter === 'pending' ? !r.imported : normalizedFilter === 'imported' ? r.imported : true
    );
    if (q) {
      const ql = q.toLowerCase();
      filtered = filtered.filter(
        (r) =>
          (r.name || '').toLowerCase().includes(ql) ||
          (r.categoryName || '').toLowerCase().includes(ql) ||
          (r.city || '').toLowerCase().includes(ql)
      );
    }
    const filteredCount = filtered.length;
    const totalPages = Math.max(1, Math.ceil(filteredCount / safeSize));
    const resolvedPage = Math.min(safePage, totalPages);
    const from = (resolvedPage - 1) * safeSize;
    return {
      items: filtered.slice(from, from + safeSize),
      pendingCount,
      importedCount,
      totalCount: allItems.length,
      filteredCount,
      page: resolvedPage,
      pageSize: safeSize,
      totalPages
    };
  },

  async processExistingStagingCsv({ batchName = 'Staging Table Import', autoApprove = false } = {}) {
    if (isSupabaseConfigured() && supabase) {
      const cleanBatchName = String(batchName || 'Staging Table Import').trim();
      let totalImported = 0;
      let lastBatchId = null;
      let resolvedAutoApprove = Boolean(autoApprove);
      const CHUNK_SIZE = 200;

      for (let chunk = 0; chunk < 50; chunk += 1) {
        const { data, error } = await supabase.rpc('admin_process_staging_csv', {
          p_batch_name: cleanBatchName,
          p_auto_approve: Boolean(autoApprove),
          p_max_rows: CHUNK_SIZE
        });

        if (error) {
          if (chunk === 0 && isMissingRpcError(error)) {
            const { data: legacyData, error: legacyErr } = await supabase.rpc('admin_process_staging_csv', {
              p_batch_name: cleanBatchName,
              p_auto_approve: Boolean(autoApprove)
            });
            if (legacyErr) {
              throw buildSupabaseError('rpc:admin_process_staging_csv', legacyErr, {
                op: 'processExistingStagingCsv.legacy',
                autoApprove
              });
            }
            return {
              importedCount: Number(legacyData?.importedCount || 0),
              autoApproved: Boolean(legacyData?.autoApproved),
              batchId: legacyData?.batchId || null
            };
          }
          throw buildSupabaseError('rpc:admin_process_staging_csv', error, {
            op: 'processExistingStagingCsv',
            autoApprove,
            chunk
          });
        }

        const chunkImported = Number(data?.importedCount || 0);
        const remaining = Number(data?.remainingCount ?? 0);
        totalImported += chunkImported;
        if (data?.batchId) lastBatchId = data.batchId;
        if (data?.autoApproved !== undefined) resolvedAutoApprove = Boolean(data.autoApproved);
        if (remaining <= 0 || chunkImported === 0) break;
      }

      return {
        importedCount: totalImported,
        autoApproved: resolvedAutoApprove,
        batchId: lastBatchId
      };
    }
    return { importedCount: 0, autoApproved: false, batchId: null };
  },

  async stageAndProcessCsvViaAdminRpc(rows = [], batchName = 'Admin CSV Upload', autoApprove = false) {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('No CSV rows supplied for import.');
    }

    const validation = validateStagingCsv({ headers: STAGING_CSV_COLUMNS, rows });
    if (validation.validRows.length === 0) {
      const firstIssue =
        validation.invalidRows[0]?.issues?.join('; ') ||
        validation.duplicateRows[0]?.reason ||
        'All supplied CSV rows failed validation.';
      throw new Error(firstIssue);
    }

    if (isSupabaseConfigured() && supabase) {
      const stagedPayload = validation.validRows.map((r) => ({
        name: r.name,
        business_type: r.business_type || 'Manufacturer',
        category_name: r.category_name || '',
        short_profile: r.short_profile || '',
        description: r.description || '',
        year_established: r.year_established || '',
        employee_count: r.employee_count || '',
        phone: r.phone || '',
        whatsapp: r.whatsapp || '',
        email: r.email || '',
        website: r.website || '',
        contact_person_name: r.contact_person_name || '',
        contact_person_designation: r.contact_person_designation || '',
        address_line: r.address_line || '',
        area: r.area || '',
        city: r.city || '',
        district: r.district || '',
        pincode: r.pincode || '',
        certifications: r.certifications || '',
        keywords_primary: r.keywords_primary || '',
        keywords_secondary: r.keywords_secondary || '',
        keywords_third: r.keywords_third || '',
        payment_plan: r.payment_plan || 'free',
        imported: false
      }));

      for (let i = 0; i < stagedPayload.length; i += 250) {
        const { error: insErr } = await supabase
          .from('staging_companies_csv')
          .insert(stagedPayload.slice(i, i + 250));
        if (insErr) {
          throw buildSupabaseError('table:staging_companies_csv', insErr, {
            op: 'stageAndProcessCsvViaAdminRpc.insertStaging'
          });
        }
      }

      const proc = await this.processExistingStagingCsv({
        batchName: String(batchName || 'Admin CSV Upload').trim(),
        autoApprove: Boolean(autoApprove)
      });

      return {
        importedCount: proc.importedCount,
        skippedDuplicates: validation.duplicateRows.length,
        invalidRows: validation.invalidRows,
        warningRows: validation.warningRows,
        failedRows: [],
        autoApproved: proc.autoApproved,
        batchId: proc.batchId
      };
    }

    const res = await this.bulkImportCsvRows(rows, batchName);
    if (autoApprove) {
      const store = mockDataService.getStore('csv auto approve');
      store.companies.slice(0, res.importedCount).forEach((c) => {
        c.status = LISTING_STATUSES.APPROVED;
        c.isVerified = true;
      });
      mockDataService.notify();
    }
    return { ...res, autoApproved: Boolean(autoApprove) };
  },

  async updateCompanyProfile(companyId, updates) {
    if (isSupabaseConfigured() && supabase) {
      const patch = {};
      if (updates.name !== undefined) patch.name = String(updates.name || '').trim();
      if (updates.shortProfile !== undefined) patch.short_profile = updates.shortProfile;
      if (updates.description !== undefined) patch.description = updates.description;
      if (updates.yearEstablished !== undefined) {
        const y = Number(updates.yearEstablished);
        patch.year_established = Number.isInteger(y) && y > 1800 ? y : null;
      }
      if (updates.businessType !== undefined) patch.business_type = updates.businessType;
      if (updates.employeeCount !== undefined) patch.employee_count = updates.employeeCount;
      if (updates.website !== undefined) patch.website = updates.website;
      if (updates.email !== undefined) patch.email = updates.email;
      if (updates.phone !== undefined) {
        const rawPhone = String(updates.phone || '').trim();
        patch.phone = normalizeIndianPhoneE164(rawPhone) || rawPhone;
      }
      if (updates.whatsapp !== undefined) {
        const rawWa = String(updates.whatsapp || '').trim();
        patch.whatsapp = normalizeIndianPhoneE164(rawWa) || rawWa;
      }
      if (updates.timings !== undefined) patch.timings = updates.timings;
      if (updates.logoUrl !== undefined) {
        patch.logo_url = await uploadMediaIfDataUrl(updates.logoUrl, 'logos', companyId);
      }
      if (updates.coverUrl !== undefined) {
        patch.cover_url = await uploadMediaIfDataUrl(updates.coverUrl, 'covers', companyId);
      }
      if (updates.galleryImages !== undefined) {
        patch.gallery_images = await uploadMediaArray(updates.galleryImages, 'gallery', companyId);
      }
      if (updates.officeImages !== undefined) {
        patch.office_images = await uploadMediaArray(updates.officeImages, 'office', companyId);
      }
      if (updates.keywords) {
        const kw = normalizeKeywords(updates.keywords);
        patch.keywords_primary = kw.primary;
        patch.keywords_secondary = kw.secondary;
        patch.keywords_third = kw.third;
      }

      if (Object.keys(patch).length > 0) {
        const { error } = await supabase
          .from('companies')
          .update(patch)
          .eq('id', companyId);
        if (error) {
          throw buildSupabaseError('table:companies', error, { op: 'updateCompanyProfile', companyId });
        }
      }

      if (updates.categoryIds !== undefined || updates.subcategoryIds !== undefined) {
        const { error: delErr } = await supabase
          .from('company_categories')
          .delete()
          .eq('company_id', companyId);
        if (delErr) {
          throw buildSupabaseError('table:company_categories', delErr, { op: 'updateCompanyProfile.clearCategories', companyId });
        }

        const catIds = Array.from(
          new Set([...(updates.categoryIds || []), ...(updates.subcategoryIds || [])].filter(Boolean))
        );
        if (catIds.length > 0) {
          const { error: insErr } = await supabase
            .from('company_categories')
            .insert(catIds.map((categoryId) => ({ company_id: companyId, category_id: categoryId })));
          if (insErr) {
            throw buildSupabaseError('table:company_categories', insErr, { op: 'updateCompanyProfile.insertCategories', companyId });
          }
        }
      }

      return this.getCompanyById(companyId);
    }

    await simulateDelay(150);
    const store = mockDataService.getStore('update company profile');
    const target = store.companies.find((c) => c.id === companyId);
    if (!target) throw new Error('Company not found');
    const allowedOwnerKeys = [
      'name',
      'shortProfile',
      'description',
      'yearEstablished',
      'businessType',
      'employeeCount',
      'website',
      'email',
      'phone',
      'whatsapp',
      'logoUrl',
      'coverUrl',
      'timings',
      'galleryImages',
      'officeImages',
      'categoryIds',
      'subcategoryIds'
    ];
    const safeUpdates = {};
    allowedOwnerKeys.forEach((key) => {
      if (updates[key] !== undefined) safeUpdates[key] = updates[key];
    });
    if (updates.keywords) {
      safeUpdates.keywords = normalizeKeywords(updates.keywords);
    }
    Object.assign(target, safeUpdates, { updatedAt: new Date().toISOString() });
    mockDataService.notify();
    return mockDataService.hydrateCompany(target);
  },

  async saveBranch(companyId, branchData) {
    if (isSupabaseConfigured() && supabase) {
      if (branchData.isPrimary) {
        await supabase
          .from('company_branches')
          .update({ is_primary: false })
          .eq('company_id', companyId);
      }
      const latNum = Number(branchData.latitude);
      const lngNum = Number(branchData.longitude);
      const row = {
        company_id: companyId,
        branch_label: branchData.branchLabel?.trim() || 'Branch Office',
        is_primary: Boolean(branchData.isPrimary),
        address_line: branchData.addressLine?.trim() || '',
        area: branchData.area?.trim() || '',
        city: branchData.city?.trim() || 'Coimbatore',
        district: branchData.district?.trim() || 'Coimbatore',
        state: branchData.state?.trim() || 'Tamil Nadu',
        pincode: branchData.pincode?.trim() || '',
        latitude: branchData.latitude !== '' && branchData.latitude != null && !Number.isNaN(latNum) ? latNum : null,
        longitude: branchData.longitude !== '' && branchData.longitude != null && !Number.isNaN(lngNum) ? lngNum : null,
        map_url: branchData.mapUrl?.trim() || ''
      };

      const { error } = branchData.id
        ? await supabase
            .from('company_branches')
            .update(row)
            .eq('id', branchData.id)
            .eq('company_id', companyId)
        : await supabase.from('company_branches').insert(row);

      if (error) throw buildSupabaseError('table:company_branches', error, { op: 'saveBranch', companyId });
      return this.getCompanyById(companyId);
    }

    await simulateDelay(120);
    const store = mockDataService.getStore('save branch');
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
    if (isSupabaseConfigured() && supabase) {
      const { error } = await supabase
        .from('company_branches')
        .delete()
        .eq('id', branchId)
        .eq('company_id', companyId);
      if (error) throw buildSupabaseError('table:company_branches', error, { op: 'deleteBranch', companyId });
      return this.getCompanyById(companyId);
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('delete branch');
    store.branches = store.branches.filter((b) => b.id !== branchId);
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async saveContactPerson(companyId, contactData) {
    if (isSupabaseConfigured() && supabase) {
      if (contactData.isPrimary) {
        await supabase
          .from('company_contacts')
          .update({ is_primary: false })
          .eq('company_id', companyId);
      }
      const rawPhone = String(contactData.phone || '').trim();
      const row = {
        company_id: companyId,
        name: contactData.name?.trim() || '',
        designation: contactData.designation?.trim() || '',
        phone: normalizeIndianPhoneE164(rawPhone) || rawPhone,
        email: contactData.email?.trim() || '',
        is_primary: Boolean(contactData.isPrimary)
      };

      const { error } = contactData.id
        ? await supabase
            .from('company_contacts')
            .update(row)
            .eq('id', contactData.id)
            .eq('company_id', companyId)
        : await supabase.from('company_contacts').insert(row);

      if (error) throw buildSupabaseError('table:company_contacts', error, { op: 'saveContactPerson', companyId });
      return this.getCompanyById(companyId);
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('save contact');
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
    if (isSupabaseConfigured() && supabase) {
      const { error } = await supabase
        .from('company_contacts')
        .delete()
        .eq('id', contactId)
        .eq('company_id', companyId);
      if (error) throw buildSupabaseError('table:company_contacts', error, { op: 'deleteContactPerson', companyId });
      return this.getCompanyById(companyId);
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('delete contact');
    store.contacts = store.contacts.filter((c) => c.id !== contactId);
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async saveProduct(companyId, productData) {
    if (isSupabaseConfigured() && supabase) {
      const imgUrl = await uploadMediaIfDataUrl(productData.imageUrl, 'products', companyId);
      const row = {
        company_id: companyId,
        category_id: productData.categoryId || null,
        type: String(productData.type || '').trim().toLowerCase() === 'service' ? 'Service' : 'Product',
        name: productData.name?.trim() || '',
        description: productData.description?.trim() || '',
        price_range: productData.priceRange?.trim() || '',
        unit: productData.unit?.trim() || 'Unit',
        moq: productData.moq?.trim() || '',
        image_url: imgUrl || '',
        is_popular: Boolean(productData.isPopular)
      };

      const { error } = productData.id
        ? await supabase
            .from('products')
            .update(row)
            .eq('id', productData.id)
            .eq('company_id', companyId)
        : await supabase.from('products').insert(row);

      if (error) throw buildSupabaseError('table:products', error, { op: 'saveProduct', companyId });
      return this.getCompanyById(companyId);
    }

    await simulateDelay(120);
    const store = mockDataService.getStore('save product');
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
    if (isSupabaseConfigured() && supabase) {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', productId)
        .eq('company_id', companyId);
      if (error) throw buildSupabaseError('table:products', error, { op: 'deleteProduct', companyId });
      return this.getCompanyById(companyId);
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('delete product');
    store.products = store.products.filter((p) => p.id !== productId);
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async saveCertification(companyId, certData) {
    if (isSupabaseConfigured() && supabase) {
      const imgUrl = await uploadMediaIfDataUrl(certData.imageUrl, 'certs', companyId);
      const row = {
        company_id: companyId,
        name: certData.name?.trim() || '',
        certificate_number: certData.certificateNumber?.trim() || '',
        issuing_authority: certData.issuingAuthority?.trim() || '',
        issue_date: certData.issueDate ? certData.issueDate : null,
        expiry_date: certData.expiryDate ? certData.expiryDate : null,
        image_url: imgUrl || ''
      };

      const { error } = certData.id
        ? await supabase
            .from('company_certifications')
            .update(row)
            .eq('id', certData.id)
            .eq('company_id', companyId)
        : await supabase.from('company_certifications').insert(row);

      if (error) throw buildSupabaseError('table:company_certifications', error, { op: 'saveCertification', companyId });
      return this.getCompanyById(companyId);
    }

    await simulateDelay(120);
    const store = mockDataService.getStore('save certification');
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
    if (isSupabaseConfigured() && supabase) {
      const { error } = await supabase
        .from('company_certifications')
        .delete()
        .eq('id', certId)
        .eq('company_id', companyId);
      if (error) throw buildSupabaseError('table:company_certifications', error, { op: 'deleteCertification', companyId });
      return this.getCompanyById(companyId);
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('delete certification');
    store.certifications = store.certifications.filter((c) => c.id !== certId);
    mockDataService.notify();
    return this.getCompanyById(companyId);
  },

  async getPopularProducts(limit = 8) {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('get_public_popular_products', {
        p_limit: limit
      });
      if (error) {
        if (isMissingRpcError(error)) {
          logSupabaseError('rpc:get_public_popular_products (fallback)', error, { limit });
          const { data: rows, error: prodErr } = await supabase
            .from('products')
            .select('*, company:companies!inner(name, slug, status)')
            .eq('company.status', LISTING_STATUSES.APPROVED)
            .order('is_popular', { ascending: false })
            .limit(limit);
          if (prodErr) throw buildSupabaseError('table:products', prodErr, { op: 'getPopularProductsFallback' });
          return (rows || []).map((p) => ({
            ...new ProductModel({
              id: p.id,
              companyId: p.company_id,
              type: p.type,
              name: p.name,
              description: p.description,
              priceRange: p.price_range,
              imageUrl: p.image_url
            }),
            companyName: p.company?.name || '',
            companySlug: p.company?.slug || ''
          }));
        }
        throw buildSupabaseError('rpc:get_public_popular_products', error, { limit });
      }
      return (Array.isArray(data) ? data : []).map((p) => ({
        ...new ProductModel({
          id: p.id,
          companyId: p.companyId,
          type: p.type,
          name: p.name,
          description: p.description,
          priceRange: p.priceRange,
          imageUrl: p.imageUrl
        }),
        companyName: p.companyName || '',
        companySlug: p.companySlug || ''
      }));
    }

    await simulateDelay(80);
    const store = mockDataService.getStore('popular products');
    const approvedIds = new Set(
      store.companies
        .filter((c) => c.status === LISTING_STATUSES.APPROVED)
        .map((c) => c.id)
    );
    return store.products
      .filter((p) => approvedIds.has(p.companyId) && p.isPopular)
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
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase
        .from('products')
        .select('*, company:companies(name, slug)')
        .limit(100);
      if (error) throw new Error(error.message);
      return (data || []).map((p) => ({
        ...new ProductModel({
          id: p.id,
          companyId: p.company_id,
          type: p.type,
          name: p.name,
          description: p.description,
          priceRange: p.price_range,
          imageUrl: p.image_url
        }),
        companyName: p.company?.name || '',
        companySlug: p.company?.slug || ''
      }));
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('products list');
    return store.products.map((p) => {
      const comp = store.companies.find((c) => c.id === p.companyId);
      return {
        ...new ProductModel(p),
        companyName: comp?.name || '',
        companySlug: comp?.slug || ''
      };
    });
  },

  async moderateCompany(
    companyId,
    { name, businessType, shortProfile, status, isVerified, isTrusted, isFeatured, rejectionReason, correctionsRequested, correctionNotes, paymentPlan, paidUntil, action }
  ) {
    if (isSupabaseConfigured() && supabase) {
      const modActions = ['approve', 'reject', 'suspend', 'request_corrections'];
      const isRpcModeration = action && modActions.includes(action);
      let handledModerationViaRpc = false;

      if (isRpcModeration) {
        const { error: rpcErr } = await supabase.rpc('moderate_company_listing', {
          p_company_id: companyId,
          p_action: action,
          p_reason: rejectionReason || correctionNotes || '',
          p_verify: Boolean(isVerified)
        });
        if (!rpcErr) {
          handledModerationViaRpc = true;
        } else if (!isMissingRpcError(rpcErr)) {
          throw buildSupabaseError('rpc:moderate_company_listing', rpcErr, { op: 'moderateCompany', action, companyId });
        }
      }

      const patch = {};
      if (name !== undefined) patch.name = name;
      if (businessType !== undefined) patch.business_type = businessType;
      if (shortProfile !== undefined) patch.short_profile = shortProfile;
      if (typeof isTrusted === 'boolean') patch.is_trusted = isTrusted;
      if (typeof isFeatured === 'boolean') patch.is_featured = isFeatured;
      if (typeof paymentPlan === 'string') {
        const normalizedPlan = PAYMENT_PLANS[paymentPlan] ? paymentPlan : 'free';
        patch.payment_plan = normalizedPlan;
        // NOTE: public.companies.is_paid is GENERATED ALWAYS AS (payment_plan <> 'free') STORED.
        if (normalizedPlan === 'free') {
          patch.paid_until = null;
        } else if (paidUntil !== undefined) {
          patch.paid_until = paidUntil || null;
        }
      } else if (paidUntil !== undefined) {
        patch.paid_until = paidUntil || null;
      }

      if (!handledModerationViaRpc) {
        if (status) patch.status = status;
        if (typeof isVerified === 'boolean') {
          patch.is_verified = isVerified;
          if (isVerified) {
            const actor = authService.getCurrentUserSync();
            const roleLabel = actor?.role === 'staff' ? 'staff' : 'admin';
            patch.verified_by = actor?.id || null;
            patch.verified_by_name = actor?.fullName ? `${actor.fullName} (${roleLabel})` : 'Staff';
            patch.verified_at = new Date().toISOString();
          } else {
            patch.verified_by = null;
            patch.verified_by_name = '';
            patch.verified_at = null;
          }
        }
        if (typeof rejectionReason === 'string') patch.rejection_reason = rejectionReason;
        if (typeof correctionsRequested === 'boolean') patch.corrections_requested = correctionsRequested;
        if (typeof correctionNotes === 'string') patch.correction_notes = correctionNotes;
      }

      if (Object.keys(patch).length > 0) {
        const { error: updErr } = await supabase
          .from('companies')
          .update(patch)
          .eq('id', companyId);
        if (updErr) {
          throw buildSupabaseError('table:companies', updErr, { op: 'moderateCompany.update', companyId });
        }
      }

      return this.getCompanyById(companyId);
    }

    await simulateDelay(150);
    const store = mockDataService.getStore('moderate company');
    const target = store.companies.find((c) => c.id === companyId);
    if (!target) throw new Error('Company not found');

    if (name !== undefined) target.name = name;
    if (businessType !== undefined) target.businessType = businessType;
    if (shortProfile !== undefined) target.shortProfile = shortProfile;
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
    if (typeof correctionsRequested === 'boolean') target.correctionsRequested = correctionsRequested;
    if (typeof correctionNotes === 'string') target.correctionNotes = correctionNotes;
    if (status === LISTING_STATUSES.APPROVED && target.ownerId) {
      const ownerRec = store.users.find((u) => u.id === target.ownerId);
      if (ownerRec && ownerRec.role === 'customer') {
        ownerRec.role = 'owner';
      }
    }
    if (typeof paymentPlan === 'string') {
      const normalizedPlan = PAYMENT_PLANS[paymentPlan] ? paymentPlan : 'free';
      target.paymentPlan = normalizedPlan;
      target.isPaid = normalizedPlan !== 'free';
      if (normalizedPlan === 'free') {
        target.paidUntil = null;
      } else if (paidUntil !== undefined) {
        target.paidUntil = paidUntil || null;
      }
    } else if (paidUntil !== undefined) {
      target.paidUntil = paidUntil || null;
    }
    target.updatedAt = new Date().toISOString();
    store.adminAuditLogs.unshift({
      id: generateUuid('audit'),
      adminId: store.currentUserId || null,
      adminName: store.users.find((u) => u.id === store.currentUserId)?.fullName || 'Admin',
      action: action ? `listing_${action}` : 'listing_updated',
      targetType: 'company',
      targetId: target.id,
      targetName: target.name,
      details: { status: target.status, reason: target.rejectionReason || target.correctionNotes || '' },
      createdAt: new Date().toISOString()
    });

    mockDataService.notify();
    return mockDataService.hydrateCompany(target);
  },

  async resubmitCompanyForReview(companyId) {
    if (isSupabaseConfigured() && supabase) {
      const { error } = await supabase.rpc('resubmit_company_for_review', {
        p_company_id: companyId
      });
      if (error) {
        if (isMissingRpcError(error)) {
          const { error: fallbackErr } = await supabase
            .from('companies')
            .update({
              status: LISTING_STATUSES.PENDING,
              corrections_requested: false,
              correction_notes: '',
              rejection_reason: ''
            })
            .eq('id', companyId);
          if (fallbackErr) {
            throw buildSupabaseError('table:companies', fallbackErr, { op: 'resubmitCompanyForReview.fallback', companyId });
          }
        } else {
          throw buildSupabaseError('rpc:resubmit_company_for_review', error, { op: 'resubmitCompanyForReview', companyId });
        }
      }
      return this.getCompanyById(companyId);
    }

    await simulateDelay(120);
    const store = mockDataService.getStore('resubmit company');
    const target = store.companies.find((c) => c.id === companyId);
    if (!target) throw new Error('Company not found.');
    target.status = LISTING_STATUSES.PENDING;
    target.correctionsRequested = false;
    target.correctionNotes = '';
    target.rejectionReason = '';
    target.updatedAt = new Date().toISOString();
    mockDataService.notify();
    return mockDataService.hydrateCompany(target);
  },

  async submitBusinessClaim({ companyId, designation = '', evidenceNotes = '' }) {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('submit_business_claim', {
        p_company_id: companyId,
        p_designation: designation,
        p_evidence_notes: evidenceNotes
      });
      if (error) throw new Error(error.message);
      await authService.refreshCurrentUser();
      return data;
    }

    await simulateDelay(180);
    const store = mockDataService.getStore('submit claim');
    const current = authService.getCurrentUserSync();
    if (!current?.id) {
      throw new Error('Please sign in with Google before submitting a business ownership claim.');
    }
    const comp = store.companies.find((c) => c.id === companyId);
    if (!comp) throw new Error('Business listing not found.');
    if (comp.ownerId === current.id) {
      throw new Error('This business is already linked to your account.');
    }
    if (store.claimRequests.some((r) => r.companyId === companyId && r.requesterId === current.id && r.status === 'pending')) {
      throw new Error('You already have a pending claim request for this listing.');
    }

    const isDisputed = Boolean(comp.ownerId || comp.isClaimed);
    const userPhone = normalizeIndianPhoneE164(current.mobile);
    const compPhone = normalizeIndianPhoneE164(comp.phone);
    const contactMatches = store.contacts.some(
      (c) => c.companyId === comp.id && normalizeIndianPhoneE164(c.phone) === userPhone
    );
    const matchesVerifiedPhone = Boolean(userPhone && ((compPhone && compPhone === userPhone) || contactMatches));

    const claimId = generateUuid('clm');
    if (!isDisputed && matchesVerifiedPhone) {
      comp.ownerId = current.id;
      comp.isClaimed = true;
      comp.claimedAt = new Date().toISOString();
      const userRec = store.users.find((u) => u.id === current.id);
      if (userRec && userRec.role === 'customer') {
        userRec.role = 'owner';
      }
      store.claimRequests.unshift({
        id: claimId,
        companyId: comp.id,
        companyName: comp.name,
        companySlug: comp.slug,
        companyPhone: comp.phone,
        requesterId: current.id,
        requesterName: current.fullName,
        requesterPhone: current.mobile,
        requesterDesignation: designation,
        verificationMethod: 'phone_otp_match',
        isDisputed: false,
        evidenceNotes,
        status: 'approved',
        adminNotes: 'Verified against OTP-authenticated mobile matching stored business contact.',
        createdAt: new Date().toISOString()
      });
      mockDataService.notify();
      return {
        claimId,
        status: 'approved',
        isDisputed: false,
        verificationMethod: 'phone_otp_match',
        message: 'Verified! Ownership linked directly to your OTP-verified mobile number.'
      };
    }

    store.claimRequests.unshift({
      id: claimId,
      companyId: comp.id,
      companyName: comp.name,
      companySlug: comp.slug,
      companyPhone: comp.phone,
      requesterId: current.id,
      requesterName: current.fullName,
      requesterPhone: current.mobile,
      requesterDesignation: designation,
      verificationMethod: 'admin_review',
      isDisputed,
      evidenceNotes,
      status: 'pending',
      adminNotes: '',
      createdAt: new Date().toISOString()
    });
    mockDataService.notify();
    return {
      claimId,
      status: 'pending',
      isDisputed,
      verificationMethod: 'admin_review',
      message: isDisputed
        ? 'Disputed ownership claim submitted for Admin Review. Existing owner remains unchanged.'
        : 'Claim request submitted for Admin Review because your signed-in mobile differs from the stored business phone.'
    };
  },

  async getClaimRequestsByUser(userId) {
    if (!userId) return [];
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase
        .from('company_claim_requests')
        .select('*, company:companies(id, name, slug, status, is_claimed)')
        .eq('requester_id', userId)
        .order('created_at', { ascending: false });
      if (error) {
        if (isMissingRelationError(error)) return [];
        throw buildSupabaseError('table:company_claim_requests', error, { op: 'getClaimRequestsByUser' });
      }
      return (data || []).map((r) => ({
        id: r.id,
        companyId: r.company_id,
        companyName: r.company?.name || 'Business Listing',
        companySlug: r.company?.slug || '',
        designation: r.requester_designation || '',
        verificationMethod: r.verification_method,
        isDisputed: Boolean(r.is_disputed),
        evidenceNotes: r.evidence_notes || '',
        status: r.status,
        adminNotes: r.admin_notes || '',
        createdAt: r.created_at
      }));
    }

    await simulateDelay(80);
    const store = mockDataService.getStore('user claims');
    return store.claimRequests.filter((r) => r.requesterId === userId);
  },

  async getAdminClaimRequestsPage({ status = 'all', page = 1, pageSize = 15 } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeSize = Math.max(1, Math.min(100, Number(pageSize) || 15));

    if (isSupabaseConfigured() && supabase) {
      let builder = supabase
        .from('company_claim_requests')
        .select('*, company:companies(id, name, slug, phone, is_claimed, owner_id)', { count: 'exact' })
        .order('created_at', { ascending: false });
      if (status && status !== 'all') {
        builder = builder.eq('status', status);
      }
      const from = (safePage - 1) * safeSize;
      const to = from + safeSize - 1;
      let { data, count, error } = await builder.range(from, to);
      if (error) {
        if (isMissingRelationError(error)) {
          logSupabaseError('table:company_claim_requests (missing relation)', error, { page: safePage });
          return { items: [], totalCount: 0, page: safePage, pageSize: safeSize, totalPages: 1 };
        }
        throw buildSupabaseError('table:company_claim_requests', error, { op: 'getAdminClaimRequestsPage', page: safePage });
      }
      const totalCount = Number(count || 0);
      const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
      const resolvedPage = Math.min(safePage, totalPages);
      if (safePage > totalPages && totalCount > 0) {
        let retryBuilder = supabase
          .from('company_claim_requests')
          .select('*, company:companies(id, name, slug, phone, is_claimed, owner_id)')
          .order('created_at', { ascending: false });
        if (status && status !== 'all') retryBuilder = retryBuilder.eq('status', status);
        const clampedFrom = (resolvedPage - 1) * safeSize;
        const retry = await retryBuilder.range(clampedFrom, clampedFrom + safeSize - 1);
        if (!retry.error) data = retry.data;
      }
      return {
        items: (data || []).map((r) => ({
          id: r.id,
          companyId: r.company_id,
          companyName: r.company?.name || 'Business Listing',
          companySlug: r.company?.slug || '',
          companyPhone: r.company?.phone || '',
          companyAlreadyClaimed: Boolean(r.company?.is_claimed || r.company?.owner_id),
          requesterId: r.requester_id,
          requesterName: r.requester_name || '',
          requesterPhone: r.requester_phone || '',
          requesterDesignation: r.requester_designation || '',
          verificationMethod: r.verification_method,
          isDisputed: Boolean(r.is_disputed),
          evidenceNotes: r.evidence_notes || '',
          status: r.status,
          adminNotes: r.admin_notes || '',
          createdAt: r.created_at
        })),
        totalCount,
        page: resolvedPage,
        pageSize: safeSize,
        totalPages
      };
    }

    await simulateDelay(80);
    const store = mockDataService.getStore('admin claims');
    let list = [...store.claimRequests];
    if (status && status !== 'all') {
      list = list.filter((r) => r.status === status);
    }
    const totalCount = list.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
    const resolvedPage = Math.min(safePage, totalPages);
    const from = (resolvedPage - 1) * safeSize;
    return {
      items: list.slice(from, from + safeSize),
      totalCount,
      page: resolvedPage,
      pageSize: safeSize,
      totalPages
    };
  },

  async moderateClaimRequest({ claimId, decision, adminNotes = '' }) {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('moderate_claim_request', {
        p_claim_id: claimId,
        p_decision: decision,
        p_admin_notes: adminNotes
      });
      if (error) throw new Error(error.message);
      return data;
    }

    await simulateDelay(120);
    const store = mockDataService.getStore('moderate claim');
    const claim = store.claimRequests.find((c) => c.id === claimId);
    if (!claim) throw new Error('Claim request not found.');
    claim.status = decision;
    claim.adminNotes = adminNotes;
    if (decision === 'approved') {
      const comp = store.companies.find((c) => c.id === claim.companyId);
      if (comp) {
        comp.ownerId = claim.requesterId;
        comp.isClaimed = true;
        comp.claimedAt = new Date().toISOString();
      }
      const userRec = store.users.find((u) => u.id === claim.requesterId);
      if (userRec && userRec.role === 'customer') userRec.role = 'owner';
    }
    store.adminAuditLogs.unshift({
      id: generateUuid('audit'),
      adminId: store.currentUserId || null,
      adminName: store.users.find((u) => u.id === store.currentUserId)?.fullName || 'Admin',
      action: `claim_${decision}`,
      targetType: 'claim_request',
      targetId: claimId,
      targetName: claim.companyName,
      details: { notes: adminNotes },
      createdAt: new Date().toISOString()
    });
    mockDataService.notify();
    return { status: decision };
  },

  async getImportBatchesPage({ page = 1, pageSize = 20 } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeSize = Math.max(1, Math.min(100, Number(pageSize) || 20));

    if (isSupabaseConfigured() && supabase) {
      const from = (safePage - 1) * safeSize;
      const to = from + safeSize - 1;
      let { data, count, error } = await supabase
        .from('import_batches')
        .select('*, uploader:profiles(full_name)', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      if (error) {
        if (isMissingRelationError(error)) {
          return { items: [], totalCount: 0, page: safePage, pageSize: safeSize, totalPages: 1 };
        }
        throw buildSupabaseError('table:import_batches', error, { op: 'getImportBatchesPage', page: safePage });
      }
      const totalCount = Number(count || 0);
      const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
      const resolvedPage = Math.min(safePage, totalPages);
      if (safePage > totalPages && totalCount > 0) {
        const clampedFrom = (resolvedPage - 1) * safeSize;
        const retry = await supabase
          .from('import_batches')
          .select('*, uploader:profiles(full_name)')
          .order('created_at', { ascending: false })
          .range(clampedFrom, clampedFrom + safeSize - 1);
        if (!retry.error) data = retry.data;
      }
      return {
        items: (data || []).map((b) => ({
          id: b.id,
          batchName: b.batch_name,
          sourceFile: b.source_file || 'csv-upload',
          totalRows: Number(b.total_rows || 0),
          importedRows: Number(b.imported_rows || 0),
          uploaderName: b.uploader?.full_name || 'Admin',
          createdAt: b.created_at
        })),
        totalCount,
        page: resolvedPage,
        pageSize: safeSize,
        totalPages
      };
    }

    await simulateDelay(70);
    const store = mockDataService.getStore('import batches');
    const totalCount = store.importBatches.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
    const resolvedPage = Math.min(safePage, totalPages);
    const from = (resolvedPage - 1) * safeSize;
    return {
      items: store.importBatches.slice(from, from + safeSize),
      totalCount,
      page: resolvedPage,
      pageSize: safeSize,
      totalPages
    };
  },

  async getAdminAuditLogsPage({ page = 1, pageSize = 25 } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeSize = Math.max(1, Math.min(100, Number(pageSize) || 25));

    if (isSupabaseConfigured() && supabase) {
      const from = (safePage - 1) * safeSize;
      const to = from + safeSize - 1;
      let { data, count, error } = await supabase
        .from('admin_audit_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(from, to);
      if (error) {
        if (isMissingRelationError(error)) {
          return { items: [], totalCount: 0, page: safePage, pageSize: safeSize, totalPages: 1 };
        }
        throw buildSupabaseError('table:admin_audit_logs', error, { op: 'getAdminAuditLogsPage', page: safePage });
      }
      const totalCount = Number(count || 0);
      const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
      const resolvedPage = Math.min(safePage, totalPages);
      if (safePage > totalPages && totalCount > 0) {
        const clampedFrom = (resolvedPage - 1) * safeSize;
        const retry = await supabase
          .from('admin_audit_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .range(clampedFrom, clampedFrom + safeSize - 1);
        if (!retry.error) data = retry.data;
      }
      return {
        items: (data || []).map((log) => ({
          id: log.id,
          adminId: log.admin_id,
          adminName: log.admin_name || 'Admin',
          action: log.action,
          targetType: log.target_type,
          targetId: log.target_id,
          targetName: log.target_name,
          details: log.details || {},
          createdAt: log.created_at
        })),
        totalCount,
        page: resolvedPage,
        pageSize: safeSize,
        totalPages
      };
    }

    await simulateDelay(70);
    const store = mockDataService.getStore('admin audit logs');
    const totalCount = store.adminAuditLogs.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
    const resolvedPage = Math.min(safePage, totalPages);
    const from = (resolvedPage - 1) * safeSize;
    return {
      items: store.adminAuditLogs.slice(from, from + safeSize),
      totalCount,
      page: resolvedPage,
      pageSize: safeSize,
      totalPages
    };
  },

  async getKeywordPlacements() {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase
        .from('keyword_placements')
        .select('*, company:companies(name, slug, company_branches(city, is_primary))')
        .order('priority', { ascending: true });
      if (error) {
        if (isMissingRelationError(error)) return [];
        throw buildSupabaseError('table:keyword_placements', error, { op: 'getKeywordPlacements' });
      }
      return (data || []).map((row) => {
        const branches = row.company?.company_branches || [];
        const primaryBranch = branches.find((b) => b.is_primary) || branches[0];
        const positionSlot = Math.min(5, Math.max(1, Number(row.position_slot || row.priority || 1)));
        return {
          id: row.id,
          companyId: row.company_id,
          companyName: row.company?.name || 'Unknown Company',
          companySlug: row.company?.slug || '',
          city: primaryBranch?.city || '',
          keyword: row.keyword,
          positionSlot,
          priority: positionSlot,
          tier: row.tier || (positionSlot === 1 ? 'primary' : 'priority'),
          startDate: row.start_date,
          expiryDate: row.expiry_date,
          isActive: Boolean(row.is_active),
          createdAt: row.created_at
        };
      });
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('keyword placements');
    return store.keywordPlacements
      .map((kp) => {
        const comp = store.companies.find((c) => c.id === kp.companyId);
        const positionSlot = Math.min(5, Math.max(1, Number(kp.positionSlot || kp.priority || 1)));
        return {
          ...kp,
          positionSlot,
          priority: positionSlot,
          tier: kp.tier || (positionSlot === 1 ? 'primary' : 'priority'),
          companyName: comp?.name || 'Unknown Company',
          companySlug: comp?.slug || '',
          city: store.branches.find((b) => b.companyId === kp.companyId && b.isPrimary)?.city || ''
        };
      })
      .sort((a, b) => a.positionSlot - b.positionSlot || a.keyword.localeCompare(b.keyword));
  },

  async saveKeywordPlacement(placement) {
    const positionSlot = Math.min(5, Math.max(1, Number(placement.positionSlot || placement.priority || 1)));
    const tier = ['primary', 'priority', 'free'].includes(placement.tier)
      ? placement.tier
      : positionSlot === 1
      ? 'primary'
      : 'priority';

    if (isSupabaseConfigured() && supabase) {
      const fullRow = {
        company_id: placement.companyId,
        keyword: String(placement.keyword || '').trim(),
        position_slot: positionSlot,
        priority: positionSlot,
        tier,
        start_date: placement.startDate,
        expiry_date: placement.expiryDate,
        is_active: Boolean(placement.isActive)
      };
      let { error } = placement.id
        ? await supabase.from('keyword_placements').update(fullRow).eq('id', placement.id)
        : await supabase.from('keyword_placements').insert(fullRow);

      // Fallback if migration 002_keyword_positions_and_dual_search.sql has not been applied yet
      if (error && (error.code === '42703' || error.code === 'PGRST204')) {
        logSupabaseError('table:keyword_placements (run 002_keyword_positions_and_dual_search.sql for position_slot/tier)', error, {
          op: 'saveKeywordPlacement'
        });
        const legacyRow = {
          company_id: placement.companyId,
          keyword: String(placement.keyword || '').trim(),
          priority: positionSlot,
          start_date: placement.startDate,
          expiry_date: placement.expiryDate,
          is_active: Boolean(placement.isActive)
        };
        const retry = placement.id
          ? await supabase.from('keyword_placements').update(legacyRow).eq('id', placement.id)
          : await supabase.from('keyword_placements').insert(legacyRow);
        error = retry.error;
      }

      if (error) throw buildSupabaseError('table:keyword_placements', error, { op: 'saveKeywordPlacement' });
      return this.getKeywordPlacements();
    }

    await simulateDelay(120);
    const store = mockDataService.getStore('save keyword placement');
    if (placement.id) {
      const existing = store.keywordPlacements.find((k) => k.id === placement.id);
      if (existing) {
        Object.assign(existing, placement, {
          positionSlot,
          priority: positionSlot,
          tier
        });
      }
    } else {
      store.keywordPlacements.push({
        ...placement,
        id: generateUuid('kw'),
        positionSlot,
        priority: positionSlot,
        tier
      });
    }
    mockDataService.notify();
    return this.getKeywordPlacements();
  },

  async deleteKeywordPlacement(id) {
    if (isSupabaseConfigured() && supabase) {
      const { error } = await supabase.from('keyword_placements').delete().eq('id', id);
      if (error) throw buildSupabaseError('table:keyword_placements', error, { op: 'deleteKeywordPlacement' });
      return this.getKeywordPlacements();
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('delete keyword placement');
    store.keywordPlacements = store.keywordPlacements.filter((k) => k.id !== id);
    mockDataService.notify();
    return this.getKeywordPlacements();
  },

  async bulkApproveCompanies(companyIds = [], verify = true) {
    const ids = Array.from(new Set((Array.isArray(companyIds) ? companyIds : []).filter(Boolean)));
    if (ids.length === 0) return 0;

    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('bulk_approve_companies', {
        p_company_ids: ids,
        p_verify: Boolean(verify)
      });
      if (!error) {
        return Number(data || ids.length);
      }
      if (!isMissingRpcError(error)) {
        throw buildSupabaseError('rpc:bulk_approve_companies', error, {
          op: 'bulkApproveCompanies',
          count: ids.length
        });
      }
      // Fallback when 008 RPC has not been executed yet
      let count = 0;
      for (const id of ids) {
        await this.moderateCompany(id, {
          action: 'approve',
          status: LISTING_STATUSES.APPROVED,
          isVerified: verify,
          rejectionReason: ''
        });
        count += 1;
      }
      return count;
    }

    let approved = 0;
    for (const id of ids) {
      await this.moderateCompany(id, {
        action: 'approve',
        status: LISTING_STATUSES.APPROVED,
        isVerified: verify,
        rejectionReason: ''
      });
      approved += 1;
    }
    return approved;
  },

  /**
   * Logs Call Now / WhatsApp clicks for authenticated users (insert-only RLS).
   * Non-blocking: unauthenticated clicks or missing migration table never interrupt user actions.
   */
  async recordClickEvent(companyId, channel) {
    if (!companyId || !['call', 'whatsapp'].includes(channel)) return false;

    if (isSupabaseConfigured() && supabase) {
      try {
        const currentUser = authService.getCurrentUserSync();
        let uid = currentUser?.id || '';
        if (!uid) {
          const { data: sessionRes } = await supabase.auth.getSession();
          uid = sessionRes?.session?.user?.id || '';
        }
        // Table RLS requires authenticated session (insert-only for logged-in users).
        if (!uid) return false;

        const { error } = await supabase.from('company_click_events').insert({
          company_id: companyId,
          user_id: uid,
          channel
        });
        if (error) {
          logSupabaseError('table:company_click_events', error, { op: 'recordClickEvent', channel });
          return false;
        }
        return true;
      } catch (err) {
        logSupabaseError('table:company_click_events', err, { op: 'recordClickEvent', channel });
        return false;
      }
    }

    if (!isSupabaseConfigured() && authService.getCurrentUserSync()?.id) {
      const store = mockDataService.getStore('record click');
      store.clickEvents.unshift({
        id: generateUuid('clk'),
        companyId,
        userId: store.currentUserId,
        channel,
        createdAt: new Date().toISOString()
      });
      mockDataService.notify();
      return true;
    }
    return false;
  },

  async getClickStatsByCompany(companyId) {
    if (!companyId) {
      return { callClicks: 0, whatsappClicks: 0, totalClicks: 0 };
    }

    if (isSupabaseConfigured() && supabase) {
      const [callRes, waRes] = await Promise.all([
        supabase
          .from('company_click_events')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', companyId)
          .eq('channel', 'call'),
        supabase
          .from('company_click_events')
          .select('id', { count: 'exact', head: true })
          .eq('company_id', companyId)
          .eq('channel', 'whatsapp')
      ]);

      const err = callRes.error || waRes.error;
      if (err) {
        if (isMissingRelationError(err)) {
          return { callClicks: 0, whatsappClicks: 0, totalClicks: 0 };
        }
        throw buildSupabaseError('table:company_click_events', err, { op: 'getClickStatsByCompany' });
      }

      const callClicks = Number(callRes.count || 0);
      const whatsappClicks = Number(waRes.count || 0);
      return {
        callClicks,
        whatsappClicks,
        totalClicks: callClicks + whatsappClicks
      };
    }

    await simulateDelay(50);
    const store = mockDataService.getStore('read company clicks');
    const mine = store.clickEvents.filter((c) => c.companyId === companyId);
    const callClicks = mine.filter((c) => c.channel === 'call').length;
    const whatsappClicks = mine.filter((c) => c.channel === 'whatsapp').length;
    return {
      callClicks,
      whatsappClicks,
      totalClicks: callClicks + whatsappClicks
    };
  },

  async getAdminClickAnalytics({ page = 1, pageSize = 15 } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeSize = Math.max(1, Math.min(100, Number(pageSize) || 15));

    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('get_admin_click_analytics', {
        p_page: safePage,
        p_page_size: safeSize
      });

      if (!error && data) {
        return {
          totalCallClicks: Number(data.totalCallClicks || 0),
          totalWhatsappClicks: Number(data.totalWhatsappClicks || 0),
          totalClicks: Number(data.totalClicks || 0),
          uniqueCompaniesClicked: Number(data.uniqueCompaniesClicked || 0),
          topCompanies: Array.isArray(data.topCompanies) ? data.topCompanies : [],
          recentEvents: Array.isArray(data.recentEvents) ? data.recentEvents : [],
          totalCompaniesCount: Number(data.totalCompaniesCount || 0),
          page: Number(data.page || safePage),
          pageSize: Number(data.pageSize || safeSize),
          totalPages: Math.max(1, Number(data.totalPages || 1))
        };
      }

      if (error && !isMissingRpcError(error)) {
        if (isMissingRelationError(error)) {
          return {
            totalCallClicks: 0,
            totalWhatsappClicks: 0,
            totalClicks: 0,
            uniqueCompaniesClicked: 0,
            topCompanies: [],
            recentEvents: [],
            totalCompaniesCount: 0,
            page: 1,
            pageSize: safeSize,
            totalPages: 1
          };
        }
        throw buildSupabaseError('rpc:get_admin_click_analytics', error, { op: 'getAdminClickAnalytics' });
      }

      // Fallback when 004_staging_and_click_analytics.sql has not been applied yet
      const [callRes, waRes, evRes] = await Promise.all([
        supabase.from('company_click_events').select('id', { count: 'exact', head: true }).eq('channel', 'call'),
        supabase.from('company_click_events').select('id', { count: 'exact', head: true }).eq('channel', 'whatsapp'),
        supabase
          .from('company_click_events')
          .select('id, company_id, channel, created_at, company:companies(name, slug)')
          .order('created_at', { ascending: false })
          .limit(500)
      ]);

      const err = callRes.error || waRes.error || evRes.error;
      if (err) {
        if (isMissingRelationError(err)) {
          return {
            totalCallClicks: 0,
            totalWhatsappClicks: 0,
            totalClicks: 0,
            uniqueCompaniesClicked: 0,
            topCompanies: [],
            recentEvents: [],
            totalCompaniesCount: 0,
            page: 1,
            pageSize: safeSize,
            totalPages: 1
          };
        }
        throw buildSupabaseError('table:company_click_events', err, { op: 'getAdminClickAnalytics.fallback' });
      }

      const byCompany = new Map();
      const recentEvents = [];
      (evRes.data || []).forEach((ev, idx) => {
        if (idx < 25) {
          recentEvents.push({
            id: ev.id,
            companyId: ev.company_id,
            companyName: ev.company?.name || 'Business',
            companySlug: ev.company?.slug || '',
            channel: ev.channel,
            userName: 'Signed-in User',
            createdAt: ev.created_at
          });
        }
        if (!byCompany.has(ev.company_id)) {
          byCompany.set(ev.company_id, {
            companyId: ev.company_id,
            companyName: ev.company?.name || 'Business',
            companySlug: ev.company?.slug || '',
            city: 'Coimbatore',
            area: '',
            callClicks: 0,
            whatsappClicks: 0,
            totalClicks: 0,
            lastClickedAt: ev.created_at
          });
        }
        const entry = byCompany.get(ev.company_id);
        if (ev.channel === 'call') entry.callClicks += 1;
        if (ev.channel === 'whatsapp') entry.whatsappClicks += 1;
        entry.totalClicks += 1;
        if (ev.created_at > entry.lastClickedAt) entry.lastClickedAt = ev.created_at;
      });

      const ranked = Array.from(byCompany.values()).sort((a, b) => b.totalClicks - a.totalClicks);
      const totalCompaniesCount = ranked.length;
      const totalPages = Math.max(1, Math.ceil(totalCompaniesCount / safeSize));
      const resolvedPage = Math.min(safePage, totalPages);
      const from = (resolvedPage - 1) * safeSize;
      const totalCallClicks = Number(callRes.count || 0);
      const totalWhatsappClicks = Number(waRes.count || 0);

      return {
        totalCallClicks,
        totalWhatsappClicks,
        totalClicks: totalCallClicks + totalWhatsappClicks,
        uniqueCompaniesClicked: totalCompaniesCount,
        topCompanies: ranked.slice(from, from + safeSize),
        recentEvents,
        totalCompaniesCount,
        page: resolvedPage,
        pageSize: safeSize,
        totalPages
      };
    }

    await simulateDelay(60);
    const store = mockDataService.getStore('admin click analytics');
    const events = store.clickEvents || [];
    const byCompany = new Map();
    events.forEach((ev) => {
      const comp = store.companies.find((c) => c.id === ev.companyId);
      const branch = store.branches.find((b) => b.companyId === ev.companyId);
      if (!byCompany.has(ev.companyId)) {
        byCompany.set(ev.companyId, {
          companyId: ev.companyId,
          companyName: comp?.name || 'Business',
          companySlug: comp?.slug || '',
          city: branch?.city || 'Coimbatore',
          area: branch?.area || '',
          callClicks: 0,
          whatsappClicks: 0,
          totalClicks: 0,
          lastClickedAt: ev.createdAt
        });
      }
      const entry = byCompany.get(ev.companyId);
      if (ev.channel === 'call') entry.callClicks += 1;
      if (ev.channel === 'whatsapp') entry.whatsappClicks += 1;
      entry.totalClicks += 1;
      if (ev.createdAt > entry.lastClickedAt) entry.lastClickedAt = ev.createdAt;
    });

    const ranked = Array.from(byCompany.values()).sort((a, b) => b.totalClicks - a.totalClicks);
    const totalCompaniesCount = ranked.length;
    const totalPages = Math.max(1, Math.ceil(totalCompaniesCount / safeSize));
    const resolvedPage = Math.min(safePage, totalPages);
    const from = (resolvedPage - 1) * safeSize;
    const totalCallClicks = events.filter((e) => e.channel === 'call').length;
    const totalWhatsappClicks = events.filter((e) => e.channel === 'whatsapp').length;

    return {
      totalCallClicks,
      totalWhatsappClicks,
      totalClicks: events.length,
      uniqueCompaniesClicked: totalCompaniesCount,
      topCompanies: ranked.slice(from, from + safeSize),
      recentEvents: events.slice(0, 25).map((ev) => {
        const comp = store.companies.find((c) => c.id === ev.companyId);
        const usr = store.users.find((u) => u.id === ev.userId);
        return {
          id: ev.id,
          companyId: ev.companyId,
          companyName: comp?.name || 'Business',
          companySlug: comp?.slug || '',
          channel: ev.channel,
          userName: usr?.fullName || 'Signed-in User',
          createdAt: ev.createdAt
        };
      }),
      totalCompaniesCount,
      page: resolvedPage,
      pageSize: safeSize,
      totalPages
    };
  }
};
