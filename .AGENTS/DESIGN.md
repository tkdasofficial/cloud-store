# Design System & UI Standards

## Visual Direction

- Clean, minimalist, App Store / macOS-inspired storefront supporting automatic and manual Light/Dark mode (`@custom-variant dark (&:where(.dark, .dark *));`).
- Keep UI text extremely concise. Do not add decorative badges, redundant labels, marketing fluff, telemetry, logs, or duplicate page headings.

## Color Tokens (`src/index.css`)

| Token | Light | Dark |
| --- | --- | --- |
| `--heaven-canvas` | `#FFFFFF` | `#000000` |
| `--heaven-canvas-elevated` | `#F5F5F7` | `#1C1C1E` |
| `--heaven-surface-low` | `#F5F5F7` | `#1C1C1E` |
| `--heaven-surface` | `#EBEBF0` | `#2C2C2E` |
| `--heaven-surface-high` | `#E0E0E6` | `#3A3A3C` |
| `--heaven-text` | `#1D1D1F` | `#F5F5F7` |
| `--heaven-text-secondary` | `#515154` | `#A1A1A6` |
| `--heaven-text-muted` | `#6E6E73` | `#8E8E93` |
| `--heaven-accent` | `#0071E3` | `#0A84FF` |
| `--heaven-accent-hover` | `#0077ED` | `#2D95FF` |

### Surface Utilities

- `.store-glass` — Frosted sticky header (`rgba(255,255,255,0.78)` light / `rgba(16,16,18,0.78)` dark, `saturate(180%) blur(24px)`)
- `.store-card-shadow` — Elevated card shadow (light) / subtle border glow (dark)
- `.store-icon-shadow` — App/product icon depth shadow
- `.no-scrollbar`, `.pt-safe`, `.pb-safe` — Scroll & safe-area utilities
- `.font-display` — Plus Jakarta Sans / SF Pro Display / Inter
- `.font-mono-tabular` — Tabular numerals for IDs, versions, sizes, prices, dates

## Global UI Standards (Mandatory)

### 1. Back Buttons (Everywhere)
Every back button across `GlobalHeader`, `SearchPage`, `SearchResultsPage`, `FaqPage`, `AuthShell`, and `AdminLayout` must share the exact same circular shape, size, surface, and icon:
- Container: `flex h-[44px] w-[44px] min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] transition-colors hover:bg-[#EBEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:hover:bg-[#2C2C2E] dark:focus-visible:outline-[#0A84FF]`
- Icon: `<ArrowLeft className="h-[18px] w-[18px]" strokeWidth={2} />`
- Header row height: `h-[60px]` (or `h-16+` on Auth/Admin) for clean vertical balance.

### 2. Search Bar Flow (`SearchPage.tsx` & `SearchResultsPage.tsx`)
- Expanded search bar row uses `gap-2.5` between:
  1. Left: Circular **Back** button (`h-[44px] w-[44px]`)
  2. Center: Full-width rounded search input pill (`h-[44px]`, `px-4`, `type="text"`, `enterKeyHint="search"`)
  3. Right: Circular **Mic** voice search button (`h-[44px] w-[44px]`, `<Mic className="h-[18px] w-[18px]" strokeWidth={2} />`; pulses `bg-[#0071E3] text-white dark:bg-[#0A84FF]` while listening)
- **No clear (X) button** inside the search input (neither custom button nor browser-native `type="search"` cancel icon).
- Voice search uses `src/utils/useVoiceSearch.ts` (Web Speech API `SpeechRecognition` / `webkitSpeechRecognition`) with graceful toast feedback when unsupported or permission is denied.

### 3. No Footers & No Breadcrumbs
- There is **no footer** anywhere in the entire app (`PublicFooter.tsx` was deleted; `AuthShell` has no footer).
- Do **not** render breadcrumb trails anywhere in the UI (e.g., no `Home / Apps / Gaming / ...`).

### 4. Minimal Page Headings
- Do not render redundant visible headings like "Apps", "Games", "eBooks", "Digital Assets", or "Cloud Store by HEAVEN" banners at the top of browse screens. Use `sr-only` `<h1>` where needed for accessibility/SEO.

### 5. Product Details Page Order (`src/pages/ProductDetailsPage.tsx`)
Main product page section placement:
1. Upper hero (icon, title, provider, primary action button, specs strip, preview carousel)
2. **What is New** (static header with version + date; does **not** link to About page)
3. **About this App** (short summary preview + trigger to open dedicated About sub-page)
4. **Highlights**
5. **Requirements**
6. **Reviews**

### 6. Dedicated About Sub-Page (`aboutPageOpen` in `ProductDetailsPage.tsx`)
Show **ONLY** these three sections:
1. **Description** (full description)
2. **Package Details** (includes `Product ID` / 12-char PID, provider, publisher, category, version, size, formats, etc.)
3. **OS Requirements** (only rendered when `requirementItems.length > 0`)

Do **not** add Tags, What's New, Highlights, Permissions, Official Trailer, or Version History back onto the About sub-page.
