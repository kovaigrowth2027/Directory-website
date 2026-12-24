-- ============================================================================
-- KOVAIGROWTH — COMPLETE SUPABASE SCHEMA (PHASE 1 NO-SMS + 1,000 BULK UPLOAD)
-- Run 001_schema.sql first, then 002_seed_categories.sql in Supabase SQL Editor.
-- ============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. ENUM TYPES
DO $$ BEGIN
  CREATE TYPE public.user_role_enum AS ENUM ('customer', 'owner', 'staff', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.listing_status_enum AS ENUM ('approved', 'pending', 'rejected', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.payment_plan_enum AS ENUM ('free', 'silver', 'gold', 'platinum');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.enquiry_status_enum AS ENUM ('new', 'contacted', 'in_progress', 'closed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. UTILITY FUNCTIONS: PHONE NORMALIZATION, MASKING & SLUGIFY
CREATE OR REPLACE FUNCTION public.normalize_indian_phone(raw_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  digits TEXT;
BEGIN
  IF raw_phone IS NULL OR btrim(raw_phone) = '' THEN
    RETURN NULL;
  END IF;

  digits := regexp_replace(raw_phone, '[^0-9]', '', 'g');

  IF length(digits) = 11 AND left(digits, 1) = '0' THEN
    digits := substring(digits FROM 2);
  END IF;

  IF length(digits) = 10 THEN
    RETURN '+91' || digits;
  END IF;

  IF length(digits) = 12 AND left(digits, 2) = '91' THEN
    RETURN '+' || digits;
  END IF;

  IF length(digits) BETWEEN 8 AND 13 THEN
    RETURN '+' || digits;
  END IF;

  RETURN NULL;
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

-- 4. PROFILES TABLE (Synced 1:1 from auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  mobile TEXT NOT NULL DEFAULT '',
  phone_e164 TEXT GENERATED ALWAYS AS (public.normalize_indian_phone(mobile)) STORED,
  role public.user_role_enum NOT NULL DEFAULT 'customer',
  city TEXT NOT NULL DEFAULT 'Coimbatore',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(lower(email));
CREATE INDEX IF NOT EXISTS idx_profiles_phone_e164 ON public.profiles(phone_e164);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_requested_role TEXT := COALESCE(NEW.raw_user_meta_data->>'role', 'customer');
  v_safe_role public.user_role_enum;
BEGIN
  v_safe_role := CASE
    WHEN v_requested_role = 'owner' THEN 'owner'::public.user_role_enum
    ELSE 'customer'::public.user_role_enum
  END;

  INSERT INTO public.profiles (id, full_name, email, mobile, role, city)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'fullName', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'mobile', NEW.phone, ''),
    v_safe_role,
    COALESCE(NEW.raw_user_meta_data->>'city', 'Coimbatore')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 5. CATEGORIES TABLE (Parent & Subcategories)
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  parent_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  icon_name TEXT NOT NULL DEFAULT 'Building2',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_categories_parent ON public.categories(parent_id);

-- 6. BULK IMPORT TRACKING TABLE
CREATE TABLE IF NOT EXISTS public.import_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_name TEXT NOT NULL,
  source_file TEXT,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  total_rows INTEGER NOT NULL DEFAULT 0,
  imported_rows INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. COMPANIES TABLE (Exact match to RegisterBusinessPage & CompanyModel)
CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  import_batch_id UUID REFERENCES public.import_batches(id) ON DELETE SET NULL,

  name TEXT NOT NULL DEFAULT 'New Coimbatore Business',
  slug TEXT NOT NULL UNIQUE,
  short_profile TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  year_established INTEGER CHECK (year_established IS NULL OR (year_established BETWEEN 1850 AND 2100)),
  business_type TEXT NOT NULL DEFAULT 'Manufacturer',
  employee_count TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  phone_e164 TEXT GENERATED ALWAYS AS (public.normalize_indian_phone(phone)) STORED,
  whatsapp TEXT NOT NULL DEFAULT '',

  logo_url TEXT NOT NULL DEFAULT '',
  cover_url TEXT NOT NULL DEFAULT '',
  office_images TEXT[] NOT NULL DEFAULT '{}',
  gallery_images TEXT[] NOT NULL DEFAULT '{}',

  timings JSONB NOT NULL DEFAULT '[
    {"day":"Monday","openTime":"09:00","closeTime":"18:30","isClosed":false},
    {"day":"Tuesday","openTime":"09:00","closeTime":"18:30","isClosed":false},
    {"day":"Wednesday","openTime":"09:00","closeTime":"18:30","isClosed":false},
    {"day":"Thursday","openTime":"09:00","closeTime":"18:30","isClosed":false},
    {"day":"Friday","openTime":"09:00","closeTime":"18:30","isClosed":false},
    {"day":"Saturday","openTime":"09:00","closeTime":"18:30","isClosed":false},
    {"day":"Sunday","openTime":"09:00","closeTime":"18:30","isClosed":true}
  ]'::jsonb,

  keywords_primary TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(keywords_primary) <= 3),
  keywords_secondary TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(keywords_secondary) <= 5),
  keywords_third TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(keywords_third) <= 10),

  is_claimed BOOLEAN NOT NULL DEFAULT false,
  claimed_at TIMESTAMPTZ,

  status public.listing_status_enum NOT NULL DEFAULT 'approved',
  rejection_reason TEXT NOT NULL DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT false,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_by_name TEXT NOT NULL DEFAULT '',
  verified_at TIMESTAMPTZ,
  is_trusted BOOLEAN NOT NULL DEFAULT false,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  ai_trust_score INTEGER NOT NULL DEFAULT 0 CHECK (ai_trust_score BETWEEN 0 AND 100),

  payment_plan public.payment_plan_enum NOT NULL DEFAULT 'free',
  is_paid BOOLEAN GENERATED ALWAYS AS (payment_plan <> 'free') STORED,
  paid_until DATE,

  rating NUMERIC(2,1) CHECK (rating IS NULL OR (rating BETWEEN 1.0 AND 5.0)),
  review_count INTEGER NOT NULL DEFAULT 0,
  profile_views INTEGER NOT NULL DEFAULT 0,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_companies_status ON public.companies(status);
CREATE INDEX IF NOT EXISTS idx_companies_owner ON public.companies(owner_id);
CREATE INDEX IF NOT EXISTS idx_companies_phone_e164 ON public.companies(phone_e164);
CREATE INDEX IF NOT EXISTS idx_companies_plan ON public.companies(payment_plan, status);
CREATE INDEX IF NOT EXISTS idx_companies_kw_primary ON public.companies USING GIN(keywords_primary);
CREATE INDEX IF NOT EXISTS idx_companies_kw_secondary ON public.companies USING GIN(keywords_secondary);
CREATE INDEX IF NOT EXISTS idx_companies_kw_third ON public.companies USING GIN(keywords_third);
CREATE INDEX IF NOT EXISTS idx_companies_name_trgm ON public.companies USING GIN(name gin_trgm_ops);

-- 8. COMPANY BRANCHES / ADDRESS & MAP
CREATE TABLE IF NOT EXISTS public.company_branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  branch_label TEXT NOT NULL DEFAULT 'Head Office',
  is_primary BOOLEAN NOT NULL DEFAULT true,
  address_line TEXT NOT NULL DEFAULT '',
  area TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Coimbatore',
  district TEXT NOT NULL DEFAULT 'Coimbatore',
  state TEXT NOT NULL DEFAULT 'Tamil Nadu',
  pincode TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  map_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_branches_company ON public.company_branches(company_id);
CREATE INDEX IF NOT EXISTS idx_branches_area ON public.company_branches(area);
CREATE INDEX IF NOT EXISTS idx_branches_pincode ON public.company_branches(pincode);

-- 9. COMPANY CONTACT PERSONS
CREATE TABLE IF NOT EXISTS public.company_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  designation TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  phone_e164 TEXT GENERATED ALWAYS AS (public.normalize_indian_phone(phone)) STORED,
  email TEXT NOT NULL DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contacts_company ON public.company_contacts(company_id);
CREATE INDEX IF NOT EXISTS idx_contacts_phone_e164 ON public.company_contacts(phone_e164);

-- 10. COMPANY CATEGORIES JOIN TABLE
CREATE TABLE IF NOT EXISTS public.company_categories (
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  PRIMARY KEY (company_id, category_id)
);

CREATE INDEX IF NOT EXISTS idx_comp_cat_cat ON public.company_categories(category_id);

-- 11. PRODUCTS & SERVICES
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  type TEXT NOT NULL DEFAULT 'Product' CHECK (type IN ('Product', 'Service')),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_range TEXT NOT NULL DEFAULT '',
  unit TEXT NOT NULL DEFAULT 'Unit',
  moq TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  is_popular BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_company ON public.products(company_id);

-- 12. CERTIFICATIONS
CREATE TABLE IF NOT EXISTS public.company_certifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  certificate_number TEXT NOT NULL DEFAULT '',
  issuing_authority TEXT NOT NULL DEFAULT '',
  issue_date DATE,
  expiry_date DATE,
  image_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_certs_company ON public.company_certifications(company_id);

-- 13. ENQUIRIES / LEADS
CREATE TABLE IF NOT EXISTS public.enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  customer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status public.enquiry_status_enum NOT NULL DEFAULT 'new',
  ai_lead_score INTEGER NOT NULL DEFAULT 50 CHECK (ai_lead_score BETWEEN 0 AND 100),
  ai_priority TEXT NOT NULL DEFAULT 'Standard',
  ai_tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_enquiries_company ON public.enquiries(company_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_customer ON public.enquiries(customer_id);

-- 14. CUSTOMER FAVOURITES
CREATE TABLE IF NOT EXISTS public.favourites (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, company_id)
);

-- 15. SPONSORED KEYWORD PLACEMENTS (Admin)
CREATE TABLE IF NOT EXISTS public.keyword_placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  keyword TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 1,
  start_date DATE NOT NULL,
  expiry_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 16. AUTOMATIC UPDATED_AT TRIGGERS
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated ON public.profiles;
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_companies_updated ON public.companies;
CREATE TRIGGER trg_companies_updated BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_branches_updated ON public.company_branches;
CREATE TRIGGER trg_branches_updated BEFORE UPDATE ON public.company_branches FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated ON public.products;
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

DROP TRIGGER IF EXISTS trg_enquiries_updated ON public.enquiries;
CREATE TRIGGER trg_enquiries_updated BEFORE UPDATE ON public.enquiries FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 17. CSV STAGING TABLE FOR ONE-SHOT 1,000-ROW IMPORT
CREATE TABLE IF NOT EXISTS public.staging_companies_csv (
  id BIGSERIAL PRIMARY KEY,
  name TEXT,
  business_type TEXT,
  category_name TEXT,
  short_profile TEXT,
  description TEXT,
  year_established TEXT,
  employee_count TEXT,
  phone TEXT,
  whatsapp TEXT,
  email TEXT,
  website TEXT,
  contact_person_name TEXT,
  contact_person_designation TEXT,
  address_line TEXT,
  area TEXT,
  city TEXT,
  district TEXT,
  pincode TEXT,
  certifications TEXT,
  keywords_primary TEXT,
  keywords_secondary TEXT,
  keywords_third TEXT,
  payment_plan TEXT DEFAULT 'free',
  imported BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.process_csv_import_batch(p_batch_name TEXT DEFAULT 'Marketing 1000 Upload')
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_batch_id UUID;
  v_row RECORD;
  v_comp_id UUID;
  v_cat_id UUID;
  v_count INTEGER := 0;
  v_slug TEXT;
BEGIN
  INSERT INTO public.import_batches (batch_name, source_file)
  VALUES (p_batch_name, 'staging_companies_csv')
  RETURNING id INTO v_batch_id;

  FOR v_row IN SELECT * FROM public.staging_companies_csv WHERE imported = false LOOP
    v_slug := public.slugify_text(v_row.name) || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);

    INSERT INTO public.companies (
      owner_id, import_batch_id, name, slug, business_type, short_profile, description,
      year_established, employee_count, phone, whatsapp, email, website,
      keywords_primary, keywords_secondary, keywords_third, payment_plan, status, is_claimed
    ) VALUES (
      NULL,
      v_batch_id,
      COALESCE(NULLIF(btrim(v_row.name), ''), 'Coimbatore Enterprise'),
      v_slug,
      COALESCE(NULLIF(btrim(v_row.business_type), ''), 'Manufacturer'),
      COALESCE(v_row.short_profile, ''),
      COALESCE(v_row.description, ''),
      CASE WHEN v_row.year_established ~ '^\d{4}$' THEN v_row.year_established::integer ELSE NULL END,
      COALESCE(v_row.employee_count, ''),
      COALESCE(v_row.phone, ''),
      COALESCE(v_row.whatsapp, ''),
      COALESCE(v_row.email, ''),
      COALESCE(v_row.website, ''),
      (SELECT COALESCE(array_agg(btrim(x)), '{}') FROM unnest(string_to_array(COALESCE(v_row.keywords_primary, ''), ',')) WITH ORDINALITY t(x, ord) WHERE btrim(x) <> '' AND ord <= 3),
      (SELECT COALESCE(array_agg(btrim(x)), '{}') FROM unnest(string_to_array(COALESCE(v_row.keywords_secondary, ''), ',')) WITH ORDINALITY t(x, ord) WHERE btrim(x) <> '' AND ord <= 5),
      (SELECT COALESCE(array_agg(btrim(x)), '{}') FROM unnest(string_to_array(COALESCE(v_row.keywords_third, ''), ',')) WITH ORDINALITY t(x, ord) WHERE btrim(x) <> '' AND ord <= 10),
      CASE WHEN lower(COALESCE(v_row.payment_plan, 'free')) IN ('free','silver','gold','platinum') THEN lower(v_row.payment_plan)::public.payment_plan_enum ELSE 'free'::public.payment_plan_enum END,
      'approved',
      false
    )
    RETURNING id INTO v_comp_id;

    INSERT INTO public.company_branches (company_id, is_primary, address_line, area, city, district, state, pincode)
    VALUES (
      v_comp_id, true, COALESCE(v_row.address_line, ''), COALESCE(v_row.area, ''),
      COALESCE(NULLIF(btrim(v_row.city), ''), 'Coimbatore'),
      COALESCE(NULLIF(btrim(v_row.district), ''), 'Coimbatore'),
      'Tamil Nadu', COALESCE(v_row.pincode, '')
    );

    IF COALESCE(btrim(v_row.contact_person_name), '') <> '' OR COALESCE(btrim(v_row.phone), '') <> '' THEN
      INSERT INTO public.company_contacts (company_id, name, designation, phone, email, is_primary)
      VALUES (
        v_comp_id,
        COALESCE(NULLIF(btrim(v_row.contact_person_name), ''), 'Business Desk'),
        COALESCE(v_row.contact_person_designation, ''),
        COALESCE(v_row.phone, ''), COALESCE(v_row.email, ''), true
      );
    END IF;

    IF COALESCE(btrim(v_row.category_name), '') <> '' THEN
      SELECT id INTO v_cat_id FROM public.categories WHERE lower(name) = lower(btrim(v_row.category_name)) LIMIT 1;
      IF v_cat_id IS NOT NULL THEN
        INSERT INTO public.company_categories (company_id, category_id) VALUES (v_comp_id, v_cat_id) ON CONFLICT DO NOTHING;
      END IF;
    END IF;

    UPDATE public.staging_companies_csv SET imported = true WHERE id = v_row.id;
    v_count := v_count + 1;
  END LOOP;

  UPDATE public.import_batches SET total_rows = v_count, imported_rows = v_count WHERE id = v_batch_id;
  RETURN v_count;
END;
$$;

-- 18. PHASE 1 NO-SMS HELPER: LOGIN USING EITHER EMAIL OR MOBILE NUMBER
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

  SELECT lower(email) INTO v_email
  FROM public.profiles
  WHERE phone_e164 = v_phone
  LIMIT 1;

  RETURN v_email;
END;
$$;

-- 19. PUBLIC MASKED SEARCH RPC (1,000+ LISTINGS + HIDDEN PAID WEIGHTED SHUFFLING)
CREATE OR REPLACE FUNCTION public.search_companies(
  p_query TEXT DEFAULT '',
  p_location TEXT DEFAULT '',
  p_category_id UUID DEFAULT NULL,
  p_business_type TEXT DEFAULT NULL,
  p_verified_only BOOLEAN DEFAULT false,
  p_min_rating NUMERIC DEFAULT 0,
  p_sort_by TEXT DEFAULT 'relevance',
  p_shuffle_seed TEXT DEFAULT '101',
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 6
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  slug TEXT,
  business_type TEXT,
  logo_url TEXT,
  cover_url TEXT,
  masked_phone TEXT,
  is_verified BOOLEAN,
  rating NUMERIC,
  review_count INTEGER,
  profile_views INTEGER,
  area TEXT,
  city TEXT,
  pincode TEXT,
  primary_category_id UUID,
  primary_category_name TEXT,
  matched_kw_tier TEXT,
  total_count BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_q TEXT := lower(btrim(COALESCE(p_query, '')));
  v_loc TEXT := lower(btrim(COALESCE(p_location, '')));
  v_offset INTEGER := GREATEST(0, (GREATEST(1, p_page) - 1) * GREATEST(1, p_page_size));
BEGIN
  RETURN QUERY
  WITH base AS (
    SELECT
      c.id,
      c.name,
      c.slug,
      c.business_type,
      c.logo_url,
      c.cover_url,
      public.mask_phone_last5(c.phone) AS masked_phone,
      c.is_verified,
      c.rating,
      c.review_count,
      c.profile_views,
      c.created_at,
      (c.payment_plan <> 'free' AND (c.paid_until IS NULL OR c.paid_until >= CURRENT_DATE)) AS is_active_paid,
      CASE c.payment_plan WHEN 'platinum' THEN 3 WHEN 'gold' THEN 2 WHEN 'silver' THEN 1 ELSE 0 END AS plan_weight,
      COALESCE(b.area, '') AS area,
      COALESCE(b.city, 'Coimbatore') AS city,
      COALESCE(b.pincode, '') AS pincode,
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
      SELECT br.area, br.city, br.pincode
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
      LIMIT 1
    ) cat ON true
    WHERE c.status = 'approved'
      AND (NOT p_verified_only OR c.is_verified = true)
      AND (p_business_type IS NULL OR p_business_type = '' OR c.business_type = p_business_type)
      AND (p_min_rating <= 0 OR COALESCE(c.rating, 0) >= p_min_rating)
      AND (p_category_id IS NULL OR EXISTS (SELECT 1 FROM public.company_categories cc WHERE cc.company_id = c.id AND cc.category_id = p_category_id))
      AND (
        v_loc = ''
        OR EXISTS (
          SELECT 1 FROM public.company_branches br
          WHERE br.company_id = c.id
            AND (lower(br.area) LIKE '%' || v_loc || '%' OR lower(br.city) LIKE '%' || v_loc || '%' OR br.pincode LIKE '%' || v_loc || '%')
        )
      )
      AND (
        v_q = ''
        OR lower(c.name) LIKE '%' || v_q || '%'
        OR lower(c.short_profile) LIKE '%' || v_q || '%'
        OR lower(c.description) LIKE '%' || v_q || '%'
        OR EXISTS (SELECT 1 FROM unnest(c.keywords_primary || c.keywords_secondary || c.keywords_third) kw WHERE lower(kw) LIKE '%' || v_q || '%')
        OR EXISTS (SELECT 1 FROM public.products pr WHERE pr.company_id = c.id AND lower(pr.name) LIKE '%' || v_q || '%')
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
    r.id, r.name, r.slug, r.business_type, r.logo_url, r.cover_url,
    r.masked_phone, r.is_verified, r.rating, r.review_count, r.profile_views,
    r.area, r.city, r.pincode, r.primary_category_id, r.primary_category_name,
    r.matched_kw_tier, r.total_count
  FROM ranked r
  ORDER BY
    CASE WHEN p_sort_by = 'recent' THEN extract(epoch FROM r.created_at) END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'rating_desc' THEN COALESCE(r.rating, 0) END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'name_asc' THEN r.name END ASC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' THEN r.is_active_paid END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' AND r.is_active_paid THEN r.paid_shuffle_score END DESC NULLS LAST,
    CASE WHEN p_sort_by = 'relevance' AND NOT r.is_active_paid THEN (r.kw_weight * 20 + CASE WHEN r.is_verified THEN 5 ELSE 0 END + COALESCE(r.rating, 0)) END DESC NULLS LAST,
    r.created_at DESC
  LIMIT GREATEST(1, p_page_size)
  OFFSET v_offset;
END;
$$;

-- Increment profile views atomically
CREATE OR REPLACE FUNCTION public.increment_company_views(p_company_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.companies SET profile_views = profile_views + 1 WHERE id = p_company_id;
END;
$$;

-- 20. ROLE HELPER FUNCTIONS FOR RLS
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_staff_or_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role IN ('staff', 'admin'));
$$;

-- Guard trigger blocking non-admin edits to verification, featured & payment plan
CREATE OR REPLACE FUNCTION public.guard_company_moderation_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
      NEW.is_verified := false;
      NEW.verified_by := NULL;
      NEW.verified_by_name := '';
      NEW.verified_at := NULL;
      NEW.is_trusted := false;
      NEW.is_featured := false;
      NEW.payment_plan := 'free';
      NEW.paid_until := NULL;
      NEW.status := 'approved';
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.is_verified := OLD.is_verified;
      NEW.verified_by := OLD.verified_by;
      NEW.verified_by_name := OLD.verified_by_name;
      NEW.verified_at := OLD.verified_at;
      NEW.is_trusted := OLD.is_trusted;
      NEW.is_featured := OLD.is_featured;
      NEW.payment_plan := OLD.payment_plan;
      NEW.paid_until := OLD.paid_until;
      NEW.status := OLD.status;
    END IF;
  ELSIF NEW.is_verified = true AND (TG_OP = 'INSERT' OR OLD.is_verified = false) THEN
    NEW.verified_at := COALESCE(NEW.verified_at, now());
    NEW.verified_by := COALESCE(NEW.verified_by, (SELECT auth.uid()));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_company_moderation ON public.companies;
CREATE TRIGGER trg_guard_company_moderation
  BEFORE INSERT OR UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.guard_company_moderation_fields();

-- 21. ROW-LEVEL SECURITY (RLS) POLICIES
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

CREATE POLICY "profiles_select" ON public.profiles
  FOR SELECT USING ((SELECT auth.uid()) = id OR public.is_staff_or_admin());
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING ((SELECT auth.uid()) = id OR public.is_admin())
  WITH CHECK ((SELECT auth.uid()) = id OR public.is_admin());

CREATE POLICY "categories_public_read" ON public.categories FOR SELECT USING (true);
CREATE POLICY "categories_admin_write" ON public.categories FOR ALL USING (public.is_admin());

CREATE POLICY "companies_read" ON public.companies
  FOR SELECT USING (
    status = 'approved' OR owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin()
  );

CREATE POLICY "companies_insert" ON public.companies
  FOR INSERT WITH CHECK (
    (SELECT auth.uid()) IS NOT NULL
    AND (
      owner_id = (SELECT auth.uid())
      OR (owner_id IS NULL AND public.is_staff_or_admin())
      OR public.is_admin()
    )
  );

CREATE POLICY "companies_update" ON public.companies
  FOR UPDATE USING (
    owner_id = (SELECT auth.uid())
    OR (owner_id IS NULL AND public.is_staff_or_admin())
    OR public.is_admin()
  );

CREATE POLICY "companies_delete" ON public.companies
  FOR DELETE USING (public.is_admin());

CREATE POLICY "branches_select" ON public.company_branches FOR SELECT USING (true);
CREATE POLICY "branches_write" ON public.company_branches FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.companies c WHERE c.id = company_id
      AND (c.owner_id = (SELECT auth.uid()) OR (c.owner_id IS NULL AND public.is_staff_or_admin()) OR public.is_admin())
  ));

CREATE POLICY "contacts_select" ON public.company_contacts FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.companies c WHERE c.id = company_id
      AND (c.status = 'approved' OR c.owner_id = (SELECT auth.uid()) OR public.is_staff_or_admin())
  ));
CREATE POLICY "contacts_write" ON public.company_contacts FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.companies c WHERE c.id = company_id
      AND (c.owner_id = (SELECT auth.uid()) OR (c.owner_id IS NULL AND public.is_staff_or_admin()) OR public.is_admin())
  ));

CREATE POLICY "company_categories_select" ON public.company_categories FOR SELECT USING (true);
CREATE POLICY "company_categories_write" ON public.company_categories FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.companies c WHERE c.id = company_id
      AND (c.owner_id = (SELECT auth.uid()) OR (c.owner_id IS NULL AND public.is_staff_or_admin()) OR public.is_admin())
  ));

CREATE POLICY "products_select" ON public.products FOR SELECT USING (true);
CREATE POLICY "products_write" ON public.products FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.companies c WHERE c.id = company_id
      AND (c.owner_id = (SELECT auth.uid()) OR (c.owner_id IS NULL AND public.is_staff_or_admin()) OR public.is_admin())
  ));

CREATE POLICY "certs_select" ON public.company_certifications FOR SELECT USING (true);
CREATE POLICY "certs_write" ON public.company_certifications FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.companies c WHERE c.id = company_id
      AND (c.owner_id = (SELECT auth.uid()) OR (c.owner_id IS NULL AND public.is_staff_or_admin()) OR public.is_admin())
  ));

CREATE POLICY "enquiries_insert_public" ON public.enquiries FOR INSERT WITH CHECK (true);
CREATE POLICY "enquiries_select_scoped" ON public.enquiries FOR SELECT USING (
  customer_id = (SELECT auth.uid())
  OR public.is_staff_or_admin()
  OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = company_id AND c.owner_id = (SELECT auth.uid()))
);
CREATE POLICY "enquiries_update_scoped" ON public.enquiries FOR UPDATE USING (
  public.is_staff_or_admin()
  OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = company_id AND c.owner_id = (SELECT auth.uid()))
);

CREATE POLICY "favourites_own_all" ON public.favourites
  FOR ALL USING (user_id = (SELECT auth.uid()));

CREATE POLICY "import_batches_staff_admin" ON public.import_batches
  FOR ALL USING (public.is_staff_or_admin());
CREATE POLICY "staging_csv_admin_only" ON public.staging_companies_csv
  FOR ALL USING (public.is_admin());
CREATE POLICY "keyword_placements_admin_only" ON public.keyword_placements
  FOR ALL USING (public.is_admin());

-- 22. RPC PERMISSIONS
GRANT EXECUTE ON FUNCTION public.resolve_login_email(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_companies(TEXT, TEXT, UUID, TEXT, BOOLEAN, NUMERIC, TEXT, TEXT, INTEGER, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_company_views(UUID) TO anon, authenticated;

-- 23. SUPABASE STORAGE BUCKET
INSERT INTO storage.buckets (id, name, public)
VALUES ('business-media', 'business-media', true)
ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  CREATE POLICY "media_public_read" ON storage.objects FOR SELECT USING (bucket_id = 'business-media');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "media_auth_upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'business-media' AND (SELECT auth.uid()) IS NOT NULL);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
