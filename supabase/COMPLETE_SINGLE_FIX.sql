-- ============================================================================
-- KOVAIGROWTH — COMPLETE SINGLE-QUERY DATABASE SETUP & FIX (IDEMPOTENT)
-- Run this ENTIRE script ONCE inside Supabase Dashboard -> SQL Editor.
-- Safe to run multiple times on top of your existing 13 tables.
--
-- Fixes & installs:
--   1. NO pre-seeded categories: infinite categories & subcategories are created
--      dynamically from staging_companies_csv imports and frontend forms via
--      ensure_category_hierarchy().
--   2. Fixes guard_profile_role_changes() so YOU (developer in SQL Editor /
--      Table Editor) can change any user's role freely, while website users
--      still cannot promote themselves.
--   3. Backfills profiles for any existing auth.users + wires Google OAuth sync
--      trigger (handle_new_user) with role = 'customer' default.
--   4. Adds missing columns on companies (corrections_requested, correction_notes),
--      sets default status = 'pending', and allows staff/admin/SQL Editor to
--      approve, reject, bulk approve, verify, and set payment_plan / paid_until.
--   5. Creates missing tables: company_click_events, admin_audit_logs,
--      company_claim_requests + strict RLS & indexes.
--   6. Fixes anon/authenticated GRANTs + installs all search/public/admin RPCs.
--   7. Configures Storage bucket ('business-media') and reloads PostgREST cache.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. DYNAMIC CATEGORIES POLICY NOTE & CORE UTILITIES
-- Categories & subcategories grow dynamically from CSV bulk import
-- (staging_companies_csv.category_name) and Add Business / Admin data entry.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.mask_phone_last5(raw_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  digits TEXT;
BEGIN
  IF raw_phone IS NULL OR btrim(raw_phone) = '' THEN
    RETURN '';
  END IF;

  digits := regexp_replace(raw_phone, '[^0-9]', '', 'g');
  IF length(digits) <= 5 THEN
    RETURN 'XXXXX';
  END IF;

  IF length(digits) >= 10 THEN
    RETURN '+91 ' || substring(right(digits, 10) FROM 1 FOR 5) || ' XXXXX';
  END IF;

  RETURN left(digits, length(digits) - 5) || 'XXXXX';
END;
$$;

CREATE OR REPLACE FUNCTION public.slugify_text(val TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(
    NULLIF(
      regexp_replace(
        regexp_replace(lower(COALESCE(val, '')), '[^a-z0-9]+', '-', 'g'),
        '(^-|-$)', '', 'g'
      ),
      ''
    ),
    'company'
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. ROLE & SECURITY HELPERS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_service_context()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    current_user IN ('postgres', 'supabase_admin')
    OR COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '') = 'service_role'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role = 'admin'
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND role IN ('staff', 'admin')
      AND is_active = true
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. FIX PROFILES TRIGGERS (DEVELOPER DB EDITS ALLOWED + GOOGLE OAUTH SYNC)
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_guard_profile_role_changes ON public.profiles;
DROP TRIGGER IF EXISTS trg_guard_profile_self_update ON public.profiles;
DROP TRIGGER IF EXISTS trg_profiles_guard_self_update ON public.profiles;

CREATE OR REPLACE FUNCTION public.guard_profile_role_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    IF NOT (
      public.is_admin()
      OR public.is_service_context()
      OR ((SELECT auth.uid()) IS NULL AND current_user NOT IN ('anon', 'authenticated'))
    ) THEN
      NEW.role := OLD.role;
      NEW.is_active := OLD.is_active;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_profile_role_changes
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role_changes();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT := COALESCE(
    NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'full_name', '')), ''),
    NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'name', '')), ''),
    ''
  );
  v_email TEXT := COALESCE(NEW.email, '');
  v_raw_phone TEXT := COALESCE(
    NULLIF(btrim(COALESCE(NEW.phone, '')), ''),
    NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'mobile', '')), ''),
    ''
  );
  v_norm_phone TEXT := COALESCE(public.normalize_indian_phone(v_raw_phone), v_raw_phone);
BEGIN
  INSERT INTO public.profiles (id, full_name, email, mobile, role, city, is_active)
  VALUES (
    NEW.id,
    v_name,
    v_email,
    v_norm_phone,
    'customer'::public.user_role_enum,
    COALESCE(NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'city', '')), ''), 'Coimbatore'),
    true
  )
  ON CONFLICT (id) DO UPDATE
    SET full_name = CASE
          WHEN NULLIF(btrim(public.profiles.full_name), '') IS NULL AND NULLIF(v_name, '') IS NOT NULL
            THEN v_name
          ELSE public.profiles.full_name
        END,
        email = CASE
          WHEN NULLIF(btrim(public.profiles.email), '') IS NULL AND NULLIF(v_email, '') IS NOT NULL
            THEN v_email
          ELSE public.profiles.email
        END,
        mobile = CASE
          WHEN NULLIF(btrim(public.profiles.mobile), '') IS NULL AND NULLIF(v_norm_phone, '') IS NOT NULL
            THEN v_norm_phone
          ELSE public.profiles.mobile
        END;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
  CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
EXCEPTION
  WHEN insufficient_privilege OR OTHERS THEN
    RAISE NOTICE 'Could not attach on_auth_user_created trigger (%).', SQLERRM;
END $$;

-- Backfill profiles for any auth.users signed in before this fix
INSERT INTO public.profiles (id, full_name, email, mobile, role, city, is_active)
SELECT
  u.id,
  COALESCE(
    NULLIF(btrim(COALESCE(u.raw_user_meta_data->>'full_name', '')), ''),
    NULLIF(btrim(COALESCE(u.raw_user_meta_data->>'name', '')), ''),
    ''
  ),
  COALESCE(u.email, ''),
  COALESCE(u.phone, ''),
  'customer'::public.user_role_enum,
  'Coimbatore',
  true
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 4. FIX COMPANIES TABLE DEFAULTS, COLUMNS & MODERATION TRIGGER
-- ----------------------------------------------------------------------------
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS corrections_requested BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS correction_notes TEXT NOT NULL DEFAULT '';

ALTER TABLE public.companies
  ALTER COLUMN status SET DEFAULT 'pending';

CREATE OR REPLACE FUNCTION public.guard_company_moderation_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT (
    public.is_staff_or_admin()
    OR public.is_service_context()
    OR ((SELECT auth.uid()) IS NULL AND current_user NOT IN ('anon', 'authenticated'))
  ) THEN
    IF TG_OP = 'INSERT' THEN
      NEW.owner_id := (SELECT auth.uid());
      NEW.import_batch_id := NULL;
      NEW.is_claimed := true;
      NEW.claimed_at := COALESCE(NEW.claimed_at, now());
      NEW.status := 'pending'::public.listing_status_enum;
      NEW.rejection_reason := '';
      NEW.corrections_requested := false;
      NEW.correction_notes := '';
      NEW.is_verified := false;
      NEW.verified_by := NULL;
      NEW.verified_by_name := '';
      NEW.verified_at := NULL;
      NEW.is_trusted := false;
      NEW.is_featured := false;
      NEW.ai_trust_score := 0;
      NEW.payment_plan := 'free'::public.payment_plan_enum;
      NEW.paid_until := NULL;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.owner_id := OLD.owner_id;
      NEW.import_batch_id := OLD.import_batch_id;
      NEW.is_claimed := OLD.is_claimed;
      NEW.claimed_at := OLD.claimed_at;
      NEW.status := OLD.status;
      NEW.rejection_reason := OLD.rejection_reason;
      NEW.corrections_requested := OLD.corrections_requested;
      NEW.correction_notes := OLD.correction_notes;
      NEW.is_verified := OLD.is_verified;
      NEW.verified_by := OLD.verified_by;
      NEW.verified_by_name := OLD.verified_by_name;
      NEW.verified_at := OLD.verified_at;
      NEW.is_trusted := OLD.is_trusted;
      NEW.is_featured := OLD.is_featured;
      NEW.ai_trust_score := OLD.ai_trust_score;
      NEW.payment_plan := OLD.payment_plan;
      NEW.paid_until := OLD.paid_until;
    END IF;
  ELSIF NEW.is_verified = true AND (TG_OP = 'INSERT' OR COALESCE(OLD.is_verified, false) = false) THEN
    NEW.verified_at := COALESCE(NEW.verified_at, now());
    NEW.verified_by := COALESCE(NEW.verified_by, (SELECT auth.uid()));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_company_moderation ON public.companies;
DROP TRIGGER IF EXISTS trg_companies_guard_moderation ON public.companies;
CREATE TRIGGER trg_guard_company_moderation
  BEFORE INSERT OR UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.guard_company_moderation_fields();

-- ----------------------------------------------------------------------------
-- 5. MISSING LAUNCH TABLES (CLICK TRACKING, AUDIT LOGS, CLAIM REQUESTS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.company_click_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('call', 'whatsapp')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_company_click_events_company
  ON public.company_click_events(company_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  admin_name TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL DEFAULT '',
  target_name TEXT NOT NULL DEFAULT '',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON public.admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_target ON public.admin_audit_logs(target_type, target_id);

CREATE TABLE IF NOT EXISTS public.company_claim_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  requester_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requester_name TEXT NOT NULL DEFAULT '',
  requester_phone TEXT NOT NULL DEFAULT '',
  requester_designation TEXT NOT NULL DEFAULT '',
  verification_method TEXT NOT NULL DEFAULT 'admin_review'
    CHECK (verification_method IN ('phone_otp_match', 'admin_review')),
  is_disputed BOOLEAN NOT NULL DEFAULT false,
  evidence_notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  admin_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_claim_requests_company ON public.company_claim_requests(company_id);
CREATE INDEX IF NOT EXISTS idx_claim_requests_requester ON public.company_claim_requests(requester_id);
CREATE INDEX IF NOT EXISTS idx_claim_requests_status ON public.company_claim_requests(status, created_at DESC);

DROP TRIGGER IF EXISTS trg_claim_requests_updated ON public.company_claim_requests;
CREATE TRIGGER trg_claim_requests_updated
  BEFORE UPDATE ON public.company_claim_requests
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY POLICIES & EXPLICIT GRANTS
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staging_companies_csv ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.keyword_placements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_click_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_claim_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_select" ON public.profiles;
CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT USING ((SELECT auth.uid()) = id OR public.is_staff_or_admin());

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING ((SELECT auth.uid()) = id OR public.is_admin())
  WITH CHECK ((SELECT auth.uid()) = id OR public.is_admin());

DROP POLICY IF EXISTS "categories_public_read" ON public.categories;
CREATE POLICY "categories_public_read" ON public.categories FOR SELECT USING (true);
DROP POLICY IF EXISTS "categories_admin_write" ON public.categories;
CREATE POLICY "categories_admin_write" ON public.categories FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "companies_read" ON public.companies;
CREATE POLICY "companies_read" ON public.companies
  FOR SELECT USING (
    owner_id = (SELECT auth.uid())
    OR public.is_staff_or_admin()
  );

DROP POLICY IF EXISTS "companies_insert" ON public.companies;
CREATE POLICY "companies_insert" ON public.companies
  FOR INSERT WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND (owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
  );

DROP POLICY IF EXISTS "companies_update" ON public.companies;
CREATE POLICY "companies_update" ON public.companies
  FOR UPDATE USING (
    owner_id = (SELECT auth.uid())
    OR public.is_staff_or_admin()
  );

DROP POLICY IF EXISTS "companies_delete" ON public.companies;
CREATE POLICY "companies_delete" ON public.companies
  FOR DELETE USING (public.is_admin());

DROP POLICY IF EXISTS "branches_select" ON public.company_branches;
CREATE POLICY "branches_select" ON public.company_branches
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = company_id
        AND (c.status = 'approved' OR c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
    )
  );
DROP POLICY IF EXISTS "branches_write" ON public.company_branches;
CREATE POLICY "branches_write" ON public.company_branches FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.companies c WHERE c.id = company_id
      AND (c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
  ));

DROP POLICY IF EXISTS "contacts_select" ON public.company_contacts;
CREATE POLICY "contacts_select" ON public.company_contacts
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = company_id
        AND (c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
    )
  );
DROP POLICY IF EXISTS "contacts_write" ON public.company_contacts;
CREATE POLICY "contacts_write" ON public.company_contacts FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.companies c WHERE c.id = company_id
      AND (c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
  ));

DROP POLICY IF EXISTS "company_categories_select" ON public.company_categories;
CREATE POLICY "company_categories_select" ON public.company_categories
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = company_id
        AND (c.status = 'approved' OR c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
    )
  );
DROP POLICY IF EXISTS "company_categories_write" ON public.company_categories;
CREATE POLICY "company_categories_write" ON public.company_categories FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.companies c WHERE c.id = company_id
      AND (c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
  ));

DROP POLICY IF EXISTS "products_select" ON public.products;
CREATE POLICY "products_select" ON public.products
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = company_id
        AND (c.status = 'approved' OR c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
    )
  );
DROP POLICY IF EXISTS "products_write" ON public.products;
CREATE POLICY "products_write" ON public.products FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.companies c WHERE c.id = company_id
      AND (c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
  ));

DROP POLICY IF EXISTS "certs_select" ON public.company_certifications;
CREATE POLICY "certs_select" ON public.company_certifications
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = company_id
        AND (c.status = 'approved' OR c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
    )
  );
DROP POLICY IF EXISTS "certs_write" ON public.company_certifications;
CREATE POLICY "certs_write" ON public.company_certifications FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.companies c WHERE c.id = company_id
      AND (c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
  ));

DROP POLICY IF EXISTS "enquiries_insert_public" ON public.enquiries;
CREATE POLICY "enquiries_insert_public" ON public.enquiries FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "enquiries_select_scoped" ON public.enquiries;
CREATE POLICY "enquiries_select_scoped" ON public.enquiries FOR SELECT USING (
  customer_id = (SELECT auth.uid())
  OR public.is_staff_or_admin()
  OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = company_id AND c.owner_id = (SELECT auth.uid()))
);
DROP POLICY IF EXISTS "enquiries_update_scoped" ON public.enquiries;
CREATE POLICY "enquiries_update_scoped" ON public.enquiries FOR UPDATE USING (
  public.is_staff_or_admin()
  OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = company_id AND c.owner_id = (SELECT auth.uid()))
);

DROP POLICY IF EXISTS "favourites_own_all" ON public.favourites;
CREATE POLICY "favourites_own_all" ON public.favourites
  FOR ALL USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "import_batches_staff_admin" ON public.import_batches;
CREATE POLICY "import_batches_staff_admin" ON public.import_batches
  FOR ALL USING (public.is_staff_or_admin());

DROP POLICY IF EXISTS "staging_csv_admin_only" ON public.staging_companies_csv;
CREATE POLICY "staging_csv_admin_only" ON public.staging_companies_csv
  FOR ALL USING (public.is_staff_or_admin());

DROP POLICY IF EXISTS "keyword_placements_admin_only" ON public.keyword_placements;
CREATE POLICY "keyword_placements_admin_only" ON public.keyword_placements
  FOR ALL USING (public.is_staff_or_admin());

DROP POLICY IF EXISTS "company_clicks_insert_auth" ON public.company_click_events;
CREATE POLICY "company_clicks_insert_auth" ON public.company_click_events
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = company_id
        AND (c.status = 'approved' OR c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
    )
  );

DROP POLICY IF EXISTS "company_clicks_select_owner" ON public.company_click_events;
CREATE POLICY "company_clicks_select_owner" ON public.company_click_events
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.companies c
      WHERE c.id = company_id
        AND (c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
    )
  );

DROP POLICY IF EXISTS "admin_audit_select" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_select" ON public.admin_audit_logs
  FOR SELECT USING (public.is_staff_or_admin());

DROP POLICY IF EXISTS "admin_audit_insert" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_insert" ON public.admin_audit_logs
  FOR INSERT WITH CHECK (public.is_staff_or_admin() OR public.is_service_context());

DROP POLICY IF EXISTS "claim_requests_select" ON public.company_claim_requests;
CREATE POLICY "claim_requests_select" ON public.company_claim_requests
  FOR SELECT USING (requester_id = (SELECT auth.uid()) OR public.is_admin());

DROP POLICY IF EXISTS "claim_requests_insert_own" ON public.company_claim_requests;
CREATE POLICY "claim_requests_insert_own" ON public.company_claim_requests
  FOR INSERT WITH CHECK (requester_id = (SELECT auth.uid()) AND status = 'pending');

DROP POLICY IF EXISTS "claim_requests_admin_update" ON public.company_claim_requests;
CREATE POLICY "claim_requests_admin_update" ON public.company_claim_requests
  FOR UPDATE USING (public.is_admin());

DROP POLICY IF EXISTS "claim_requests_admin_delete" ON public.company_claim_requests;
CREATE POLICY "claim_requests_admin_delete" ON public.company_claim_requests
  FOR DELETE USING (public.is_admin());

-- Explicit PostgREST GRANTs
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories TO authenticated;

GRANT SELECT ON public.company_branches TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.company_branches TO authenticated;

GRANT SELECT ON public.company_categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.company_categories TO authenticated;

GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;

GRANT SELECT ON public.company_certifications TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.company_certifications TO authenticated;

GRANT SELECT ON public.companies TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.companies TO authenticated;

REVOKE ALL ON public.company_contacts FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_contacts TO authenticated;

GRANT INSERT ON public.enquiries TO anon, authenticated;
GRANT SELECT, UPDATE ON public.enquiries TO authenticated;

REVOKE ALL ON public.profiles FROM anon;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;

REVOKE ALL ON public.favourites FROM anon;
GRANT SELECT, INSERT, DELETE ON public.favourites TO authenticated;

REVOKE ALL ON public.import_batches FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.import_batches TO authenticated;

REVOKE ALL ON public.keyword_placements FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.keyword_placements TO authenticated;

REVOKE ALL ON public.staging_companies_csv FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staging_companies_csv TO authenticated;

REVOKE ALL ON public.company_click_events FROM anon;
GRANT SELECT, INSERT ON public.company_click_events TO authenticated;

REVOKE ALL ON public.admin_audit_logs FROM anon;
GRANT SELECT, INSERT ON public.admin_audit_logs TO authenticated;

REVOKE ALL ON public.company_claim_requests FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_claim_requests TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. PUBLIC, SEARCH, MODERATION, AUDIT & IMPORT RPCS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_admin_action(
  p_action TEXT,
  p_target_type TEXT,
  p_target_id TEXT,
  p_target_name TEXT,
  p_details JSONB DEFAULT '{}'::jsonb,
  p_actor_id UUID DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id UUID := COALESCE(p_actor_id, (SELECT auth.uid()));
  v_actor_name TEXT := 'System';
BEGIN
  IF v_actor_id IS NOT NULL THEN
    SELECT COALESCE(NULLIF(full_name, ''), NULLIF(email, ''), NULLIF(mobile, ''), id::text)
    INTO v_actor_name
    FROM public.profiles WHERE id = v_actor_id;
  END IF;

  INSERT INTO public.admin_audit_logs (admin_id, admin_name, action, target_type, target_id, target_name, details)
  VALUES (v_actor_id, COALESCE(v_actor_name, 'Admin'), p_action, p_target_type, COALESCE(p_target_id, ''), COALESCE(p_target_name, ''), COALESCE(p_details, '{}'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.get_public_companies_feed(
  p_featured_only BOOLEAN DEFAULT false,
  p_limit INTEGER DEFAULT 6,
  p_ids UUID[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(item), '[]'::jsonb)
  FROM (
    SELECT jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'slug', c.slug,
      'short_profile', c.short_profile,
      'description', c.description,
      'year_established', c.year_established,
      'business_type', c.business_type,
      'employee_count', c.employee_count,
      'website', c.website,
      'masked_phone', public.mask_phone_last5(c.phone),
      'logo_url', c.logo_url,
      'cover_url', c.cover_url,
      'timings', c.timings,
      'is_claimed', c.is_claimed,
      'claimed_at', c.claimed_at,
      'is_verified', c.is_verified,
      'is_trusted', c.is_trusted,
      'is_featured', c.is_featured,
      'rating', c.rating,
      'review_count', c.review_count,
      'profile_views', c.profile_views,
      'status', c.status,
      'created_at', c.created_at,
      'updated_at', c.updated_at,
      'branches', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', b.id, 'companyId', b.company_id, 'branchLabel', b.branch_label,
          'isPrimary', b.is_primary, 'addressLine', b.address_line, 'area', b.area,
          'city', b.city, 'district', b.district, 'state', b.state, 'pincode', b.pincode,
          'latitude', b.latitude, 'longitude', b.longitude, 'mapUrl', b.map_url
        ) ORDER BY b.is_primary DESC, b.created_at ASC)
        FROM public.company_branches b WHERE b.company_id = c.id
      ), '[]'::jsonb),
      'categories', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', cat.id, 'name', cat.name, 'slug', cat.slug,
          'parentId', cat.parent_id, 'iconName', cat.icon_name
        ))
        FROM public.company_categories cc
        JOIN public.categories cat ON cat.id = cc.category_id
        WHERE cc.company_id = c.id
      ), '[]'::jsonb)
    ) AS item
    FROM public.companies c
    WHERE c.status = 'approved'
      AND (NOT p_featured_only OR c.is_featured = true)
      AND (p_ids IS NULL OR c.id = ANY(p_ids))
    ORDER BY c.is_featured DESC, c.created_at DESC
    LIMIT GREATEST(1, LEAST(100, COALESCE(p_limit, 6)))
  ) sub;
$$;

CREATE OR REPLACE FUNCTION public.get_public_company_by_slug(p_slug TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_comp public.companies%ROWTYPE;
  v_can_view_private BOOLEAN;
BEGIN
  SELECT * INTO v_comp FROM public.companies WHERE slug = btrim(COALESCE(p_slug, '')) LIMIT 1;
  IF v_comp.id IS NULL THEN RETURN NULL; END IF;

  v_can_view_private := (v_comp.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin());
  IF v_comp.status <> 'approved' AND NOT v_can_view_private THEN RETURN NULL; END IF;

  RETURN jsonb_build_object(
    'id', v_comp.id,
    'owner_id', CASE WHEN v_can_view_private THEN v_comp.owner_id ELSE NULL END,
    'name', v_comp.name,
    'slug', v_comp.slug,
    'short_profile', v_comp.short_profile,
    'description', v_comp.description,
    'year_established', v_comp.year_established,
    'business_type', v_comp.business_type,
    'employee_count', v_comp.employee_count,
    'website', v_comp.website,
    'phone', CASE WHEN v_can_view_private THEN v_comp.phone ELSE public.mask_phone_last5(v_comp.phone) END,
    'whatsapp', CASE WHEN v_can_view_private THEN v_comp.whatsapp ELSE '' END,
    'email', CASE WHEN v_can_view_private THEN v_comp.email ELSE '' END,
    'contact_restricted', NOT v_can_view_private,
    'is_claimed', v_comp.is_claimed,
    'claimed_at', v_comp.claimed_at,
    'corrections_requested', CASE WHEN v_can_view_private THEN v_comp.corrections_requested ELSE false END,
    'correction_notes', CASE WHEN v_can_view_private THEN v_comp.correction_notes ELSE '' END,
    'rejection_reason', CASE WHEN v_can_view_private THEN v_comp.rejection_reason ELSE '' END,
    'logo_url', v_comp.logo_url,
    'cover_url', v_comp.cover_url,
    'office_images', v_comp.office_images,
    'gallery_images', v_comp.gallery_images,
    'timings', v_comp.timings,
    'keywords_primary', v_comp.keywords_primary,
    'keywords_secondary', v_comp.keywords_secondary,
    'keywords_third', v_comp.keywords_third,
    'is_verified', v_comp.is_verified,
    'verified_by_name', v_comp.verified_by_name,
    'verified_at', v_comp.verified_at,
    'is_trusted', v_comp.is_trusted,
    'is_featured', v_comp.is_featured,
    'rating', v_comp.rating,
    'review_count', v_comp.review_count,
    'profile_views', v_comp.profile_views,
    'status', v_comp.status,
    'created_at', v_comp.created_at,
    'updated_at', v_comp.updated_at,
    'branches', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', b.id, 'companyId', b.company_id, 'branchLabel', b.branch_label,
        'isPrimary', b.is_primary, 'addressLine', b.address_line, 'area', b.area,
        'city', b.city, 'district', b.district, 'state', b.state, 'pincode', b.pincode,
        'latitude', b.latitude, 'longitude', b.longitude, 'mapUrl', b.map_url
      ) ORDER BY b.is_primary DESC, b.created_at ASC)
      FROM public.company_branches b WHERE b.company_id = v_comp.id
    ), '[]'::jsonb),
    'contacts', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', cp.id, 'companyId', cp.company_id, 'name', cp.name, 'designation', cp.designation,
        'phone', CASE WHEN v_can_view_private THEN cp.phone ELSE public.mask_phone_last5(cp.phone) END,
        'email', CASE WHEN v_can_view_private THEN cp.email ELSE '' END,
        'isPrimary', cp.is_primary
      ) ORDER BY cp.is_primary DESC, cp.created_at ASC)
      FROM public.company_contacts cp WHERE cp.company_id = v_comp.id
    ), '[]'::jsonb),
    'certifications', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', cert.id, 'companyId', cert.company_id, 'name', cert.name,
        'certificateNumber', cert.certificate_number, 'issuingAuthority', cert.issuing_authority,
        'issueDate', cert.issue_date, 'expiryDate', cert.expiry_date, 'imageUrl', cert.image_url
      ) ORDER BY cert.created_at ASC)
      FROM public.company_certifications cert WHERE cert.company_id = v_comp.id
    ), '[]'::jsonb),
    'products', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', pr.id, 'companyId', pr.company_id, 'categoryId', pr.category_id,
        'type', pr.type, 'name', pr.name, 'description', pr.description,
        'priceRange', pr.price_range, 'unit', pr.unit, 'moq', pr.moq,
        'imageUrl', pr.image_url, 'isPopular', pr.is_popular
      ) ORDER BY pr.is_popular DESC, pr.created_at ASC)
      FROM public.products pr WHERE pr.company_id = v_comp.id
    ), '[]'::jsonb),
    'categories', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', cat.id, 'name', cat.name, 'slug', cat.slug,
        'parentId', cat.parent_id, 'iconName', cat.icon_name
      ))
      FROM public.company_categories cc
      JOIN public.categories cat ON cat.id = cc.category_id
      WHERE cc.company_id = v_comp.id
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_public_similar_companies(p_company_id UUID, p_limit INTEGER DEFAULT 3)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(item), '[]'::jsonb)
  FROM (
    SELECT jsonb_build_object(
      'id', c.id, 'name', c.name, 'slug', c.slug, 'short_profile', c.short_profile,
      'business_type', c.business_type, 'masked_phone', public.mask_phone_last5(c.phone),
      'logo_url', c.logo_url, 'cover_url', c.cover_url, 'is_verified', c.is_verified,
      'is_trusted', c.is_trusted, 'is_featured', c.is_featured, 'rating', c.rating,
      'review_count', c.review_count, 'profile_views', c.profile_views, 'status', c.status,
      'branches', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', b.id, 'companyId', b.company_id, 'isPrimary', b.is_primary,
          'area', b.area, 'city', b.city, 'district', b.district, 'pincode', b.pincode
        ) ORDER BY b.is_primary DESC)
        FROM public.company_branches b WHERE b.company_id = c.id
      ), '[]'::jsonb),
      'categories', COALESCE((
        SELECT jsonb_agg(jsonb_build_object(
          'id', cat.id, 'name', cat.name, 'slug', cat.slug, 'parentId', cat.parent_id
        ))
        FROM public.company_categories cc
        JOIN public.categories cat ON cat.id = cc.category_id
        WHERE cc.company_id = c.id
      ), '[]'::jsonb)
    ) AS item
    FROM public.companies c
    WHERE c.status = 'approved' AND c.id <> p_company_id
    ORDER BY EXISTS (
      SELECT 1 FROM public.company_categories cc1
      JOIN public.company_categories cc2 ON cc1.category_id = cc2.category_id
      WHERE cc1.company_id = c.id AND cc2.company_id = p_company_id
    ) DESC, c.is_verified DESC, c.created_at DESC
    LIMIT GREATEST(1, LEAST(20, COALESCE(p_limit, 3)))
  ) sub;
$$;

CREATE OR REPLACE FUNCTION public.get_public_popular_products(p_limit INTEGER DEFAULT 8)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(item), '[]'::jsonb)
  FROM (
    SELECT jsonb_build_object(
      'id', p.id, 'companyId', p.company_id, 'type', p.type, 'name', p.name,
      'description', p.description, 'priceRange', p.price_range, 'imageUrl', p.image_url,
      'companyName', c.name, 'companySlug', c.slug
    ) AS item
    FROM public.products p
    JOIN public.companies c ON c.id = p.company_id
    WHERE c.status = 'approved'
    ORDER BY p.is_popular DESC, p.created_at DESC
    LIMIT GREATEST(1, LEAST(30, COALESCE(p_limit, 8)))
  ) sub;
$$;

CREATE OR REPLACE FUNCTION public.get_directory_facets()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'cities', COALESCE((
      SELECT jsonb_agg(city ORDER BY city)
      FROM (
        SELECT DISTINCT btrim(br.city) AS city
        FROM public.company_branches br
        JOIN public.companies c ON c.id = br.company_id
        WHERE c.status = 'approved' AND btrim(COALESCE(br.city, '')) <> ''
      ) cities_q
    ), '[]'::jsonb),
    'districts', COALESCE((
      SELECT jsonb_agg(district ORDER BY district)
      FROM (
        SELECT DISTINCT btrim(br.district) AS district
        FROM public.company_branches br
        JOIN public.companies c ON c.id = br.company_id
        WHERE c.status = 'approved' AND btrim(COALESCE(br.district, '')) <> ''
      ) districts_q
    ), '[]'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_search_suggestions(p_term TEXT DEFAULT '')
RETURNS TEXT[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_term TEXT := lower(btrim(COALESCE(p_term, '')));
  v_results TEXT[];
BEGIN
  IF v_term = '' THEN RETURN '{}'; END IF;
  SELECT COALESCE(array_agg(DISTINCT s), '{}') INTO v_results
  FROM (
    (SELECT cat.name AS s FROM public.categories cat WHERE lower(cat.name) LIKE '%' || v_term || '%' LIMIT 4)
    UNION ALL
    (SELECT c.name AS s FROM public.companies c WHERE c.status = 'approved' AND lower(c.name) LIKE '%' || v_term || '%' LIMIT 4)
    UNION ALL
    (SELECT pr.name AS s FROM public.products pr JOIN public.companies c ON c.id = pr.company_id WHERE c.status = 'approved' AND lower(pr.name) LIKE '%' || v_term || '%' LIMIT 4)
  ) suggestions
  LIMIT 7;
  RETURN v_results;
END;
$$;

CREATE OR REPLACE FUNCTION public.reveal_company_contact(p_company_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_comp public.companies%ROWTYPE;
  v_contact public.company_contacts%ROWTYPE;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication required to view full business phone numbers.';
  END IF;

  SELECT * INTO v_comp FROM public.companies WHERE id = p_company_id;
  IF v_comp.id IS NULL OR (v_comp.status <> 'approved' AND v_comp.owner_id <> (SELECT auth.uid()) AND NOT public.is_staff_or_admin()) THEN
    RAISE EXCEPTION 'Company contact details not available.';
  END IF;

  SELECT * INTO v_contact FROM public.company_contacts WHERE company_id = p_company_id ORDER BY is_primary DESC, created_at ASC LIMIT 1;

  RETURN jsonb_build_object(
    'phone', COALESCE(NULLIF(v_comp.phone, ''), v_contact.phone, ''),
    'whatsapp', COALESCE(v_comp.whatsapp, ''),
    'email', COALESCE(NULLIF(v_comp.email, ''), v_contact.email, ''),
    'contactName', COALESCE(v_contact.name, ''),
    'contactDesignation', COALESCE(v_contact.designation, '')
  );
END;
$$;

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
  p_page_size INTEGER DEFAULT 6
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
  total_count BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_q TEXT := lower(btrim(COALESCE(p_query, '')));
  v_loc TEXT := lower(btrim(COALESCE(p_location, '')));
  v_city TEXT := lower(btrim(COALESCE(p_city, '')));
  v_district TEXT := lower(btrim(COALESCE(p_district, '')));
  v_area TEXT := lower(btrim(COALESCE(p_area, '')));
  v_pin TEXT := btrim(COALESCE(p_pincode, ''));
  v_prod TEXT := lower(btrim(COALESCE(p_product_query, '')));
  v_offset INTEGER := GREATEST(0, (GREATEST(1, p_page) - 1) * GREATEST(1, p_page_size));
  v_ist_now TIMESTAMP := (now() AT TIME ZONE 'Asia/Kolkata');
  v_ist_day TEXT := btrim(to_char(v_ist_now, 'FMDay'));
  v_ist_hhmm TEXT := to_char(v_ist_now, 'HH24:MI');
BEGIN
  RETURN QUERY
  WITH base AS (
    SELECT
      c.id, c.name, c.slug, c.short_profile, c.business_type, c.logo_url, c.cover_url,
      public.mask_phone_last5(c.phone) AS masked_phone,
      c.is_verified, c.is_trusted, c.is_featured, c.rating, c.review_count, c.profile_views, c.created_at,
      (c.payment_plan <> 'free' AND (c.paid_until IS NULL OR c.paid_until >= CURRENT_DATE)) AS is_active_paid,
      CASE c.payment_plan WHEN 'platinum' THEN 3 WHEN 'gold' THEN 2 WHEN 'silver' THEN 1 ELSE 0 END AS plan_weight,
      COALESCE(b.area, '') AS area, COALESCE(b.city, '') AS city, COALESCE(b.district, '') AS district, COALESCE(b.pincode, '') AS pincode,
      cat.category_id AS primary_category_id,
      COALESCE(cat.category_name, c.business_type) AS primary_category_name,
      CASE
        WHEN v_q = '' THEN NULL
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_primary) kw WHERE lower(kw) LIKE '%' || v_q || '%') THEN 'primary'
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_secondary) kw WHERE lower(kw) LIKE '%' || v_q || '%') THEN 'secondary'
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_third) kw WHERE lower(kw) LIKE '%' || v_q || '%') THEN 'third'
        ELSE NULL
      END AS matched_kw_tier,
      CASE
        WHEN v_q = '' THEN 0
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_primary) kw WHERE lower(kw) LIKE '%' || v_q || '%') THEN 3
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_secondary) kw WHERE lower(kw) LIKE '%' || v_q || '%') THEN 2
        WHEN EXISTS (SELECT 1 FROM unnest(c.keywords_third) kw WHERE lower(kw) LIKE '%' || v_q || '%') THEN 1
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
      AND (
        v_q = ''
        OR lower(c.name) LIKE '%' || v_q || '%'
        OR lower(c.short_profile) LIKE '%' || v_q || '%'
        OR lower(c.description) LIKE '%' || v_q || '%'
        OR EXISTS (SELECT 1 FROM unnest(c.keywords_primary || c.keywords_secondary || c.keywords_third) kw WHERE lower(kw) LIKE '%' || v_q || '%')
        OR EXISTS (SELECT 1 FROM public.products pr WHERE pr.company_id = c.id AND (lower(pr.name) LIKE '%' || v_q || '%' OR lower(pr.description) LIKE '%' || v_q || '%'))
        OR EXISTS (SELECT 1 FROM public.company_categories cc JOIN public.categories ct ON ct.id = cc.category_id WHERE cc.company_id = c.id AND lower(ct.name) LIKE '%' || v_q || '%')
      )
  ),
  ranked AS (
    SELECT
      base.*,
      count(*) OVER() AS total_count,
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
    r.primary_category_id, r.primary_category_name, r.matched_kw_tier, r.total_count
  FROM ranked r
  ORDER BY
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

CREATE OR REPLACE FUNCTION public.moderate_company_listing(
  p_company_id UUID,
  p_action TEXT,
  p_reason TEXT DEFAULT '',
  p_verify BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_comp public.companies%ROWTYPE;
  v_actor_profile public.profiles%ROWTYPE;
  v_owner_role public.user_role_enum;
  v_actor_label TEXT;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'Only staff or administrators can moderate business listings.';
  END IF;

  SELECT * INTO v_actor_profile FROM public.profiles WHERE id = (SELECT auth.uid());
  SELECT * INTO v_comp FROM public.companies WHERE id = p_company_id FOR UPDATE;
  IF v_comp.id IS NULL THEN
    RAISE EXCEPTION 'Company not found.';
  END IF;

  v_actor_label := COALESCE(NULLIF(v_actor_profile.full_name, ''), initcap(COALESCE(v_actor_profile.role::text, 'Staff')))
    || ' (' || COALESCE(v_actor_profile.role::text, 'staff') || ')';

  IF p_action = 'approve' THEN
    UPDATE public.companies
    SET status = 'approved',
        rejection_reason = '',
        corrections_requested = false,
        correction_notes = '',
        is_verified = p_verify,
        verified_by = CASE WHEN p_verify THEN v_actor_profile.id ELSE verified_by END,
        verified_by_name = CASE WHEN p_verify THEN v_actor_label ELSE verified_by_name END,
        verified_at = CASE WHEN p_verify THEN COALESCE(verified_at, now()) ELSE verified_at END,
        updated_at = now()
    WHERE id = p_company_id;

    IF v_comp.owner_id IS NOT NULL THEN
      SELECT role INTO v_owner_role FROM public.profiles WHERE id = v_comp.owner_id;
      IF v_owner_role = 'customer' THEN
        UPDATE public.profiles SET role = 'owner', updated_at = now() WHERE id = v_comp.owner_id;
      END IF;
    END IF;
  ELSIF p_action = 'reject' THEN
    IF NULLIF(btrim(COALESCE(p_reason, '')), '') IS NULL THEN
      RAISE EXCEPTION 'Rejection reason is required.';
    END IF;
    UPDATE public.companies
    SET status = 'rejected',
        rejection_reason = btrim(p_reason),
        corrections_requested = false,
        is_verified = false,
        updated_at = now()
    WHERE id = p_company_id;
  ELSIF p_action = 'suspend' THEN
    UPDATE public.companies
    SET status = 'suspended',
        rejection_reason = COALESCE(NULLIF(btrim(p_reason), ''), 'Suspended during quality review.'),
        updated_at = now()
    WHERE id = p_company_id;
  ELSIF p_action = 'request_corrections' THEN
    IF NULLIF(btrim(COALESCE(p_reason, '')), '') IS NULL THEN
      RAISE EXCEPTION 'Correction instructions are required.';
    END IF;
    UPDATE public.companies
    SET status = 'pending',
        corrections_requested = true,
        correction_notes = btrim(p_reason),
        rejection_reason = btrim(p_reason),
        is_verified = false,
        updated_at = now()
    WHERE id = p_company_id;
  ELSE
    RAISE EXCEPTION 'Unsupported moderation action: %', p_action;
  END IF;

  PERFORM public.log_admin_action(
    'listing_' || p_action,
    'company',
    v_comp.id::text,
    v_comp.name,
    jsonb_build_object('reason', btrim(COALESCE(p_reason, '')), 'verified', p_verify),
    v_actor_profile.id
  );

  RETURN jsonb_build_object('ok', true, 'action', p_action);
END;
$$;

CREATE OR REPLACE FUNCTION public.bulk_approve_companies(
  p_company_ids UUID[],
  p_verify BOOLEAN DEFAULT true
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cid UUID;
  v_count INTEGER := 0;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'Only staff or administrators can bulk approve listings.';
  END IF;
  IF p_company_ids IS NULL OR cardinality(p_company_ids) = 0 THEN
    RETURN 0;
  END IF;

  FOREACH v_cid IN ARRAY p_company_ids LOOP
    BEGIN
      PERFORM public.moderate_company_listing(v_cid, 'approve', '', p_verify);
      v_count := v_count + 1;
    EXCEPTION
      WHEN OTHERS THEN
        CONTINUE;
    END;
  END LOOP;

  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.resubmit_company_for_review(p_company_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_comp public.companies%ROWTYPE;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;
  SELECT * INTO v_comp FROM public.companies WHERE id = p_company_id;
  IF v_comp.id IS NULL OR (v_comp.owner_id <> (SELECT auth.uid()) AND NOT public.is_staff_or_admin()) THEN
    RAISE EXCEPTION 'Only the business owner can resubmit this listing.';
  END IF;

  UPDATE public.companies
  SET status = 'pending', corrections_requested = false, correction_notes = '', rejection_reason = '', updated_at = now()
  WHERE id = p_company_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_user_account(
  p_user_id UUID,
  p_role public.user_role_enum DEFAULT NULL,
  p_is_active BOOLEAN DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target public.profiles%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can update user roles or status.';
  END IF;
  IF p_user_id = (SELECT auth.uid()) AND p_role IS NOT NULL AND p_role <> 'admin' THEN
    RAISE EXCEPTION 'You cannot demote your own active admin account from the dashboard.';
  END IF;
  SELECT * INTO v_target FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF v_target.id IS NULL THEN
    RAISE EXCEPTION 'User profile not found.';
  END IF;

  UPDATE public.profiles
  SET role = COALESCE(p_role, role), is_active = COALESCE(p_is_active, is_active), updated_at = now()
  WHERE id = p_user_id;

  PERFORM public.log_admin_action(
    'user_account_updated', 'profile', p_user_id::text, COALESCE(NULLIF(v_target.full_name, ''), v_target.email),
    jsonb_build_object('role', COALESCE(p_role, v_target.role), 'is_active', COALESCE(p_is_active, v_target.is_active))
  );
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.moderate_claim_request(
  p_claim_id UUID,
  p_decision TEXT,
  p_admin_notes TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_claim public.company_claim_requests%ROWTYPE;
  v_comp public.companies%ROWTYPE;
  v_req_role public.user_role_enum;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can review ownership claims.';
  END IF;
  IF p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid claim decision.';
  END IF;
  SELECT * INTO v_claim FROM public.company_claim_requests WHERE id = p_claim_id FOR UPDATE;
  IF v_claim.id IS NULL THEN RAISE EXCEPTION 'Claim request not found.'; END IF;
  IF v_claim.status <> 'pending' THEN RAISE EXCEPTION 'This claim request has already been reviewed.'; END IF;
  SELECT * INTO v_comp FROM public.companies WHERE id = v_claim.company_id FOR UPDATE;

  IF p_decision = 'rejected' THEN
    UPDATE public.company_claim_requests
    SET status = 'rejected', admin_notes = btrim(COALESCE(p_admin_notes, '')), reviewed_by = (SELECT auth.uid()), reviewed_at = now()
    WHERE id = p_claim_id;
    PERFORM public.log_admin_action('claim_rejected', 'claim_request', p_claim_id::text, v_comp.name, jsonb_build_object('notes', p_admin_notes));
    RETURN jsonb_build_object('status', 'rejected');
  END IF;

  UPDATE public.companies SET owner_id = v_claim.requester_id, is_claimed = true, claimed_at = now(), updated_at = now() WHERE id = v_claim.company_id;
  SELECT role INTO v_req_role FROM public.profiles WHERE id = v_claim.requester_id;
  IF v_req_role = 'customer' THEN
    UPDATE public.profiles SET role = 'owner', updated_at = now() WHERE id = v_claim.requester_id;
  END IF;
  UPDATE public.company_claim_requests
  SET status = 'approved', admin_notes = btrim(COALESCE(p_admin_notes, '')), reviewed_by = (SELECT auth.uid()), reviewed_at = now()
  WHERE id = p_claim_id;
  PERFORM public.log_admin_action('claim_approved', 'company', v_comp.id::text, v_comp.name, jsonb_build_object('claim_id', p_claim_id, 'new_owner_id', v_claim.requester_id));
  RETURN jsonb_build_object('status', 'approved');
END;
$$;

CREATE OR REPLACE FUNCTION public.ensure_category_hierarchy(
  p_category_name TEXT,
  p_subcategory_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_cat TEXT := btrim(COALESCE(p_category_name, ''));
  v_raw_sub TEXT := btrim(COALESCE(p_subcategory_name, ''));
  v_parent_name TEXT;
  v_sub_name TEXT;
  v_parent_id UUID;
  v_sub_id UUID;
  v_parent_slug TEXT;
  v_sub_slug TEXT;
BEGIN
  IF (SELECT auth.uid()) IS NULL AND NOT public.is_service_context() THEN
    RAISE EXCEPTION 'Authentication required to create categories.';
  END IF;

  IF v_raw_sub = '' AND position('>' in v_raw_cat) > 0 THEN
    v_parent_name := btrim(split_part(v_raw_cat, '>', 1));
    v_sub_name := btrim(substring(v_raw_cat FROM position('>' in v_raw_cat) + 1));
  ELSE
    v_parent_name := v_raw_cat;
    v_sub_name := v_raw_sub;
  END IF;

  IF NULLIF(v_parent_name, '') IS NULL THEN
    RETURN jsonb_build_object('category_id', NULL, 'subcategory_id', NULL);
  END IF;

  SELECT id INTO v_parent_id
  FROM public.categories
  WHERE parent_id IS NULL AND lower(btrim(name)) = lower(v_parent_name)
  LIMIT 1;

  IF v_parent_id IS NULL THEN
    v_parent_slug := public.slugify_text(v_parent_name);
    IF NULLIF(v_parent_slug, '') IS NULL THEN
      v_parent_slug := 'cat-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    ELSIF EXISTS (SELECT 1 FROM public.categories WHERE slug = v_parent_slug) THEN
      v_parent_slug := v_parent_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
    END IF;

    INSERT INTO public.categories (name, slug, parent_id, icon_name, description)
    VALUES (v_parent_name, v_parent_slug, NULL, 'Building2', '')
    ON CONFLICT (slug) DO NOTHING
    RETURNING id INTO v_parent_id;

    IF v_parent_id IS NULL THEN
      SELECT id INTO v_parent_id
      FROM public.categories
      WHERE parent_id IS NULL AND lower(btrim(name)) = lower(v_parent_name)
      LIMIT 1;
    END IF;
  END IF;

  IF NULLIF(v_sub_name, '') IS NOT NULL AND v_parent_id IS NOT NULL THEN
    SELECT id INTO v_sub_id
    FROM public.categories
    WHERE parent_id = v_parent_id AND lower(btrim(name)) = lower(v_sub_name)
    LIMIT 1;

    IF v_sub_id IS NULL THEN
      v_sub_slug := public.slugify_text(v_parent_name || '-' || v_sub_name);
      IF NULLIF(v_sub_slug, '') IS NULL THEN
        v_sub_slug := 'subcat-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
      ELSIF EXISTS (SELECT 1 FROM public.categories WHERE slug = v_sub_slug) THEN
        v_sub_slug := v_sub_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
      END IF;

      INSERT INTO public.categories (name, slug, parent_id, icon_name, description)
      VALUES (v_sub_name, v_sub_slug, v_parent_id, 'Building2', '')
      ON CONFLICT (slug) DO NOTHING
      RETURNING id INTO v_sub_id;

      IF v_sub_id IS NULL THEN
        SELECT id INTO v_sub_id
        FROM public.categories
        WHERE parent_id = v_parent_id AND lower(btrim(name)) = lower(v_sub_name)
        LIMIT 1;
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'category_id', v_parent_id,
    'subcategory_id', v_sub_id,
    'category_name', v_parent_name,
    'subcategory_name', NULLIF(v_sub_name, '')
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.process_csv_import_batch(p_batch_name TEXT DEFAULT 'Admin CSV Import')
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
BEGIN
  IF NOT (public.is_staff_or_admin() OR public.is_service_context()) THEN
    RAISE EXCEPTION 'Only staff, administrators, or server-side import jobs can run bulk imports.';
  END IF;

  INSERT INTO public.import_batches (batch_name, source_file, uploaded_by)
  VALUES (p_batch_name, 'staging_companies_csv', (SELECT auth.uid()))
  RETURNING id INTO v_batch_id;

  FOR v_row IN SELECT * FROM public.staging_companies_csv WHERE imported = false LOOP
    v_total := v_total + 1;
    IF NULLIF(btrim(COALESCE(v_row.name, '')), '') IS NULL
       OR (NULLIF(btrim(COALESCE(v_row.city, '')), '') IS NULL AND NULLIF(btrim(COALESCE(v_row.district, '')), '') IS NULL) THEN
      CONTINUE;
    END IF;

    v_norm_phone := public.normalize_indian_phone(v_row.phone);
    IF EXISTS (
      SELECT 1 FROM public.companies c
      WHERE lower(btrim(c.name)) = lower(btrim(v_row.name))
        AND (
          (NULLIF(v_norm_phone, '') IS NOT NULL AND c.phone_e164 = v_norm_phone)
          OR EXISTS (SELECT 1 FROM public.company_branches br WHERE br.company_id = c.id AND lower(btrim(br.city)) = lower(btrim(COALESCE(v_row.city, ''))))
        )
    ) THEN
      UPDATE public.staging_companies_csv SET imported = true WHERE id = v_row.id;
      CONTINUE;
    END IF;

    v_slug := public.slugify_text(v_row.name) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);

    INSERT INTO public.companies (
      owner_id, import_batch_id, name, slug, business_type, short_profile, description,
      year_established, employee_count, phone, whatsapp, email, website,
      keywords_primary, keywords_secondary, keywords_third, payment_plan, status, is_claimed
    ) VALUES (
      NULL, v_batch_id, btrim(v_row.name), v_slug,
      COALESCE(NULLIF(btrim(v_row.business_type), ''), 'Manufacturer'),
      COALESCE(v_row.short_profile, ''), COALESCE(v_row.description, ''),
      CASE WHEN v_row.year_established ~ '^\d{4}$' THEN v_row.year_established::integer ELSE NULL END,
      COALESCE(v_row.employee_count, ''), COALESCE(v_row.phone, ''), COALESCE(v_row.whatsapp, ''),
      COALESCE(v_row.email, ''), COALESCE(v_row.website, ''),
      (SELECT COALESCE(array_agg(btrim(x)), '{}') FROM unnest(string_to_array(COALESCE(v_row.keywords_primary, ''), ',')) WITH ORDINALITY t(x, ord) WHERE btrim(x) <> '' AND ord <= 3),
      (SELECT COALESCE(array_agg(btrim(x)), '{}') FROM unnest(string_to_array(COALESCE(v_row.keywords_secondary, ''), ',')) WITH ORDINALITY t(x, ord) WHERE btrim(x) <> '' AND ord <= 5),
      (SELECT COALESCE(array_agg(btrim(x)), '{}') FROM unnest(string_to_array(COALESCE(v_row.keywords_third, ''), ',')) WITH ORDINALITY t(x, ord) WHERE btrim(x) <> '' AND ord <= 10),
      CASE WHEN lower(COALESCE(v_row.payment_plan, 'free')) IN ('free','silver','gold','platinum') THEN lower(v_row.payment_plan)::public.payment_plan_enum ELSE 'free'::public.payment_plan_enum END,
      'pending'::public.listing_status_enum, false
    ) RETURNING id INTO v_comp_id;

    INSERT INTO public.company_branches (company_id, is_primary, address_line, area, city, district, state, pincode)
    VALUES (
      v_comp_id, true, COALESCE(v_row.address_line, ''), COALESCE(v_row.area, ''),
      btrim(COALESCE(v_row.city, '')), btrim(COALESCE(v_row.district, '')),
      'Tamil Nadu', COALESCE(v_row.pincode, '')
    );

    IF COALESCE(btrim(v_row.contact_person_name), '') <> '' OR COALESCE(btrim(v_row.phone), '') <> '' THEN
      INSERT INTO public.company_contacts (company_id, name, designation, phone, email, is_primary)
      VALUES (
        v_comp_id, COALESCE(NULLIF(btrim(v_row.contact_person_name), ''), 'Business Desk'),
        COALESCE(v_row.contact_person_designation, ''), COALESCE(v_row.phone, ''), COALESCE(v_row.email, ''), true
      );
    END IF;

    IF COALESCE(btrim(v_row.category_name), '') <> '' THEN
      FOR v_cat_token IN
        SELECT btrim(x) FROM unnest(regexp_split_to_array(v_row.category_name, '[,;|]+')) AS x WHERE btrim(x) <> ''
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

    IF COALESCE(btrim(v_row.certifications), '') <> '' THEN
      FOR v_cert IN
        SELECT btrim(x) FROM unnest(regexp_split_to_array(v_row.certifications, '[;|]+')) AS x WHERE btrim(x) <> ''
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
      'id', s.id,
      'name', COALESCE(s.name, ''),
      'category_name', COALESCE(s.category_name, ''),
      'city', COALESCE(s.city, ''),
      'district', COALESCE(s.district, ''),
      'phone', COALESCE(s.phone, '')
    ) AS item
    FROM public.staging_companies_csv s
    WHERE s.imported = false
    ORDER BY s.id ASC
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

CREATE OR REPLACE FUNCTION public.admin_process_staging_csv(
  p_batch_name TEXT DEFAULT 'Staging Table Import',
  p_auto_approve BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER := 0;
  v_latest_batch_id UUID;
  v_actor public.profiles%ROWTYPE;
  v_actor_label TEXT;
BEGIN
  IF NOT public.is_staff_or_admin() THEN
    RAISE EXCEPTION 'Staff or Admin role required to process staged CSV rows.';
  END IF;

  SELECT * INTO v_actor FROM public.profiles WHERE id = (SELECT auth.uid());
  v_actor_label := COALESCE(NULLIF(v_actor.full_name, ''), initcap(COALESCE(v_actor.role::text, 'Staff')))
    || ' (' || COALESCE(v_actor.role::text, 'staff') || ')';

  v_count := public.process_csv_import_batch(COALESCE(NULLIF(btrim(p_batch_name), ''), 'Staging Table Import'));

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

  RETURN jsonb_build_object(
    'importedCount', v_count,
    'autoApproved', COALESCE(p_auto_approve, false),
    'batchId', v_latest_batch_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_company_views(p_company_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.companies
  SET profile_views = profile_views + 1
  WHERE id = p_company_id
    AND status = 'approved';
END;
$$;

-- RPC Execute Grants
GRANT EXECUTE ON FUNCTION public.get_public_companies_feed(BOOLEAN, INTEGER, UUID[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_company_by_slug(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_similar_companies(UUID, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_popular_products(INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_directory_facets() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_search_suggestions(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_company_views(UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_companies_v2(
  TEXT, TEXT, UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, TEXT, NUMERIC, BOOLEAN, TEXT, TEXT, INTEGER, INTEGER
) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.ensure_category_hierarchy(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_category_hierarchy(TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.reveal_company_contact(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reveal_company_contact(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.moderate_company_listing(UUID, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.moderate_company_listing(UUID, TEXT, TEXT, BOOLEAN) TO authenticated;

REVOKE ALL ON FUNCTION public.bulk_approve_companies(UUID[], BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bulk_approve_companies(UUID[], BOOLEAN) TO authenticated;

REVOKE ALL ON FUNCTION public.resubmit_company_for_review(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resubmit_company_for_review(UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_user_account(UUID, public.user_role_enum, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_user_account(UUID, public.user_role_enum, BOOLEAN) TO authenticated;

REVOKE ALL ON FUNCTION public.moderate_claim_request(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.moderate_claim_request(UUID, TEXT, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.get_staging_csv_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_staging_csv_summary() TO authenticated;

REVOKE ALL ON FUNCTION public.admin_process_staging_csv(TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_process_staging_csv(TEXT, BOOLEAN) TO authenticated;

REVOKE ALL ON FUNCTION public.process_csv_import_batch(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_admin_action(TEXT, TEXT, TEXT, TEXT, JSONB, UUID) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 8. STORAGE BUCKET FOR LOGOS / COVERS / PRODUCTS / CERTIFICATES
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('business-media', 'business-media', true)
ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  CREATE POLICY "media_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'business-media');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "media_auth_upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'business-media' AND (SELECT auth.uid()) IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- NEXT STEP FOR DEVELOPER: PROMOTE YOUR ADMIN EMAIL
-- After signing in once with Google on the website, run ONLY THIS line
-- replacing the email with your Gmail address:
--
--   UPDATE public.profiles
--   SET role = 'admin', is_active = true
--   WHERE lower(email) = lower('your-email@gmail.com');
-- ============================================================================
