-- ============================================================================
-- KovaiGrowth — Dual Search (Firm vs Keyword) & Positions 1..5 Migration
-- Idempotent migration (preserves 001_schema.sql and COMPLETE_SINGLE_FIX.sql)
-- ============================================================================
-- Run this once in Supabase SQL Editor after COMPLETE_SINGLE_FIX.sql.
-- Design decisions implemented:
--   1. Shared Rotating Positions (1..5): multiple businesses may share the same
--      position_slot (e.g. two businesses on Position #1 for the same keyword).
--      Position #1 always renders above #2..#5 and regular listings, and holders
--      within the same position_slot rotate fairly per search via p_shuffle_seed.
--   2. Dual Search Modes:
--      - 'firm': searches company/firm names, short_profile, description,
--        products, categories, and tags (anything).
--      - 'keyword': searches active keyword_placements (Positions 1..5 first)
--        plus companies.keywords_primary / keywords_secondary / keywords_third.
-- ============================================================================

-- 1. ENHANCE EXISTING public.keyword_placements TABLE FOR SLOTS 1..5 + TIER
ALTER TABLE public.keyword_placements
  ADD COLUMN IF NOT EXISTS position_slot SMALLINT,
  ADD COLUMN IF NOT EXISTS tier TEXT NOT NULL DEFAULT 'priority';

-- Backfill position_slot from existing priority (clamped cleanly to 1..5)
UPDATE public.keyword_placements
SET position_slot = LEAST(5, GREATEST(1, COALESCE(priority, 1)))
WHERE position_slot IS NULL OR position_slot < 1 OR position_slot > 5;

-- Also clamp existing priority values to 1..5 so legacy readers stay consistent
UPDATE public.keyword_placements
SET priority = position_slot
WHERE priority IS DISTINCT FROM position_slot;

ALTER TABLE public.keyword_placements
  ALTER COLUMN position_slot SET DEFAULT 1,
  ALTER COLUMN position_slot SET NOT NULL;

ALTER TABLE public.keyword_placements
  DROP CONSTRAINT IF EXISTS keyword_placements_position_slot_check;
ALTER TABLE public.keyword_placements
  ADD CONSTRAINT keyword_placements_position_slot_check
  CHECK (position_slot BETWEEN 1 AND 5);

ALTER TABLE public.keyword_placements
  DROP CONSTRAINT IF EXISTS keyword_placements_tier_check;
ALTER TABLE public.keyword_placements
  ADD CONSTRAINT keyword_placements_tier_check
  CHECK (tier IN ('primary', 'priority', 'free'));

ALTER TABLE public.keyword_placements
  DROP CONSTRAINT IF EXISTS keyword_placements_priority_check;
ALTER TABLE public.keyword_placements
  ADD CONSTRAINT keyword_placements_priority_check
  CHECK (priority BETWEEN 1 AND 5);

-- Normalized lowercase/trimmed keyword column for fast exact & prefix lookups
ALTER TABLE public.keyword_placements
  ADD COLUMN IF NOT EXISTS keyword_normalized TEXT
  GENERATED ALWAYS AS (lower(btrim(keyword))) STORED;

-- Keep priority <-> position_slot automatically synced on INSERT / UPDATE
CREATE OR REPLACE FUNCTION public.sync_keyword_placement_slot()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_slot INTEGER;
BEGIN
  v_slot := LEAST(5, GREATEST(1, COALESCE(NEW.position_slot, NEW.priority, 1)));
  NEW.position_slot := v_slot;
  NEW.priority := v_slot;
  NEW.keyword := btrim(COALESCE(NEW.keyword, ''));
  IF COALESCE(NEW.tier, '') NOT IN ('primary', 'priority', 'free') THEN
    NEW.tier := CASE WHEN v_slot = 1 THEN 'primary' ELSE 'priority' END;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_keyword_placement_slot ON public.keyword_placements;
CREATE TRIGGER trg_sync_keyword_placement_slot
  BEFORE INSERT OR UPDATE ON public.keyword_placements
  FOR EACH ROW EXECUTE FUNCTION public.sync_keyword_placement_slot();

-- NOTE: Non-unique index intentionally allows Shared Rotating slots (e.g. multiple #1 holders)
CREATE INDEX IF NOT EXISTS idx_keyword_placements_norm_slot
  ON public.keyword_placements (keyword_normalized, position_slot, start_date, expiry_date)
  WHERE is_active = true;

-- Allow owners to read their own keyword placements (without exposing competitors)
DROP POLICY IF EXISTS "keyword_placements_owner_select" ON public.keyword_placements;
CREATE POLICY "keyword_placements_owner_select" ON public.keyword_placements
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = company_id AND c.owner_id = (SELECT auth.uid())
    )
  );

-- 2. UPDATE SUGGESTIONS RPC TO SUPPORT MODE = 'firm' vs 'keyword'
DROP FUNCTION IF EXISTS public.get_search_suggestions(TEXT);
DROP FUNCTION IF EXISTS public.get_search_suggestions(TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.get_search_suggestions(
  p_term TEXT DEFAULT '',
  p_mode TEXT DEFAULT 'firm'
)
RETURNS TEXT[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_term TEXT := lower(btrim(COALESCE(p_term, '')));
  v_mode TEXT := CASE WHEN lower(btrim(COALESCE(p_mode, 'firm'))) = 'keyword' THEN 'keyword' ELSE 'firm' END;
  v_today DATE := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_results TEXT[];
BEGIN
  IF v_term = '' THEN
    RETURN '{}';
  END IF;

  IF v_mode = 'keyword' THEN
    SELECT COALESCE(array_agg(s), '{}') INTO v_results
    FROM (
      SELECT s
      FROM (
        (
          SELECT kp.keyword AS s, 1 AS src_rank
          FROM public.keyword_placements kp
          JOIN public.companies c ON c.id = kp.company_id
          WHERE c.status = 'approved'
            AND kp.is_active = true
            AND v_today >= kp.start_date
            AND v_today <= kp.expiry_date
            AND kp.keyword_normalized LIKE '%' || v_term || '%'
          ORDER BY kp.position_slot ASC, kp.keyword ASC
          LIMIT 5
        )
        UNION ALL
        (
          SELECT kw AS s, 2 AS src_rank
          FROM public.companies c,
               unnest(c.keywords_primary || c.keywords_secondary || c.keywords_third) AS kw
          WHERE c.status = 'approved'
            AND lower(kw) LIKE '%' || v_term || '%'
          LIMIT 10
        )
      ) raw_hits
      GROUP BY s
      ORDER BY MIN(src_rank) ASC, s ASC
      LIMIT 7
    ) deduped;
    RETURN v_results;
  END IF;

  -- Default 'firm' mode: company names, categories, and products/services
  SELECT COALESCE(array_agg(s), '{}') INTO v_results
  FROM (
    SELECT s
    FROM (
      (SELECT c.name AS s, 1 AS src_rank FROM public.companies c WHERE c.status = 'approved' AND lower(c.name) LIKE '%' || v_term || '%' LIMIT 5)
      UNION ALL
      (SELECT cat.name AS s, 2 AS src_rank FROM public.categories cat WHERE lower(cat.name) LIKE '%' || v_term || '%' LIMIT 4)
      UNION ALL
      (SELECT pr.name AS s, 3 AS src_rank FROM public.products pr JOIN public.companies c ON c.id = pr.company_id WHERE c.status = 'approved' AND lower(pr.name) LIKE '%' || v_term || '%' LIMIT 4)
    ) suggestions
    GROUP BY s
    ORDER BY MIN(src_rank) ASC, s ASC
    LIMIT 7
  ) deduped;

  RETURN v_results;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_search_suggestions(TEXT, TEXT) TO anon, authenticated;

-- 3. UPDATE search_companies_v2 WITH DUAL SEARCH + SHARED ROTATING POSITIONS 1..5
DROP FUNCTION IF EXISTS public.search_companies_v2(
  TEXT, TEXT, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, TEXT, NUMERIC, BOOLEAN, TEXT, TEXT, INTEGER, INTEGER
);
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
      AND (p_business_type IS NULL OR p_business_type = '' OR c.business_type = p_business_type)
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
      -- Dual-mode matching: Keyword mode vs Firm/Anything mode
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
    -- Positioned keyword slots 1..5 ALWAYS float to top on relevance searches
    CASE WHEN p_sort_by = 'relevance' THEN (r.placed_position IS NOT NULL) END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' AND r.placed_position IS NOT NULL THEN r.is_exact_kp_match END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' AND r.placed_position IS NOT NULL THEN r.placed_position END ASC NULLS LAST,
    -- Shared rotating tie-breaker within the same Position (e.g. two companies holding Position #1)
    CASE WHEN p_sort_by = 'relevance' AND r.placed_position IS NOT NULL THEN r.slot_rotation_score END DESC NULLS LAST,
    -- Explicit sort options
    CASE WHEN p_sort_by = 'recent' THEN extract(epoch FROM r.created_at) END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'rating_desc' THEN COALESCE(r.rating, 0) END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'name_asc' THEN r.name END ASC NULLS LAST,
    -- General paid/free relevance below Positions 1..5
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
