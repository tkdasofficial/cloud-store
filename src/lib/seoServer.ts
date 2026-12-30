import { cache } from 'react';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { SUPABASE_LINK_CONFIG } from '../../supabase/config/index';
import type { FaqItem, LegalDocument, Product, ProductCategory, StoreSystemConfig } from '../types/store';
import {
  getConfiguredSiteUrl,
  isPreviewHost,
  resolveRouteSeo,
  SITE_SEO_CONFIG,
  type ResolvedRouteSeo,
  type SeoReviewItem,
  type SeoReviewSummary,
} from '../config/siteSeo';
import { mapRowToProduct, type ProductRow } from '../utils/supabaseMappers';
import { normalizeLegalDocument } from '../utils/legalDocs';
import { getProductPath, slugifySegment } from '../utils/productUrl';
import { getCategoryFilterOptions, getCategoryFilterPath, isCollectionFilter } from '../utils/catalogFilters';
import { INDEXABLE_PUBLIC_PATHS } from '../config/siteSeo';

export interface PublicStoreSnapshot {
  products: Product[];
  categoryConfig: Record<ProductCategory, string[]>;
  storeConfig: StoreSystemConfig;
  faqItems: FaqItem[];
  legalDocs: Partial<Record<'legal_terms' | 'legal_privacy', LegalDocument>>;
}

export const DEFAULT_PUBLIC_SNAPSHOT: PublicStoreSnapshot = {
  products: [],
  categoryConfig: { apps: [], games: [], books: [], assets: [] },
  storeConfig: {
    storeName: SITE_SEO_CONFIG.websiteName,
    storeTagline: 'Curated apps, games, books, and digital assets.',
    logoUrl: '',
    supportEmail: '',
    supportAvailability: '',
    supportInstructions: '',
    supportFormEnabled: true,
    minimumAgeYears: 13,
    allowGuestDownloads: true,
    maintenanceMode: false,
    defaultLicenseType: 'HEAVEN Standard Digital License',
    featuredLimit: 8,
    showFeaturedCollections: true,
    requireSignedInPaidDownloads: true,
  },
  faqItems: [],
  legalDocs: {},
};

const FETCH_TIMEOUT_MS = 4000;
const SNAPSHOT_TTL_MS = 60_000;
let cachedSnapshotEntry: { data: PublicStoreSnapshot; expiresAt: number } | null = null;
let inflightSnapshotPromise: Promise<PublicStoreSnapshot> | null = null;
const reviewCacheMap = new Map<string, { data: SeoReviewSummary | null; expiresAt: number }>();

export function getSupabaseServerConfig(): { url: string; anonKey: string } {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    SUPABASE_LINK_CONFIG.url
  )
    .trim()
    .replace(/\/+$/, '');
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    SUPABASE_LINK_CONFIG.anonKey
  ).trim();
  return { url, anonKey };
}

export async function getRequestSiteInfo(): Promise<{
  siteUrl: string;
  isPreview: boolean;
  originForSeo: string;
}> {
  const h = await headers();
  const xfHost = h.get('x-forwarded-host') || h.get('host') || '';
  const reqHost = xfHost.split(',')[0].trim();
  const configured = getConfiguredSiteUrl();
  const isPreview = isPreviewHost(reqHost);
  const originForSeo = isPreview && reqHost ? `https://${reqHost}` : configured;
  return { siteUrl: configured, isPreview, originForSeo };
}

export function getSiteInfoFromRequestHeaders(reqHeaders: Headers): {
  siteUrl: string;
  isPreview: boolean;
} {
  const xfHost = reqHeaders.get('x-forwarded-host') || reqHeaders.get('host') || '';
  const reqHost = xfHost.split(',')[0].trim();
  const configured = getConfiguredSiteUrl();
  return { siteUrl: configured, isPreview: isPreviewHost(reqHost) };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  reqHeaders: Record<string, string>,
  revalidateSeconds = 300
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: reqHeaders,
      signal: controller.signal,
      next: { revalidate: revalidateSeconds },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function loadPublicStoreSnapshotUncached(): Promise<PublicStoreSnapshot> {
  const { url, anonKey } = getSupabaseServerConfig();
  if (!url || !anonKey) return DEFAULT_PUBLIC_SNAPSHOT;

  const reqHeaders = {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    Accept: 'application/json',
  };

  const [productRows, categoryRows, configRows] = await Promise.all([
    fetchJsonWithTimeout<ProductRow[]>(
      `${url}/rest/v1/products?select=*&status=eq.published&order=updated_at.desc&limit=500`,
      reqHeaders,
      300
    ),
    fetchJsonWithTimeout<
      Array<{ category?: string; name?: string; label?: string; is_active?: boolean; sort_order?: number }>
    >(
      `${url}/rest/v1/product_categories?select=*&order=sort_order.asc&limit=200`,
      reqHeaders,
      300
    ),
    fetchJsonWithTimeout<Array<{ key?: string; value?: unknown }>>(
      `${url}/rest/v1/store_config?select=key,value&limit=100`,
      reqHeaders,
      300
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

  const storeConfig: StoreSystemConfig = { ...DEFAULT_PUBLIC_SNAPSHOT.storeConfig };
  const faqItems: FaqItem[] = [];
  const legalDocs: Partial<Record<'legal_terms' | 'legal_privacy', LegalDocument>> = {};

  if (Array.isArray(configRows)) {
    for (const row of configRows) {
      const key = String(row.key ?? '').trim();
      const val = row.value as Record<string, unknown> | unknown[] | null | undefined;
      if (!key || !val) continue;

      if (key === 'store_settings' && typeof val === 'object' && !Array.isArray(val)) {
        if (typeof val.storeName === 'string' && val.storeName.trim()) {
          storeConfig.storeName = val.storeName.trim();
        }
        if (typeof val.storeTagline === 'string') storeConfig.storeTagline = val.storeTagline.trim();
        if (typeof val.logoUrl === 'string') storeConfig.logoUrl = val.logoUrl.trim();
        if (typeof val.supportEmail === 'string') storeConfig.supportEmail = val.supportEmail.trim();
        if (typeof val.supportAvailability === 'string') {
          storeConfig.supportAvailability = val.supportAvailability.trim();
        }
        if (typeof val.supportInstructions === 'string') {
          storeConfig.supportInstructions = val.supportInstructions.trim();
        }
        if (typeof val.supportFormEnabled === 'boolean') {
          storeConfig.supportFormEnabled = val.supportFormEnabled;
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
        for (let i = 0; i < val.length; i += 1) {
          const item = val[i];
          if (item && typeof item === 'object' && (item as Record<string, unknown>).isPublished !== false) {
            const rec = item as Record<string, unknown>;
            const question = String(rec.question ?? '').trim();
            const answer = String(rec.answer ?? '').trim();
            if (question && answer) {
              faqItems.push({
                id: String(rec.id ?? `faq-${i + 1}`),
                question,
                answer,
                category: (String(rec.category ?? 'General').trim() || 'General') as FaqItem['category'],
                sortOrder: Number.isFinite(Number(rec.sortOrder)) ? Number(rec.sortOrder) : i,
                isPublished: true,
              });
            }
          }
        }
      } else if (key === 'legal_privacy' || key === 'legal_terms') {
        if (typeof val === 'object' && !Array.isArray(val)) {
          const normalizedDoc = normalizeLegalDocument(key, val);
          if (normalizedDoc) {
            legalDocs[key] = normalizedDoc;
          }
        }
      }
    }
  }

  const snapshot: PublicStoreSnapshot = { products, categoryConfig, storeConfig, faqItems, legalDocs };
  cachedSnapshotEntry = { data: snapshot, expiresAt: Date.now() + SNAPSHOT_TTL_MS };
  return snapshot;
}

export const fetchPublicStoreSnapshot = cache(async (): Promise<PublicStoreSnapshot> => {
  if (cachedSnapshotEntry && cachedSnapshotEntry.expiresAt > Date.now()) {
    return cachedSnapshotEntry.data;
  }
  if (!inflightSnapshotPromise) {
    inflightSnapshotPromise = loadPublicStoreSnapshotUncached().finally(() => {
      inflightSnapshotPromise = null;
    });
  }
  return inflightSnapshotPromise;
});

export const fetchProductReviewsForSeo = cache(async (productId: string): Promise<SeoReviewSummary | null> => {
  if (!productId) return null;
  const cached = reviewCacheMap.get(productId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const { url, anonKey } = getSupabaseServerConfig();
  if (!url || !anonKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const headers = {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    const [summaryRes, reviewsRes] = await Promise.all([
      fetch(`${url}/rest/v1/rpc/get_product_review_summary`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ p_product_id: productId }),
        signal: controller.signal,
        next: { revalidate: 300 },
      }),
      fetch(`${url}/rest/v1/rpc/get_product_public_reviews`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ p_product_id: productId, p_sort: 'newest', p_limit: 5, p_offset: 0 }),
        signal: controller.signal,
        next: { revalidate: 300 },
      }),
    ]);

    if (!summaryRes.ok) return null;
    const summaryData = (await summaryRes.json()) as Array<{ average_rating?: number; total_reviews?: number }> | { average_rating?: number; total_reviews?: number };
    const row = Array.isArray(summaryData) ? summaryData[0] : summaryData;
    const count = Number(row?.total_reviews ?? 0);
    const average = Number(row?.average_rating ?? 0);
    if (!Number.isFinite(count) || count <= 0 || !Number.isFinite(average) || average <= 0) {
      return null;
    }

    let reviews: SeoReviewItem[] = [];
    if (reviewsRes.ok) {
      const reviewRows = (await reviewsRes.json()) as Array<{
        author_name?: string;
        rating?: number;
        comment?: string;
        created_at?: string;
      }>;
      if (Array.isArray(reviewRows)) {
        reviews = reviewRows
          .filter((r) => Number(r.rating) >= 1 && Number(r.rating) <= 5)
          .slice(0, 5)
          .map((r) => ({
            authorName: String(r.author_name || 'Cloud Store User').trim(),
            rating: Number(r.rating),
            body: String(r.comment || '').trim(),
            datePublished: String(r.created_at || ''),
          }));
      }
    }

    const result: SeoReviewSummary = { average, count, items: reviews };
    reviewCacheMap.set(productId, { data: result, expiresAt: Date.now() + SNAPSHOT_TTL_MS });
    return result;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
});

export function findProductInSnapshot(products: Product[], identifier: string): Product | undefined {
  const clean = decodeURIComponent(identifier || '').trim();
  const idLower = clean.toLowerCase();
  const idUpper = clean.toUpperCase();
  return products.find(
    (p) =>
      p.slug?.toLowerCase() === idLower ||
      slugifySegment(p.name) === idLower ||
      p.id.toLowerCase() === idLower ||
      p.productCode?.toUpperCase() === idUpper
  );
}

export function safeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function escapeXml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function safeHttpUrl(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

function parseRobotsDirective(robots: string): Metadata['robots'] {
  const lower = robots.toLowerCase();
  return {
    index: !lower.includes('noindex'),
    follow: !lower.includes('nofollow'),
  };
}

export function toNextMetadata(seo: ResolvedRouteSeo): Metadata {
  if (seo.isAdmin) {
    return {
      title: seo.title,
      robots: { index: false, follow: false },
    };
  }

  const googleVerify = (
    process.env.GOOGLE_SITE_VERIFICATION ||
    process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ||
    ''
  ).trim();
  const bingVerify = (
    process.env.BING_SITE_VERIFICATION ||
    process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ||
    ''
  ).trim();

  const meta: Metadata = {
    title: seo.title,
    description: seo.description || undefined,
    authors: [{ name: SITE_SEO_CONFIG.brandName }],
    robots: parseRobotsDirective(seo.robots),
    alternates: seo.canonicalUrl ? { canonical: seo.canonicalUrl } : undefined,
    verification:
      googleVerify || bingVerify
        ? {
            google: googleVerify || undefined,
            other: bingVerify ? { 'msvalidate.01': bingVerify } : undefined,
          }
        : undefined,
  };

  if (!seo.noSocialTags) {
    meta.openGraph = {
      type: seo.ogType === 'article' ? 'article' : 'website',
      locale: seo.ogLocale,
      title: seo.ogTitle,
      description: seo.ogDescription,
      siteName: seo.ogSiteName,
      url: seo.canonicalUrl || undefined,
      images: seo.ogImage
        ? [
            {
              url: seo.ogImage,
              width: seo.ogImageWidth || undefined,
              height: seo.ogImageHeight || undefined,
              type: seo.ogImageType || undefined,
              alt: seo.ogImageAlt || seo.ogTitle,
            },
          ]
        : undefined,
    };
    meta.twitter = {
      card: (seo.twitterCard as 'summary_large_image' | 'summary') || 'summary_large_image',
      title: seo.twitterTitle,
      description: seo.twitterDescription,
      images: seo.twitterImage ? [seo.twitterImage] : undefined,
    };
  }

  return meta;
}

export async function buildRobotsTxt(siteUrl: string, isPreview: boolean): Promise<string> {
  if (isPreview) {
    return 'User-agent: *\nDisallow: /\n';
  }
  // Do NOT disallow /security, /admin, or noindex private routes — crawlers must fetch them to observe X-Robots-Tag: noindex.
  return [
    'User-agent: Googlebot',
    'Allow: /',
    '',
    'User-agent: Bingbot',
    'Allow: /',
    '',
    'User-agent: OAI-SearchBot',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n');
}

function toIsoDate(raw?: string | null): string {
  if (!raw) return '';
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export const SITEMAP_TYPES = ['pages', 'apps', 'games', 'books', 'assets', 'categories'] as const;
export type SitemapType = (typeof SITEMAP_TYPES)[number];

export async function buildSitemapXml(
  typeParam: string,
  siteUrl: string,
  isPreview: boolean
): Promise<string | null> {
  if (isPreview) {
    return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>';
  }

  const snapshot = await fetchPublicStoreSnapshot();

  if (typeParam === 'index') {
    const latestGlobal =
      snapshot.products
        .map((p) => toIsoDate(p.updatedAt || p.createdAt))
        .filter(Boolean)
        .sort()
        .pop() || '';
    const entries = SITEMAP_TYPES.map((t) => {
      let lastmod = latestGlobal;
      if (t === 'apps' || t === 'games' || t === 'books' || t === 'assets') {
        lastmod =
          snapshot.products
            .filter((p) => p.category === t)
            .map((p) => toIsoDate(p.updatedAt || p.createdAt))
            .filter(Boolean)
            .sort()
            .pop() || '';
      }
      return `  <sitemap>\n    <loc>${escapeXml(`${siteUrl}/sitemaps/${t}.xml`)}</loc>${lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : ''}\n  </sitemap>`;
    });
    return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</sitemapindex>\n`;
  }

  const urlNodes: string[] = [];

  if (typeParam === 'pages') {
    for (const p of INDEXABLE_PUBLIC_PATHS) {
      urlNodes.push(
        `  <url>\n    <loc>${escapeXml(`${siteUrl}${p === '/' ? '/' : p}`)}</loc>\n    <changefreq>${p === '/' ? 'daily' : 'weekly'}</changefreq>\n    <priority>${p === '/' ? '1.0' : ['/apps', '/games', '/books', '/assets'].includes(p) ? '0.9' : '0.6'}</priority>\n  </url>`
      );
    }
  } else if (typeParam === 'apps' || typeParam === 'games' || typeParam === 'books' || typeParam === 'assets') {
    const items = snapshot.products.filter((p) => p.category === typeParam);
    for (const p of items) {
      const loc = `${siteUrl}${getProductPath(p)}`;
      const lastmod = toIsoDate(p.updatedAt || p.createdAt);
      const imageCandidates = [p.artworkUrl, ...(p.screenshots || [])]
        .map((u) => safeHttpUrl(u))
        .filter((u, i, arr) => u && arr.indexOf(u) === i)
        .slice(0, 5);
      const imagesXml = imageCandidates
        .map(
          (img) =>
            `\n    <image:image>\n      <image:loc>${escapeXml(img)}</image:loc>\n      <image:title>${escapeXml(p.name)}</image:title>\n    </image:image>`
        )
        .join('');
      urlNodes.push(
        `  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : ''}\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>${imagesXml}\n  </url>`
      );
    }
  } else if (typeParam === 'categories') {
    for (const cat of ['apps', 'games', 'books', 'assets'] as ProductCategory[]) {
      const opts = getCategoryFilterOptions(cat, snapshot.products, snapshot.categoryConfig[cat]);
      for (const opt of opts) {
        if (isCollectionFilter(opt) || opt === 'Categories') continue;
        const hasItems = snapshot.products.some(
          (p) => p.category === cat && p.subCategory?.toLowerCase() === opt.toLowerCase()
        );
        if (!hasItems) continue;
        const loc = `${siteUrl}${getCategoryFilterPath(cat, opt)}`;
        urlNodes.push(
          `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>`
        );
      }
    }
  } else {
    return null;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urlNodes.join('\n')}\n</urlset>\n`;
}

export { resolveRouteSeo };
