import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  fetchProductReviewsForSeo,
  fetchPublicStoreSnapshot,
  getRequestHost,
  getSiteUrlForRequest,
  injectSeoIntoHtml,
  isAdminPath,
  lookupProductByAnyStatus,
  normalizePathname,
  parseCategoryFilterRoute,
  parseCreatorRoute,
  parseProductRoute,
  renderInitialHtmlBody,
  resolveRouteSeo,
} from './_seo';
import { resolveLegacyRedirect } from '../src/utils/navigation';
import { getProductPath, slugifySegment } from '../src/utils/productUrl';
import { getCategoryFilterOptions, resolveFilterNameFromSlug } from '../src/utils/catalogFilters';
import { INDEXABLE_PUBLIC_PATHS } from '../src/config/siteSeo';

interface VercelReq extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
}

interface VercelRes extends ServerResponse {
  status?: (code: number) => VercelRes;
  send?: (body: string) => void;
}

const FALLBACK_TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" type="image/png" href="/cloud-store-icon.png" />
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

let cachedTemplate: string | null = null;

function readHtmlTemplate(): string {
  if (cachedTemplate) return cachedTemplate;
  const distPath = path.resolve(process.cwd(), 'dist', 'index.html');
  const rootPath = path.resolve(process.cwd(), 'index.html');
  const rootDir = path.resolve(process.cwd());
  for (const candidate of [distPath, rootPath]) {
    if (!candidate.startsWith(rootDir + path.sep)) continue;
    try {
      if (fs.existsSync(candidate)) {
        const content = fs.readFileSync(candidate, 'utf8');
        if (content.includes('<div id="root"')) {
          cachedTemplate = content;
          return content;
        }
      }
    } catch {
      // try next candidate
    }
  }
  return FALLBACK_TEMPLATE;
}

function sendHtml(res: VercelRes, statusCode: number, html: string, headers: Record<string, string> = {}) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  for (const [k, v] of Object.entries(headers)) {
    res.setHeader(k, v);
  }
  res.end(html);
}

function sendRedirect(res: VercelRes, location: string, isPreview: boolean) {
  res.statusCode = 301;
  res.setHeader('Location', location);
  if (isPreview) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  res.end('');
}

const PRIVATE_NOINDEX_PATHS = new Set([
  '/account',
  '/settings',
  '/downloads',
  '/purchases',
  '/wishlist',
  '/search',
  '/search/results',
]);

export default async function handler(req: VercelReq, res: VercelRes) {
  const rawUrl = req.url || '/';
  const parsedUrl = new URL(rawUrl, 'http://localhost');
  const queryPath = req.query?.__path;
  const rawExplicitPath = Array.isArray(queryPath)
    ? queryPath[0]
    : queryPath !== undefined
      ? queryPath
      : parsedUrl.searchParams.has('__path')
        ? parsedUrl.searchParams.get('__path') ?? ''
        : undefined;
  const pathnameRaw =
    rawExplicitPath !== undefined
      ? `/${String(rawExplicitPath).replace(/^\/+/, '')}`
      : parsedUrl.pathname;

  const { siteUrl, isPreview } = getSiteUrlForRequest(req.headers);
  const reqHost = getRequestHost(req.headers);
  const originForSeo = isPreview && reqHost ? `https://${reqHost}` : siteUrl;
  const template = readHtmlTemplate();

  // 1. Canonical trailing-slash normalization (301 redirect non-root paths ending in '/')
  if (pathnameRaw.length > 1 && pathnameRaw.endsWith('/')) {
    const cleanTarget = pathnameRaw.replace(/\/+$/, '');
    const search = parsedUrl.searchParams.toString().replace(/(^|&)__path=[^&]*/g, '').replace(/^&/, '');
    sendRedirect(res, `${cleanTarget}${search ? `?${search}` : ''}`, isPreview);
    return;
  }

  const normalized = normalizePathname(pathnameRaw);

  // 2. Legacy static redirects & /{type}/filter/{slug} -> /{type}/category/{slug}
  const legacyTarget = resolveLegacyRedirect(normalized);
  if (legacyTarget && legacyTarget !== normalized) {
    sendRedirect(res, legacyTarget, isPreview);
    return;
  }

  // 3. Admin workspace (/security and /security/*) — zero SEO, strict X-Robots-Tag
  if (isAdminPath(normalized)) {
    const seo = resolveRouteSeo(normalized, { origin: originForSeo, forceNoindex: true });
    const body = renderInitialHtmlBody({ pathname: normalized, seo, snapshot: { products: [], categoryConfig: { apps: [], games: [], books: [], assets: [] }, storeConfig: { storeName: 'Cloud Store', storeTagline: '', logoUrl: '', supportEmail: '', defaultLicenseType: '', maintenanceMode: false }, faqItems: [], legalDocs: {} } });
    sendHtml(res, 200, injectSeoIntoHtml(template, seo, body), {
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'private, no-store, max-age=0',
    });
    return;
  }

  // 4. Old /admin route — real 404, no SEO, do not expose admin route
  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    const seo = resolveRouteSeo(normalized, { origin: originForSeo, forceNoindex: true });
    const body = renderInitialHtmlBody({ pathname: normalized, seo, snapshot: { products: [], categoryConfig: { apps: [], games: [], books: [], assets: [] }, storeConfig: { storeName: 'Cloud Store', storeTagline: '', logoUrl: '', supportEmail: '', defaultLicenseType: '', maintenanceMode: false }, faqItems: [], legalDocs: {} }, statusCode: 404 });
    sendHtml(res, 404, injectSeoIntoHtml(template, seo, body), {
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'private, no-store, max-age=0',
    });
    return;
  }

  const snapshot = await fetchPublicStoreSnapshot();

  // 5. Auth, private library, and search routes — noindex
  if (normalized === '/auth' || normalized.startsWith('/auth/') || PRIVATE_NOINDEX_PATHS.has(normalized)) {
    const q = parsedUrl.searchParams.get('q') ?? undefined;
    const seo = resolveRouteSeo(normalized, {
      origin: originForSeo,
      searchQuery: q,
      storeConfig: snapshot.storeConfig,
      forceNoindex: isPreview,
    });
    const body = renderInitialHtmlBody({ pathname: normalized, seo, snapshot });
    sendHtml(res, 200, injectSeoIntoHtml(template, seo, body), {
      'X-Robots-Tag': normalized === '/search/results' || normalized === '/search' ? 'noindex, follow' : 'noindex, nofollow',
      'Cache-Control': 'private, no-cache, max-age=0',
    });
    return;
  }

  // 6. Product details route (/{type}/{slug}, legacy /{type}/id=[PID], /product/:id)
  const parsedProduct = parseProductRoute(normalized);
  if (parsedProduct) {
    const matched = snapshot.products.find((p) => {
      const idLower = parsedProduct.identifier.toLowerCase();
      return (
        p.slug?.toLowerCase() === idLower ||
        slugifySegment(p.name) === idLower ||
        p.id.toLowerCase() === idLower ||
        p.productCode?.toUpperCase() === parsedProduct.identifier.toUpperCase()
      );
    });

    if (matched) {
      const canonicalPath = getProductPath(matched);
      if (normalized !== canonicalPath) {
        sendRedirect(res, canonicalPath, isPreview);
        return;
      }
      const reviewSummary = await fetchProductReviewsForSeo(matched.id);
      const seo = resolveRouteSeo(canonicalPath, {
        product: matched,
        reviewSummary,
        origin: originForSeo,
        storeConfig: snapshot.storeConfig,
        forceNoindex: isPreview,
      });
      const body = renderInitialHtmlBody({
        pathname: canonicalPath,
        seo,
        snapshot,
        product: matched,
        reviewSummary,
      });
      sendHtml(res, 200, injectSeoIntoHtml(template, seo, body), {
        ...(isPreview ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
      });
      return;
    }

    // Check if archived (410) vs missing/draft (404)
    const fallbackLookup = await lookupProductByAnyStatus(parsedProduct.identifier);
    if (fallbackLookup.status === 'published' && fallbackLookup.product) {
      const canonicalPath = getProductPath(fallbackLookup.product);
      if (normalized !== canonicalPath) {
        sendRedirect(res, canonicalPath, isPreview);
        return;
      }
    }
    const statusCode = fallbackLookup.status === 'archived' ? 410 : 404;
    const seo = resolveRouteSeo(normalized, {
      product: null,
      origin: originForSeo,
      storeConfig: snapshot.storeConfig,
      forceNoindex: true,
    });
    const body = renderInitialHtmlBody({ pathname: normalized, seo, snapshot, statusCode });
    sendHtml(res, statusCode, injectSeoIntoHtml(template, seo, body), {
      'X-Robots-Tag': 'noindex, nofollow',
      'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
    });
    return;
  }

  // 7. Category filter page (/{type}/category/{slug})
  const parsedFilter = parseCategoryFilterRoute(normalized);
  if (parsedFilter) {
    const opts = getCategoryFilterOptions(
      parsedFilter.category,
      snapshot.products,
      snapshot.categoryConfig[parsedFilter.category]
    );
    const label = resolveFilterNameFromSlug(parsedFilter.filterSlug, opts);
    const rawPage = Number(parsedUrl.searchParams.get('page') ?? '1');
    const pageNumber = Number.isInteger(rawPage) && rawPage > 1 ? rawPage : undefined;
    const seo = resolveRouteSeo(normalized, {
      categoryLabel: label,
      categoryOptions: opts,
      pageNumber,
      origin: originForSeo,
      storeConfig: snapshot.storeConfig,
      forceNoindex: isPreview,
    });
    const body = renderInitialHtmlBody({ pathname: normalized, seo, snapshot });
    sendHtml(res, 200, injectSeoIntoHtml(template, seo, body), {
      ...(isPreview ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    });
    return;
  }

  // 8. Developer / Author profile pages (/developers/{slug}, /authors/{slug})
  const parsedCreator = parseCreatorRoute(normalized);
  if (parsedCreator) {
    const matched = snapshot.products.filter(
      (p) => slugifySegment(p.developerOrAuthor) === parsedCreator.slug
    );
    if (matched.length === 0) {
      const seo = resolveRouteSeo(normalized, {
        origin: originForSeo,
        storeConfig: snapshot.storeConfig,
        forceNoindex: true,
      });
      const body = renderInitialHtmlBody({ pathname: normalized, seo, snapshot, statusCode: 404 });
      sendHtml(res, 404, injectSeoIntoHtml(template, seo, body), {
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'public, s-maxage=60',
      });
      return;
    }
    const creatorName = matched[0].developerOrAuthor;
    const seo = resolveRouteSeo(normalized, {
      creatorName,
      origin: originForSeo,
      storeConfig: snapshot.storeConfig,
      forceNoindex: isPreview,
    });
    const body = renderInitialHtmlBody({ pathname: normalized, seo, snapshot });
    sendHtml(res, 200, injectSeoIntoHtml(template, seo, body), {
      ...(isPreview ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    });
    return;
  }

  // 9. Public indexable static / browse / trust pages
  if ((INDEXABLE_PUBLIC_PATHS as readonly string[]).includes(normalized)) {
    const rawPage = Number(parsedUrl.searchParams.get('page') ?? '1');
    const pageNumber = Number.isInteger(rawPage) && rawPage > 1 ? rawPage : undefined;
    const seo = resolveRouteSeo(normalized, {
      pageNumber,
      origin: originForSeo,
      storeConfig: snapshot.storeConfig,
      forceNoindex: isPreview,
    });
    const body = renderInitialHtmlBody({ pathname: normalized, seo, snapshot });
    sendHtml(res, 200, injectSeoIntoHtml(template, seo, body), {
      ...(isPreview ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    });
    return;
  }

  // 10. Real 404 for unknown routes
  const seo = resolveRouteSeo(normalized, {
    origin: originForSeo,
    storeConfig: snapshot.storeConfig,
    forceNoindex: true,
  });
  const body = renderInitialHtmlBody({ pathname: normalized, seo, snapshot, statusCode: 404 });
  sendHtml(res, 404, injectSeoIntoHtml(template, seo, body), {
    'X-Robots-Tag': 'noindex, nofollow',
    'Cache-Control': 'public, s-maxage=60',
  });
}
