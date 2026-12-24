-- ============================================================================
-- KovaiGrowth — 005: Mobile+Password Auth Resolution & Progressive Onboarding
-- Idempotent migration (preserves 001..004 and COMPLETE_SINGLE_FIX.sql)
-- Run this in Supabase Dashboard -> SQL Editor after 004.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ADD ONBOARDING & REFERRAL TRACKING COLUMNS TO public.profiles
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_source TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS referral_detail TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS onboarding_dismissed BOOLEAN NOT NULL DEFAULT false;

-- Pre-existing privileged operator/owner accounts don't get stuck on onboarding
UPDATE public.profiles
SET
  profile_completed = true,
  onboarding_dismissed = true,
  terms_accepted_at = COALESCE(terms_accepted_at, created_at)
WHERE role IN ('admin', 'staff', 'owner')
  AND (profile_completed = false OR onboarding_dismissed = false);

-- ----------------------------------------------------------------------------
-- 2. MOBILE SIGNUP EMAIL CLEANUP IN handle_new_user()
-- Keeps synthetic @mobile.kovaigrowth.in inside auth.users only so profiles.email
-- stays clean/optional when a user signs up via Mobile Number + Password.
-- ----------------------------------------------------------------------------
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
  v_raw_email TEXT := COALESCE(NEW.email, '');
  v_email TEXT := CASE
    WHEN lower(v_raw_email) LIKE '%@mobile.kovaigrowth.in' THEN ''
    ELSE v_raw_email
  END;
  v_raw_phone TEXT := COALESCE(
    NULLIF(btrim(COALESCE(NEW.phone, '')), ''),
    NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'mobile', '')), ''),
    ''
  );
  v_norm_phone TEXT := COALESCE(public.normalize_indian_phone(v_raw_phone), v_raw_phone);
BEGIN
  INSERT INTO public.profiles (
    id, full_name, email, mobile, role, city, is_active,
    profile_completed, onboarding_dismissed, terms_accepted_at
  )
  VALUES (
    NEW.id,
    v_name,
    v_email,
    v_norm_phone,
    'customer'::public.user_role_enum,
    COALESCE(NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'city', '')), ''), 'Coimbatore'),
    true,
    false,
    false,
    NULL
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

-- Re-attach on_auth_user_created if permitted by current SQL role
DO $$
BEGIN
  DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
  CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
EXCEPTION
  WHEN insufficient_privilege OR OTHERS THEN
    RAISE NOTICE 'Could not attach on_auth_user_created trigger (%). Using ensure_my_profile() RPC fallback.', SQLERRM;
END $$;

-- Backfill any existing auth.users rows missing from public.profiles
INSERT INTO public.profiles (
  id, full_name, email, mobile, role, city, is_active,
  profile_completed, onboarding_dismissed, terms_accepted_at
)
SELECT
  u.id,
  COALESCE(
    NULLIF(btrim(COALESCE(u.raw_user_meta_data->>'full_name', '')), ''),
    NULLIF(btrim(COALESCE(u.raw_user_meta_data->>'name', '')), ''),
    ''
  ),
  CASE
    WHEN lower(COALESCE(u.email, '')) LIKE '%@mobile.kovaigrowth.in' THEN ''
    ELSE COALESCE(u.email, '')
  END,
  COALESCE(
    public.normalize_indian_phone(COALESCE(NULLIF(btrim(COALESCE(u.phone, '')), ''), u.raw_user_meta_data->>'mobile', '')),
    NULLIF(btrim(COALESCE(u.phone, '')), ''),
    NULLIF(btrim(COALESCE(u.raw_user_meta_data->>'mobile', '')), ''),
    ''
  ),
  'customer'::public.user_role_enum,
  COALESCE(NULLIF(btrim(COALESCE(u.raw_user_meta_data->>'city', '')), ''), 'Coimbatore'),
  true,
  false,
  false,
  NULL
FROM auth.users u
WHERE NOT EXISTS (
  SELECT 1 FROM public.profiles p WHERE p.id = u.id
)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to insert their own customer profile row if trigger was skipped
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role = 'customer'::public.user_role_enum
    AND is_active = true
  );

GRANT INSERT ON public.profiles TO authenticated;

-- ----------------------------------------------------------------------------
-- 2B. SELF-HEALING RPC: public.ensure_my_profile()
-- Safely creates/fetches the caller's own customer profile row on demand.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ensure_my_profile()
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_auth RECORD;
  v_name TEXT;
  v_email TEXT;
  v_phone TEXT;
  v_profile public.profiles%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
  IF v_profile.id IS NOT NULL THEN
    RETURN v_profile;
  END IF;

  SELECT id, email, phone, raw_user_meta_data INTO v_auth
  FROM auth.users
  WHERE id = v_uid;

  IF v_auth.id IS NULL THEN
    RETURN NULL;
  END IF;

  v_name := COALESCE(
    NULLIF(btrim(COALESCE(v_auth.raw_user_meta_data->>'full_name', '')), ''),
    NULLIF(btrim(COALESCE(v_auth.raw_user_meta_data->>'name', '')), ''),
    ''
  );
  v_email := CASE
    WHEN lower(COALESCE(v_auth.email, '')) LIKE '%@mobile.kovaigrowth.in' THEN ''
    ELSE COALESCE(v_auth.email, '')
  END;
  v_phone := COALESCE(
    NULLIF(btrim(COALESCE(v_auth.phone, '')), ''),
    NULLIF(btrim(COALESCE(v_auth.raw_user_meta_data->>'mobile', '')), ''),
    ''
  );
  v_phone := COALESCE(public.normalize_indian_phone(v_phone), v_phone);

  INSERT INTO public.profiles (
    id, full_name, email, mobile, role, city, is_active,
    profile_completed, onboarding_dismissed, terms_accepted_at
  )
  VALUES (
    v_uid,
    v_name,
    v_email,
    v_phone,
    'customer'::public.user_role_enum,
    COALESCE(NULLIF(btrim(COALESCE(v_auth.raw_user_meta_data->>'city', '')), ''), 'Coimbatore'),
    true,
    false,
    false,
    NULL
  )
  ON CONFLICT (id) DO NOTHING;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
  RETURN v_profile;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_my_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_my_profile() TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. RESOLVE auth.users.email FROM INDIAN MOBILE NUMBER FOR PASSWORD LOGIN
-- Works seamlessly even when profiles.email is empty for mobile-registered accounts.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_identifier TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean TEXT := btrim(COALESCE(p_identifier, ''));
  v_phone TEXT;
  v_email TEXT;
BEGIN
  IF v_clean = '' THEN
    RETURN NULL;
  END IF;

  IF position('@' IN v_clean) > 0 THEN
    RETURN lower(v_clean);
  END IF;

  v_phone := public.normalize_indian_phone(v_clean);
  IF v_phone IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT COALESCE(NULLIF(lower(au.email), ''), NULLIF(lower(p.email), '')) INTO v_email
  FROM public.profiles p
  LEFT JOIN auth.users au ON au.id = p.id
  WHERE p.phone_e164 = v_phone
    AND p.is_active = true
  LIMIT 1;

  IF v_email IS NULL THEN
    v_email := 'm' || regexp_replace(v_phone, '\D', '', 'g') || '@mobile.kovaigrowth.in';
  END IF;

  RETURN v_email;
END;
$$;

GRANT EXECUTE ON FUNCTION public.resolve_login_email(TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
