-- ============================================================================
-- KovaiGrowth — 004: Staging-to-Companies Traceability & Admin Click Analytics
-- Idempotent migration (preserves 001, COMPLETE_SINGLE_FIX.sql, 002, 003)
-- Run this in Supabase Dashboard -> SQL Editor after 003.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. LINK staging_companies_csv ROWS TO CREATED companies ROWS
-- Preserves all 23 Excel/CSV import columns untouched while allowing Admin UI
-- to browse staged rows directly and trace each row to companies.id.
-- ----------------------------------------------------------------------------
ALTER TABLE public.staging_companies_csv
  ADD COLUMN IF NOT EXISTS row_uuid UUID NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX IF NOT EXISTS idx_staging_csv_row_uuid
  ON public.staging_companies_csv(row_uuid);

ALTER TABLE public.staging_companies_csv
  ADD COLUMN IF NOT EXISTS imported_company_id UUID NULL REFERENCES public.companies(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_staging_csv_imported_company
  ON public.staging_companies_csv(imported_company_id);

-- Keep direct table locked from anon/customers; Admin accesses through RLS + RPC
REVOKE ALL ON public.staging_companies_csv FROM anon;

-- Upgrade process_csv_import_batch() from 003 so every processed staging row
-- stores imported_company_id linking directly back to the created/matched company.
DROP FUNCTION IF EXISTS public.process_csv_import_batch(TEXT);
DROP FUNCTION IF EXISTS public.process_csv_import_batch(TEXT, INTEGER);

CREATE OR REPLACE FUNCTION public.process_csv_import_batch(
  p_batch_name TEXT DEFAULT 'Admin CSV Import',
  p_max_rows INTEGER DEFAULT NULL
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_batch_id UUID;
  v_row RECORD;
  v_comp_id UUID;
  v_matched_id UUID;
  v_cat_token TEXT;
  v_cat_res JSONB;
  v_parent_cat_id UUID;
  v_sub_cat_id UUID;
  v_count INTEGER := 0;
  v_total INTEGER := 0;
  v_slug TEXT;
  v_cert TEXT;
  v_norm_phone TEXT;
  v_name TEXT;
  v_city TEXT;
  v_district TEXT;
  v_area TEXT;
  v_address TEXT;
  v_pincode TEXT;
  v_email TEXT;
  v_website TEXT;
  v_whatsapp TEXT;
  v_phone TEXT;
  v_emp_count TEXT;
  v_desig TEXT;
  v_contact_name TEXT;
  v_btype TEXT;
  v_plan TEXT;
  v_certs_raw TEXT;
BEGIN
  IF NOT (public.is_staff_or_admin() OR public.is_service_context()) THEN
    RAISE EXCEPTION 'Only staff, administrators, or server-side import jobs can run bulk imports.';
  END IF;

  BEGIN
    PERFORM set_config('statement_timeout', '120000', true);
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  INSERT INTO public.import_batches (batch_name, source_file, uploaded_by)
  VALUES (p_batch_name, 'staging_companies_csv', (SELECT auth.uid()))
  RETURNING id INTO v_batch_id;

  FOR v_row IN
    SELECT * FROM public.staging_companies_csv
    WHERE imported = false
    ORDER BY id ASC
    LIMIT CASE WHEN p_max_rows IS NOT NULL AND p_max_rows > 0 THEN p_max_rows ELSE NULL END
  LOOP
    v_total := v_total + 1;
    v_matched_id := NULL;

    v_name := btrim(regexp_replace(public.clean_import_text(v_row.name), '^\.+', ''));
    v_city := public.clean_import_text(v_row.city);
    v_district := public.clean_import_text(v_row.district);
    v_area := public.clean_import_text(v_row.area);
    v_address := public.clean_import_text(v_row.address_line);
    v_pincode := public.clean_import_pincode(v_row.pincode);
    v_email := public.clean_import_email(v_row.email);
    v_website := public.clean_import_website(v_row.website);
    v_phone := public.clean_import_text(v_row.phone);
    v_whatsapp := public.clean_import_text(v_row.whatsapp);
    v_emp_count := public.clean_import_text(v_row.employee_count);
    v_desig := public.clean_import_designation(v_row.contact_person_designation);
    v_contact_name := public.clean_import_text(v_row.contact_person_name);
    v_btype := COALESCE(NULLIF(public.clean_import_text(v_row.business_type), ''), 'Manufacturer');
    v_plan := lower(COALESCE(NULLIF(public.clean_import_text(v_row.payment_plan), ''), 'free'));
    v_certs_raw := public.clean_import_text(v_row.certifications);

    IF v_name = '' OR lower(v_name) = 'unknown business' OR (v_city = '' AND v_district = '') THEN
      UPDATE public.staging_companies_csv SET imported = true WHERE id = v_row.id;
      CONTINUE;
    END IF;

    v_norm_phone := public.normalize_indian_phone(v_phone);

    IF NULLIF(v_norm_phone, '') IS NOT NULL THEN
      SELECT c.id INTO v_matched_id
      FROM public.companies c
      WHERE lower(btrim(c.name)) = lower(v_name)
        AND c.phone_e164 = v_norm_phone
      LIMIT 1;
    ELSE
      SELECT c.id INTO v_matched_id
      FROM public.companies c
      JOIN public.company_branches br ON br.company_id = c.id
      WHERE lower(btrim(c.name)) = lower(v_name)
        AND lower(btrim(br.city)) = lower(v_city)
      LIMIT 1;
    END IF;

    IF v_matched_id IS NOT NULL THEN
      UPDATE public.staging_companies_csv
      SET imported = true,
          imported_company_id = v_matched_id
      WHERE id = v_row.id;
      CONTINUE;
    END IF;

    v_slug := public.slugify_text(v_name) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);

    INSERT INTO public.companies (
      owner_id, import_batch_id, name, slug, business_type, short_profile, description,
      year_established, employee_count, phone, whatsapp, email, website,
      keywords_primary, keywords_secondary, keywords_third, payment_plan, status, is_claimed
    ) VALUES (
      NULL,
      v_batch_id,
      v_name,
      v_slug,
      v_btype,
      public.clean_import_text(v_row.short_profile),
      public.clean_import_text(v_row.description),
      CASE
        WHEN public.clean_import_text(v_row.year_established) ~ '^\d{4}$'
             AND public.clean_import_text(v_row.year_established)::integer BETWEEN 1850 AND 2035
          THEN public.clean_import_text(v_row.year_established)::integer
        ELSE NULL
      END,
      v_emp_count,
      v_phone,
      v_whatsapp,
      v_email,
      v_website,
      (SELECT COALESCE(array_agg(btrim(x)), '{}') FROM unnest(string_to_array(public.clean_import_text(v_row.keywords_primary), ',')) WITH ORDINALITY t(x, ord) WHERE NOT public.is_placeholder_text(x) AND ord <= 3),
      (SELECT COALESCE(array_agg(btrim(x)), '{}') FROM unnest(string_to_array(public.clean_import_text(v_row.keywords_secondary), ',')) WITH ORDINALITY t(x, ord) WHERE NOT public.is_placeholder_text(x) AND ord <= 5),
      (SELECT COALESCE(array_agg(btrim(x)), '{}') FROM unnest(string_to_array(public.clean_import_text(v_row.keywords_third), ',')) WITH ORDINALITY t(x, ord) WHERE NOT public.is_placeholder_text(x) AND ord <= 10),
      CASE WHEN v_plan IN ('free','silver','gold','platinum') THEN v_plan::public.payment_plan_enum ELSE 'free'::public.payment_plan_enum END,
      'pending'::public.listing_status_enum,
      false
    ) RETURNING id INTO v_comp_id;

    INSERT INTO public.company_branches (company_id, is_primary, address_line, area, city, district, state, pincode)
    VALUES (
      v_comp_id,
      true,
      v_address,
      v_area,
      COALESCE(NULLIF(v_city, ''), v_district),
      COALESCE(NULLIF(v_district, ''), v_city),
      'Tamil Nadu',
      v_pincode
    );

    IF v_contact_name <> '' OR v_phone <> '' OR v_email <> '' THEN
      INSERT INTO public.company_contacts (company_id, name, designation, phone, email, is_primary)
      VALUES (
        v_comp_id,
        COALESCE(NULLIF(v_contact_name, ''), 'Business Enquiry Desk'),
        v_desig,
        v_phone,
        v_email,
        true
      );
    END IF;

    IF public.clean_import_text(v_row.category_name) <> '' THEN
      FOR v_cat_token IN
        SELECT btrim(x) FROM unnest(regexp_split_to_array(public.clean_import_text(v_row.category_name), '[,;|]+')) AS x WHERE NOT public.is_placeholder_text(x)
      LOOP
        v_cat_res := public.ensure_category_hierarchy(v_cat_token, NULL);
        v_parent_cat_id := NULLIF(v_cat_res->>'category_id', '')::uuid;
        v_sub_cat_id := NULLIF(v_cat_res->>'subcategory_id', '')::uuid;
        IF v_parent_cat_id IS NOT NULL THEN
          INSERT INTO public.company_categories (company_id, category_id)
          VALUES (v_comp_id, v_parent_cat_id) ON CONFLICT DO NOTHING;
        END IF;
        IF v_sub_cat_id IS NOT NULL THEN
          INSERT INTO public.company_categories (company_id, category_id)
          VALUES (v_comp_id, v_sub_cat_id) ON CONFLICT DO NOTHING;
        END IF;
      END LOOP;
    END IF;

    IF v_certs_raw <> '' THEN
      FOR v_cert IN
        SELECT btrim(x) FROM unnest(regexp_split_to_array(v_certs_raw, '[;|]+')) AS x WHERE NOT public.is_placeholder_text(x)
      LOOP
        INSERT INTO public.company_certifications (company_id, name, issuing_authority)
        VALUES (v_comp_id, v_cert, 'Reported via Import');
      END LOOP;
    END IF;

    UPDATE public.staging_companies_csv
    SET imported = true,
        imported_company_id = v_comp_id
    WHERE id = v_row.id;

    v_count := v_count + 1;
  END LOOP;

  UPDATE public.import_batches SET total_rows = v_total, imported_rows = v_count WHERE id = v_batch_id;
  PERFORM public.log_admin_action('csv_batch_import', 'import_batch', v_batch_id::text, p_batch_name, jsonb_build_object('total_rows', v_total, 'imported_rows', v_count));
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.process_csv_import_batch(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. ADMIN PAGINATED STAGING TABLE VIEWER RPC (staging_companies_csv)
-- Lets Staff/Admin browse rows uploaded into staging_companies_csv & trace links
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_staging_csv_page(
  p_filter TEXT DEFAULT 'all',
  p_search TEXT DEFAULT '',
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 15
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_filter TEXT := lower(btrim(COALESCE(p_filter, 'all')));
  v_q TEXT := lower(btrim(COALESCE(p_search, '')));
  v_safe_page INTEGER := GREATEST(1, COALESCE(p_page, 1));
  v_safe_size INTEGER := LEAST(100, GREATEST(1, COALESCE(p_page_size, 15)));
  v_pending INTEGER := 0;
  v_imported INTEGER := 0;
  v_filtered_count INTEGER := 0;
  v_total_pages INTEGER := 1;
  v_resolved_page INTEGER := 1;
  v_offset INTEGER := 0;
  v_items JSONB := '[]'::jsonb;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'Staff or Admin role required to view staging CSV records.';
  END IF;

  SELECT
    count(*) FILTER (WHERE imported = false)::integer,
    count(*) FILTER (WHERE imported = true)::integer
  INTO v_pending, v_imported
  FROM public.staging_companies_csv;

  SELECT count(*)::integer INTO v_filtered_count
  FROM public.staging_companies_csv s
  WHERE (
    v_filter = 'all'
    OR (v_filter = 'pending' AND s.imported = false)
    OR (v_filter = 'imported' AND s.imported = true)
  )
  AND (
    v_q = ''
    OR lower(COALESCE(s.name, '')) LIKE '%' || v_q || '%'
    OR lower(COALESCE(s.category_name, '')) LIKE '%' || v_q || '%'
    OR lower(COALESCE(s.city, '')) LIKE '%' || v_q || '%'
    OR COALESCE(s.phone, '') LIKE '%' || v_q || '%'
  );

  v_total_pages := GREATEST(1, ceil(v_filtered_count::numeric / v_safe_size)::integer);
  v_resolved_page := LEAST(v_safe_page, v_total_pages);
  v_offset := GREATEST(0, (v_resolved_page - 1) * v_safe_size);

  SELECT COALESCE(jsonb_agg(row_obj), '[]'::jsonb) INTO v_items
  FROM (
    SELECT jsonb_build_object(
      'rowUuid', s.row_uuid,
      'name', COALESCE(NULLIF(public.clean_import_text(s.name), ''), '(Blank Row)'),
      'businessType', COALESCE(NULLIF(public.clean_import_text(s.business_type), ''), 'Manufacturer'),
      'categoryName', public.clean_import_text(s.category_name),
      'city', public.clean_import_text(s.city),
      'district', public.clean_import_text(s.district),
      'phone', public.clean_import_text(s.phone),
      'email', public.clean_import_email(s.email),
      'paymentPlan', COALESCE(NULLIF(lower(public.clean_import_text(s.payment_plan)), ''), 'free'),
      'imported', s.imported,
      'importedCompanyId', linked.id,
      'importedCompanyName', COALESCE(linked.name, ''),
      'importedCompanySlug', COALESCE(linked.slug, ''),
      'importedCompanyStatus', COALESCE(linked.status::text, ''),
      'createdAt', s.created_at
    ) AS row_obj
    FROM public.staging_companies_csv s
    LEFT JOIN LATERAL (
      SELECT c.id, c.name, c.slug, c.status
      FROM public.companies c
      WHERE (s.imported_company_id IS NOT NULL AND c.id = s.imported_company_id)
         OR (
           s.imported_company_id IS NULL
           AND s.imported = true
           AND lower(btrim(c.name)) = lower(btrim(regexp_replace(public.clean_import_text(s.name), '^\.+', '')))
           AND (
             NULLIF(public.normalize_indian_phone(s.phone), '') IS NULL
             OR c.phone_e164 = public.normalize_indian_phone(s.phone)
           )
         )
      LIMIT 1
    ) linked ON true
    WHERE (
      v_filter = 'all'
      OR (v_filter = 'pending' AND s.imported = false)
      OR (v_filter = 'imported' AND s.imported = true)
    )
    AND (
      v_q = ''
      OR lower(COALESCE(s.name, '')) LIKE '%' || v_q || '%'
      OR lower(COALESCE(s.category_name, '')) LIKE '%' || v_q || '%'
      OR lower(COALESCE(s.city, '')) LIKE '%' || v_q || '%'
      OR COALESCE(s.phone, '') LIKE '%' || v_q || '%'
    )
    ORDER BY s.imported ASC, s.created_at DESC, s.id DESC
    LIMIT v_safe_size
    OFFSET v_offset
  ) sub;

  RETURN jsonb_build_object(
    'items', v_items,
    'pendingCount', v_pending,
    'importedCount', v_imported,
    'totalCount', v_pending + v_imported,
    'filteredCount', v_filtered_count,
    'page', v_resolved_page,
    'pageSize', v_safe_size,
    'totalPages', v_total_pages
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_staging_csv_page(TEXT, TEXT, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_staging_csv_page(TEXT, TEXT, INTEGER, INTEGER) TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. ADMIN CLICK ANALYTICS RPC (company_click_events -> Admin Panel)
-- Aggregates Call Now & WhatsApp click events per company and recent logs.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_admin_click_analytics(
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 15
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_safe_page INTEGER := GREATEST(1, COALESCE(p_page, 1));
  v_safe_size INTEGER := LEAST(100, GREATEST(1, COALESCE(p_page_size, 15)));
  v_total_calls BIGINT := 0;
  v_total_wa BIGINT := 0;
  v_total_all BIGINT := 0;
  v_unique_companies INTEGER := 0;
  v_total_pages INTEGER := 1;
  v_resolved_page INTEGER := 1;
  v_offset INTEGER := 0;
  v_top_companies JSONB := '[]'::jsonb;
  v_recent_events JSONB := '[]'::jsonb;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'Staff or Admin role required to view click analytics.';
  END IF;

  SELECT
    count(*) FILTER (WHERE channel = 'call'),
    count(*) FILTER (WHERE channel = 'whatsapp'),
    count(*),
    count(DISTINCT company_id)::integer
  INTO v_total_calls, v_total_wa, v_total_all, v_unique_companies
  FROM public.company_click_events;

  v_total_pages := GREATEST(1, ceil(v_unique_companies::numeric / v_safe_size)::integer);
  v_resolved_page := LEAST(v_safe_page, v_total_pages);
  v_offset := GREATEST(0, (v_resolved_page - 1) * v_safe_size);

  SELECT COALESCE(jsonb_agg(comp_row), '[]'::jsonb) INTO v_top_companies
  FROM (
    SELECT jsonb_build_object(
      'companyId', c.id,
      'companyName', c.name,
      'companySlug', c.slug,
      'city', COALESCE(br.city, 'Coimbatore'),
      'area', COALESCE(br.area, ''),
      'callClicks', agg.call_clicks,
      'whatsappClicks', agg.wa_clicks,
      'totalClicks', agg.total_clicks,
      'lastClickedAt', agg.last_clicked_at
    ) AS comp_row
    FROM (
      SELECT
        ev.company_id,
        count(*) FILTER (WHERE ev.channel = 'call')::bigint AS call_clicks,
        count(*) FILTER (WHERE ev.channel = 'whatsapp')::bigint AS wa_clicks,
        count(*)::bigint AS total_clicks,
        max(ev.created_at) AS last_clicked_at
      FROM public.company_click_events ev
      GROUP BY ev.company_id
    ) agg
    JOIN public.companies c ON c.id = agg.company_id
    LEFT JOIN LATERAL (
      SELECT b.city, b.area
      FROM public.company_branches b
      WHERE b.company_id = c.id
      ORDER BY b.is_primary DESC, b.created_at ASC
      LIMIT 1
    ) br ON true
    ORDER BY agg.total_clicks DESC, agg.last_clicked_at DESC
    LIMIT v_safe_size
    OFFSET v_offset
  ) sub;

  SELECT COALESCE(jsonb_agg(ev_row), '[]'::jsonb) INTO v_recent_events
  FROM (
    SELECT jsonb_build_object(
      'id', ev.id,
      'companyId', ev.company_id,
      'companyName', COALESCE(c.name, 'Business'),
      'companySlug', COALESCE(c.slug, ''),
      'channel', ev.channel,
      'userName', COALESCE(NULLIF(p.full_name, ''), 'Signed-in User'),
      'createdAt', ev.created_at
    ) AS ev_row
    FROM public.company_click_events ev
    LEFT JOIN public.companies c ON c.id = ev.company_id
    LEFT JOIN public.profiles p ON p.id = ev.user_id
    ORDER BY ev.created_at DESC
    LIMIT 25
  ) rec;

  RETURN jsonb_build_object(
    'totalCallClicks', v_total_calls,
    'totalWhatsappClicks', v_total_wa,
    'totalClicks', v_total_all,
    'uniqueCompaniesClicked', v_unique_companies,
    'topCompanies', v_top_companies,
    'recentEvents', v_recent_events,
    'totalCompaniesCount', v_unique_companies,
    'page', v_resolved_page,
    'pageSize', v_safe_size,
    'totalPages', v_total_pages
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_admin_click_analytics(INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_click_analytics(INTEGER, INTEGER) TO authenticated;

NOTIFY pgrst, 'reload schema';
