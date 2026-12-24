-- ============================================================================
-- KovaiGrowth — 003: Sequential ID Hardening & Client Excel/CSV Sanitization
-- Idempotent migration (preserves 001_schema.sql, COMPLETE_SINGLE_FIX.sql, 002)
-- Run this once in Supabase Dashboard -> SQL Editor.
-- ============================================================================
-- Addresses two critical production needs:
--   1. Eliminates sequential integer ID exposure on staging_companies_csv
--      (adds random cryptographic row_uuid UUID; operational tables already use
--      128-bit gen_random_uuid() UUIDs + random-suffixed public slugs).
--   2. Sanitizes real client Excel/CSV data imports:
--      - Strips placeholder strings ('Not provided', 'N/A', 'NA', 'None', '-')
--      - Strips literal '\n' escape sequences & HTML '&amp;' entities
--      - Rejects corrupted/shifted rows (e.g. 'Unknown Business' with no city,
--        numeric '641001' websites, suspended/parked install URLs, numeric '10'
--        designations, invalid 4-digit pincodes, malformed emails)
--      - Fixes false duplicate skipping when two distinct businesses share a
--        company name with different phone numbers (e.g. Arihant Enterprises)
--      - Prevents inserting 1,000 fake 'Not provided' certification records
--      - Cleans up any previously imported placeholder strings safely
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ADD CRYPTOGRAPHIC UUID TO staging_companies_csv (NO 1..2000 EXPOSURE)
-- ----------------------------------------------------------------------------
ALTER TABLE public.staging_companies_csv
  ADD COLUMN IF NOT EXISTS row_uuid UUID NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX IF NOT EXISTS idx_staging_csv_row_uuid
  ON public.staging_companies_csv(row_uuid);

-- Re-assert strict lock on staging table from anonymous / regular users
REVOKE ALL ON public.staging_companies_csv FROM anon;

-- Return non-guessable row_uuid in admin staging preview instead of serial 1..N
CREATE OR REPLACE FUNCTION public.get_staging_csv_summary()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pending INTEGER := 0;
  v_imported INTEGER := 0;
  v_samples JSONB := '[]'::jsonb;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'Staff or Admin role required.';
  END IF;

  SELECT
    count(*) FILTER (WHERE imported = false)::integer,
    count(*) FILTER (WHERE imported = true)::integer
  INTO v_pending, v_imported
  FROM public.staging_companies_csv;

  SELECT COALESCE(jsonb_agg(item), '[]'::jsonb) INTO v_samples
  FROM (
    SELECT jsonb_build_object(
      'id', s.row_uuid,
      'name', COALESCE(s.name, ''),
      'category_name', COALESCE(s.category_name, ''),
      'city', COALESCE(s.city, ''),
      'district', COALESCE(s.district, ''),
      'phone', COALESCE(s.phone, '')
    ) AS item
    FROM public.staging_companies_csv s
    WHERE s.imported = false
    ORDER BY s.created_at ASC, s.id ASC
    LIMIT 5
  ) sub;

  RETURN jsonb_build_object(
    'pendingCount', v_pending,
    'importedCount', v_imported,
    'totalCount', v_pending + v_imported,
    'samples', v_samples
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. SANITIZATION FUNCTIONS FOR CLIENT EXCEL / CSV DATA
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_placeholder_text(val TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_clean TEXT;
BEGIN
  v_clean := lower(btrim(COALESCE(val, '')));
  IF v_clean = '' THEN
    RETURN true;
  END IF;
  RETURN v_clean IN (
    'not provided', 'n/a', 'na', 'none', 'nil', 'null', '-', '--', 'unknown', 'not available', 'not applicable'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.clean_import_text(val TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_text TEXT;
BEGIN
  IF val IS NULL THEN
    RETURN '';
  END IF;

  -- Decode basic HTML entities & replace literal '\n' / control newlines with spaces
  v_text := replace(val, '&amp;', '&');
  v_text := replace(v_text, '&quot;', '"');
  v_text := replace(v_text, '&#39;', '''');
  v_text := replace(v_text, E'\\r\\n', ' ');
  v_text := replace(v_text, E'\\n', ' ');
  v_text := replace(v_text, E'\\r', ' ');
  v_text := regexp_replace(v_text, '[\r\n\t]+', ' ', 'g');
  v_text := regexp_replace(v_text, '\s{2,}', ' ', 'g');
  v_text := btrim(v_text);

  IF public.is_placeholder_text(v_text) THEN
    RETURN '';
  END IF;

  RETURN v_text;
END;
$$;

CREATE OR REPLACE FUNCTION public.clean_import_email(val TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_clean TEXT := public.clean_import_text(val);
BEGIN
  IF v_clean = '' THEN
    RETURN '';
  END IF;
  IF v_clean ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN
    RETURN v_clean;
  END IF;
  RETURN '';
END;
$$;

CREATE OR REPLACE FUNCTION public.clean_import_website(val TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_clean TEXT := public.clean_import_text(val);
  v_lower TEXT;
BEGIN
  IF v_clean = '' THEN
    RETURN '';
  END IF;
  v_lower := lower(v_clean);

  -- Reject pure numbers (e.g. '641001') or missing domain dot
  IF v_clean ~ '^\d+$' OR position('.' IN v_clean) = 0 THEN
    RETURN '';
  END IF;

  -- Reject suspended / parked / broken installer URLs
  IF v_lower LIKE '%suspended.page%'
     OR v_lower LIKE '%suspendedpage.cgi%'
     OR v_lower LIKE '%wp-admin/install.php%'
     OR v_lower LIKE '%findingresult.com%'
     OR v_lower LIKE '%pilot.search.dell.com%' THEN
    RETURN '';
  END IF;

  IF v_lower !~ '^https?://' THEN
    v_clean := 'https://' || v_clean;
  END IF;

  RETURN v_clean;
END;
$$;

CREATE OR REPLACE FUNCTION public.clean_import_pincode(val TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_clean TEXT := public.clean_import_text(val);
BEGIN
  IF v_clean ~ '^\d{6}$' THEN
    RETURN v_clean;
  END IF;
  RETURN '';
END;
$$;

CREATE OR REPLACE FUNCTION public.clean_import_designation(val TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_clean TEXT := public.clean_import_text(val);
BEGIN
  IF v_clean = '' OR v_clean ~ '^\d+$' THEN
    RETURN '';
  END IF;
  RETURN v_clean;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. UPGRADED CHUNK-SAFE process_csv_import_batch() & admin_process_staging_csv()
-- Drop prior single-arg / two-arg signatures cleanly so zero overload ambiguity occurs
-- ----------------------------------------------------------------------------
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

  -- Extend timeout safely for full-batch SQL runs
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

    -- Clean & sanitize all incoming text columns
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

    -- Skip blank, 'Unknown Business', or location-less corrupted rows & mark handled
    IF v_name = '' OR lower(v_name) = 'unknown business' OR (v_city = '' AND v_district = '') THEN
      UPDATE public.staging_companies_csv SET imported = true WHERE id = v_row.id;
      CONTINUE;
    END IF;

    v_norm_phone := public.normalize_indian_phone(v_phone);

    -- Deduplicate by (name + phone) when phone exists, or (name + city) only when phone is blank.
    -- Prevents dropping distinct businesses that share a common name (e.g. Arihant Enterprises) with different phones.
    IF (
      NULLIF(v_norm_phone, '') IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.companies c
        WHERE lower(btrim(c.name)) = lower(v_name)
          AND c.phone_e164 = v_norm_phone
      )
    ) OR (
      NULLIF(v_norm_phone, '') IS NULL AND EXISTS (
        SELECT 1 FROM public.companies c
        JOIN public.company_branches br ON br.company_id = c.id
        WHERE lower(btrim(c.name)) = lower(v_name)
          AND lower(btrim(br.city)) = lower(v_city)
      )
    ) THEN
      UPDATE public.staging_companies_csv SET imported = true WHERE id = v_row.id;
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

    UPDATE public.staging_companies_csv SET imported = true WHERE id = v_row.id;
    v_count := v_count + 1;
  END LOOP;

  UPDATE public.import_batches SET total_rows = v_total, imported_rows = v_count WHERE id = v_batch_id;
  PERFORM public.log_admin_action('csv_batch_import', 'import_batch', v_batch_id::text, p_batch_name, jsonb_build_object('total_rows', v_total, 'imported_rows', v_count));
  RETURN v_count;
END;
$$;

DROP FUNCTION IF EXISTS public.admin_process_staging_csv(TEXT, BOOLEAN);
DROP FUNCTION IF EXISTS public.admin_process_staging_csv(TEXT, BOOLEAN, INTEGER);

CREATE OR REPLACE FUNCTION public.admin_process_staging_csv(
  p_batch_name TEXT DEFAULT 'Staging Table Import',
  p_auto_approve BOOLEAN DEFAULT false,
  p_max_rows INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER := 0;
  v_remaining INTEGER := 0;
  v_latest_batch_id UUID;
  v_actor public.profiles%ROWTYPE;
  v_actor_label TEXT;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'Staff or Admin role required to process staged CSV rows.';
  END IF;

  BEGIN
    PERFORM set_config('statement_timeout', '120000', true);
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  SELECT * INTO v_actor FROM public.profiles WHERE id = (SELECT auth.uid());
  v_actor_label := COALESCE(NULLIF(v_actor.full_name, ''), initcap(COALESCE(v_actor.role::text, 'Staff')))
    || ' (' || COALESCE(v_actor.role::text, 'staff') || ')';

  v_count := public.process_csv_import_batch(
    COALESCE(NULLIF(btrim(p_batch_name), ''), 'Staging Table Import'),
    p_max_rows
  );

  SELECT id INTO v_latest_batch_id
  FROM public.import_batches
  ORDER BY created_at DESC
  LIMIT 1;

  IF p_auto_approve = true AND v_latest_batch_id IS NOT NULL AND v_count > 0 THEN
    UPDATE public.companies
    SET status = 'approved',
        is_verified = true,
        verified_by = v_actor.id,
        verified_by_name = v_actor_label,
        verified_at = now(),
        updated_at = now()
    WHERE import_batch_id = v_latest_batch_id
      AND status = 'pending';

    PERFORM public.log_admin_action(
      'csv_batch_auto_approved',
      'import_batch',
      v_latest_batch_id::text,
      COALESCE(p_batch_name, 'Staging Table Import'),
      jsonb_build_object('approved_count', v_count),
      v_actor.id
    );
  END IF;

  SELECT count(*)::integer INTO v_remaining
  FROM public.staging_companies_csv
  WHERE imported = false;

  RETURN jsonb_build_object(
    'importedCount', v_count,
    'remainingCount', v_remaining,
    'autoApproved', COALESCE(p_auto_approve, false),
    'batchId', v_latest_batch_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_process_staging_csv(TEXT, BOOLEAN, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_process_staging_csv(TEXT, BOOLEAN, INTEGER) TO authenticated;

-- ----------------------------------------------------------------------------
-- 3B. EXACT APPROVED CATEGORY COUNTS PAST 1,000 ROWS (BYPASSES 1,000 ROW LIMIT)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_public_categories_with_counts()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(cat_obj ORDER BY cat_obj->>'parent_id' NULLS FIRST, (cat_obj->>'business_count')::integer DESC, cat_obj->>'name' ASC), '[]'::jsonb)
  FROM (
    SELECT jsonb_build_object(
      'id', cat.id,
      'name', cat.name,
      'slug', cat.slug,
      'parent_id', cat.parent_id,
      'icon_name', cat.icon_name,
      'description', cat.description,
      'business_count', (
        SELECT count(DISTINCT cc.company_id)::integer
        FROM public.company_categories cc
        JOIN public.companies c ON c.id = cc.company_id
        WHERE c.status = 'approved'
          AND cc.category_id = cat.id
      )
    ) AS cat_obj
    FROM public.categories cat
  ) sub;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_categories_with_counts() TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3C. ALIAS-AWARE BUSINESS TYPE MATCHING INSIDE search_companies_v2
-- Preserves all Dual Search & Shared Rotating Positions 1..5 logic from 002
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.match_business_type(p_actual TEXT, p_filter TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN NULLIF(btrim(COALESCE(p_filter, '')), '') IS NULL THEN true
    WHEN lower(btrim(COALESCE(p_actual, ''))) = lower(btrim(p_filter)) THEN true
    WHEN lower(btrim(p_filter)) = 'supplier / wholesaler'
      AND lower(btrim(COALESCE(p_actual, ''))) IN ('business / supplier', 'wholesaler / distributor') THEN true
    WHEN lower(btrim(p_filter)) = 'distributor / dealer'
      AND lower(btrim(COALESCE(p_actual, ''))) IN ('wholesaler / distributor', 'business / supplier') THEN true
    ELSE false
  END;
$$;

DROP FUNCTION IF EXISTS public.search_companies_v2(
  TEXT, TEXT, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, TEXT, NUMERIC, BOOLEAN, TEXT, TEXT, INTEGER, INTEGER, TEXT, TEXT
);

CREATE OR REPLACE FUNCTION public.search_companies_v2(
  p_query TEXT DEFAULT '',
  p_location TEXT DEFAULT '',
  p_category_id UUID DEFAULT NULL,
  p_subcategory_id UUID DEFAULT NULL,
  p_city TEXT DEFAULT '',
  p_district TEXT DEFAULT '',
  p_area TEXT DEFAULT '',
  p_pincode TEXT DEFAULT '',
  p_business_type TEXT DEFAULT NULL,
  p_verified_only BOOLEAN DEFAULT false,
  p_trusted_only BOOLEAN DEFAULT false,
  p_product_query TEXT DEFAULT '',
  p_min_rating NUMERIC DEFAULT 0,
  p_open_now_only BOOLEAN DEFAULT false,
  p_sort_by TEXT DEFAULT 'relevance',
  p_shuffle_seed TEXT DEFAULT '101',
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 6,
  p_keyword TEXT DEFAULT '',
  p_search_mode TEXT DEFAULT 'firm'
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  slug TEXT,
  short_profile TEXT,
  business_type TEXT,
  logo_url TEXT,
  cover_url TEXT,
  masked_phone TEXT,
  is_verified BOOLEAN,
  is_trusted BOOLEAN,
  is_featured BOOLEAN,
  rating NUMERIC,
  review_count INTEGER,
  profile_views INTEGER,
  area TEXT,
  city TEXT,
  district TEXT,
  pincode TEXT,
  primary_category_id UUID,
  primary_category_name TEXT,
  matched_kw_tier TEXT,
  placed_position INTEGER,
  total_count BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_q TEXT := lower(btrim(COALESCE(p_query, '')));
  v_kw TEXT := lower(btrim(COALESCE(p_keyword, '')));
  v_mode TEXT := CASE WHEN lower(btrim(COALESCE(p_search_mode, 'firm'))) = 'keyword' THEN 'keyword' ELSE 'firm' END;
  v_active_kw TEXT := CASE
    WHEN lower(btrim(COALESCE(p_search_mode, 'firm'))) = 'keyword'
      THEN lower(btrim(COALESCE(NULLIF(p_keyword, ''), p_query, '')))
    ELSE lower(btrim(COALESCE(NULLIF(p_keyword, ''), '')))
  END;
  v_slot_lookup_term TEXT := COALESCE(
    NULLIF(v_active_kw, ''),
    NULLIF(v_q, '')
  );
  v_loc TEXT := lower(btrim(COALESCE(p_location, '')));
  v_city TEXT := lower(btrim(COALESCE(p_city, '')));
  v_district TEXT := lower(btrim(COALESCE(p_district, '')));
  v_area TEXT := lower(btrim(COALESCE(p_area, '')));
  v_pin TEXT := btrim(COALESCE(p_pincode, ''));
  v_prod TEXT := lower(btrim(COALESCE(p_product_query, '')));
  v_offset INTEGER := GREATEST(0, (GREATEST(1, p_page) - 1) * GREATEST(1, p_page_size));
  v_ist_now TIMESTAMP := (now() AT TIME ZONE 'Asia/Kolkata');
  v_ist_today DATE := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_ist_day TEXT := btrim(to_char(v_ist_now, 'FMDay'));
  v_ist_hhmm TEXT := to_char(v_ist_now, 'HH24:MI');
BEGIN
  RETURN QUERY
  WITH base AS (
    SELECT
      c.id,
      c.name,
      c.slug,
      c.short_profile,
      c.business_type,
      c.logo_url,
      c.cover_url,
      public.mask_phone_last5(c.phone) AS masked_phone,
      c.is_verified,
      c.is_trusted,
      c.is_featured,
      c.rating,
      c.review_count,
      c.profile_views,
      c.created_at,
      (c.payment_plan <> 'free' AND (c.paid_until IS NULL OR c.paid_until >= v_ist_today)) AS is_active_paid,
      CASE c.payment_plan WHEN 'platinum' THEN 3 WHEN 'gold' THEN 2 WHEN 'silver' THEN 1 ELSE 0 END AS plan_weight,
      COALESCE(b.area, '') AS area,
      COALESCE(b.city, '') AS city,
      COALESCE(b.district, '') AS district,
      COALESCE(b.pincode, '') AS pincode,
      cat.category_id AS primary_category_id,
      COALESCE(cat.category_name, c.business_type) AS primary_category_name,
      kpm.position_slot::INTEGER AS placed_position,
      COALESCE(kpm.is_exact_match, false) AS is_exact_kp_match,
      CASE
        WHEN COALESCE(v_slot_lookup_term, '') = '' THEN NULL
        WHEN kpm.position_slot IS NOT NULL THEN kpm.kp_tier
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_primary) kw WHERE lower(kw) LIKE '%' || v_slot_lookup_term || '%') THEN 'primary'
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_secondary) kw WHERE lower(kw) LIKE '%' || v_slot_lookup_term || '%') THEN 'secondary'
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_third) kw WHERE lower(kw) LIKE '%' || v_slot_lookup_term || '%') THEN 'third'
        ELSE NULL
      END AS matched_kw_tier,
      CASE
        WHEN COALESCE(v_slot_lookup_term, '') = '' THEN 0
        WHEN kpm.position_slot IS NOT NULL THEN (10 - kpm.position_slot)
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_primary) kw WHERE lower(kw) LIKE '%' || v_slot_lookup_term || '%') THEN 3
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_secondary) kw WHERE lower(kw) LIKE '%' || v_slot_lookup_term || '%') THEN 2
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_third) kw WHERE lower(kw) LIKE '%' || v_slot_lookup_term || '%') THEN 1
        ELSE 0
      END AS kw_weight
    FROM public.companies c
    LEFT JOIN LATERAL (
      SELECT br.area, br.city, br.district, br.pincode
      FROM public.company_branches br
      WHERE br.company_id = c.id
      ORDER BY br.is_primary DESC, br.created_at ASC
      LIMIT 1
    ) b ON true
    LEFT JOIN LATERAL (
      SELECT cc.category_id, cat_tbl.name AS category_name
      FROM public.company_categories cc
      JOIN public.categories cat_tbl ON cat_tbl.id = cc.category_id
      WHERE cc.company_id = c.id
      ORDER BY (cat_tbl.parent_id IS NULL) DESC
      LIMIT 1
    ) cat ON true
    LEFT JOIN LATERAL (
      SELECT
        kp.position_slot,
        kp.tier AS kp_tier,
        (kp.keyword_normalized = v_slot_lookup_term) AS is_exact_match
      FROM public.keyword_placements kp
      WHERE v_slot_lookup_term IS NOT NULL
        AND kp.company_id = c.id
        AND kp.is_active = true
        AND v_ist_today >= kp.start_date
        AND v_ist_today <= kp.expiry_date
        AND (
          kp.keyword_normalized = v_slot_lookup_term
          OR kp.keyword_normalized LIKE '%' || v_slot_lookup_term || '%'
          OR v_slot_lookup_term LIKE '%' || kp.keyword_normalized || '%'
        )
      ORDER BY
        (kp.keyword_normalized = v_slot_lookup_term) DESC,
        kp.position_slot ASC,
        kp.created_at ASC
      LIMIT 1
    ) kpm ON true
    WHERE c.status = 'approved'
      AND (NOT p_verified_only OR c.is_verified = true)
      AND (NOT p_trusted_only OR c.is_trusted = true OR (c.is_verified = true AND c.is_featured = true))
      AND public.match_business_type(c.business_type, p_business_type)
      AND (p_min_rating <= 0 OR COALESCE(c.rating, 0) >= p_min_rating)
      AND (p_category_id IS NULL OR EXISTS (SELECT 1 FROM public.company_categories cc JOIN public.categories ct ON ct.id = cc.category_id WHERE cc.company_id = c.id AND (ct.id = p_category_id OR ct.parent_id = p_category_id)))
      AND (p_subcategory_id IS NULL OR EXISTS (SELECT 1 FROM public.company_categories cc WHERE cc.company_id = c.id AND cc.category_id = p_subcategory_id))
      AND (v_loc = '' OR EXISTS (SELECT 1 FROM public.company_branches br WHERE br.company_id = c.id AND (lower(br.area) LIKE '%' || v_loc || '%' OR lower(br.city) LIKE '%' || v_loc || '%' OR lower(br.district) LIKE '%' || v_loc || '%' OR br.pincode LIKE '%' || v_loc || '%')))
      AND (v_city = '' OR EXISTS (SELECT 1 FROM public.company_branches br WHERE br.company_id = c.id AND lower(br.city) = v_city))
      AND (v_district = '' OR EXISTS (SELECT 1 FROM public.company_branches br WHERE br.company_id = c.id AND lower(br.district) = v_district))
      AND (v_area = '' OR EXISTS (SELECT 1 FROM public.company_branches br WHERE br.company_id = c.id AND (lower(br.area) LIKE '%' || v_area || '%' OR lower(br.city) LIKE '%' || v_area || '%')))
      AND (v_pin = '' OR EXISTS (SELECT 1 FROM public.company_branches br WHERE br.company_id = c.id AND br.pincode LIKE '%' || v_pin || '%'))
      AND (v_prod = '' OR EXISTS (SELECT 1 FROM public.products pr WHERE pr.company_id = c.id AND (lower(pr.name) LIKE '%' || v_prod || '%' OR lower(pr.description) LIKE '%' || v_prod || '%')))
      AND (NOT p_open_now_only OR EXISTS (SELECT 1 FROM jsonb_array_elements(c.timings) t WHERE lower(t->>'day') = lower(v_ist_day) AND COALESCE((t->>'isClosed')::boolean, false) = false AND v_ist_hhmm >= COALESCE(t->>'openTime', '00:00') AND v_ist_hhmm <= COALESCE(t->>'closeTime', '23:59')))
      AND (
        v_active_kw = ''
        OR kpm.position_slot IS NOT NULL
        OR EXISTS (
          SELECT 1
          FROM unnest(c.keywords_primary || c.keywords_secondary || c.keywords_third) kw
          WHERE lower(kw) LIKE '%' || v_active_kw || '%'
        )
      )
      AND (
        v_mode = 'keyword'
        OR v_q = ''
        OR lower(c.name) LIKE '%' || v_q || '%'
        OR lower(c.short_profile) LIKE '%' || v_q || '%'
        OR lower(c.description) LIKE '%' || v_q || '%'
        OR kpm.position_slot IS NOT NULL
        OR EXISTS (SELECT 1 FROM unnest(c.keywords_primary || c.keywords_secondary || c.keywords_third) kw WHERE lower(kw) LIKE '%' || v_q || '%')
        OR EXISTS (SELECT 1 FROM public.products pr WHERE pr.company_id = c.id AND (lower(pr.name) LIKE '%' || v_q || '%' OR lower(pr.description) LIKE '%' || v_q || '%'))
        OR EXISTS (SELECT 1 FROM public.company_categories cc JOIN public.categories ct ON ct.id = cc.category_id WHERE cc.company_id = c.id AND lower(ct.name) LIKE '%' || v_q || '%')
        OR EXISTS (SELECT 1 FROM public.company_branches br WHERE br.company_id = c.id AND (lower(br.area) LIKE '%' || v_q || '%' OR lower(br.city) LIKE '%' || v_q || '%'))
      )
  ),
  ranked AS (
    SELECT
      base.*,
      count(*) OVER() AS total_count,
      (('x' || substr(md5(p_shuffle_seed || ':slot:' || base.id::text), 1, 8))::bit(32)::bigint / 4294967295.0) AS slot_rotation_score,
      (
        base.plan_weight * 14.0
        + base.kw_weight * 18.0
        + (('x' || substr(md5(p_shuffle_seed || ':' || base.id::text), 1, 8))::bit(32)::bigint / 4294967295.0) * 38.0
      ) AS paid_shuffle_score
    FROM base
  )
  SELECT
    r.id, r.name, r.slug, r.short_profile, r.business_type, r.logo_url, r.cover_url,
    r.masked_phone, r.is_verified, r.is_trusted, r.is_featured,
    r.rating, r.review_count, r.profile_views,
    r.area, r.city, r.district, r.pincode,
    r.primary_category_id, r.primary_category_name, r.matched_kw_tier, r.placed_position, r.total_count
  FROM ranked r
  ORDER BY
    CASE WHEN p_sort_by = 'relevance' THEN (r.placed_position IS NOT NULL) END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' AND r.placed_position IS NOT NULL THEN r.is_exact_kp_match END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' AND r.placed_position IS NOT NULL THEN r.placed_position END ASC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' AND r.placed_position IS NOT NULL THEN r.slot_rotation_score END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'recent' THEN extract(epoch FROM r.created_at) END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'rating_desc' THEN COALESCE(r.rating, 0) END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'name_asc' THEN r.name END ASC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' THEN r.is_active_paid END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' AND r.is_active_paid THEN r.paid_shuffle_score END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' AND NOT r.is_active_paid THEN (r.kw_weight * 20 + CASE WHEN r.is_featured THEN 10 ELSE 0 END + CASE WHEN r.is_verified THEN 5 ELSE 0 END + COALESCE(r.rating, 0)) END DESC NULLS LAST,
    r.created_at DESC
  LIMIT GREATEST(1, p_page_size)
  OFFSET v_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.search_companies_v2(
  TEXT, TEXT, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, TEXT, NUMERIC, BOOLEAN, TEXT, TEXT, INTEGER, INTEGER, TEXT, TEXT
) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. CLEAN UP ANY ALREADY-IMPORTED PLACEHOLDER STRINGS (SAFE IDEMPOTENT REPAIR)
-- ----------------------------------------------------------------------------
DELETE FROM public.company_certifications
WHERE public.is_placeholder_text(name);

UPDATE public.companies
SET
  employee_count = CASE WHEN public.is_placeholder_text(employee_count) THEN '' ELSE employee_count END,
  whatsapp = CASE WHEN public.is_placeholder_text(whatsapp) THEN '' ELSE whatsapp END,
  email = public.clean_import_email(email),
  website = public.clean_import_website(website)
WHERE public.is_placeholder_text(employee_count)
   OR public.is_placeholder_text(whatsapp)
   OR public.is_placeholder_text(email)
   OR public.is_placeholder_text(website)
   OR email = 'Raja'
   OR website = '641001';

UPDATE public.company_branches
SET
  address_line = public.clean_import_text(address_line),
  area = public.clean_import_text(area),
  city = public.clean_import_text(city),
  district = public.clean_import_text(district),
  pincode = public.clean_import_pincode(pincode)
WHERE public.is_placeholder_text(address_line)
   OR public.is_placeholder_text(area)
   OR area LIKE '%\n%'
   OR address_line LIKE '%\n%'
   OR public.is_placeholder_text(pincode);

UPDATE public.company_contacts
SET
  designation = public.clean_import_designation(designation),
  email = public.clean_import_email(email)
WHERE public.is_placeholder_text(designation)
   OR designation ~ '^\d+$'
   OR public.is_placeholder_text(email);

REVOKE ALL ON FUNCTION public.process_csv_import_batch(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.clean_import_text(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_business_type(TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
