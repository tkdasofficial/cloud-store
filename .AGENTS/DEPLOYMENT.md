# Firebase Hosting Website Deployment Rules & Flow

Live deployment details and mandatory rules for **Cloud Store by HEAVEN** on **Firebase Hosting (Spark plan)** backed by **Supabase**.

## 1. Live Deployment Targets

| Setting | Value |
| --- | --- |
| Firebase Project ID | `heavencloudstore` |
| Live Hosting URL | `https://heavencloudstore.web.app` |
| Console URL | `https://console.firebase.google.com/project/heavencloudstore/overview` |
| Firebase Plan | **Spark (Free)** — static Hosting only (no Cloud Functions / SSR) |
| Static Public Folder | `artifacts/static` (built by `npm run build:static`) |
| Hosting Config | `firebase.json` |
| Local Project Binding | `.firebaserc` (gitignored; template in `.firebaserc.example`) |
| Backend (Unchanged) | Supabase `HEAVEN` (`dmefngokavfhliyzxqjm`, `ap-northeast-1`) |

## 2. Mandatory Deployment Rules

1. **Always Build Fresh to `artifacts/static/`**: Run `npm run lint`, `npx tsx --test src/utils/storeLogic.test.ts`, and `npm run build:static` before every deploy. Never deploy stale files or `dist/`.
2. **Never Store Secrets in `public/`, `src/`, or `artifacts/static/`**:
   - Service account JSONs (`*-firebase-adminsdk-*.json`), `.env.local`, and Supabase PATs (`sbp_*`) must **never** live inside `public/` (Vite copies `public/` directly into the public web root!).
   - Keep local credentials strictly in `.secrets/` (`chmod 700` dir, `chmod 600` file) or `.env.local`. Both paths are gitignored and excluded by `firebase.json`.
   - Always run the secret scan before deploying:
     ```sh
     grep -rnE 'firebase-adminsdk|PRIVATE KEY|SERVICE_ROLE|sbp_' public/ artifacts/static/ && echo "ABORT: secret found" || echo "CLEAN"
     ```
3. **Never Commit Credentials or Local Configs**: `.env*`, `.secrets/`, `*-firebase-adminsdk-*.json`, `.firebaserc`, `.firebase/`, `artifacts/`, and `dist/` must remain in `.gitignore`.
4. **Never Deploy Without User Approval**: Only execute `firebase deploy` (or push Supabase migrations / run `git push`) when explicitly asked by the user.
5. **Preserve SPA & Voice Search Headers (`firebase.json`)**:
   - Rewrite `**` → `/index.html` so deep links like `/apps/id=<12-CHAR-PID>` return HTTP 200.
   - Keep `Permissions-Policy: camera=(), microphone=(self), geolocation=()` so the search bar Mic voice search works over HTTPS.
   - Keep `Cache-Control: no-cache, no-store, must-revalidate` on `/index.html` and `public, max-age=31536000, immutable` on `/_static/**`.
   - Keep `X-Robots-Tag: noindex, nofollow` on `/security{,/**}`, `/admin{,/**}`, `/auth{,/**}`, `/{account,settings,downloads,purchases,wishlist}`, and `noindex, follow` on `/search/results`.
6. **Zero Secret Echoing**: Never print, log, or paste private keys or access tokens in chat, docs, or build output.
7. **Key Rotation**: If any service account key is ever pasted in chat or placed under `public/`, immediately revoke and delete it in *Firebase Console → Project Settings → Service accounts*.

## 3. Standard Release Pipeline

```sh
# 1. Verify code & tests
npm run lint
npx tsx --test src/utils/storeLogic.test.ts

# 2. Build clean static bundle (artifacts/static/)
npm run build:static

# 3. Audit public/ and artifacts/static/ for secrets (must print CLEAN)
grep -rnE 'firebase-adminsdk|PRIVATE KEY|SERVICE_ROLE|sbp_' public/ artifacts/static/ && exit 1 || echo "CLEAN"

# 4. Deploy to Firebase Hosting (interactive login OR GOOGLE_APPLICATION_CREDENTIALS set)
#    Option A (local CLI login):
npm run deploy:firebase
#    Option B (service account kept in .secrets/):
GOOGLE_APPLICATION_CREDENTIALS="$PWD/.secrets/firebase-adminsdk.json" \
  npx --yes firebase-tools deploy --only hosting --project heavencloudstore --non-interactive
```

### Preview Channel Before Production (Recommended for Major Changes)
```sh
npx --yes firebase-tools hosting:channel:deploy preview --expires 7d --project heavencloudstore
```

## 4. Post-Deploy Smoke Checklist

1. Root `/` returns HTTP `200` and renders cleanly (light & dark mode, desktop & mobile).
2. Deep link `/apps/id=<12-CHAR-PID>` returns HTTP `200` via SPA rewrite and loads the product from Supabase.
3. Legacy slug `/apps/<slug>` redirects to `/apps/id=<12-CHAR-PID>`; `/product/:id` is not routed.
4. Search bar expands cleanly with circular Back (left), clean input without X (center), and circular Mic (right).
5. Admin `/security` enforces 2FA and returns `X-Robots-Tag: noindex, nofollow`.
6. A request to any bogus `*.json` path returns `Content-Type: text/html` (SPA fallback, no leaked files).

## 5. Rollback & Backend Origin Notes

- **Instant Rollback**: *Firebase Console → Hosting → Release History → Rollback* on `heavencloudstore`.
- **Supabase CORS**: `supabase/functions/_shared/cors.ts` already allows `*.web.app` and `*.firebaseapp.com`.
- **Supabase Auth Redirects**: `supabase/config.jsonc` includes `https://*.web.app/**` and `https://*.firebaseapp.com/**`. Ensure `https://heavencloudstore.web.app/**` is also added in *Supabase Dashboard → Authentication → URL Configuration* if redirect/magic-link flows are used.
- **Static SEO Behavior**: Because Spark Hosting serves static HTML without Vercel `/api/render.ts`, client-side meta tags update via `RouteSeoManager.tsx` while `public/sitemap.xml` and `public/robots.txt` are served statically.
