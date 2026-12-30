import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  escapeXml,
  fetchPublicStoreSnapshot,
  getSiteUrlForRequest,
  safeHttpUrl,
} from './_seo';
import { INDEXABLE_PUBLIC_PATHS } from '../src/config/siteSeo';
import { getCategoryFilterOptions, getCategoryFilterPath, isCollectionFilter } from '../src/utils/catalogFilters';
import { getProductPath } from '../src/utils/productUrl';
import type { ProductCategory } from '../src/types/store';

interface VercelReq extends IncomingMessage {
  query?: Record<string, string | string[] | undefined>;
}

const SITEMAP_TYPES = ['pages', 'apps', 'games', 'books', 'assets', 'categories'] as const;

function sendXml(res: ServerResponse, statusCode: number, xml: string, isPreview: boolean) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  if (isPreview) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  } else {
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  }
  res.end(xml);
}

function toIsoDate(raw?: string | null): string {
  if (!raw) return '';
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export default async function handler(req: VercelReq, res: ServerResponse) {
  const { siteUrl, isPreview } = getSiteUrlForRequest(req.headers);
  const parsedUrl = new URL(req.url || '/sitemap.xml', 'http://localhost');
  const rawType = req.query?.type ?? parsedUrl.searchParams.get('type');
  const typeParam = String(Array.isArray(rawType) ? rawType[0] : rawType ?? 'index')
    .trim()
    .toLowerCase();

  // Do not expose indexable URLs on preview deployments
  if (isPreview) {
    sendXml(
      res,
      200,
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',
      true
    );
    return;
  }

  const snapshot = await fetchPublicStoreSnapshot();

  // Sitemap index
  if (!typeParam || typeParam === 'index') {
    const latestMod = snapshot.products
      .map((p) => toIsoDate(p.updatedAt || p.createdAt))
      .filter(Boolean)
      .sort()
      .reverse()[0];

    const entries = SITEMAP_TYPES.map((t) => {
      const lastmod =
        t === 'apps' || t === 'games' || t === 'books' || t === 'assets'
          ? snapshot.products
              .filter((p) => p.category === t)
              .map((p) => toIsoDate(p.updatedAt || p.createdAt))
              .filter(Boolean)
              .sort()
              .reverse()[0] || latestMod
          : latestMod;
      return `  <sitemap>\n    <loc>${escapeXml(`${siteUrl}/sitemaps/${t}.xml`)}</loc>${
        lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : ''
      }\n  </sitemap>`;
    }).join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</sitemapindex>`;
    sendXml(res, 200, xml, false);
    return;
  }

  if (typeParam === 'pages') {
    const urls = INDEXABLE_PUBLIC_PATHS.map((p) => {
      const loc = p === '/' ? `${siteUrl}/` : `${siteUrl}${p}`;
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n  </url>`;
    }).join('\n');
    sendXml(
      res,
      200,
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`,
      false
    );
    return;
  }

  if (typeParam === 'apps' || typeParam === 'games' || typeParam === 'books' || typeParam === 'assets') {
    const items = snapshot.products.filter((p) => p.category === typeParam && p.status === 'published');
    const urls = items
      .map((p) => {
        const loc = `${siteUrl}${getProductPath(p)}`;
        const lastmod = toIsoDate(p.updatedAt || p.createdAt);
        const image = safeHttpUrl(p.artworkUrl);
        const imageXml =
          image && (image.startsWith('https://') || image.startsWith('http://'))
            ? `\n    <image:image>\n      <image:loc>${escapeXml(image)}</image:loc>\n      <image:title>${escapeXml(
                p.name
              )}</image:title>\n    </image:image>`
            : '';
        return `  <url>\n    <loc>${escapeXml(loc)}</loc>${
          lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : ''
        }${imageXml}\n  </url>`;
      })
      .join('\n');

    sendXml(
      res,
      200,
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}\n</urlset>`,
      false
    );
    return;
  }

  if (typeParam === 'categories') {
    const seen = new Set<string>();
    const urls: string[] = [];
    for (const cat of ['apps', 'games', 'books', 'assets'] as ProductCategory[]) {
      const options = getCategoryFilterOptions(cat, snapshot.products, snapshot.categoryConfig[cat]);
      for (const opt of options) {
        const clean = opt.trim();
        if (!clean || clean.toLowerCase() === 'for you' || isCollectionFilter(clean)) continue;
        // Only include category URLs that have at least 1 published product or are explicitly configured
        const path = getCategoryFilterPath(cat, clean);
        if (seen.has(path)) continue;
        seen.add(path);
        urls.push(`  <url>\n    <loc>${escapeXml(`${siteUrl}${path}`)}</loc>\n  </url>`);
      }
    }
    sendXml(
      res,
      200,
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
        '\n'
      )}\n</urlset>`,
      false
    );
    return;
  }

  sendXml(
    res,
    404,
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',
    false
  );
}
