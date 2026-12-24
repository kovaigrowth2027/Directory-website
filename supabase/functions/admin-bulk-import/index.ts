import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const VALID_PLANS = new Set(['free', 'silver', 'gold', 'platinum']);
const PLACEHOLDER_STRINGS = new Set([
  'not provided',
  'n/a',
  'na',
  'none',
  'nil',
  'null',
  '-',
  '--',
  'unknown',
  'not available',
  'not applicable'
]);
const SUSPENDED_URL_PATTERNS = [
  'suspended.page',
  'suspendedpage.cgi',
  'wp-admin/install.php',
  'findingresult.com',
  'pilot.search.dell.com'
];

function cleanText(raw: unknown): string {
  const cleaned = String(raw || '')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\\r\\n|\\n|\\r/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!cleaned || PLACEHOLDER_STRINGS.has(cleaned.toLowerCase())) {
    return '';
  }
  return cleaned;
}

function cleanCompanyName(raw: unknown): string {
  return cleanText(raw).replace(/^\.+/, '').trim();
}

function cleanEmail(raw: unknown): string {
  const val = cleanText(raw);
  if (!val) return '';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) ? val : '';
}

function cleanWebsite(raw: unknown): string {
  const val = cleanText(raw);
  if (!val || /^\d+$/.test(val) || !val.includes('.')) return '';
  const lower = val.toLowerCase();
  if (SUSPENDED_URL_PATTERNS.some((pat) => lower.includes(pat))) return '';
  return /^https?:\/\//i.test(val) ? val : `https://${val}`;
}

function cleanPincode(raw: unknown): string {
  const val = cleanText(raw);
  return /^\d{6}$/.test(val) ? val : '';
}

function cleanDesignation(raw: unknown): string {
  const val = cleanText(raw);
  return val && !/^\d+$/.test(val) ? val : '';
}

function slugify(value: string): string {
  return (
    cleanCompanyName(value)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || 'company'
  );
}

function splitKeywords(raw: string, max: number): string[] {
  return Array.from(
    new Set(
      cleanText(raw)
        .split(',')
        .map((k) => cleanText(k))
        .filter(Boolean)
    )
  ).slice(0, max);
}

function splitCertifications(raw: string): string[] {
  return Array.from(
    new Set(
      cleanText(raw)
        .split(/[;|]+/)
        .map((k) => cleanText(k))
        .filter(Boolean)
    )
  );
}

function normalizePhoneDigits(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const clientApiKey =
      Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey =
      Deno.env.get('SUPABASE_SECRET_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !clientApiKey || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Edge Function environment variables are not configured.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 1. Authenticate caller JWT before accessing service-role client
    const userClient = createClient(supabaseUrl, clientApiKey, {
      global: { headers: { Authorization: authHeader } }
    });
    const {
      data: { user },
      error: authErr
    } = await userClient.auth.getUser();

    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Invalid or expired authentication session.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: profile, error: profErr } = await adminClient
      .from('profiles')
      .select('full_name, role, is_active')
      .eq('id', user.id)
      .maybeSingle();

    if (profErr || !profile || !['admin', 'staff'].includes(profile.role) || profile.is_active === false) {
      return new Response(
        JSON.stringify({ error: 'Staff or Admin privileges required for bulk CSV import.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    const batchName = String(body?.batchName || 'Admin CSV Upload').trim();
    const rows = Array.isArray(body?.rows) ? body.rows : [];

    if (rows.length === 0) {
      return new Response(JSON.stringify({ error: 'No CSV rows supplied.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 2. Stage validated & sanitized rows into staging_companies_csv first (keeps full audit trail)
    const stagedRowsPayload = rows.map((r: Record<string, unknown>) => ({
      name: cleanCompanyName(r?.name),
      business_type: cleanText(r?.business_type) || 'Manufacturer',
      category_name: cleanText(r?.category_name),
      short_profile: cleanText(r?.short_profile),
      description: cleanText(r?.description),
      year_established: cleanText(r?.year_established),
      employee_count: cleanText(r?.employee_count),
      phone: cleanText(r?.phone),
      whatsapp: cleanText(r?.whatsapp),
      email: cleanEmail(r?.email),
      website: cleanWebsite(r?.website),
      contact_person_name: cleanText(r?.contact_person_name),
      contact_person_designation: cleanDesignation(r?.contact_person_designation),
      address_line: cleanText(r?.address_line),
      area: cleanText(r?.area),
      city: cleanText(r?.city),
      district: cleanText(r?.district),
      pincode: cleanPincode(r?.pincode),
      certifications: splitCertifications(String(r?.certifications || '')).join(' | '),
      keywords_primary: splitKeywords(String(r?.keywords_primary || ''), 3).join(', '),
      keywords_secondary: splitKeywords(String(r?.keywords_secondary || ''), 5).join(', '),
      keywords_third: splitKeywords(String(r?.keywords_third || ''), 10).join(', '),
      payment_plan: (cleanText(r?.payment_plan) || 'free').toLowerCase(),
      imported: false
    }));

    const stagedIds: Array<number | null> = [];
    for (let i = 0; i < stagedRowsPayload.length; i += 250) {
      const slice = stagedRowsPayload.slice(i, i + 250);
      const { data: insStaged, error: stageErr } = await adminClient
        .from('staging_companies_csv')
        .insert(slice)
        .select('id');
      if (stageErr) throw stageErr;
      (insStaged || []).forEach((s: { id: number }) => stagedIds.push(s.id));
    }

    const { data: batchRow, error: batchErr } = await adminClient
      .from('import_batches')
      .insert({
        batch_name: batchName,
        source_file: 'staging_companies_csv',
        total_rows: rows.length,
        imported_rows: 0,
        uploaded_by: user.id
      })
      .select('id')
      .single();
    if (batchErr) throw batchErr;

    const { data: categoryRows } = await adminClient
      .from('categories')
      .select('id, name, parent_id, slug');
    const parentCatMap = new Map<string, string>();
    const subCatMap = new Map<string, string>();
    const usedCatSlugs = new Set<string>();
    (categoryRows || []).forEach(
      (c: { id: string; name: string; parent_id: string | null; slug: string }) => {
        if (c.slug) usedCatSlugs.add(c.slug);
        if (c.parent_id) {
          subCatMap.set(`${c.parent_id}::${String(c.name || '').trim().toLowerCase()}`, c.id);
        } else {
          parentCatMap.set(String(c.name || '').trim().toLowerCase(), c.id);
        }
      }
    );

    const resolveDynamicCategoryIds = async (rawCategoryField: string): Promise<string[]> => {
      const tokens = String(rawCategoryField || '')
        .split(/[,;|]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      const ids: string[] = [];

      for (const token of tokens) {
        const gtIdx = token.indexOf('>');
        const parentName = gtIdx >= 0 ? token.slice(0, gtIdx).trim() : token;
        const subName = gtIdx >= 0 ? token.slice(gtIdx + 1).trim() : '';
        if (!parentName) continue;

        const parentKey = parentName.toLowerCase();
        let parentId = parentCatMap.get(parentKey);
        if (!parentId) {
          let pSlug = slugify(parentName);
          if (usedCatSlugs.has(pSlug)) pSlug = `${pSlug}-${crypto.randomUUID().slice(0, 6)}`;
          usedCatSlugs.add(pSlug);
          const { data: newParent, error: pErr } = await adminClient
            .from('categories')
            .insert({ name: parentName, slug: pSlug, parent_id: null, icon_name: 'Building2', description: '' })
            .select('id')
            .single();
          if (pErr) throw pErr;
          parentId = newParent.id;
          parentCatMap.set(parentKey, parentId);
        }
        if (parentId && !ids.includes(parentId)) ids.push(parentId);

        if (subName && parentId) {
          const subKey = `${parentId}::${subName.toLowerCase()}`;
          let subId = subCatMap.get(subKey);
          if (!subId) {
            let sSlug = slugify(`${parentName}-${subName}`);
            if (usedCatSlugs.has(sSlug)) sSlug = `${sSlug}-${crypto.randomUUID().slice(0, 6)}`;
            usedCatSlugs.add(sSlug);
            const { data: newSub, error: sErr } = await adminClient
              .from('categories')
              .insert({ name: subName, slug: sSlug, parent_id: parentId, icon_name: 'Building2', description: '' })
              .select('id')
              .single();
            if (sErr) throw sErr;
            subId = newSub.id;
            subCatMap.set(subKey, subId);
          }
          if (subId && !ids.includes(subId)) ids.push(subId);
        }
      }
      return ids;
    };

    const existingRowsQuery = await adminClient
      .from('companies')
      .select('name, phone, slug')
      .limit(50000);
    const existingRows = existingRowsQuery.data;
    const existingKeys = new Set<string>();
    const existingSlugs = new Set<string>();
    (existingRows || []).forEach((e: { name: string; phone: string; slug: string }) => {
      const digits = normalizePhoneDigits(e.phone);
      existingKeys.add(`${cleanCompanyName(e.name).toLowerCase()}::${digits}`);
      if (e.slug) existingSlugs.add(e.slug);
    });

    let importedCount = 0;
    let skippedDuplicates = 0;
    const failedRows: Array<{ index: number; name: string; error: string }> = [];
    const importedStagedIds: number[] = [];

    // 3. Process staged rows into companies with 'pending' status (Admin approval queue)
    for (let i = 0; i < stagedRowsPayload.length; i += 1) {
      const r = stagedRowsPayload[i];
      const stageId = stagedIds[i] ?? null;

      if (!r.name || r.name.toLowerCase() === 'unknown business' || (!r.city && !r.district)) {
        failedRows.push({
          index: i + 1,
          name: r.name || '(Blank)',
          error: 'Missing valid company name or city/district (corrupted or placeholder row).'
        });
        continue;
      }

      const phoneDigits = normalizePhoneDigits(r.phone);
      const dupKey = `${r.name.toLowerCase()}::${phoneDigits || r.city.toLowerCase()}`;
      if (existingKeys.has(dupKey)) {
        skippedDuplicates += 1;
        if (stageId !== null) importedStagedIds.push(stageId);
        continue;
      }
      existingKeys.add(dupKey);

      let candidateSlug = slugify(r.name);
      if (existingSlugs.has(candidateSlug)) {
        candidateSlug = `${candidateSlug}-${crypto.randomUUID().slice(0, 6)}`;
      }
      existingSlugs.add(candidateSlug);

      const paymentPlan = VALID_PLANS.has(r.payment_plan) ? r.payment_plan : 'free';
      const parsedYear = Number(r.year_established);
      const yearEstablished =
        Number.isInteger(parsedYear) && parsedYear >= 1850 && parsedYear <= 2035 ? parsedYear : null;

      const { data: compRow, error: compErr } = await adminClient
        .from('companies')
        .insert({
          owner_id: null,
          import_batch_id: batchRow.id,
          name: r.name,
          slug: candidateSlug,
          short_profile: r.short_profile,
          description: r.description,
          year_established: yearEstablished,
          business_type: r.business_type || 'Manufacturer',
          employee_count: r.employee_count,
          phone: r.phone,
          whatsapp: r.whatsapp,
          email: r.email,
          website: r.website,
          keywords_primary: splitKeywords(r.keywords_primary, 3),
          keywords_secondary: splitKeywords(r.keywords_secondary, 5),
          keywords_third: splitKeywords(r.keywords_third, 10),
          payment_plan: paymentPlan,
          status: 'pending',
          is_verified: false,
          is_trusted: false,
          is_featured: false,
          is_claimed: false
        })
        .select('id')
        .single();

      if (compErr || !compRow) {
        failedRows.push({ index: i + 1, name: r.name, error: compErr?.message || 'Insert failed' });
        continue;
      }

      const companyId = compRow.id;
      try {
        const { error: branchErr } = await adminClient.from('company_branches').insert({
          company_id: companyId,
          branch_label: 'Head Office',
          is_primary: true,
          address_line: r.address_line,
          area: r.area,
          city: r.city || r.district,
          district: r.district || r.city,
          state: 'Tamil Nadu',
          pincode: r.pincode
        });
        if (branchErr) throw branchErr;

        if (r.contact_person_name || r.phone || r.email) {
          const { error: contactErr } = await adminClient.from('company_contacts').insert({
            company_id: companyId,
            is_primary: true,
            name: r.contact_person_name || 'Business Enquiry Desk',
            designation: r.contact_person_designation,
            phone: r.phone,
            email: r.email
          });
          if (contactErr) throw contactErr;
        }

        const resolvedCatIds = await resolveDynamicCategoryIds(r.category_name);
        if (resolvedCatIds.length > 0) {
          const { error: catErr } = await adminClient.from('company_categories').insert(
            resolvedCatIds.map((catId) => ({
              company_id: companyId,
              category_id: catId
            }))
          );
          if (catErr) throw catErr;
        }

        const certs = splitCertifications(r.certifications);
        if (certs.length > 0) {
          const { error: certErr } = await adminClient.from('company_certifications').insert(
            certs.map((certName) => ({
              company_id: companyId,
              name: certName,
              issuing_authority: 'Reported via Import',
              certificate_number: '',
              image_url: ''
            }))
          );
          if (certErr) throw certErr;
        }

        if (stageId !== null) importedStagedIds.push(stageId);
        importedCount += 1;
      } catch (childErr) {
        await adminClient.from('companies').delete().eq('id', companyId);
        failedRows.push({
          index: i + 1,
          name: r.name,
          error: childErr instanceof Error ? childErr.message : 'Related table insert failed'
        });
      }
    }

    if (importedStagedIds.length > 0) {
      for (let i = 0; i < importedStagedIds.length; i += 250) {
        await adminClient
          .from('staging_companies_csv')
          .update({ imported: true })
          .in('id', importedStagedIds.slice(i, i + 250));
      }
    }

    await adminClient
      .from('import_batches')
      .update({ imported_rows: importedCount })
      .eq('id', batchRow.id);

    await adminClient.from('admin_audit_logs').insert({
      admin_id: user.id,
      admin_name: profile.full_name || 'Admin',
      action: 'csv_bulk_import',
      target_type: 'import_batch',
      target_id: batchRow.id,
      target_name: batchName,
      details: {
        total_rows: rows.length,
        imported_count: importedCount,
        skipped_duplicates: skippedDuplicates,
        failed_count: failedRows.length
      }
    });

    return new Response(
      JSON.stringify({
        batchId: batchRow.id,
        importedCount,
        skippedDuplicates,
        failedCount: failedRows.length,
        failedRows: failedRows.slice(0, 50)
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected server import error.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
