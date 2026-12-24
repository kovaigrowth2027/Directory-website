-- ============================================================================
-- KovaiGrowth — 006: Smart Conditional Onboarding, Segmentation & Signup Checks
-- Idempotent migration (preserves 001..005 and COMPLETE_SINGLE_FIX.sql)
-- Run this in Supabase Dashboard -> SQL Editor after 005.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. EXTEND public.profiles WITH SEGMENTATION, SMART ONBOARDING & AUTH PROVIDER
-- Note: account_segment distinguishes 'customer', 'business', 'professional'
-- for product experience & marketing analytics while profiles.role stays strictly
-- database/admin-controlled for RLS security.
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS auth_provider TEXT NOT NULL DEFAULT 'mobile',
  ADD COLUMN IF NOT EXISTS account_segment TEXT NOT NULL DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS user_intent TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS onboarding_answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS intent_company_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS intent_business_type TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS intent_category TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS intent_looking_for TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS intent_requirement_type TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS customer_interests TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS discovery_scope TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS decision_priorities TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS preferred_actions TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS area_locality TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS pincode TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS business_goals TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS promotion_reach TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS profession TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS professional_services TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS service_reach TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS professional_goals TEXT[] NOT NULL DEFAULT '{}'::text[];

CREATE INDEX IF NOT EXISTS idx_profiles_segment ON public.profiles(account_segment);
CREATE INDEX IF NOT EXISTS idx_profiles_intent ON public.profiles(user_intent);
CREATE INDEX IF NOT EXISTS idx_profiles_referral ON public.profiles(referral_source);

-- Backfill auth_provider for existing profiles from auth.users metadata
UPDATE public.profiles p
SET auth_provider = CASE
  WHEN lower(COALESCE(u.raw_app_meta_data->>'provider', '')) = 'google'
    OR COALESCE(u.raw_app_meta_data->'providers', '[]'::jsonb) @> '["google"]'::jsonb
    OR (
      NULLIF(btrim(COALESCE(u.email, '')), '') IS NOT NULL
      AND lower(u.email) NOT LIKE '%@mobile.kovaigrowth.in'
    )
  THEN 'google'
  ELSE 'mobile'
END
FROM auth.users u
WHERE u.id = p.id;

-- Backfill account_segment cleanly for existing privileged / owner records
UPDATE public.profiles
SET
  account_segment = CASE
    WHEN role = 'owner' OR user_intent = 'business_owner' THEN 'business'
    WHEN user_intent = 'professional' THEN 'professional'
    ELSE 'customer'
  END,
  onboarding_completed = CASE
    WHEN role IN ('admin', 'staff', 'owner') OR onboarding_dismissed = true THEN true
    ELSE onboarding_completed
  END
WHERE role IN ('admin', 'staff', 'owner')
   OR onboarding_dismissed = true
   OR user_intent <> '';

-- ----------------------------------------------------------------------------
-- 2. KEEP auth_provider SYNCED INSIDE handle_new_user() & ensure_my_profile()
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
  v_provider TEXT := CASE
    WHEN lower(COALESCE(NEW.raw_app_meta_data->>'provider', '')) = 'google'
      OR COALESCE(NEW.raw_app_meta_data->'providers', '[]'::jsonb) @> '["google"]'::jsonb
      OR (
        NULLIF(btrim(v_raw_email), '') IS NOT NULL
        AND lower(v_raw_email) NOT LIKE '%@mobile.kovaigrowth.in'
      )
    THEN 'google'
    ELSE 'mobile'
  END;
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
    auth_provider, account_segment, onboarding_completed,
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
    v_provider,
    'customer',
    false,
    false,
    false,
    NULL
  )
  ON CONFLICT (id) DO UPDATE
    SET auth_provider = EXCLUDED.auth_provider,
        full_name = CASE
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
  v_provider TEXT;
  v_profile public.profiles%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
  IF v_profile.id IS NOT NULL THEN
    RETURN v_profile;
  END IF;

  SELECT id, email, phone, raw_user_meta_data, raw_app_meta_data INTO v_auth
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
  v_provider := CASE
    WHEN lower(COALESCE(v_auth.raw_app_meta_data->>'provider', '')) = 'google'
      OR COALESCE(v_auth.raw_app_meta_data->'providers', '[]'::jsonb) @> '["google"]'::jsonb
      OR (
        NULLIF(btrim(COALESCE(v_auth.email, '')), '') IS NOT NULL
        AND lower(v_auth.email) NOT LIKE '%@mobile.kovaigrowth.in'
      )
    THEN 'google'
    ELSE 'mobile'
  END;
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
    auth_provider, account_segment, onboarding_completed,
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
    v_provider,
    'customer',
    false,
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
-- 3. SIGNUP PRE-CHECK RPC: public.check_mobile_in_directory(p_mobile TEXT)
-- Checks whether a normalized Indian mobile already exists as a KovaiGrowth
-- user account (profiles/auth.users) OR on a directory listing (companies/contacts).
-- Returns booleans only — zero private user/business details leaked.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_mobile_in_directory(p_mobile TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_norm TEXT := public.normalize_indian_phone(COALESCE(p_mobile, ''));
  v_synth_email TEXT;
  v_account_exists BOOLEAN := false;
  v_company_listed BOOLEAN := false;
BEGIN
  IF v_norm IS NULL THEN
    RETURN jsonb_build_object(
      'valid', false,
      'normalized', NULL,
      'account_exists', false,
      'company_listed', false
    );
  END IF;

  v_synth_email := 'm' || regexp_replace(v_norm, '\D', '', 'g') || '@mobile.kovaigrowth.in';

  SELECT (
    EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.phone_e164 = v_norm
    )
    OR EXISTS (
      SELECT 1 FROM auth.users u
      WHERE public.normalize_indian_phone(
              COALESCE(NULLIF(btrim(u.phone), ''), u.raw_user_meta_data->>'mobile', '')
            ) = v_norm
         OR lower(COALESCE(u.email, '')) = v_synth_email
    )
  ) INTO v_account_exists;

  SELECT EXISTS (
    SELECT 1
    FROM public.companies c
    WHERE c.phone_e164 = v_norm
       OR public.normalize_indian_phone(COALESCE(c.whatsapp, '')) = v_norm
       OR EXISTS (
         SELECT 1
         FROM public.company_contacts cc
         WHERE cc.company_id = c.id
           AND public.normalize_indian_phone(COALESCE(cc.phone, '')) = v_norm
       )
  ) INTO v_company_listed;

  RETURN jsonb_build_object(
    'valid', true,
    'normalized', v_norm,
    'account_exists', v_account_exists,
    'company_listed', v_company_listed
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_mobile_in_directory(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_mobile_in_directory(TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
