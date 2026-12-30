# Firebase Hosting Website Deployment Guide

This document describes the complete setup, configuration, security headers, caching strategy, and deployment flow for serving **Cloud Store by HEAVEN**'s static bundle (`artifacts/static/`) on **Firebase Hosting**.

> **Architecture Note**: Firebase Hosting serves the **static frontend** (`HTML + JS + CSS`). All backend logic, authentication, database (Postgres + RLS), and Google Drive file proxies remain on **Supabase** (`HEAVEN` — `dmefngokavfhliyzxqjm`, `ap-northeast-1`). Do **not** migrate or overwrite Supabase config unless explicitly requested.

## 1. Prerequisites

- Node.js 20+ and `npm`
- Clean static build in `artifacts/static/` (follow **[BUILD.md](./BUILD.md)**)
- Firebase project created in the Firebase Console
- Firebase CLI installed (locally or via `npx firebase-tools`)
- No secrets committed to Git (`FIREBASE_TOKEN`, `.env.local`, service account JSONs must stay ignored)

## 2. Firebase Configuration (`firebase.json`)

Recommended `firebase.json` for serving `artifacts/static/` with SPA routing, security headers, SEO `X-Robots-Tag` rules (mirroring `vercel.json`), and immutable caching for hashed assets:

```json
{
  "hosting": {
    "public": "artifacts/static",
    "ignore": [
      "firebase.json",
      "**/.*",
      "**/node_modules/**"
    ],
    "rewrites": [
      {
        "source": "**",
        "destination": "/index.html"
      }
    ],
    "headers": [
      {
        "source": "**",
        "headers": [
          { "key": "X-Content-Type-Options", "value": "nosniff" },
          { "key": "X-Frame-Options", "value": "DENY" },
          { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" },
          { "key": "Permissions-Policy", "value": "camera=(), microphone=(self), geolocation=()" }
        ]
      },
      {
        "source": "/index.html",
        "headers": [
          { "key": "Cache-Control", "value": "no-cache, no-store, must-revalidate" }
        ]
      },
      {
        "source": "/_static/**",
        "headers": [
          { "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }
        ]
      },
      {
        "source": "/manifest.webmanifest",
        "headers": [
          { "key": "Content-Type", "value": "application/manifest+json; charset=utf-8" },
          { "key": "Cache-Control", "value": "public, max-age=3600" }
        ]
      },
      {
        "source": "/{cloud-store-icon.png,og-default.jpg}",
        "headers": [
          { "key": "Cache-Control", "value": "public, max-age=86400, stale-while-revalidate=604800" }
        ]
      },
      {
        "source": "/{sitemap.xml,robots.txt}",
        "headers": [
          { "key": "Cache-Control", "value": "public, max-age=3600" }
        ]
      },
      {
        "source": "/security{,/**}",
        "headers": [{ "key": "X-Robots-Tag", "value": "noindex, nofollow" }]
      },
      {
        "source": "/admin{,/**}",
        "headers": [{ "key": "X-Robots-Tag", "value": "noindex, nofollow" }]
      },
      {
        "source": "/auth{,/**}",
        "headers": [{ "key": "X-Robots-Tag", "value": "noindex, nofollow" }]
      },
      {
        "source": "/{account,settings,downloads,purchases,wishlist}",
        "headers": [{ "key": "X-Robots-Tag", "value": "noindex, nofollow" }]
      },
      {
        "source": "/search/results",
        "headers": [{ "key": "X-Robots-Tag", "value": "noindex, follow" }]
      }
    ]
  }
}
```

> **Note on `Permissions-Policy`**: Set `microphone=(self)` (instead of `microphone=()`) so the in-app voice search Mic button works properly on Firebase Hosting!

## 3. Project Binding (`.firebaserc`)

Bind the target Firebase project ID (replace placeholder with the real project ID; never hardcode credentials):

```json
{
  "projects": {
    "default": "<your-firebase-project-id>"
  }
}
```

## 4. Step-by-Step Deployment Flow

```text
1. Pre-Flight Checks
   ├── npm run lint
   ├── npx tsx --test src/utils/storeLogic.test.ts
   └── Confirm Supabase backend & Edge Functions are healthy

2. Build Static Artifact
   └── npx vite build --outDir artifacts/static --emptyOutDir
       (verify artifacts/static/index.html, _static/, and zero leaked secrets)

3. Authenticate Firebase CLI (first time / CI)
   └── npx firebase-tools login
       (CI alternative: store FIREBASE_TOKEN or Workload Identity secret in CI only — never in repo or client bundle)

4. Test Preview Channel (Recommended)
   └── npx firebase-tools hosting:channel:deploy preview --expires 7d
       Verify:
       ├── Home (/), /apps, /games, /books, /assets load cleanly
       ├── Direct deep links (/apps/id=<12-CHAR-PID>) resolve via SPA rewrite
       ├── Legacy slug URLs (/apps/<slug>) redirect to /apps/id=<12-CHAR-PID>
       ├── /product/:id is NOT routed as a valid product link
       ├── Search bar (Back circle + input without X + Mic circle) works
       ├── Voice search permission prompt works over HTTPS
       ├── Supabase catalog, auth OTP, reviews, and Drive downloads work
       └── /security admin panel requires 2FA and returns X-Robots-Tag: noindex, nofollow

5. Production Deploy
   └── npx firebase-tools deploy --only hosting

6. Post-Deploy Verification & Rollback
   ├── Smoke-test live HTTPS domain (desktop + mobile viewport)
   ├── Check browser console for missing assets (404 on /_static/* or /src/assets/*)
   └── If an issue occurs: rollback instantly from Firebase Console → Hosting → Release History → Rollback
```

## 5. Supabase Auth Redirect Allow-List

When attaching a Firebase Hosting domain (`https://<project>.web.app`, `https://<project>.firebaseapp.com`, or custom domain):
1. Update `supabase/config.jsonc` (`auth.site_url` / `auth.additional_redirect_urls`) and the Supabase Dashboard Auth URL Configuration to include the Firebase Hosting origin(s).
2. Verify CORS headers in `supabase/functions/_shared/cors.ts` allow requests from the Firebase Hosting domain.
3. Because Firebase Hosting is purely static (no Vercel `/api/render.ts`, `/api/sitemap.ts`, or `/api/robots.ts`), SEO tags update dynamically on the client via `RouteSeoManager.tsx`, and `public/sitemap.xml` / `public/robots.txt` are served statically. For dynamic SSR HTML injection on crawlers, keep Vercel `/api/*` or attach a Cloud Run / Cloud Function rewrite later.

## 6. Deployment Rules

- **No `git push`** unless explicitly instructed by the user.
- **No secrets in `firebase.json`, `.firebaserc`, `artifacts/static/`, or `src/`.**
- **Always validate on a preview channel** before promoting to the live Hosting channel when shipping major routing or backend changes.
- **Never deploy unbuilt or stale files** — always regenerate `artifacts/static/` directly before `firebase deploy --only hosting`.
