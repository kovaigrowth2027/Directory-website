-- ============================================================================
-- KOVAIGROWTH — SAFE TEST DATA CLEANUP SCRIPT (MANUAL RUN ONLY)
-- Targets ONLY dummy listings whose company name begins with 'TEST ONLY -'
-- Does NOT touch real businesses, profiles, or auth.users accounts.
--
-- INSTRUCTIONS:
--   1. Run Section A first (read-only preview) to verify exact matched records.
--   2. Run Section B in Supabase SQL Editor. It ends in ROLLBACK by default for safety.
--   3. Once satisfied with the verified counts in Section B, replace ROLLBACK with COMMIT.
-- ============================================================================

-- ============================================================================
-- SECTION A: READ-ONLY PREVIEW (Run first before deleting anything)
-- ============================================================================
SELECT
  COUNT(*) AS matched_test_companies,
  MIN(created_at) AS earliest_test_created,
  MAX(created_at) AS latest_test_created
FROM public.companies
WHERE name ILIKE 'TEST ONLY -%';

SELECT id, name, slug, status, import_batch_id, created_at
FROM public.companies
WHERE name ILIKE 'TEST ONLY -%'
ORDER BY created_at DESC
LIMIT 50;

SELECT COUNT(*) AS matched_staging_rows
FROM public.staging_companies_csv
WHERE name ILIKE 'TEST ONLY -%';

-- Related records impact preview
WITH test_ids AS (
  SELECT id FROM public.companies WHERE name ILIKE 'TEST ONLY -%'
)
SELECT
  (SELECT COUNT(*) FROM public.company_branches WHERE company_id IN (SELECT id FROM test_ids)) AS branches_to_delete,
  (SELECT COUNT(*) FROM public.company_contacts WHERE company_id IN (SELECT id FROM test_ids)) AS contacts_to_delete,
  (SELECT COUNT(*) FROM public.company_categories WHERE company_id IN (SELECT id FROM test_ids)) AS category_links_to_delete,
  (SELECT COUNT(*) FROM public.products WHERE company_id IN (SELECT id FROM test_ids)) AS products_to_delete,
  (SELECT COUNT(*) FROM public.company_certifications WHERE company_id IN (SELECT id FROM test_ids)) AS certifications_to_delete,
  (SELECT COUNT(*) FROM public.enquiries WHERE company_id IN (SELECT id FROM test_ids)) AS enquiries_to_delete,
  (SELECT COUNT(*) FROM public.favourites WHERE company_id IN (SELECT id FROM test_ids)) AS favourites_to_delete,
  (SELECT COUNT(*) FROM public.keyword_placements WHERE company_id IN (SELECT id FROM test_ids)) AS keyword_placements_to_delete,
  (SELECT COUNT(*) FROM public.company_claim_requests WHERE company_id IN (SELECT id FROM test_ids)) AS claim_requests_to_delete;

-- ============================================================================
-- SECTION B: TRANSACTIONAL CLEANUP
-- Safety guard: defaults to ROLLBACK. Change final line to COMMIT to apply.
-- ============================================================================
BEGIN;

CREATE TEMP TABLE _tmp_test_company_ids ON COMMIT DROP AS
SELECT id, import_batch_id
FROM public.companies
WHERE name ILIKE 'TEST ONLY -%';

-- Delete matching dummy rows from staging table
DELETE FROM public.staging_companies_csv
WHERE name ILIKE 'TEST ONLY -%';

-- Delete related records explicitly using matched test company IDs (before deleting parent rows)
DELETE FROM public.company_claim_requests WHERE company_id IN (SELECT id FROM _tmp_test_company_ids);
DELETE FROM public.keyword_placements WHERE company_id IN (SELECT id FROM _tmp_test_company_ids);
DELETE FROM public.favourites WHERE company_id IN (SELECT id FROM _tmp_test_company_ids);
DELETE FROM public.enquiries WHERE company_id IN (SELECT id FROM _tmp_test_company_ids);
DELETE FROM public.company_certifications WHERE company_id IN (SELECT id FROM _tmp_test_company_ids);
DELETE FROM public.products WHERE company_id IN (SELECT id FROM _tmp_test_company_ids);
DELETE FROM public.company_categories WHERE company_id IN (SELECT id FROM _tmp_test_company_ids);
DELETE FROM public.company_contacts WHERE company_id IN (SELECT id FROM _tmp_test_company_ids);
DELETE FROM public.company_branches WHERE company_id IN (SELECT id FROM _tmp_test_company_ids);

-- Delete matching dummy companies
DELETE FROM public.companies
WHERE id IN (SELECT id FROM _tmp_test_company_ids);

-- Delete ONLY import_batches that were exclusively used by the removed test companies and now have 0 remaining real companies
DELETE FROM public.import_batches ib
WHERE ib.id IN (SELECT DISTINCT import_batch_id FROM _tmp_test_company_ids WHERE import_batch_id IS NOT NULL)
  AND NOT EXISTS (
    SELECT 1 FROM public.companies c WHERE c.import_batch_id = ib.id
  );

-- Verify zero remaining 'TEST ONLY -' rows inside this transaction before committing
SELECT COUNT(*) AS remaining_test_companies
FROM public.companies
WHERE name ILIKE 'TEST ONLY -%';

-- Dry-run check: change ROLLBACK; to COMMIT; once you confirm the output above!
ROLLBACK;
