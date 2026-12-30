# Static Build Rules & System Flow (`artifacts/static/`)

This document defines the exact rules, pipeline, and output contract for compiling **Cloud Store by HEAVEN** (TypeScript + React 19 + Tailwind CSS v4 + Vite 8) into a standalone **Static HTML + JS + CSS** bundle stored in **`artifacts/static/`**.

## 1. Current Default vs. Static Artifact Output

| Target | Command / Tool | Output Directory | Purpose |
| --- | --- | --- | --- |
| Default Dev / Preview / Vercel | `npm run build` (`vite build`) | `dist/` | Standard preview & Vercel build (`api/` SSR + static assets) |
| Static Firebase Artifact | `npm run build:static` (`vite build --outDir artifacts/static --emptyOutDir`) | `artifacts/static/` | Pure static HTML + JS + CSS bundle ready for Firebase Spark Hosting |

> **Important**: Never break `dist/` when building for preview/Vercel. `npm run build:static` isolates output under `artifacts/static/` so both targets stay clean and deterministic.

## 2. TypeScript & Vite Compilation Rules

- **TypeScript (`tsconfig.json`)**:
  - `target`: `ES2022`, `module`: `ESNext`, `moduleResolution`: `bundler`, `jsx`: `react-jsx`, `noEmit`: `true`
  - `exclude`: `["dist", "supabase/functions"]` (also avoid linting/scanning generated `artifacts/static/` files)
  - Deno Edge Functions in `supabase/functions/` MUST never be imported into `src/` (except pure shared validators with zero Deno globals, e.g., `supabase/functions/_shared/validation.ts`).
- **Vite (`vite.config.ts`)**:
  - Plugins: `@vitejs/plugin-react`, `@tailwindcss/vite`, and `copy-unbundled-src-assets` (uses `configResolved` to resolve Vite's actual `build.outDir`, so both `dist/` and `artifacts/static/` automatically receive `src/assets/`).
  - Asset directory: `build.assetsDir: "_static"` → hashed JS/CSS chunks emit to `artifacts/static/_static/`.
- **Environment Variable Safety**:
  - Only `VITE_*` variables are exposed to browser bundles by Vite.
  - **NEVER** prefix `SUPABASE_ACCESS_TOKEN`, `SUPABASE_SERVICE_ROLE_KEY`, SMTP passwords, Google OAuth tokens, or API secrets with `VITE_`.
  - Public Supabase client config is self-contained in `supabase/config/index.ts` (anon/publishable keys only; RLS enforces access).

## 3. End-to-End Static Build Flow

```text
1. Clean & Verify Source
   ├── npm run lint                              (tsc --noEmit — zero TS errors)
   └── npx tsx --test src/utils/storeLogic.test.ts (all unit tests pass)

2. Build Static Bundle -> artifacts/static/
   └── npx vite build --outDir artifacts/static --emptyOutDir
       ├── Transforms TSX/TS -> optimized, tree-shaken ES modules (JS)
       ├── Compiles Tailwind CSS v4 -> minified static CSS
       ├── Processes index.html -> injects hashed <script> & <link> tags
       ├── Copies public/ assets (icon, manifest, robots.txt, sitemap.xml, og-default.jpg)
       └── Outputs hashed chunks under artifacts/static/_static/

3. Verify Asset Copy
   └── Ensure any unbundled assets referenced via /src/assets/... exist in artifacts/static/src/assets/

4. Post-Build Artifact Audit
   ├── Confirm artifacts/static/index.html exists
   ├── Confirm artifacts/static/_static/*.js and *.css exist
   ├── Confirm NO .env*, NO sbp_* PATs, NO service-role keys, NO source maps with secrets exist in artifacts/static/
   └── Confirm routing works cleanly for SPA deep links (/apps/id=..., /games/id=..., /books/id=..., /assets/id=..., /search, /security)
```

## 4. Expected `artifacts/static/` Directory Layout

```text
artifacts/static/
├── index.html                  # SPA entry HTML with hashed JS/CSS references
├── _static/                    # Hashed JS chunks, vendor bundles, compiled CSS
│   ├── index-[hash].js
│   ├── index-[hash].css
│   └── [lazy-page]-[hash].js
├── assets/                     # Static files copied from public/assets/
├── cloud-store-icon.png        # App icon / favicon / apple-touch-icon
├── manifest.webmanifest        # Web App Manifest
├── og-default.jpg              # Default OpenGraph social card
├── robots.txt                  # Crawler rules
├── sitemap.xml                 # Static fallback sitemap
└── src/assets/                 # Unbundled assets (when copied)
```

## 5. Build Regulations & Hard Checks

1. **Zero Build Warnings/Errors**: Do not ship a static build if `tsc --noEmit` or `vite build` fails.
2. **No Server-Only Imports in Static Bundle**: `api/*.ts` (Vercel serverless SEO handlers) and `supabase/functions/*` (Deno Edge Functions) are **never** compiled into `artifacts/static/`.
3. **Relative vs. Root-Absolute Paths**: Use root-absolute asset paths (`/cloud-store-icon.png`, `/_static/...`) because deep routes like `/apps/id=7UQRWHAA412U` and `/security/products/:id/edit` require root resolution.
4. **No Secrets in Build Output**: Run a quick scan before deployment:
   ```sh
   grep -rnE 'sbp_|SERVICE_ROLE|PRIVATE KEY' artifacts/static/ && echo "ABORT: secret found" || echo "OK"
   ```
5. **Reproducibility**: Never hand-edit files inside `artifacts/static/`. Always fix source files in `src/` or `public/` and rebuild cleanly.
6. **Git Hygiene**: Keep generated build artifacts (`dist/`, `artifacts/static/`) and `.env*` out of version control unless a specific release workflow explicitly requests archiving them.
7. **SPA Routing Parity**: Because static hosting has no server-side `/api/render.ts`, the host **must** rewrite unknown non-file routes to `/index.html` (see `DEPLOYMENT.md`).
8. **Canonical Product URL Check**: Verify `getProductPath()` emits `/{category}/id=[12-CHAR-PID]` and `/product/:id` remains removed before cutting a release build.
