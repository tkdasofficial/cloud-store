# Project Rules & Constraints

Follow every rule below on all future changes.

## 1. Product URLs & Routing
- Every product MUST have a unique 12-character uppercase alphanumeric Product ID (`product_code`) containing at least one letter (`[A-Z]`) and one digit (`[0-9]`).
- Canonical URLs are strictly:
  - `/apps/id=[12-CHAR-PID]`
  - `/games/id=[12-CHAR-PID]`
  - `/books/id=[12-CHAR-PID]`
  - `/assets/id=[12-CHAR-PID]`
- Always generate product links via `getProductPath(product)` in `src/utils/productUrl.ts`. Never hardcode product URL paths.
- **Do NOT reintroduce `/product/:id` or `/product/:slug`.** That link flow has been permanently removed.
- Legacy category slug paths (`/{category}/{slug}`) are recognized only to redirect to canonical `/{category}/id=[PID]`.

## 2. UI & UX Guardrails
- No footers anywhere in the app.
- No breadcrumbs anywhere in the app.
- Keep copy ultra-minimal; never add redundant titles, tags, or explanatory filler text.
- Keep every back button identical to the circular search bar back button (`44px x 44px`, `rounded-full`, `#F5F5F7` / dark `#1C1C1E`, `ArrowLeft` `18px`, `strokeWidth={2}`).
- Search bar has left Back circle, center input (`type="text"`, `enterKeyHint="search"`), right Mic circle (`44px x 44px`), equal `gap-2.5`, and **no X clear button**.
- Product Details About sub-page contains **only**: Description, Package Details, and OS Requirements.
- Main Product Details page follows the exact order: Hero/upper → What is New → About this App → Highlights → Requirements → Reviews.

## 3. Security & Secrets
- **Never** commit, log, echo, or hardcode private secrets (Supabase PAT `sbp_*`, service-role key, Google OAuth secret/refresh token, SMTP password, Gemini API key).
- Local Supabase CLI credentials live ONLY in `.env.local` (ignored by `.gitignore` via `.env*`). Never prefix private secrets with `VITE_`.
- Never place private credentials in `supabase/config/index.ts` or `.env.example`.
- All privileged mutations must go through verified Supabase Edge Functions with server-side authorization and RLS enforcement.
- Validate inputs strictly, use safe framework bindings (no raw HTML injection), and sanitize URLs via `sanitizeInternalPath()`.

## 4. Git & Deployment Rules
- **No `git push`** unless the user explicitly asks for it in the current turn.
- **Never** deploy to Firebase or push migrations to production Supabase without explicit user approval.
- Live Firebase Spark target is `heavencloudstore` (`https://heavencloudstore.web.app`), serving **`artifacts/static/`** only (see **[BUILD.md](./BUILD.md)** & **[DEPLOYMENT.md](./DEPLOYMENT.md)**).
- **NEVER** place service account JSONs (`*-firebase-adminsdk-*.json`) or `.env*` files inside `public/` or `src/`. Keep local credentials only in `.secrets/` or `.env.local` (both gitignored and ignored by `firebase.json`).
- Always scan `public/` and `artifacts/static/` for secrets (`firebase-adminsdk`, `PRIVATE KEY`, `SERVICE_ROLE`, `sbp_`) before every deployment.
- Keep `Permissions-Policy: microphone=(self)` in `firebase.json` so voice search works over HTTPS.
- Do not touch `api/` (Vercel SSR SEO handlers) or `supabase/functions/` (Deno Edge Functions) unless the task specifically requires it.

## 5. Quality Verification
Before completing code changes, always run:
1. `npm run lint` (`tsc --noEmit`)
2. `npm run build` (`vite build`)
3. `npx tsx --test src/utils/storeLogic.test.ts` (when routing, URL, search, auth, catalog, or SEO logic changes)
