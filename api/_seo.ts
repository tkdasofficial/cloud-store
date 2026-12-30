import { SUPABASE_LINK_CONFIG } from '../supabase/config/index';
import type { Product, ProductCategory } from '../src/types/store';
import {
  getConfiguredSiteUrl,
  isPreviewHost,
  resolveRouteSeo,
  SITE_SEO_CONFIG,
  type ResolvedRouteSeo,
  type SeoReviewItem,
  type SeoReviewSummary,
} from '../src/config/siteSeo';
import {
  getCategoryFilterOptions,
  filterAndSortCategoryProducts,
  parseCategoryFilterRoute,
  resolveFilterNameFromSlug,
} from '../src/utils/catalogFilters';
import { formatPrice, normalizeSupportedPlatforms } from '../src/utils/catalog';
import {
  getCreatorPath,
  getProductPath,
  getProductPid,
  parseCreatorRoute,
  parseProductRoute,
  slugifySegment,
} from '../src/utils/productUrl';
import { isAdminPath, normalizePathname } from '../src/utils/navigation';
import { mapRowToProduct, type ProductRow } from '../src/utils/supabaseMappers';

export interface PublicStoreSnapshot {
  products: Product[];
  categoryConfig: Record<ProductCategory, string[]>;
  storeConfig: {
    storeName: string;
    storeTagline: string;
    logoUrl: string;
    supportEmail: string;
    defaultLicenseType: string;
    maintenanceMode: boolean;
  };
  faqItems: Array<{ question: string; answer: string; category: string }>;
  legalDocs: Record<
    string,
    {
      title: string;
      subtitle: string;
      version: string;
      lastUpdated: string;
      status: string;
      sections: Array<{ id: string; title: string; body: string }>;
    }
  >;
}

const DEFAULT_SNAPSHOT: PublicStoreSnapshot = {
  products: [],
  categoryConfig: { apps: [], games: [], books: [], assets: [] },
  storeConfig: {
    storeName: SITE_SEO_CONFIG.websiteName,
    storeTagline: 'Digital download store by HEAVEN',
    logoUrl: '',
    supportEmail: '',
    defaultLicenseType: 'Standard Commercial & Personal License',
    maintenanceMode: false,
  },
  faqItems: [],
  legalDocs: {},
};

const FETCH_TIMEOUT_MS = 4500;
let cachedSnapshot: { data: PublicStoreSnapshot; expiresAt: number } | null = null;
const CACHE_TTL_MS = 60_000;

export function getSupabaseServerConfig(): { url: string; anonKey: string } {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || SUPABASE_LINK_CONFIG.url)
    .trim()
    .replace(/\/+$/, '');
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    SUPABASE_LINK_CONFIG.anonKey
  ).trim();
  return { url, anonKey };
}

export function getRequestHost(headers: Record<string, string | string[] | undefined>): string {
  const xfHost = headers['x-forwarded-host'];
  const raw = Array.isArray(xfHost) ? xfHost[0] : xfHost;
  const hostHeader = headers['host'];
  const fallback = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  return String(raw || fallback || '').split(',')[0].trim();
}

export function getSiteUrlForRequest(headers: Record<string, string | string[] | undefined>): {
  siteUrl: string;
  isPreview: boolean;
} {
  const configured = getConfiguredSiteUrl();
  const reqHost = getRequestHost(headers);
  const isPreview = isPreviewHost(reqHost);
  return { siteUrl: configured, isPreview };
}

async function fetchJsonWithTimeout<T>(url: string, headers: Record<string, string>): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPublicStoreSnapshot(forceRefresh = false): Promise<PublicStoreSnapshot> {
  if (!forceRefresh && cachedSnapshot && cachedSnapshot.expiresAt > Date.now()) {
    return cachedSnapshot.data;
  }

  const { url, anonKey } = getSupabaseServerConfig();
  if (!url || !anonKey) return DEFAULT_SNAPSHOT;

  const headers = {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    Accept: 'application/json',
  };

  const [productRows, categoryRows, configRows] = await Promise.all([
    fetchJsonWithTimeout<ProductRow[]>(
      `${url}/rest/v1/products?select=*&status=eq.published&order=updated_at.desc&limit=500`,
      headers
    ),
    fetchJsonWithTimeout<Array<{ category?: string; name?: string; label?: string; is_active?: boolean; sort_order?: number }>>(
      `${url}/rest/v1/product_categories?select=*&order=sort_order.asc&limit=200`,
      headers
    ),
    fetchJsonWithTimeout<Array<{ key?: string; value?: unknown }>>(
      `${url}/rest/v1/store_config?select=key,value&limit=100`,
      headers
    ),
  ]);

  const products: Product[] = Array.isArray(productRows)
    ? productRows.map((row) => mapRowToProduct(row)).filter((p) => p.status === 'published')
    : [];

  const categoryConfig: Record<ProductCategory, string[]> = {
    apps: [],
    games: [],
    books: [],
    assets: [],
  };
  if (Array.isArray(categoryRows)) {
    for (const row of categoryRows) {
      if (row.is_active === false) continue;
      const cat = String(row.category ?? '').toLowerCase() as ProductCategory;
      const label = String(row.name ?? row.label ?? '').trim();
      if (label && (cat === 'apps' || cat === 'games' || cat === 'books' || cat === 'assets')) {
        if (!categoryConfig[cat].includes(label)) {
          categoryConfig[cat].push(label);
        }
      }
    }
  }

  const storeConfig = { ...DEFAULT_SNAPSHOT.storeConfig };
  const faqItems: PublicStoreSnapshot['faqItems'] = [];
  const legalDocs: PublicStoreSnapshot['legalDocs'] = {};

  if (Array.isArray(configRows)) {
    for (const row of configRows) {
      const key = String(row.key ?? '').trim();
      const val = row.value as Record<string, unknown> | unknown[] | null | undefined;
      if (!key || !val) continue;

      if (key === 'store_settings' && typeof val === 'object' && !Array.isArray(val)) {
        if (typeof val.storeName === 'string' && val.storeName.trim()) {
          storeConfig.storeName = val.storeName.trim();
        }
        if (typeof val.storeTagline === 'string' && val.storeTagline.trim()) {
          storeConfig.storeTagline = val.storeTagline.trim();
        }
        if (typeof val.logoUrl === 'string') {
          storeConfig.logoUrl = val.logoUrl.trim();
        }
        if (typeof val.supportEmail === 'string') {
          storeConfig.supportEmail = val.supportEmail.trim();
        }
        if (typeof val.defaultLicenseType === 'string' && val.defaultLicenseType.trim()) {
          storeConfig.defaultLicenseType = val.defaultLicenseType.trim();
        }
        if (typeof val.maintenanceMode === 'boolean') {
          storeConfig.maintenanceMode = val.maintenanceMode;
        }
      } else if (key === 'category_filters' && typeof val === 'object' && !Array.isArray(val)) {
        for (const cat of ['apps', 'games', 'books', 'assets'] as const) {
          const rawList = val[cat];
          if (Array.isArray(rawList)) {
            for (const item of rawList) {
              if (typeof item === 'string' && item.trim() && !categoryConfig[cat].includes(item.trim())) {
                categoryConfig[cat].push(item.trim());
              }
            }
          }
        }
      } else if (key === 'faq_items' && Array.isArray(val)) {
        for (const item of val) {
          if (
            item &&
            typeof item === 'object' &&
            (item as Record<string, unknown>).isPublished !== false
          ) {
            const rec = item as Record<string, unknown>;
            const question = String(rec.question ?? '').trim();
            const answer = String(rec.answer ?? '').trim();
            const category = String(rec.category ?? 'General').trim();
            if (question && answer) {
              faqItems.push({ question, answer, category });
            }
          }
        }
      } else if (key === 'legal_privacy' || key === 'legal_terms') {
        if (typeof val === 'object' && !Array.isArray(val)) {
          const sectionsRaw = Array.isArray(val.sections) ? val.sections : [];
          legalDocs[key] = {
            title: String(val.title ?? (key === 'legal_privacy' ? 'Privacy Policy' : 'Terms of Service')),
            subtitle: String(val.subtitle ?? ''),
            version: String(val.version ?? '1.0'),
            lastUpdated: String(val.lastUpdated ?? ''),
            status: String(val.status ?? 'published'),
            sections: sectionsRaw
              .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
              .map((s) => ({
                id: String(s.id ?? ''),
                title: String(s.title ?? ''),
                body: String(s.body ?? ''),
              }))
              .filter((s) => s.title || s.body),
          };
        }
      }
    }
  }

  const snapshot: PublicStoreSnapshot = {
    products,
    categoryConfig,
    storeConfig,
    faqItems,
    legalDocs,
  };
  cachedSnapshot = { data: snapshot, expiresAt: Date.now() + CACHE_TTL_MS };
  return snapshot;
}

export async function lookupProductByAnyStatus(identifier: string): Promise<{
  product: Product | null;
  status: 'published' | 'archived' | 'draft' | 'missing';
}> {
  const { url, anonKey } = getSupabaseServerConfig();
  if (!url || !anonKey) return { product: null, status: 'missing' };

  const headers = {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    Accept: 'application/json',
  };

  const clean = identifier.trim();
  if (!clean) return { product: null, status: 'missing' };

  // Try matching published product by slug, id, or product_code
  const encoded = encodeURIComponent(clean);
  const queries = [
    `${url}/rest/v1/products?select=*&slug=eq.${encoded}&limit=1`,
    `${url}/rest/v1/products?select=*&id=eq.${encoded}&limit=1`,
    `${url}/rest/v1/products?select=*&product_code=eq.${encodeURIComponent(clean.toUpperCase())}&limit=1`,
  ];

  for (const q of queries) {
    const rows = await fetchJsonWithTimeout<ProductRow[]>(q, headers);
    if (Array.isArray(rows) && rows.length > 0) {
      const product = mapRowToProduct(rows[0]);
      if (product.status === 'published') return { product, status: 'published' };
      if (product.status === 'archived') return { product, status: 'archived' };
      return { product, status: 'draft' };
    }
  }

  return { product: null, status: 'missing' };
}

export async function fetchProductReviewsForSeo(productId: string): Promise<SeoReviewSummary | null> {
  const { url, anonKey } = getSupabaseServerConfig();
  if (!url || !anonKey || !productId) return null;

  const headers = {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const [summaryRes, reviewsRes] = await Promise.all([
      fetch(`${url}/rest/v1/rpc/get_product_review_summary`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ p_product_id: productId }),
        signal: controller.signal,
      }),
      fetch(`${url}/rest/v1/rpc/get_product_public_reviews`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ p_product_id: productId, p_limit: 5, p_offset: 0 }),
        signal: controller.signal,
      }),
    ]);

    if (!summaryRes.ok) return null;
    const summaryData = (await summaryRes.json()) as
      | Array<{ average_rating?: number | null; review_count?: number | null }>
      | { average_rating?: number | null; review_count?: number | null };
    const sRow = Array.isArray(summaryData) ? summaryData[0] : summaryData;
    const count = Number(sRow?.review_count ?? 0);
    const average = sRow?.average_rating !== null && sRow?.average_rating !== undefined
      ? Number(sRow.average_rating)
      : null;

    if (!Number.isFinite(count) || count <= 0 || !average || !Number.isFinite(average)) {
      return null;
    }

    const items: SeoReviewItem[] = [];
    if (reviewsRes.ok) {
      const reviewRows = (await reviewsRes.json()) as Array<{
        author_name?: string;
        rating?: number;
        title?: string;
        body?: string;
        created_at?: string;
      }>;
      if (Array.isArray(reviewRows)) {
        for (const r of reviewRows) {
          const rating = Number(r.rating ?? 0);
          const body = String(r.body ?? '').trim();
          if (rating >= 1 && rating <= 5 && body) {
            items.push({
              authorName: String(r.author_name ?? 'Member').trim() || 'Member',
              rating,
              title: r.title ? String(r.title).trim() : undefined,
              body,
              datePublished: String(r.created_at ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10),
            });
          }
        }
      }
    }

    return { average, count, items };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

export function safeHttpUrl(raw?: string | null): string {
  const clean = String(raw ?? '').trim();
  if (!clean) return '';
  if (clean.startsWith('https://') || clean.startsWith('http://')) return clean;
  if (clean.startsWith('/') && !clean.startsWith('//')) return clean;
  return '';
}

function renderBreadcrumbsHtml(breadcrumbs: Array<{ name: string; path: string }>): string {
  if (!breadcrumbs.length) return '';
  const items = breadcrumbs
    .map((b, i) => {
      const isLast = i === breadcrumbs.length - 1;
      return isLast
        ? `<li><span aria-current="page">${escapeHtml(b.name)}</span></li>`
        : `<li><a href="${escapeHtml(safeHttpUrl(b.path) || '/')}">${escapeHtml(b.name)}</a></li>`;
    })
    .join(' / ');
  return `<nav aria-label="Breadcrumb"><ol>${items}</ol></nav>`;
}

function renderProductListHtml(products: Product[]): string {
  if (!products.length) return '<p>No published listings available in this section yet.</p>';
  return `<ul>${products
    .map((p) => {
      const href = getProductPath(p);
      const priceLabel = formatPrice(p.priceCents);
      return `<li><a href="${escapeHtml(href)}"><strong>${escapeHtml(p.name)}</strong></a> — ${escapeHtml(
        p.subCategory || p.category
      )} by ${escapeHtml(p.developerOrAuthor)} (${escapeHtml(priceLabel)}). ${escapeHtml(
        p.shortDescription || ''
      )}</li>`;
    })
    .join('')}</ul>`;
}

function renderFooterHtml(): string {
  return `<footer class="mx-auto max-w-[1200px] border-t px-4 py-8 text-sm">
    <nav aria-label="Footer">
      <a href="/">Home</a> ·
      <a href="/apps">Apps</a> ·
      <a href="/games">Games</a> ·
      <a href="/books">eBooks</a> ·
      <a href="/assets">Digital Assets</a> ·
      <a href="/about">About HEAVEN</a> ·
      <a href="/contact">Contact</a> ·
      <a href="/support">Support</a> ·
      <a href="/faq">FAQ</a> ·
      <a href="/privacy-policy">Privacy Policy</a> ·
      <a href="/terms-service">Terms of Service</a> ·
      <a href="/refunds">Refund Policy</a> ·
      <a href="/licensing">Licensing</a> ·
      <a href="/copyright-takedown">Copyright Takedown</a>
    </nav>
    <p>&copy; ${new Date().getFullYear()} HEAVEN — Cloud Store is a digital download store for apps, games, eBooks, and digital assets.</p>
  </footer>`;
}

export function renderInitialHtmlBody(params: {
  pathname: string;
  seo: ResolvedRouteSeo;
  snapshot: PublicStoreSnapshot;
  product?: Product | null;
  reviewSummary?: SeoReviewSummary | null;
  statusCode?: number;
}): string {
  const { pathname, seo, snapshot, product, reviewSummary, statusCode = 200 } = params;
  const normalized = normalizePathname(pathname);

  // Admin area: zero public HTML, zero links, zero brand SEO
  if (isAdminPath(normalized)) {
    return `<main><p>Loading workspace...</p></main>`;
  }

  if (statusCode === 404 || statusCode === 410) {
    return `<header><a href="/">Cloud Store</a></header>
      <main>
        <h1>${statusCode === 410 ? 'Listing Removed' : 'Page Not Found'}</h1>
        <p>${escapeHtml(seo.description || 'This page could not be found on Cloud Store by HEAVEN.')}</p>
        <p><a href="/">Return to Cloud Store</a></p>
      </main>
      ${renderFooterHtml()}`;
  }

  const headerHtml = `<header>
    <nav aria-label="Primary">
      <a href="/"><strong>Cloud Store by HEAVEN</strong></a>
      <a href="/apps">Apps</a>
      <a href="/games">Games</a>
      <a href="/books">eBooks</a>
      <a href="/assets">Digital Assets</a>
    </nav>
  </header>`;

  const crumbsHtml = renderBreadcrumbsHtml(seo.breadcrumbs);

  // Product detail page
  if (product && product.status === 'published') {
    const platforms = normalizeSupportedPlatforms(product.platforms);
    const creatorPath = getCreatorPath(product);
    const artUrl = safeHttpUrl(product.artworkUrl);
    const related = snapshot.products
      .filter(
        (p) =>
          p.id !== product.id &&
          (p.developerOrAuthor === product.developerOrAuthor || p.category === product.category)
      )
      .slice(0, 6);

    const specRows: Array<[string, string]> = [
      ['Product ID', getProductPid(product)],
      ['Price', formatPrice(product.priceCents)],
      ['Category', product.subCategory || product.category],
      ['Developer / Author', product.developerOrAuthor],
      ...(product.publisherInfo ? [['Publisher', product.publisherInfo] as [string, string]] : []),
      ...(product.version ? [['Version', `v${product.version}`] as [string, string]] : []),
      ...(product.downloadSize ? [['File Size', product.downloadSize] as [string, string]] : []),
      ...(platforms.length ? [['Platforms', platforms.join(', ')] as [string, string]] : []),
      ...(product.formats.length ? [['File Formats', product.formats.join(', ')] as [string, string]] : []),
      ...(product.isbn ? [['ISBN', product.isbn] as [string, string]] : []),
      ...(product.engineOrTool ? [['Engine / Tool', product.engineOrTool] as [string, string]] : []),
      ...(product.compatibility ? [['Compatibility', product.compatibility] as [string, string]] : []),
      ...(product.usageRights ? [['Usage Rights', product.usageRights] as [string, string]] : []),
      ['License', product.licenseType || snapshot.storeConfig.defaultLicenseType],
      ...(product.malwareScanStatus === 'clean'
        ? [['Security Scan', 'Verified clean'] as [string, string]]
        : []),
    ];

    const reviewsHtml =
      reviewSummary && reviewSummary.count > 0 && reviewSummary.average
        ? `<section>
            <h2>User Reviews (${reviewSummary.average.toFixed(1)} / 5 from ${reviewSummary.count} ${
            reviewSummary.count === 1 ? 'review' : 'reviews'
          })</h2>
            ${(reviewSummary.items ?? [])
              .map(
                (r) =>
                  `<article><h3>${escapeHtml(r.title || `Rated ${r.rating}/5`)}</h3><p>By ${escapeHtml(
                    r.authorName
                  )} on ${escapeHtml(r.datePublished)}</p><p>${escapeHtml(r.body)}</p></article>`
              )
              .join('')}
          </section>`
        : '';

    return `${headerHtml}
      <main>
        ${crumbsHtml}
        <article>
          ${artUrl ? `<img src="${escapeHtml(artUrl)}" alt="${escapeHtml(product.name)} artwork" width="128" height="128" />` : ''}
          <h1>${escapeHtml(product.name)}</h1>
          <p>By <a href="${escapeHtml(creatorPath)}">${escapeHtml(product.developerOrAuthor)}</a> · ${escapeHtml(
      formatPrice(product.priceCents)
    )}</p>
          <p>${escapeHtml(product.shortDescription)}</p>
          ${product.about ? `<section><h2>About</h2><p>${escapeHtml(product.about)}</p></section>` : ''}
          ${
            product.features?.length
              ? `<section><h2>Highlights</h2><ul>${product.features
                  .map((f) => `<li>${escapeHtml(f)}</li>`)
                  .join('')}</ul></section>`
              : ''
          }
          ${
            product.whatsNew
              ? `<section><h2>What is New</h2><p>${escapeHtml(product.whatsNew)}</p></section>`
              : ''
          }
          <section>
            <h2>Package Details</h2>
            <dl>${specRows
              .map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd>`)
              .join('')}</dl>
          </section>
          ${
            product.requirements?.length
              ? `<section><h2>Requirements</h2><ul>${product.requirements
                  .map((r) => `<li>${escapeHtml(r)}</li>`)
                  .join('')}</ul></section>`
              : ''
          }
          ${
            product.versionHistory?.length
              ? `<section><h2>Changelog</h2><ul>${product.versionHistory
                  .map(
                    (vh) =>
                      `<li><strong>v${escapeHtml(vh.version)}</strong> (${escapeHtml(
                        vh.releaseDate
                      )}) — ${escapeHtml(vh.releaseNotes)}</li>`
                  )
                  .join('')}</ul></section>`
              : ''
          }
          ${
            product.readingPreview?.length
              ? `<section><h2>Sample Preview</h2>${product.readingPreview
                  .map((para) => `<p>${escapeHtml(para)}</p>`)
                  .join('')}</section>`
              : ''
          }
          ${
            product.trailerUrl && safeHttpUrl(product.trailerUrl)
              ? `<section><h2>Official Trailer</h2><p><a href="${escapeHtml(
                  safeHttpUrl(product.trailerUrl)
                )}" rel="noopener noreferrer">Watch trailer for ${escapeHtml(product.name)}</a></p></section>`
              : ''
          }
          ${reviewsHtml}
          ${
            related.length
              ? `<section><h2>Related Downloads</h2>${renderProductListHtml(related)}</section>`
              : ''
          }
        </article>
      </main>
      ${renderFooterHtml()}`;
  }

  // Home page
  if (normalized === '/') {
    const apps = snapshot.products.filter((p) => p.category === 'apps');
    const games = snapshot.products.filter((p) => p.category === 'games');
    const books = snapshot.products.filter((p) => p.category === 'books');
    const assets = snapshot.products.filter((p) => p.category === 'assets');
    return `${headerHtml}
      <main>
        <h1>Cloud Store by HEAVEN</h1>
        <p>${escapeHtml(SITE_SEO_CONFIG.defaultDescription)}</p>
        <section>
          <h2>Featured Downloads</h2>
          ${renderProductListHtml(snapshot.products.slice(0, 12))}
        </section>
        ${apps.length ? `<section><h2>Apps</h2>${renderProductListHtml(apps.slice(0, 6))}</section>` : ''}
        ${games.length ? `<section><h2>Games</h2>${renderProductListHtml(games.slice(0, 6))}</section>` : ''}
        ${books.length ? `<section><h2>eBooks</h2>${renderProductListHtml(books.slice(0, 6))}</section>` : ''}
        ${assets.length ? `<section><h2>Digital Assets</h2>${renderProductListHtml(assets.slice(0, 6))}</section>` : ''}
      </main>
      ${renderFooterHtml()}`;
  }

  // Browse pages (/apps, /games, /books, /assets)
  if (normalized === '/apps' || normalized === '/games' || normalized === '/books' || normalized === '/assets') {
    const cat = normalized.slice(1) as ProductCategory;
    const catProducts = snapshot.products.filter((p) => p.category === cat);
    const options = getCategoryFilterOptions(cat, snapshot.products, snapshot.categoryConfig[cat]);
    const labelMap: Record<ProductCategory, string> = {
      apps: 'Apps',
      games: 'Games',
      books: 'eBooks',
      assets: 'Digital Assets',
    };
    return `${headerHtml}
      <main>
        ${crumbsHtml}
        <h1>${labelMap[cat]}</h1>
        <p>${escapeHtml(seo.description)}</p>
        ${
          options.length
            ? `<nav aria-label="${labelMap[cat]} categories"><ul>${options
                .filter((o) => o.toLowerCase() !== 'for you')
                .map(
                  (o) =>
                    `<li><a href="/${cat}/category/${escapeHtml(slugifySegment(o))}">${escapeHtml(o)}</a></li>`
                )
                .join('')}</ul></nav>`
            : ''
        }
        ${renderProductListHtml(catProducts)}
      </main>
      ${renderFooterHtml()}`;
  }

  // Category filter page
  const parsedFilter = parseCategoryFilterRoute(normalized);
  if (parsedFilter) {
    const opts = getCategoryFilterOptions(
      parsedFilter.category,
      snapshot.products,
      snapshot.categoryConfig[parsedFilter.category]
    );
    const label = resolveFilterNameFromSlug(parsedFilter.filterSlug, opts);
    const filtered = filterAndSortCategoryProducts(snapshot.products, parsedFilter.category, label);
    return `${headerHtml}
      <main>
        ${crumbsHtml}
        <h1>${escapeHtml(label)}</h1>
        <p>${escapeHtml(seo.description)}</p>
        ${renderProductListHtml(filtered)}
      </main>
      ${renderFooterHtml()}`;
  }

  // Developer / Author profile
  const parsedCreator = parseCreatorRoute(normalized);
  if (parsedCreator) {
    const matches = snapshot.products.filter(
      (p) => slugifySegment(p.developerOrAuthor) === parsedCreator.slug
    );
    const displayName =
      matches[0]?.developerOrAuthor ||
      parsedCreator.slug
        .split('-')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    return `${headerHtml}
      <main>
        ${crumbsHtml}
        <h1>${escapeHtml(displayName)}</h1>
        <p>${escapeHtml(seo.description)}</p>
        ${renderProductListHtml(matches)}
      </main>
      ${renderFooterHtml()}`;
  }

  // Trust & legal pages
  if (normalized === '/privacy-policy' || normalized === '/terms-service') {
    const key = normalized === '/privacy-policy' ? 'legal_privacy' : 'legal_terms';
    const doc = snapshot.legalDocs[key];
    const heading = doc?.title || (normalized === '/privacy-policy' ? 'Privacy Policy' : 'Terms of Service');
    const sections = doc?.sections ?? [];
    return `${headerHtml}
      <main>
        ${crumbsHtml}
        <h1>${escapeHtml(heading)}</h1>
        <p>${escapeHtml(doc?.subtitle || seo.description)}</p>
        ${sections
          .map(
            (s) =>
              `<section><h2>${escapeHtml(s.title)}</h2><p>${escapeHtml(s.body)}</p></section>`
          )
          .join('')}
      </main>
      ${renderFooterHtml()}`;
  }

  if (normalized === '/faq') {
    return `${headerHtml}
      <main>
        ${crumbsHtml}
        <h1>Frequently Asked Questions</h1>
        <p>${escapeHtml(seo.description)}</p>
        ${snapshot.faqItems
          .map(
            (f) =>
              `<section><h2>${escapeHtml(f.question)}</h2><p>${escapeHtml(f.answer)}</p></section>`
          )
          .join('')}
      </main>
      ${renderFooterHtml()}`;
  }

  const trustCopy: Record<string, { h1: string; body: string }> = {
    '/about': {
      h1: 'About HEAVEN & Cloud Store',
      body: 'Cloud Store by HEAVEN is a direct digital download store for free and paid apps, games, eBooks, and digital assets across Android, Windows, and macOS. It is not a cloud storage or file-hosting drive service.',
    },
    '/contact': {
      h1: 'Contact Cloud Store by HEAVEN',
      body: 'Reach our team for download help, creator listings, licensing inquiries, privacy requests, or copyright notices via our Support page.',
    },
    '/support': {
      h1: 'Support',
      body: 'Get assistance with account access, 8-digit email verification codes, downloads, purchases, and store policies on Cloud Store by HEAVEN.',
    },
    '/refunds': {
      h1: 'Refund Policy',
      body: 'Review eligibility guidelines and request steps for paid digital downloads purchased through Cloud Store by HEAVEN.',
    },
    '/licensing': {
      h1: 'Licensing',
      body: 'Usage rights and license terms for apps, games, eBooks, and digital assets distributed through Cloud Store by HEAVEN.',
    },
    '/copyright-takedown': {
      h1: 'Copyright Takedown',
      body: 'How rights holders can submit a copyright infringement or DMCA takedown notice to Cloud Store by HEAVEN.',
    },
  };

  if (trustCopy[normalized]) {
    const c = trustCopy[normalized];
    return `${headerHtml}
      <main>
        ${crumbsHtml}
        <h1>${escapeHtml(c.h1)}</h1>
        <p>${escapeHtml(c.body)}</p>
        <p><a href="/support">Go to Support</a> · <a href="/">Browse Cloud Store</a></p>
      </main>
      ${renderFooterHtml()}`;
  }

  return `${headerHtml}
    <main>
      <h1>${escapeHtml(seo.title.split('|')[0].trim())}</h1>
      <p>${escapeHtml(seo.description)}</p>
    </main>
    ${renderFooterHtml()}`;
}

export function buildHeadTagsHtml(seo: ResolvedRouteSeo): string {
  const tags: string[] = [];
  tags.push(`<title>${escapeHtml(seo.title)}</title>`);

  if (seo.description) {
    tags.push(`<meta name="description" content="${escapeHtml(seo.description)}" />`);
  }
  tags.push(`<meta name="robots" content="${escapeHtml(seo.robots)}" />`);

  if (!seo.isAdmin && seo.canonicalUrl) {
    tags.push(`<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`);
  }

  const googleVerify = (process.env.GOOGLE_SITE_VERIFICATION || process.env.VITE_GOOGLE_SITE_VERIFICATION || '').trim();
  const bingVerify = (process.env.BING_SITE_VERIFICATION || process.env.VITE_BING_SITE_VERIFICATION || '').trim();
  if (!seo.isAdmin && googleVerify) {
    tags.push(`<meta name="google-site-verification" content="${escapeHtml(googleVerify)}" />`);
  }
  if (!seo.isAdmin && bingVerify) {
    tags.push(`<meta name="msvalidate.01" content="${escapeHtml(bingVerify)}" />`);
  }

  if (!seo.isAdmin && !seo.noSocialTags) {
    tags.push(`<meta property="og:type" content="${escapeHtml(seo.ogType)}" />`);
    tags.push(`<meta property="og:site_name" content="${escapeHtml(seo.ogSiteName)}" />`);
    tags.push(`<meta property="og:locale" content="${escapeHtml(seo.ogLocale)}" />`);
    tags.push(`<meta property="og:title" content="${escapeHtml(seo.ogTitle)}" />`);
    tags.push(`<meta property="og:description" content="${escapeHtml(seo.ogDescription)}" />`);
    if (seo.canonicalUrl) {
      tags.push(`<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`);
    }
    if (seo.ogImage) {
      tags.push(`<meta property="og:image" content="${escapeHtml(seo.ogImage)}" />`);
      if (seo.ogImageWidth && seo.ogImageHeight) {
        tags.push(`<meta property="og:image:width" content="${seo.ogImageWidth}" />`);
        tags.push(`<meta property="og:image:height" content="${seo.ogImageHeight}" />`);
      }
      if (seo.ogImageType) {
        tags.push(`<meta property="og:image:type" content="${escapeHtml(seo.ogImageType)}" />`);
      }
      if (seo.ogImageAlt) {
        tags.push(`<meta property="og:image:alt" content="${escapeHtml(seo.ogImageAlt)}" />`);
      }
    }

    tags.push(`<meta name="twitter:card" content="${escapeHtml(seo.twitterCard)}" />`);
    tags.push(`<meta name="twitter:title" content="${escapeHtml(seo.twitterTitle)}" />`);
    tags.push(`<meta name="twitter:description" content="${escapeHtml(seo.twitterDescription)}" />`);
    if (seo.twitterImage) {
      tags.push(`<meta name="twitter:image" content="${escapeHtml(seo.twitterImage)}" />`);
      if (seo.twitterImageAlt) {
        tags.push(`<meta name="twitter:image:alt" content="${escapeHtml(seo.twitterImageAlt)}" />`);
      }
    }
  }

  if (!seo.isAdmin && seo.schemaOrg) {
    tags.push(
      `<script type="application/ld+json" data-heaven-seo-schema="true">${safeJsonLd(seo.schemaOrg)}</script>`
    );
  }

  return tags.join('\n    ');
}

export function injectSeoIntoHtml(
  templateHtml: string,
  seo: ResolvedRouteSeo,
  bodyHtml: string
): string {
  // Strip any existing dynamic title/description/robots/canonical/OG/Twitter/JSON-LD tags to prevent duplicates
  let html = templateHtml
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta[^>]+name=["'](?:description|robots|keywords|twitter:[^"']+|google-site-verification|msvalidate\.01)["'][^>]*>/gi, '')
    .replace(/<meta[^>]+property=["']og:[^"']+["'][^>]*>/gi, '')
    .replace(/<link[^>]+rel=["']canonical["'][^>]*>/gi, '')
    .replace(/<script[^>]+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');

  const headTags = buildHeadTagsHtml(seo);
  if (html.includes('</head>')) {
    html = html.replace('</head>', `    ${headTags}\n  </head>`);
  } else {
    html = `${headTags}\n${html}`;
  }

  // Inject initial visible semantic HTML inside <div id="root">...</div>
  const rootRegex = /<div\s+id=["']root["']\s*>[\s\S]*?<\/div>/i;
  if (rootRegex.test(html)) {
    html = html.replace(rootRegex, `<div id="root">${bodyHtml}</div>`);
  } else if (html.includes('</body>')) {
    html = html.replace('</body>', `<div id="root">${bodyHtml}</div></body>`);
  }

  return html;
}

export {
  isAdminPath,
  normalizePathname,
  parseCategoryFilterRoute,
  parseCreatorRoute,
  parseProductRoute,
  resolveRouteSeo,
};
