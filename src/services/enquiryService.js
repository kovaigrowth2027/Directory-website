import {
  generateUuid,
  mockDataService,
  simulateDelay
} from './mockDataService';
import {
  buildSupabaseError,
  isSupabaseConfigured,
  supabase
} from './supabaseClient';
import { ENQUIRY_STATUSES } from '../utils/constants';
import { aiEnrichmentService } from './aiEnrichmentService';
import { authService } from './authService';

function mapEnquiryRow(row) {
  return mockDataService.hydrateEnquiry({
    id: row.id,
    companyId: row.company_id,
    companyName: row.company?.name || row.company_name || 'Business Listing',
    productId: row.product_id || null,
    productName: row.product?.name || row.product_name || '',
    customerId: row.customer_id || null,
    customerName: row.customer_name,
    phone: row.phone,
    email: row.email || '',
    subject: row.subject || '',
    message: row.message || '',
    status: row.status || ENQUIRY_STATUSES.NEW,
    aiLeadScore: row.ai_lead_score ?? 50,
    aiPriority: row.ai_priority || 'Standard',
    aiTags: row.ai_tags || [],
    createdAt: row.created_at
  });
}

export const enquiryService = {
  async submitEnquiry(payload) {
    const leadAnalysis = aiEnrichmentService.scoreEnquiryLead({
      subject: payload.subject || '',
      message: payload.message || '',
      productName: payload.productName || ''
    });

    if (isSupabaseConfigured() && supabase) {
      const currentUser = authService.getCurrentUserSync();
      let activeUserId = currentUser?.id || null;
      if (!activeUserId) {
        const { data: sessionRes } = await supabase.auth.getSession();
        activeUserId = sessionRes?.session?.user?.id || null;
      }
      const rowPayload = {
        company_id: payload.companyId,
        product_id: payload.productId || null,
        customer_id: activeUserId,
        customer_name: payload.customerName.trim(),
        phone: payload.phone.trim(),
        email: (payload.email || '').trim(),
        subject: (payload.subject || '').trim(),
        message: payload.message.trim(),
        status: ENQUIRY_STATUSES.NEW,
        ai_lead_score: leadAnalysis.aiLeadScore,
        ai_priority: leadAnalysis.aiPriority,
        ai_tags: leadAnalysis.aiTags
      };

      // Guest submissions omit .select() so anon INSERT does not hit private SELECT RLS
      if (activeUserId) {
        const { data, error } = await supabase
          .from('enquiries')
          .insert(rowPayload)
          .select('*')
          .single();
        if (error) throw buildSupabaseError('table:enquiries', error, { op: 'submitEnquiry' });
        return mapEnquiryRow({ ...data, company_name: payload.companyName });
      }

      const { error } = await supabase.from('enquiries').insert(rowPayload);
      if (error) throw buildSupabaseError('table:enquiries', error, { op: 'submitEnquiryGuest' });
      return mapEnquiryRow({
        id: generateUuid('enq'),
        ...rowPayload,
        company_name: payload.companyName,
        product_name: payload.productName || '',
        created_at: new Date().toISOString()
      });
    }

    await simulateDelay(200);
    const store = mockDataService.getStore();
    const company = store.companies.find((c) => c.id === payload.companyId);

    const newEnquiry = {
      id: generateUuid('enq'),
      companyId: payload.companyId,
      companyName: company?.name || payload.companyName || 'Business Listing',
      productId: payload.productId || null,
      productName: payload.productName || '',
      customerId: store.currentUserId || null,
      customerName: payload.customerName.trim(),
      phone: payload.phone.trim(),
      email: payload.email.trim(),
      subject: payload.subject.trim(),
      message: payload.message.trim(),
      status: ENQUIRY_STATUSES.NEW,
      aiLeadScore: leadAnalysis.aiLeadScore,
      aiPriority: leadAnalysis.aiPriority,
      aiTags: leadAnalysis.aiTags,
      createdAt: new Date().toISOString()
    };

    store.enquiries.unshift(newEnquiry);
    mockDataService.notify();
    return mockDataService.hydrateEnquiry(newEnquiry);
  },

  async getEnquiriesByCompany(companyId) {
    const sortNewFirst = (list) =>
      [...list].sort((a, b) => {
        const aIsNew = a.status === ENQUIRY_STATUSES.NEW ? 0 : 1;
        const bIsNew = b.status === ENQUIRY_STATUSES.NEW ? 0 : 1;
        if (aIsNew !== bIsNew) return aIsNew - bIsNew;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });

    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase
        .from('enquiries')
        .select('*, company:companies(name), product:products(name)')
        .eq('company_id', companyId)
        .order('created_at', { ascending: false });
      if (error) throw buildSupabaseError('table:enquiries', error, { op: 'getEnquiriesByCompany' });
      return sortNewFirst((data || []).map(mapEnquiryRow));
    }

    await simulateDelay(100);
    const store = mockDataService.getStore();
    return sortNewFirst(
      store.enquiries
        .filter((e) => e.companyId === companyId)
        .map((e) => mockDataService.hydrateEnquiry(e))
    );
  },

  async getEnquiriesByCustomer(customerId, email) {
    if (isSupabaseConfigured() && supabase) {
      let query = supabase
        .from('enquiries')
        .select('*, company:companies(name), product:products(name)')
        .order('created_at', { ascending: false });
      if (customerId) {
        query = query.eq('customer_id', customerId);
      } else if (email) {
        query = query.ilike('email', email);
      } else {
        return [];
      }
      const { data, error } = await query;
      if (error) throw buildSupabaseError('table:enquiries', error, { op: 'getEnquiriesByCustomer' });
      return (data || []).map(mapEnquiryRow);
    }

    await simulateDelay(100);
    const store = mockDataService.getStore();
    return store.enquiries
      .filter(
        (e) =>
          (customerId && e.customerId === customerId) ||
          (email && e.email.toLowerCase() === email.toLowerCase())
      )
      .map((e) => mockDataService.hydrateEnquiry(e));
  },

  async getAllEnquiries() {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase
        .from('enquiries')
        .select('*, company:companies(name), product:products(name)')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw buildSupabaseError('table:enquiries', error, { op: 'getAllEnquiries' });
      return (data || []).map(mapEnquiryRow);
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('all enquiries');
    return store.enquiries.map((e) => mockDataService.hydrateEnquiry(e));
  },

  async getEnquiriesPage({ page = 1, pageSize = 20, status = 'all', query = '' } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeSize = Math.max(1, Math.min(100, Number(pageSize) || 20));
    const q = String(query || '').trim();

    if (isSupabaseConfigured() && supabase) {
      let builder = supabase
        .from('enquiries')
        .select('*, company:companies(name), product:products(name)', { count: 'exact' })
        .order('created_at', { ascending: false });

      if (status && status !== 'all') {
        builder = builder.eq('status', status);
      }
      if (q) {
        const cleanQ = q.replace(/[,%()]/g, ' ').trim();
        if (cleanQ) {
          builder = builder.or(
            `customer_name.ilike.%${cleanQ}%,subject.ilike.%${cleanQ}%,email.ilike.%${cleanQ}%`
          );
        }
      }

      const from = (safePage - 1) * safeSize;
      const to = from + safeSize - 1;
      let { data, count, error } = await builder.range(from, to);
      if (error) throw buildSupabaseError('table:enquiries', error, { op: 'getEnquiriesPage', page: safePage, pageSize: safeSize });
      const totalCount = Number(count || 0);
      const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
      const resolvedPage = Math.min(safePage, totalPages);
      if (safePage > totalPages && totalCount > 0) {
        const clampedFrom = (resolvedPage - 1) * safeSize;
        let retryBuilder = supabase
          .from('enquiries')
          .select('*, company:companies(name), product:products(name)')
          .order('created_at', { ascending: false });
        if (status && status !== 'all') retryBuilder = retryBuilder.eq('status', status);
        if (q) {
          const cleanQ = q.replace(/[,%()]/g, ' ').trim();
          if (cleanQ) {
            retryBuilder = retryBuilder.or(
              `customer_name.ilike.%${cleanQ}%,subject.ilike.%${cleanQ}%,email.ilike.%${cleanQ}%`
            );
          }
        }
        const retry = await retryBuilder.range(clampedFrom, clampedFrom + safeSize - 1);
        if (!retry.error) data = retry.data;
      }
      return {
        items: (data || []).map(mapEnquiryRow),
        totalCount,
        page: resolvedPage,
        pageSize: safeSize,
        totalPages
      };
    }

    await simulateDelay(90);
    const store = mockDataService.getStore('paginated enquiries');
    let list = store.enquiries.map((e) => mockDataService.hydrateEnquiry(e));
    if (status && status !== 'all') {
      list = list.filter((e) => e.status === status);
    }
    if (q) {
      const ql = q.toLowerCase();
      list = list.filter(
        (e) =>
          e.customerName.toLowerCase().includes(ql) ||
          (e.subject || '').toLowerCase().includes(ql) ||
          (e.companyName || '').toLowerCase().includes(ql)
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

  async updateEnquiryStatus(enquiryId, status) {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase
        .from('enquiries')
        .update({ status })
        .eq('id', enquiryId)
        .select('*, company:companies(name), product:products(name)')
        .single();
      if (error) throw buildSupabaseError('table:enquiries', error, { op: 'updateEnquiryStatus' });
      return mapEnquiryRow(data);
    }

    await simulateDelay(100);
    const store = mockDataService.getStore();
    const target = store.enquiries.find((e) => e.id === enquiryId);
    if (!target) throw new Error('Enquiry not found');
    target.status = status;
    mockDataService.notify();
    return mockDataService.hydrateEnquiry(target);
  }
};
