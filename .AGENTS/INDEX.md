# Cloud Store by HEAVEN — Agent Memory Index

Read this folder before modifying code so architecture, design standards, URL rules, and backend contracts stay consistent across sessions.

## Documents

1. **[RULES.md](./RULES.md)** — Non-negotiable product, UI, routing, security, and workflow rules.
2. **[DESIGN.md](./DESIGN.md)** — Monochrome/App Store design tokens, typography, global button specs, page layouts, and copy minimalism rules.
3. **[ROUTES.md](./ROUTES.md)** — Canonical URL structure (`/{category}/id=[12-CHAR-PID]`), search flow, account/auth/admin routes, and back-navigation rules.
4. **[BACKEND.md](./BACKEND.md)** — Supabase project reference, tables, migrations, Edge Functions, Product ID enforcement, Google Drive sync, and Vercel SEO API handlers.
5. **[BUILD.md](./BUILD.md)** — Rules, regulations, and system flow for building TypeScript + React into static HTML + JS + CSS under `artifacts/static/`.
6. **[DEPLOYMENT.md](./DEPLOYMENT.md)** — Firebase Hosting website deployment config, SPA rewrites, security/SEO headers, and release flow.
7. **[SECRETS.md](./SECRETS.md)** — Rules for preserving local secrets safely, allowed paths/permissions, and strict `git push` restrictions.
8. **[ROADMAP.md](./ROADMAP.md)** — Completed upgrades, pending operational items, and upcoming priorities.

## Quick Stack Snapshot

- **App Name**: Cloud Store (by HEAVEN)
- **Production URL**: `https://heavencloudstore.vercel.app`
- **Frontend**: React 19, Vite 8, TypeScript 7, Tailwind CSS v4 (`@import "tailwindcss";`), `lucide-react`, `motion`
- **Backend**: Supabase (Postgres + Auth + Deno Edge Functions) — project `HEAVEN` (`dmefngokavfhliyzxqjm`, `ap-northeast-1`)
- **Storage & Delivery**: Google Drive proxied via Supabase Edge Functions (`drive-admin`, `drive-media`, `drive-download`)
- **Hosting / SSR SEO**: Vercel (`vercel.json` + `/api/*` serverless handlers)
- **Key Entry Points**:
  - `src/App.tsx` — Root router, lazy routes, `ProductRouteView` canonical redirect
  - `src/context/StoreContext.tsx` — Catalog, auth, downloads, wishlist, search state, smart history stack
  - `src/utils/productUrl.ts` — Canonical Product ID URL builder & route parser
  - `src/utils/navigation.ts` — Route classification, back-action resolver, nav visibility
  - `src/utils/supabaseMappers.ts` — DB row sanitizers/mappers
  - `supabase/config/index.ts` — Self-contained public Supabase client config (anon/publishable keys only)

## Verification Commands

- Type check: `npm run lint` (`tsc --noEmit`)
- Build: `npm run build` (`vite build`)
- Unit tests: `npx tsx --test src/utils/storeLogic.test.ts`
