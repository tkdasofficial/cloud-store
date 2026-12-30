-- Add optional SEO override, product metadata, trailer, and malware scan status columns
-- Safe & idempotent migration for public.products

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS seo_title text,
  ADD COLUMN IF NOT EXISTS seo_description text,
  ADD COLUMN IF NOT EXISTS isbn text,
  ADD COLUMN IF NOT EXISTS trailer_url text,
  ADD COLUMN IF NOT EXISTS usage_rights text,
  ADD COLUMN IF NOT EXISTS compatibility text,
  ADD COLUMN IF NOT EXISTS engine_or_tool text,
  ADD COLUMN IF NOT EXISTS malware_scan_status text;

-- Enforce valid malware scan status values when present
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_malware_scan_status_check'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_malware_scan_status_check
      CHECK (
        malware_scan_status IS NULL
        OR malware_scan_status IN ('pending', 'clean', 'flagged', 'skipped')
      );
  END IF;
END $$;

-- Helpful index for public slug lookups per product type
CREATE INDEX IF NOT EXISTS idx_products_category_slug_published
  ON public.products (category, slug)
  WHERE status = 'published';
