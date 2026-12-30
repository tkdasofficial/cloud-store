import type { Product, ProductCategory } from '../types/store';
import { normalizeSupportedPlatforms } from '../utils/catalog';
import { parseCategoryFilterRoute, resolveFilterNameFromSlug } from '../utils/catalogFilters';
import { ADMIN_BASE_PATH, isAdminPath, normalizePathname } from '../utils/navigation';
import {
  getCreatorPath,
  getProductPath,
  parseCreatorRoute,
  parseProductRoute,
} from '../utils/productUrl';

/**
 * Single source of truth for Cloud Store by HEAVEN SEO configuration.
 * Shared across browser hydration (RouteSeoManager) and Vercel SSR/sitemaps.
 */
function readEnv(key: string): string {
  try {
    if (typeof process !== 'undefined' && process.env && process.env[key]) {
      return String(process.env[key]).trim();
    }
  } catch {
    // ignore in browsers without process
  }
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> })?.env;
    if (metaEnv && metaEnv[key]) {
      return String(metaEnv[key]).trim();
    }
  } catch {
    // ignore in Node without import.meta.env
  }
  return '';
}

const DEFAULT_PRODUCTION_SITE_URL = 'https://heavencloudstore.web.app';

export function getConfiguredSiteUrl(): string {
  const fromServer = readEnv('SITE_URL');
  const fromClient = readEnv('VITE_SITE_URL');
  return (fromServer || fromClient || DEFAULT_PRODUCTION_SITE_URL).replace(/\/+$/, '');
}

export function getSocialProfiles(): string[] {
  const raw = readEnv('VITE_SOCIAL_PROFILES') || readEnv('SOCIAL_PROFILES');
  if (!raw) return [];
  return raw
    .split(',')
    .map((u) => u.trim())
    .filter((u) => u.startsWith('https://') || u.startsWith('http://'));
}

export function isPreviewHost(hostOrOrigin?: string | null): boolean {
  const vercelEnv = readEnv('VERCEL_ENV').toLowerCase();
  if (vercelEnv && vercelEnv !== 'production') {
    return true;
  }
  if (!hostOrOrigin) return false;
  const cleanHost = hostOrOrigin
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .split(':')[0]
    .toLowerCase();
  if (!cleanHost) return false;
  if (cleanHost === 'localhost' || cleanHost === '127.0.0.1') return false;
  const prodHost = (() => {
    try {
      return new URL(getConfiguredSiteUrl()).hostname.toLowerCase();
    } catch {
      return 'heavencloudstore.web.app';
    }
  })();
  if (cleanHost === prodHost) return false;
  if (
    (cleanHost.endsWith('.vercel.app') ||
      cleanHost.endsWith('.web.app') ||
      cleanHost.endsWith('.firebaseapp.com')) &&
    cleanHost !== prodHost
  ) {
    return true;
  }
  if (cleanHost.includes('-pre-') || cleanHost.includes('-dev-')) return true;
  return false;
}

export const SITE_SEO_CONFIG = {
  websiteName: 'Cloud Store',
  alternateWebsiteName: 'Cloud Store by HEAVEN',
  brandName: 'HEAVEN',
  websiteType: 'Digital Download Store',
  defaultTitle: 'Cloud Store by HEAVEN - Download Apps, Games, eBooks & Digital Assets',
  defaultDescription:
    'Cloud Store by HEAVEN is a digital download store (not cloud storage) for curated free and paid apps, games, eBooks, and digital assets across Android, Windows, and macOS.',
  siteBaseUrl: DEFAULT_PRODUCTION_SITE_URL,
  defaultOgImagePath: '/og-default.jpg',
  defaultOgImageWidth: 1200,
  defaultOgImageHeight: 630,
  defaultOgImageType: 'image/jpeg',
  officialLogoPath: '/cloud-store-icon.png',
  faviconPath: '/cloud-store-icon.png',
  themeColorLight: '#FFFFFF',
  themeColorDark: '#000000',
  priceCurrency: 'USD',
  adminBasePath: ADMIN_BASE_PATH,
} as const;

export const INDEXABLE_PUBLIC_PATHS = [
  '/',
  '/apps',
  '/games',
  '/books',
  '/assets',
  '/about',
  '/contact',
  '/support',
  '/faq',
  '/privacy-policy',
  '/terms-service',
  '/refunds',
  '/licensing',
  '/copyright-takedown',
] as const;

export interface SeoReviewItem {
  authorName: string;
  rating: number;
  title?: string;
  body: string;
  datePublished: string;
}

export interface SeoReviewSummary {
  average: number | null;
  count: number;
  items?: SeoReviewItem[];
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface ResolvedRouteSeo {
  pathname: string;
  title: string;
  description: string;
  robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
  canonicalUrl: string;
  isAdmin: boolean;
  noSocialTags: boolean;
  ogType: 'website' | 'product' | 'article';
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogImageWidth: number | null;
  ogImageHeight: number | null;
  ogImageType: string;
  ogImageAlt: string;
  ogLocale: string;
  ogSiteName: string;
  twitterCard: 'summary_large_image' | 'summary';
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  twitterImageAlt: string;
  breadcrumbs: BreadcrumbItem[];
  schemaOrg: Record<string, unknown> | null;
}

export interface ResolveRouteSeoOptions {
  product?: Product | null;
  categoryLabel?: string;
  categoryOptions?: string[];
  creatorName?: string;
  reviewSummary?: SeoReviewSummary | null;
  searchQuery?: string;
  pageNumber?: number;
  origin?: string;
  forceNoindex?: boolean;
  storeConfig?: {
    storeName?: string;
    storeTagline?: string;
    logoUrl?: string;
    supportEmail?: string;
  } | null;
}

const CATEGORY_DISPLAY: Record<ProductCategory, string> = {
  apps: 'Apps',
  games: 'Games',
  books: 'eBooks',
  assets: 'Digital Assets',
};

const CATEGORY_SINGULAR: Record<ProductCategory, string> = {
  apps: 'App',
  games: 'Game',
  books: 'eBook',
  assets: 'Digital Asset',
};

export function resolveSiteOrigin(runtimeOrigin?: string): string {
  const configured = getConfiguredSiteUrl();
  if (configured) return configured;

  const explicit = (runtimeOrigin ?? '').trim().replace(/\/+$/, '');
  if (explicit) return explicit;

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return DEFAULT_PRODUCTION_SITE_URL;
}

export function resolveCanonicalUrl(
  pathname: string,
  runtimeOrigin?: string,
  pageNumber?: number
): string {
  const normalized = normalizePathname(pathname);
  const origin = resolveSiteOrigin(runtimeOrigin);
  if (!origin) return '';
  const base = normalized === '/' ? `${origin}/` : `${origin}${normalized}`;
  if (typeof pageNumber === 'number' && Number.isInteger(pageNumber) && pageNumber > 1) {
    return `${base}?page=${pageNumber}`;
  }
  return base;
}

export function resolveSocialImageUrl(
  candidateUrl?: string | null,
  runtimeOrigin?: string
): string {
  const clean = (candidateUrl ?? '').trim();
  if (clean && (clean.startsWith('https://') || clean.startsWith('http://'))) {
    return clean;
  }
  const origin = resolveSiteOrigin(runtimeOrigin);
  if (clean && clean.startsWith('/')) {
    return origin ? `${origin}${clean}` : clean;
  }
  return `${origin}${SITE_SEO_CONFIG.defaultOgImagePath}`;
}

export function resolveLogoUrl(runtimeOrigin?: string, candidateUrl?: string | null): string {
  const clean = (candidateUrl ?? '').trim();
  if (clean && (clean.startsWith('https://') || clean.startsWith('http://'))) {
    return clean;
  }
  const origin = resolveSiteOrigin(runtimeOrigin);
  if (clean && clean.startsWith('/')) {
    return `${origin}${clean}`;
  }
  return `${origin}${SITE_SEO_CONFIG.officialLogoPath}`;
}

function buildBreadcrumbListSchema(
  breadcrumbs: BreadcrumbItem[],
  origin: string
): Record<string, unknown> | null {
  if (!breadcrumbs || breadcrumbs.length === 0) return null;
  return {
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbs.map((crumb, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: crumb.name,
      item: resolveCanonicalUrl(crumb.path, origin),
    })),
  };
}

function truncateText(text: string, maxLen = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 3).trimEnd()}...`;
}

export function buildProductTitle(product: Product, siteName: string): string {
  if (product.seoTitle?.trim()) {
    return product.seoTitle.trim();
  }
  const platforms = normalizeSupportedPlatforms(product.platforms);
  const platformLabel = platforms.length > 0 ? platforms.join(', ') : 'Android, Windows & macOS';
  const isFree = !Number.isFinite(product.priceCents) || product.priceCents <= 0;

  if (product.category === 'books') {
    const author = product.developerOrAuthor?.trim();
    return author
      ? `${product.name} by ${author} - eBook | ${siteName}`
      : `${product.name} - eBook | ${siteName}`;
  }

  if (product.category === 'assets') {
    const assetType = product.subCategory?.trim() || 'Digital Asset';
    const tool = product.engineOrTool?.trim() || product.compatibility?.trim() || '';
    return tool
      ? `${product.name} - ${assetType} for ${tool} | ${siteName}`
      : `${product.name} - ${assetType} | ${siteName}`;
  }

  // Apps & Games
  if (isFree) {
    return `${product.name} - Free Download for ${platformLabel} | ${siteName}`;
  }
  return `${product.name} for ${platformLabel} - Buy & Download | ${siteName}`;
}

function buildProductDescription(product: Product, brandSuffix: string): string {
  if (product.seoDescription?.trim()) {
    return truncateText(product.seoDescription.trim(), 160);
  }
  const isFree = !Number.isFinite(product.priceCents) || product.priceCents <= 0;
  const pricePhrase = isFree ? 'Free download' : `$${(product.priceCents / 100).toFixed(2)}`;
  const raw =
    product.shortDescription?.trim() ||
    product.about?.trim() ||
    `${product.name} by ${product.developerOrAuthor || SITE_SEO_CONFIG.brandName}. ${pricePhrase} on ${brandSuffix}.`;
  return truncateText(raw, 160);
}

function buildVideoObjectSchema(
  product: Product,
  canonicalUrl: string,
  imageUrl: string
): Record<string, unknown> | null {
  const trailer = product.trailerUrl?.trim();
  if (!trailer || (!trailer.startsWith('https://') && !trailer.startsWith('http://'))) {
    return null;
  }
  const isYouTube = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/.exec(
    trailer
  );
  const embedUrl = isYouTube ? `https://www.youtube.com/embed/${isYouTube[1]}` : undefined;
  return {
    '@type': 'VideoObject',
    name: `${product.name} Trailer`,
    description: truncateText(
      product.shortDescription || product.about || `Official trailer for ${product.name}.`,
      200
    ),
    thumbnailUrl: [imageUrl],
    uploadDate: product.updatedAt || product.createdAt,
    contentUrl: trailer,
    ...(embedUrl ? { embedUrl } : {}),
    ...(canonicalUrl ? { url: canonicalUrl } : {}),
  };
}

function buildProductSchemaGraph(
  product: Product,
  canonicalUrl: string,
  imageUrl: string,
  breadcrumbs: BreadcrumbItem[],
  origin: string,
  reviewSummary?: SeoReviewSummary | null
): Record<string, unknown> {
  const supportedPlatforms = normalizeSupportedPlatforms(product.platforms);
  const isAndroidOnly =
    supportedPlatforms.length === 1 && supportedPlatforms[0].toLowerCase() === 'android';

  let schemaType: string | string[];
  if (product.category === 'games') {
    schemaType = isAndroidOnly
      ? ['VideoGame', 'MobileApplication']
      : ['VideoGame', 'SoftwareApplication'];
  } else if (product.category === 'books') {
    schemaType = ['Book', 'Product'];
  } else if (product.category === 'assets') {
    schemaType = 'Product';
  } else {
    schemaType = isAndroidOnly ? 'MobileApplication' : 'SoftwareApplication';
  }

  const safePriceCents = Number.isFinite(product.priceCents) ? Math.max(0, product.priceCents) : 0;
  const priceDollars = safePriceCents === 0 ? '0' : (safePriceCents / 100).toFixed(2);
  const availability =
    product.downloadAvailable !== false
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock';

  const offer: Record<string, unknown> = {
    '@type': 'Offer',
    price: priceDollars,
    priceCurrency: SITE_SEO_CONFIG.priceCurrency,
    availability,
    ...(canonicalUrl ? { url: canonicalUrl } : {}),
  };

  const mainEntity: Record<string, unknown> = {
    '@type': schemaType,
    name: product.name,
    description: product.shortDescription || product.about,
    image: product.screenshots?.length
      ? Array.from(new Set([imageUrl, ...product.screenshots.slice(0, 5)]))
      : imageUrl,
    ...(canonicalUrl ? { url: canonicalUrl } : {}),
    offers: offer,
  };

  if (product.category === 'apps' || product.category === 'games') {
    mainEntity.applicationCategory =
      product.category === 'games'
        ? 'GameApplication'
        : product.subCategory || CATEGORY_DISPLAY[product.category];
    mainEntity.operatingSystem =
      supportedPlatforms.length > 0 ? supportedPlatforms.join(', ') : 'Android, Windows, macOS';
    if (product.version) mainEntity.softwareVersion = product.version;
    if (product.downloadSize && product.downloadSize !== 'Pending upload') {
      mainEntity.fileSize = product.downloadSize;
    }
    mainEntity.publisher = {
      '@type': 'Organization',
      name: product.publisherInfo || product.developerOrAuthor || SITE_SEO_CONFIG.brandName,
    };
    if (product.developerOrAuthor) {
      mainEntity.author = {
        '@type': 'Organization',
        name: product.developerOrAuthor,
        url: resolveCanonicalUrl(getCreatorPath(product), origin),
      };
    }
    if (product.category === 'games' && product.subCategory) {
      mainEntity.genre = product.subCategory;
    }
  } else if (product.category === 'books') {
    mainEntity.author = {
      '@type': 'Person',
      name: product.developerOrAuthor || SITE_SEO_CONFIG.brandName,
      url: resolveCanonicalUrl(getCreatorPath(product), origin),
    };
    mainEntity.bookFormat = 'https://schema.org/EBook';
    mainEntity.inLanguage =
      product.languages && product.languages.length > 0 ? product.languages[0] : 'en';
    if (product.isbn?.trim()) {
      mainEntity.isbn = product.isbn.trim();
    }
    if (
      typeof product.pageCount === 'number' &&
      Number.isFinite(product.pageCount) &&
      product.pageCount > 0
    ) {
      mainEntity.numberOfPages = product.pageCount;
    }
    mainEntity.brand = {
      '@type': 'Brand',
      name: product.publisherInfo || SITE_SEO_CONFIG.brandName,
    };
  } else {
    // Digital assets: Product schema
    mainEntity.category = product.subCategory || 'Digital Asset';
    mainEntity.brand = {
      '@type': 'Brand',
      name: product.developerOrAuthor || product.publisherInfo || SITE_SEO_CONFIG.brandName,
    };
    const additionalProperty: Array<Record<string, unknown>> = [];
    if (product.formats.length > 0) {
      additionalProperty.push({
        '@type': 'PropertyValue',
        name: 'File Formats',
        value: product.formats.join(', '),
      });
    }
    if (product.engineOrTool?.trim()) {
      additionalProperty.push({
        '@type': 'PropertyValue',
        name: 'Engine / Tool',
        value: product.engineOrTool.trim(),
      });
    }
    if (product.compatibility?.trim()) {
      additionalProperty.push({
        '@type': 'PropertyValue',
        name: 'Compatibility',
        value: product.compatibility.trim(),
      });
    }
    if (product.usageRights?.trim()) {
      additionalProperty.push({
        '@type': 'PropertyValue',
        name: 'Usage Rights',
        value: product.usageRights.trim(),
      });
    }
    if (additionalProperty.length > 0) {
      mainEntity.additionalProperty = additionalProperty;
    }
  }

  // Include aggregateRating / review ONLY from genuine visible DB reviews
  if (
    reviewSummary &&
    typeof reviewSummary.count === 'number' &&
    reviewSummary.count > 0 &&
    typeof reviewSummary.average === 'number' &&
    Number.isFinite(reviewSummary.average) &&
    reviewSummary.average > 0
  ) {
    mainEntity.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(reviewSummary.average.toFixed(1)),
      reviewCount: reviewSummary.count,
      bestRating: 5,
      worstRating: 1,
    };
    if (reviewSummary.items && reviewSummary.items.length > 0) {
      mainEntity.review = reviewSummary.items.slice(0, 5).map((rev) => ({
        '@type': 'Review',
        author: {
          '@type': 'Person',
          name: rev.authorName || 'Member',
        },
        datePublished: rev.datePublished,
        reviewRating: {
          '@type': 'Rating',
          ratingValue: Math.min(5, Math.max(1, Math.round(rev.rating))),
          bestRating: 5,
          worstRating: 1,
        },
        ...(rev.title ? { name: rev.title } : {}),
        reviewBody: rev.body,
      }));
    }
  }

  const graph: Array<Record<string, unknown>> = [mainEntity];
  const breadcrumbSchema = buildBreadcrumbListSchema(breadcrumbs, origin);
  if (breadcrumbSchema) graph.push(breadcrumbSchema);

  const videoSchema = buildVideoObjectSchema(product, canonicalUrl, imageUrl);
  if (videoSchema) graph.push(videoSchema);

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function buildSiteWideGraph(
  origin: string,
  siteName: string,
  description: string,
  logoUrl: string,
  supportEmail: string,
  breadcrumbs: BreadcrumbItem[]
): Record<string, unknown> {
  const homeUrl = `${origin}/`;
  const sameAs = getSocialProfiles();
  const org: Record<string, unknown> = {
    '@type': 'Organization',
    name: SITE_SEO_CONFIG.brandName,
    url: homeUrl,
    logo: logoUrl,
    ...(supportEmail ? { email: supportEmail } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };

  const website: Record<string, unknown> = {
    '@type': 'WebSite',
    name: siteName,
    alternateName: SITE_SEO_CONFIG.alternateWebsiteName,
    url: homeUrl,
    description,
    publisher: {
      '@type': 'Organization',
      name: SITE_SEO_CONFIG.brandName,
    },
  };

  const graph: Array<Record<string, unknown>> = [org, website];
  const breadcrumbSchema = buildBreadcrumbListSchema(breadcrumbs, origin);
  if (breadcrumbSchema) graph.push(breadcrumbSchema);

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function buildCollectionSchemaGraph(
  pageTitle: string,
  description: string,
  canonicalUrl: string,
  breadcrumbs: BreadcrumbItem[],
  origin: string
): Record<string, unknown> {
  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'CollectionPage',
      name: pageTitle,
      description,
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
      isPartOf: {
        '@type': 'WebSite',
        name: SITE_SEO_CONFIG.websiteName,
        alternateName: SITE_SEO_CONFIG.alternateWebsiteName,
        url: `${origin}/`,
      },
    },
  ];
  const breadcrumbSchema = buildBreadcrumbListSchema(breadcrumbs, origin);
  if (breadcrumbSchema) graph.push(breadcrumbSchema);
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function buildStaticPageSchema(
  pageType: 'WebPage' | 'AboutPage' | 'ContactPage',
  pageTitle: string,
  description: string,
  canonicalUrl: string,
  breadcrumbs: BreadcrumbItem[],
  origin: string,
  supportEmail?: string
): Record<string, unknown> {
  const pageNode: Record<string, unknown> = {
    '@type': pageType,
    name: pageTitle,
    description,
    ...(canonicalUrl ? { url: canonicalUrl } : {}),
  };
  if (pageType === 'ContactPage' || pageType === 'AboutPage') {
    pageNode.mainEntity = {
      '@type': 'Organization',
      name: SITE_SEO_CONFIG.brandName,
      url: `${origin}/`,
      ...(supportEmail ? { email: supportEmail } : {}),
    };
  }
  const graph: Array<Record<string, unknown>> = [pageNode];
  const breadcrumbSchema = buildBreadcrumbListSchema(breadcrumbs, origin);
  if (breadcrumbSchema) graph.push(breadcrumbSchema);
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

function makeResult(params: {
  pathname: string;
  title: string;
  description: string;
  robots: ResolvedRouteSeo['robots'];
  canonicalUrl?: string;
  isAdmin?: boolean;
  noSocialTags?: boolean;
  ogType?: ResolvedRouteSeo['ogType'];
  ogImage?: string;
  ogImageWidth?: number | null;
  ogImageHeight?: number | null;
  ogImageType?: string;
  ogImageAlt?: string;
  ogSiteName?: string;
  breadcrumbs?: BreadcrumbItem[];
  schemaOrg?: Record<string, unknown> | null;
  forceNoindex?: boolean;
}): ResolvedRouteSeo {
  const siteName = params.ogSiteName || SITE_SEO_CONFIG.websiteName;
  const effectiveRobots = params.forceNoindex ? 'noindex, nofollow' : params.robots;
  const noSocial = Boolean(params.noSocialTags);
  const ogImage = params.ogImage ?? '';
  const ogImageAlt = params.ogImageAlt || `${siteName} by ${SITE_SEO_CONFIG.brandName}`;

  return {
    pathname: params.pathname,
    title: params.title,
    description: params.description,
    robots: effectiveRobots,
    canonicalUrl: params.forceNoindex && params.isAdmin ? '' : params.canonicalUrl ?? '',
    isAdmin: Boolean(params.isAdmin),
    noSocialTags: noSocial,
    ogType: params.ogType ?? 'website',
    ogTitle: noSocial ? '' : params.title,
    ogDescription: noSocial ? '' : params.description,
    ogImage: noSocial ? '' : ogImage,
    ogImageWidth: noSocial ? null : params.ogImageWidth ?? null,
    ogImageHeight: noSocial ? null : params.ogImageHeight ?? null,
    ogImageType: noSocial ? '' : params.ogImageType ?? '',
    ogImageAlt: noSocial ? '' : ogImageAlt,
    ogLocale: 'en_US',
    ogSiteName: noSocial ? '' : siteName,
    twitterCard: 'summary_large_image',
    twitterTitle: noSocial ? '' : params.title,
    twitterDescription: noSocial ? '' : params.description,
    twitterImage: noSocial ? '' : ogImage,
    twitterImageAlt: noSocial ? '' : ogImageAlt,
    breadcrumbs: params.breadcrumbs ?? [],
    schemaOrg: params.forceNoindex ? null : params.schemaOrg ?? null,
  };
}

export function resolveRouteSeo(
  pathname: string,
  options: ResolveRouteSeoOptions = {}
): ResolvedRouteSeo {
  const normalized = normalizePathname(pathname);
  const origin = resolveSiteOrigin(options.origin);
  const siteName = options.storeConfig?.storeName?.trim() || SITE_SEO_CONFIG.websiteName;
  const brandSuffix = `${siteName} by ${SITE_SEO_CONFIG.brandName}`;
  const supportEmail = options.storeConfig?.supportEmail?.trim() || '';
  const defaultOgImage = `${origin}${SITE_SEO_CONFIG.defaultOgImagePath}`;
  const logoUrl = resolveLogoUrl(origin, options.storeConfig?.logoUrl);
  const forceNoindex =
    Boolean(options.forceNoindex) ||
    isPreviewHost(options.origin) ||
    (typeof window !== 'undefined' ? isPreviewHost(window.location.host) : false);

  // 1. Admin area (/security and /security/*) — ZERO SEO, ZERO social tags, ZERO canonical, ZERO JSON-LD
  if (isAdminPath(normalized)) {
    return makeResult({
      pathname: normalized,
      title: 'Workspace',
      description: '',
      robots: 'noindex, nofollow',
      canonicalUrl: '',
      isAdmin: true,
      noSocialTags: true,
      schemaOrg: null,
      forceNoindex: true,
    });
  }

  // 2. Old /admin route — real 404, no SEO, do not advertise admin route
  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    return makeResult({
      pathname: normalized,
      title: `Page Not Found | ${siteName}`,
      description: `The requested page could not be found on ${brandSuffix}.`,
      robots: 'noindex, nofollow',
      canonicalUrl: '',
      noSocialTags: true,
      schemaOrg: null,
      forceNoindex: true,
    });
  }

  // 3. Auth routes — noindex, nofollow
  if (normalized === '/auth' || normalized.startsWith('/auth/')) {
    const authTitles: Record<string, string> = {
      '/auth': `Sign In | ${siteName}`,
      '/auth/verify': `Verify Email | ${siteName}`,
      '/auth/getting-started': `Getting Started | ${siteName}`,
      '/auth/security': `Security Verification | ${siteName}`,
    };
    return makeResult({
      pathname: normalized,
      title: authTitles[normalized] ?? `Account Access | ${siteName}`,
      description: `Sign in to your ${brandSuffix} account.`,
      robots: 'noindex, nofollow',
      canonicalUrl: '',
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogSiteName: siteName,
      forceNoindex,
    });
  }

  // 4. Private account & library routes — noindex, nofollow
  if (
    normalized === '/account' ||
    normalized === '/settings' ||
    normalized === '/downloads' ||
    normalized === '/purchases' ||
    normalized === '/wishlist'
  ) {
    const titles: Record<string, string> = {
      '/account': `Account | ${siteName}`,
      '/settings': `Settings | ${siteName}`,
      '/downloads': `Downloads | ${siteName}`,
      '/purchases': `Purchases | ${siteName}`,
      '/wishlist': `Wishlist | ${siteName}`,
    };
    return makeResult({
      pathname: normalized,
      title: titles[normalized],
      description: `Manage your private account and library on ${brandSuffix}.`,
      robots: 'noindex, nofollow',
      canonicalUrl: '',
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogSiteName: siteName,
      forceNoindex,
    });
  }

  // 5. Internal search results — noindex, follow (prevents duplicate/thin search index bloat)
  if (normalized === '/search/results') {
    const q = options.searchQuery?.trim();
    return makeResult({
      pathname: normalized,
      title: q ? `Search: ${q} | ${siteName}` : `Search Results | ${siteName}`,
      description: q
        ? `Search results for "${q}" on ${brandSuffix}.`
        : `Browse search results on ${brandSuffix}.`,
      robots: 'noindex, follow',
      canonicalUrl: '',
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogSiteName: siteName,
      forceNoindex,
    });
  }

  // 6. Product details route (/{type}/id=[PID] or legacy /{type}/{slug})
  const parsedProduct = parseProductRoute(normalized);
  if (parsedProduct) {
    const product = options.product;
    if (!product || product.status !== 'published') {
      return makeResult({
        pathname: normalized,
        title: `Listing Not Found | ${siteName}`,
        description: `This listing is unavailable or removed on ${brandSuffix}.`,
        robots: 'noindex, nofollow',
        canonicalUrl: '',
        ogImage: defaultOgImage,
        ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
        ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
        ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
        ogSiteName: siteName,
        forceNoindex,
      });
    }

    const canonicalPath = getProductPath(product);
    const canonicalUrl = resolveCanonicalUrl(canonicalPath, origin);
    const title = buildProductTitle(product, siteName);
    const description = buildProductDescription(product, brandSuffix);
    const hasCustomArtwork = Boolean(product.artworkUrl?.trim());
    const imageUrl = hasCustomArtwork
      ? resolveSocialImageUrl(product.artworkUrl, origin)
      : defaultOgImage;

    const categoryPath = `/${product.category}`;
    const subSlug = product.subCategory?.trim()
      ? product.subCategory
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
      : '';
    const breadcrumbs: BreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: CATEGORY_DISPLAY[product.category], path: categoryPath },
      ...(subSlug
        ? [
            {
              name: product.subCategory,
              path: `${categoryPath}/category/${subSlug}`,
            },
          ]
        : []),
      { name: product.name, path: canonicalPath },
    ];

    return makeResult({
      pathname: canonicalPath,
      title,
      description,
      robots: 'index, follow',
      canonicalUrl,
      ogType: 'product',
      ogImage: imageUrl,
      ogImageWidth: hasCustomArtwork ? null : SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: hasCustomArtwork ? null : SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: hasCustomArtwork ? '' : SITE_SEO_CONFIG.defaultOgImageType,
      ogImageAlt: `${product.name} ${CATEGORY_SINGULAR[product.category]} on ${siteName}`,
      ogSiteName: siteName,
      breadcrumbs,
      schemaOrg: buildProductSchemaGraph(
        product,
        canonicalUrl,
        imageUrl,
        breadcrumbs,
        origin,
        options.reviewSummary
      ),
      forceNoindex,
    });
  }

  // 7. Category filter page (/{type}/category/{slug})
  const parsedFilter = parseCategoryFilterRoute(normalized);
  if (parsedFilter) {
    const catLabel =
      options.categoryLabel?.trim() ||
      resolveFilterNameFromSlug(parsedFilter.filterSlug, options.categoryOptions ?? []);
    const typeLabel = CATEGORY_DISPLAY[parsedFilter.category];
    const canonicalPath = `/${parsedFilter.category}/category/${parsedFilter.filterSlug}`;
    const canonicalUrl = resolveCanonicalUrl(canonicalPath, origin, options.pageNumber);
    const title = `${catLabel} ${typeLabel} - Free & Paid | ${siteName}`;
    const description = truncateText(
      `Browse and download free and paid ${catLabel.toLowerCase()} ${typeLabel.toLowerCase()} on ${brandSuffix} for Android, Windows, and macOS.`,
      160
    );
    const breadcrumbs: BreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: typeLabel, path: `/${parsedFilter.category}` },
      { name: catLabel, path: canonicalPath },
    ];
    return makeResult({
      pathname: canonicalPath,
      title,
      description,
      robots: 'index, follow',
      canonicalUrl,
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogImageAlt: `${catLabel} ${typeLabel} on ${siteName}`,
      ogSiteName: siteName,
      breadcrumbs,
      schemaOrg: buildCollectionSchemaGraph(title, description, canonicalUrl, breadcrumbs, origin),
      forceNoindex,
    });
  }

  // 8. Developer / Author profile pages (/developers/{slug}, /authors/{slug})
  const parsedCreator = parseCreatorRoute(normalized);
  if (parsedCreator) {
    const displayName =
      options.creatorName?.trim() ||
      parsedCreator.slug
        .split('-')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    const roleLabel = parsedCreator.kind === 'author' ? 'Author' : 'Developer';
    const canonicalPath = `/${parsedCreator.kind === 'author' ? 'authors' : 'developers'}/${parsedCreator.slug}`;
    const canonicalUrl = resolveCanonicalUrl(canonicalPath, origin, options.pageNumber);
    const title = `${displayName} - ${roleLabel} | ${siteName}`;
    const description = truncateText(
      `Explore free and paid releases by ${displayName} available to download on ${brandSuffix}.`,
      160
    );
    const breadcrumbs: BreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      {
        name: parsedCreator.kind === 'author' ? 'eBooks' : 'Apps',
        path: parsedCreator.kind === 'author' ? '/books' : '/apps',
      },
      { name: displayName, path: canonicalPath },
    ];
    return makeResult({
      pathname: canonicalPath,
      title,
      description,
      robots: 'index, follow',
      canonicalUrl,
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogImageAlt: `${displayName} on ${siteName}`,
      ogSiteName: siteName,
      breadcrumbs,
      schemaOrg: buildCollectionSchemaGraph(title, description, canonicalUrl, breadcrumbs, origin),
      forceNoindex,
    });
  }

  // 9. Public indexable home, browse & trust pages
  const canonicalUrl = resolveCanonicalUrl(normalized, origin, options.pageNumber);

  if (normalized === '/') {
    const title = SITE_SEO_CONFIG.defaultTitle;
    const description = SITE_SEO_CONFIG.defaultDescription;
    return makeResult({
      pathname: '/',
      title,
      description,
      robots: 'index, follow',
      canonicalUrl,
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogImageAlt: 'Cloud Store by HEAVEN — Digital Download Store',
      ogSiteName: siteName,
      breadcrumbs: [],
      schemaOrg: buildSiteWideGraph(origin, siteName, description, logoUrl, supportEmail, []),
      forceNoindex,
    });
  }

  if (normalized === '/apps') {
    const title = `Apps - Free & Paid Downloads | ${siteName}`;
    const description =
      'Download curated free and paid apps for Android, Windows, and macOS from Cloud Store by HEAVEN, a direct digital download store.';
    const breadcrumbs: BreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: 'Apps', path: '/apps' },
    ];
    return makeResult({
      pathname: normalized,
      title,
      description,
      robots: 'index, follow',
      canonicalUrl,
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogSiteName: siteName,
      breadcrumbs,
      schemaOrg: buildCollectionSchemaGraph(title, description, canonicalUrl, breadcrumbs, origin),
      forceNoindex,
    });
  }

  if (normalized === '/games') {
    const title = `Games - Free & Paid Downloads | ${siteName}`;
    const description =
      'Download curated free and paid games for Android, Windows, and macOS on Cloud Store by HEAVEN.';
    const breadcrumbs: BreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: 'Games', path: '/games' },
    ];
    return makeResult({
      pathname: normalized,
      title,
      description,
      robots: 'index, follow',
      canonicalUrl,
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogSiteName: siteName,
      breadcrumbs,
      schemaOrg: buildCollectionSchemaGraph(title, description, canonicalUrl, breadcrumbs, origin),
      forceNoindex,
    });
  }

  if (normalized === '/books') {
    const title = `eBooks - Free & Paid Digital Books | ${siteName}`;
    const description =
      'Discover and download free and paid eBooks, technical guides, and monographs on Cloud Store by HEAVEN.';
    const breadcrumbs: BreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: 'eBooks', path: '/books' },
    ];
    return makeResult({
      pathname: normalized,
      title,
      description,
      robots: 'index, follow',
      canonicalUrl,
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogSiteName: siteName,
      breadcrumbs,
      schemaOrg: buildCollectionSchemaGraph(title, description, canonicalUrl, breadcrumbs, origin),
      forceNoindex,
    });
  }

  if (normalized === '/assets') {
    const title = `Digital Assets - Game & Design Downloads | ${siteName}`;
    const description =
      'Download free and paid digital assets, 3D models, UI kits, and game assets on Cloud Store by HEAVEN.';
    const breadcrumbs: BreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: 'Digital Assets', path: '/assets' },
    ];
    return makeResult({
      pathname: normalized,
      title,
      description,
      robots: 'index, follow',
      canonicalUrl,
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogSiteName: siteName,
      breadcrumbs,
      schemaOrg: buildCollectionSchemaGraph(title, description, canonicalUrl, breadcrumbs, origin),
      forceNoindex,
    });
  }

  if (normalized === '/search') {
    const title = `Search Catalog | ${siteName}`;
    const description =
      'Search apps, games, eBooks, and digital assets available to download on Cloud Store by HEAVEN.';
    return makeResult({
      pathname: normalized,
      title,
      description,
      robots: 'noindex, follow',
      canonicalUrl: '',
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogSiteName: siteName,
      forceNoindex,
    });
  }

  const staticPages: Record<
    string,
    { title: string; description: string; crumb: string; schemaType: 'WebPage' | 'AboutPage' | 'ContactPage' }
  > = {
    '/about': {
      title: `About HEAVEN | ${siteName}`,
      description:
        'Learn about HEAVEN and Cloud Store — a direct digital download store for apps, games, eBooks, and digital assets, not a cloud storage service.',
      crumb: 'About',
      schemaType: 'AboutPage',
    },
    '/contact': {
      title: `Contact | ${siteName}`,
      description:
        'Contact Cloud Store by HEAVEN for download assistance, creator inquiries, legal notices, and general questions.',
      crumb: 'Contact',
      schemaType: 'ContactPage',
    },
    '/support': {
      title: `Support | ${siteName}`,
      description:
        'Get help with accounts, downloads, purchases, and installations on Cloud Store by HEAVEN.',
      crumb: 'Support',
      schemaType: 'ContactPage',
    },
    '/faq': {
      title: `FAQ | ${siteName}`,
      description:
        'Answers to common questions about downloading apps, games, eBooks, and digital assets from Cloud Store by HEAVEN.',
      crumb: 'FAQ',
      schemaType: 'WebPage',
    },
    '/privacy-policy': {
      title: `Privacy Policy | ${siteName}`,
      description:
        'How Cloud Store by HEAVEN collects, processes, stores, and protects user account and download data.',
      crumb: 'Privacy Policy',
      schemaType: 'WebPage',
    },
    '/terms-service': {
      title: `Terms of Service | ${siteName}`,
      description:
        'Terms governing accounts, downloads, purchases, and permitted use of Cloud Store by HEAVEN.',
      crumb: 'Terms of Service',
      schemaType: 'WebPage',
    },
    '/refunds': {
      title: `Refund Policy | ${siteName}`,
      description:
        'Refund eligibility, request process, and resolution guidelines for paid downloads on Cloud Store by HEAVEN.',
      crumb: 'Refunds',
      schemaType: 'WebPage',
    },
    '/licensing': {
      title: `Licensing | ${siteName}`,
      description:
        'Digital licensing terms covering apps, games, eBooks, and creative assets downloaded from Cloud Store by HEAVEN.',
      crumb: 'Licensing',
      schemaType: 'WebPage',
    },
    '/copyright-takedown': {
      title: `Copyright Takedown | ${siteName}`,
      description:
        'How to submit a copyright infringement or DMCA takedown notice to Cloud Store by HEAVEN.',
      crumb: 'Copyright Takedown',
      schemaType: 'WebPage',
    },
  };

  const pageMeta = staticPages[normalized];
  if (pageMeta) {
    const breadcrumbs: BreadcrumbItem[] = [
      { name: 'Home', path: '/' },
      { name: pageMeta.crumb, path: normalized },
    ];
    return makeResult({
      pathname: normalized,
      title: pageMeta.title,
      description: pageMeta.description,
      robots: 'index, follow',
      canonicalUrl,
      ogImage: defaultOgImage,
      ogImageWidth: SITE_SEO_CONFIG.defaultOgImageWidth,
      ogImageHeight: SITE_SEO_CONFIG.defaultOgImageHeight,
      ogImageType: SITE_SEO_CONFIG.defaultOgImageType,
      ogSiteName: siteName,
      breadcrumbs,
      schemaOrg: buildStaticPageSchema(
        pageMeta.schemaType,
        pageMeta.title,
        pageMeta.description,
        canonicalUrl,
        breadcrumbs,
        origin,
        supportEmail
      ),
      forceNoindex,
    });
  }

  // Fallback 404
  return makeResult({
    pathname: normalized,
    title: `Page Not Found | ${siteName}`,
    description: `The requested page could not be found on ${brandSuffix}.`,
    robots: 'noindex, nofollow',
    canonicalUrl: '',
    noSocialTags: true,
    schemaOrg: null,
    forceNoindex: true,
  });
}
