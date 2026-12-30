# Routes, Navigation & Back-Button Map

## Canonical Public Storefront Routes

| Path | Page | Header | BottomNav |
| --- | --- | --- | --- |
| `/` or `/apps` | `AppsPage` | Yes | Yes |
| `/games` | `GamesPage` | Yes | Yes |
| `/books` | `BooksPage` | Yes | Yes |
| `/assets` | `AssetsPage` | Yes | Yes |
| `/search` | `SearchPage` (expands to Back + Input + Mic) | No (custom) | Yes (hidden when expanded) |
| `/search/results` | `SearchResultsPage` (Back + Input + Mic + dynamic filters) | No (custom) | No |

## Product & Discovery Routes

| Path | Behavior |
| --- | --- |
| `/apps/id=[12-CHAR-PID]` | Canonical App details (`ProductDetailsPage`) |
| `/games/id=[12-CHAR-PID]` | Canonical Game details |
| `/books/id=[12-CHAR-PID]` | Canonical Book details |
| `/assets/id=[12-CHAR-PID]` | Canonical Digital Asset details |
| `/{category}/category/{slug}` | `CategoryFilterPage` |
| `/developers/{slug}` / `/authors/{slug}` | `CreatorPage` |

### Legacy Redirects & Removed Routes
- `/{category}/{slug}` → parsed with `isLegacy: true, legacyType: 'slug'` and redirected to `/{category}/id=[PID]` (SPA in `ProductRouteView`, SSR in `api/render.ts`).
- `/{category}/filter/{slug}` → redirects to `/{category}/category/{slug}`.
- `/product/:id` and `/product/:slug` → **Removed** (`parseProductRoute` returns `null`; no app link emits `/product/...`).

## Account, Library & Trust Routes

- Account/Library (`noindex, nofollow`): `/account`, `/settings`, `/downloads`, `/purchases`, `/wishlist`
- Auth (`noindex, nofollow`): `/auth`, `/auth/verify`, `/auth/getting-started` (legacy `/auth/login`, `/auth/signup`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/security` redirect to `/auth`)
- Trust/Legal (indexable): `/about`, `/contact`, `/privacy-policy`, `/terms-service`, `/refunds`, `/licensing`, `/copyright-takedown`, `/support`, `/faq`

## Admin Panel Routes (`noindex, nofollow`)

All admin routes live under `/security` (`AdminLayout` + `AdminRouter`) and isolate marketplace chrome (no `GlobalHeader`, no `BottomNav`).
- `/security/dashboard`
- `/security/products`, `/security/products/new`, `/security/products/:id/edit`
- `/security/categories`, `/security/collections`, `/security/files-media`, `/security/versions-releases`
- `/security/orders-payments`, `/security/users`, `/security/reports-reviews`, `/security/analytics`, `/security/settings`
- Legacy `/admin` routes redirect / stay noindexed.

## Back-Navigation Logic (`src/utils/navigation.ts`)

- In-app history stack lives in `StoreContext` (`historyRef`).
- `resolveBackAction()` prefers `history-back` when coming from a valid parent in-app route; otherwise replace-navigates to `preferTarget` or `getDefaultBackFallback(pathname, productCategory)` (product pages fall back to `/{category}`, account sub-pages to `/account`, search results to `/search`, auth/legal to `/`).
- Auth screens never loop back into OTP flow after sign-in.
