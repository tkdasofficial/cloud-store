import fs from 'node:fs';
import path from 'node:path';
import { INDEXABLE_PUBLIC_PATHS, SITE_SEO_CONFIG } from '../src/config/siteSeo';
import { getProductPath } from '../src/utils/productUrl';
import { slugifySegment } from '../src/utils/productUrl';
import { SUPABASE_LINK_CONFIG } from '../supabase/config/index';
import type { ProductCategory } from '../src/types/store';

interface PublicProductRow {
  id: string;
  name: string;
  slug: string;
  category: ProductCategory;
  sub_category?: string | null;
  product_code?: string | null;
  updated_at?: string | null;
  status: string;
}

const SITE_URL = (process.env.SITE_URL || SITE_SEO_CONFIG.siteBaseUrl).replace(/\/+$/, '');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const SITEMAPS_DIR = path.join(PUBLIC_DIR, 'sitemaps');
const CATEGORIES: readonly ProductCategory[] = ['apps', 'games', 'books', 'assets'] as const;

const FORBIDDEN_ROUTE_FRAGMENTS = [
  '/security',
  '/admin',
  '/auth',
  '/api/',
  '/account',
  '/settings',
  '/downloads',
  '/purchases',
  '/wishlist',
  '/search/results',
  '/product/',
];

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toIsoDate(input?: string | null): string | null {
  if (!input) return null;
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

function renderUrlsetXml(entries: Array<{ loc: string; lastmod?: string | null }>): string {
  const body = entries
    .map((entry) => {
      const lastmodTag = entry.lastmod ? `\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : '';
      return `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>${lastmodTag}\n  </url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${
    body ? `\n${body}\n` : ''
  }</urlset>\n`;
}

function renderSitemapIndexXml(items: Array<{ loc: string; lastmod?: string | null }>): string {
  const body = items
    .map((item) => {
      const lastmodTag = item.lastmod ? `\n    <lastmod>${escapeXml(item.lastmod)}</lastmod>` : '';
      return `  <sitemap>\n    <loc>${escapeXml(item.loc)}</loc>${lastmodTag}\n  </sitemap>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;
}

function assertSafeXml(label: string, xml: string): void {
  if (!xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')) {
    throw new Error(`${label}: missing UTF-8 XML declaration`);
  }
  for (const forbidden of FORBIDDEN_ROUTE_FRAGMENTS) {
    if (xml.includes(forbidden)) {
      throw new Error(`${label}: forbidden private/legacy route fragment detected: ${forbidden}`);
    }
  }
  const locMatches = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  for (const loc of locMatches) {
    if (!loc.startsWith(`${SITE_URL}/`)) {
      throw new Error(`${label}: invalid <loc> outside canonical origin: ${loc}`);
    }
  }
}

function getLatestDate(dates: Array<string | null | undefined>): string | null {
  const valid = dates.filter((d): d is string => Boolean(d)).sort();
  return valid.length > 0 ? valid[valid.length - 1] : null;
}

async function fetchPublishedProducts(): Promise<PublicProductRow[]> {
  const endpoint = `${SUPABASE_LINK_CONFIG.url}/rest/v1/products?select=id,name,slug,category,sub_category,product_code,updated_at,status&status=eq.published&order=updated_at.desc`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_LINK_CONFIG.anonKey,
        Authorization: `Bearer ${SUPABASE_LINK_CONFIG.anonKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      console.warn(`[sitemap] Supabase returned HTTP ${res.status}; keeping static pages only.`);
      return [];
    }
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data.filter(
      (row): row is PublicProductRow =>
        Boolean(row && typeof row.id === 'string' && row.status === 'published' && CATEGORIES.includes(row.category))
    );
  } catch (err) {
    console.warn('[sitemap] Could not reach Supabase REST API; generating pages sitemap safely:', err);
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function main(): Promise<void> {
  const products = await fetchPublishedProducts();
  fs.mkdirSync(SITEMAPS_DIR, { recursive: true });

  // 1. Static public pages sitemap
  const pageEntries = INDEXABLE_PUBLIC_PATHS.map((routePath) => ({
    loc: routePath === '/' ? `${SITE_URL}/` : `${SITE_URL}${routePath}`,
  }));
  const pagesXml = renderUrlsetXml(pageEntries);
  assertSafeXml('sitemaps/pages.xml', pagesXml);
  fs.writeFileSync(path.join(SITEMAPS_DIR, 'pages.xml'), pagesXml, 'utf8');

  const indexItems: Array<{ loc: string; lastmod?: string | null }> = [
    { loc: `${SITE_URL}/sitemaps/pages.xml` },
  ];

  // 2. Per-category published product sitemaps (canonical /{category}/id=[12-CHAR-PID])
  for (const category of CATEGORIES) {
    const entries = products
      .filter((p) => p.category === category)
      .map((p) => ({
        loc: `${SITE_URL}${getProductPath({
          id: p.id,
          category: p.category,
          slug: p.slug,
          name: p.name,
          productCode: p.product_code ?? undefined,
        })}`,
        lastmod: toIsoDate(p.updated_at),
      }));
    const xml = renderUrlsetXml(entries);
    assertSafeXml(`sitemaps/${category}.xml`, xml);
    fs.writeFileSync(path.join(SITEMAPS_DIR, `${category}.xml`), xml, 'utf8');
    indexItems.push({
      loc: `${SITE_URL}/sitemaps/${category}.xml`,
      lastmod: getLatestDate(entries.map((e) => e.lastmod)),
    });
  }

  // 3. Category filter hub sitemap (only hubs backed by >=1 published product)
  const hubMap = new Map<string, string | null>();
  for (const p of products) {
    const subSlug = slugifySegment(p.sub_category);
    if (!subSlug) continue;
    const loc = `${SITE_URL}/${p.category}/category/${subSlug}`;
    const mod = toIsoDate(p.updated_at);
    const prev = hubMap.get(loc);
    if (!prev || (mod && mod > prev)) {
      hubMap.set(loc, mod);
    }
  }
  const categoryEntries = Array.from(hubMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([loc, lastmod]) => ({ loc, lastmod }));
  const categoriesXml = renderUrlsetXml(categoryEntries);
  assertSafeXml('sitemaps/categories.xml', categoriesXml);
  fs.writeFileSync(path.join(SITEMAPS_DIR, 'categories.xml'), categoriesXml, 'utf8');
  indexItems.push({
    loc: `${SITE_URL}/sitemaps/categories.xml`,
    lastmod: getLatestDate(categoryEntries.map((e) => e.lastmod)),
  });

  // 4. Master sitemap index
  const indexXml = renderSitemapIndexXml(indexItems);
  assertSafeXml('sitemap.xml', indexXml);
  fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), indexXml, 'utf8');

  console.log(
    `[sitemap] Generated public/sitemap.xml + 6 child sitemaps for ${SITE_URL} (${products.length} published products, ${categoryEntries.length} category hubs).`
  );
}

main().catch((err) => {
  console.error('[sitemap] Failed:', err);
  process.exit(1);
});
