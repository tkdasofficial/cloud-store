# Backend Architecture (Supabase + Drive + Vercel API)

## Supabase Project

- **Project Name**: `HEAVEN`
- **Project Ref**: `dmefngokavfhliyzxqjm`
- **Region**: `ap-northeast-1` (Northeast Asia — Tokyo)
- **URL**: `https://dmefngokavfhliyzxqjm.supabase.co`
- **Public Config File**: `supabase/config/index.ts` (exports `SUPABASE_LINK_CONFIG`, `PUBLIC_ENV`, and `supabase` client using public anon/publishable keys only)
- **CLI Config**: `supabase/config.jsonc` (`supabase` CLI `3.8.0` installed locally in `package.json`)
- **CLI Auth**: Stored in `.env.local` as `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_REF` (never committed; ignored by `.gitignore`)

To run authenticated CLI commands locally in POSIX shell (`/usr/bin/sh`):
```sh
set -a && . ./.env.local && set +a && npx supabase <command>
```

## Database Tables (`public` schema)

`admin_logs`, `admin_otp_challenges`, `admin_verified_sessions`, `auth_email_otps`, `collections`, `downloads`, `drive_sync_audits`, `drive_upload_sessions`, `faq_items`, `product_categories`, `product_media`, `product_reports`, `product_reviews`, `product_types`, `product_versions`, `products`, `profiles`, `purchases`, `store_config`, `support_requests`, `user_settings`, `wishlists`

## Product ID (`product_code`) Contract

Enforced by migration `20261229000000_add_product_code_pid.sql`:
- Column: `public.products.product_code` (`text NOT NULL`)
- Generator: `public.generate_product_pid()` — cryptographically random 12-char uppercase alphanumeric string guaranteed to contain at least one letter (`[A-Z]`) and one digit (`[0-9]`).
- Constraints:
  - `DEFAULT public.generate_product_pid()`
  - Unique index: `products_product_code_key`
  - Check constraint: `products_product_code_format_chk` (`^[A-Z0-9]{12}$`, `~ '[A-Z]'`, `~ '[0-9]'`)
- Edge Function enforcement: `supabase/functions/drive-admin/index.ts` preserves an existing valid `product_code` on updates and generates a collision-free one on creates.
- `product.json` Drive sync: `supabase/functions/_shared/productSync.ts` outputs `productCode` and `canonicalPath: "/{category}/id={product_code}"` (fallback `/{category}`).
- Frontend mapping: `src/utils/supabaseMappers.ts` maps `product_code` → `product.productCode` (uppercased).

## Migrations (`supabase/migrations/`)

| File | Remote Status |
| --- | --- |
| `20261211000000_cloud_store_schema.sql` | Applied |
| `20261211000001_admin_auth_security.sql` | Applied |
| `20261211000002_grant_service_role_and_fix_trigger.sql` | Applied |
| `20261211000003_drive_backend_schema.sql` | Applied |
| `20261211000004_admin_panel_backend.sql` | Applied |
| `20261212000000_expand_format_support.sql` | Applied |
| `20261224000000_unified_auth_legal_faq_support.sql` | Applied |
| `20261229000000_add_product_code_pid.sql` | Applied |
| `20261229010000_enhance_product_reviews.sql` | Applied |
| `20261230000000_seo_fields.sql` | **Pending** (local only; push only when approved) |

## Supabase Edge Functions (`supabase/functions/`)

- `admin-auth-otp` — Admin 2FA OTP challenge & verification
- `user-auth-otp` — User email OTP authentication
- `drive-admin` — Admin CRUD, category/product sync, Google Drive upload sessions, audits
- `drive-media` — Serves product artwork/screenshots from Google Drive (`?id=...`)
- `drive-download` — Authorized streaming package download proxy
- `submit-support` — Support ticket submission
- `_shared/` — Shared helpers: `adminOps.ts`, `cors.ts`, `emailTemplates.ts`, `gdrive.ts`, `mail.ts`, `productSync.ts`, `validation.ts`

*Note: Edge Functions run on Deno 2 and are excluded from the Vite frontend bundle.*

## Vercel Serverless SEO Layer (`api/`)

- `api/render.ts` — Dynamic SSR meta/body injection & canonical redirect (`/{category}/id=[PID]`)
- `api/_seo.ts` — Supabase REST lookups (`slug`, `id`, `product_code`), review summaries, HTML helpers
- `api/sitemap.ts` — Dynamic XML sitemaps using `getProductPath()`
- `api/robots.ts` — Robots directives
- `api/indexnow.ts` — IndexNow submission endpoint
- Rewrites and security/indexing headers are configured in `vercel.json`.
