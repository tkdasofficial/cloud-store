# Roadmap & Project Status

## Completed

- [x] **GitHub Migration**: Migrated `tkdasofficial/cloud-store` to Vite + React 19 + TypeScript 7 on port 3000 with `.env.example` and clean dependency setup.
- [x] **Global UI Decluttering**:
  - Removed all footers across the entire app (deleted `PublicFooter.tsx`, stripped `AuthShell` footer).
  - Removed all breadcrumbs and redundant category/hero headings.
  - Streamlined copy across `SearchPage`, `ProductCard`, `LibraryPages`, `CategoryFilterPage`, `CreatorPage`, and `FaqPage`.
- [x] **Product Details & About Restructuring**:
  - Main page order: Hero/upper → What is New (static) → About this App (short preview) → Highlights → Requirements → Reviews.
  - Dedicated About sub-page trimmed to **only**: Description, Package Details, and OS Requirements.
- [x] **Search & Voice Flow**:
  - Expanded search bar with left circular Back button, center clean input (`enterKeyHint="search"`, no X clear button), and right circular Mic button (`useVoiceSearch.ts` via Web Speech API).
  - Matched layout on `SearchResultsPage`.
- [x] **Unified Circular Back Buttons**:
  - Standardized all back buttons (`GlobalHeader`, `SearchPage`, `SearchResultsPage`, `FaqPage`, `AuthShell`, `AdminLayout`) to `44px × 44px` circular buttons matching the search bar back button.
- [x] **Supabase CLI Setup**:
  - Installed/verified Supabase CLI `3.8.0`, saved PAT in gitignored `.env.local`, linked workspace to `HEAVEN` (`dmefngokavfhliyzxqjm`).
- [x] **Canonical Product ID URLs & `/product/:id` Removal**:
  - Enforced `/{category}/id=[12-CHAR-PID]` (`apps`, `games`, `books`, `assets`) in `getProductPath()`, `parseProductRoute()`, SEO metadata, sitemaps, and admin previews.
  - Verified live `public.products` enforces `NOT NULL`, `UNIQUE`, `CHECK` format constraint, and `DEFAULT public.generate_product_pid()`.
  - Removed `/product/:id` link flow from route parsing, `LibraryPages`, `productSync.ts`, comments, and unit tests.
- [x] **Agent Memory Folder**:
  - Created `.AGENTS/` (`INDEX.md`, `DESIGN.md`, `RULES.md`, `BACKEND.md`, `ROUTES.md`, `BUILD.md`, `DEPLOYMENT.md`, `ROADMAP.md`).
- [x] **Firebase Spark Static Hosting Live & Deployment Rules Saved**:
  - Deployed `artifacts/static/` (54 files) to **https://heavencloudstore.web.app** (project `heavencloudstore`).
  - Secured uploaded Admin SDK JSON outside `public/` into gitignored `.secrets/`, hardened `.gitignore` and `firebase.json` ignore rules, added `npm run build:static` & `npm run deploy:firebase`, and saved full rules in `.AGENTS/DEPLOYMENT.md` & `.AGENTS/RULES.md`.

## Pending / Needs Confirmation

- [ ] **Rotate Exposed Firebase Key**: Revoke & delete key `4b3b20ec2a` in *Firebase Console → Project Settings → Service accounts* (since it was shared in chat and initially uploaded under `public/`).
- [ ] **Supabase Dashboard Redirect URL**: Confirm `https://heavencloudstore.web.app/**` is listed in *Supabase Dashboard → Authentication → URL Configuration*.
- [ ] **Push SEO Migration**: Local migration `supabase/migrations/20261230000000_seo_fields.sql` is not yet applied to production `HEAVEN`. Run `npx supabase db push --remote` only after explicit user approval.
- [ ] **Deploy Updated Edge Functions**: If `supabase/functions/_shared/productSync.ts` changes should go live, deploy via `npx supabase functions deploy` after user approval.

## Next / Future Ideas

- [ ] Add multi-item catalog QA across all 4 categories (`apps`, `games`, `books`, `assets`) verifying unique PIDs, artwork, download streaming, and review flows.
- [ ] Keep `src/utils/storeLogic.test.ts` updated alongside any route, search, filter, auth, or SEO updates.
- [ ] Consider deleting stale `bun.lock` if the project standardizes strictly on `npm`.
- [ ] Audit `api/render.ts` and `public/sitemap.xml` after adding more products to confirm all indexed URLs match `/{category}/id=[12-CHAR-PID]`.
