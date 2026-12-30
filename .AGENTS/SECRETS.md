# Secrets Handling & Local Protection Rules

> **Policy file only.** Never write, paste, or store actual secret values, tokens, passwords, or private keys inside this document or anywhere under `.AGENTS/`.

## 1. Never Remove Local Secrets

- **Do NOT delete, truncate, or wipe** secured local secret files (`.secrets/*`, `.env.local`) during cleanup, refactoring, builds, migrations, or deployments.
- When updating `.env.local`, append or update individual keys cleanly—never overwrite the file in a way that drops existing credentials.
- If a secret or credential file is accidentally uploaded into a public directory (such as `public/assets/aistudio/`), **move/preserve** it inside `.secrets/` (locked down with strict permissions) rather than discarding the only copy, and remove only the unsafe duplicate from `public/`, `dist/`, or `artifacts/static/`.

## 2. Safe Local Storage Paths & Permissions

Keep all local private credentials exclusively inside these gitignored paths:

| Credential Type | Safe Local Path | Required Permissions |
| --- | --- | --- |
| Firebase Admin SDK service account JSON | `.secrets/firebase-adminsdk.json` | Dir `700`, file `600` |
| Supabase CLI PAT & project ref (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`) | `.env.local` | File `600` |
| Other local private keys / service JSONs | `.secrets/` | Dir `700`, file `600` |
| Public env template (variable names only, empty values) | `.env.example` | Standard file |

```sh
# Ensure safe permissions on local secret folder & files
mkdir -p .secrets && chmod 700 .secrets
chmod 600 .secrets/* .env.local 2>/dev/null || true
```

## 3. Strictly Forbidden Locations

Never place private credentials or secret files in:
- `public/` (copied directly into static web roots by Vite)
- `src/` (bundled into client-side JavaScript)
- `dist/` or `artifacts/static/` (deployable static build output)
- `.AGENTS/` or any documentation file
- `supabase/config/index.ts` (public anon/publishable keys only)
- `.env.example` (variable names only, never values)
- Any variable prefixed with `VITE_` (Vite exposes `VITE_*` to browsers)

## 4. Git & Push Restrictions

- **Never commit or `git push` secrets or secret files.**
- Keep all of the following entries present in `.gitignore`:
  - `.secrets/`
  - `.env*`
  - `*-firebase-adminsdk-*.json`
  - `.firebaserc`
  - `.firebase/`
  - `artifacts/`
  - `dist/`
- Keep `.secrets/**`, `**/*firebase-adminsdk*.json`, `.firebaserc`, and `**/.*` in `firebase.json` `hosting.ignore`.
- Never run `git push` unless the user explicitly requests it in the current turn.
- Never use `git add -f` on `.secrets/`, `.env.local`, or credential JSONs.

## 5. Safe Auditing (Never Echo Secrets)

- Always run filename-only scans (`-l`) before committing, pushing, or deploying so matching secret lines are never printed into logs or chat:

```sh
# Scan public/ and build output without printing secret contents
grep -rlE 'firebase-adminsdk|PRIVATE KEY|SERVICE_ROLE|sbp_' public/ src/ artifacts/static/ 2>/dev/null \
  && echo "ABORT: secret found" \
  || echo "CLEAN"
```

- When loading `.env.local` for CLI commands, source it silently and never print token variables:

```sh
set -a && . ./.env.local && set +a && npx supabase <command>
```

## 6. Rotation

- If any credential is ever exposed in chat, logs, git history, or a public folder (`public/` or deployed hosting), rotate/revoke it immediately in its provider console (Firebase Service Accounts / Supabase Access Tokens) and update only the secured copy in `.secrets/` or `.env.local`.
