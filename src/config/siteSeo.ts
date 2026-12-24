import type { Product, ProductCategory } from '../types/store';
import { normalizeSupportedPlatforms } from '../utils/catalog';
import { normalizePathname } from '../utils/navigation';

/**
 * Centralized SEO & Brand Configuration for HEAVEN Cloud Store.
 *
 * Set `siteBaseUrl` (e.g. 'https://yourdomain.com') once a custom production domain is connected.
 * When left empty, canonical and social URLs resolve dynamically from the active runtime origin
 * without hardcoding or inventing a production domain.
 */
export const SITE_SEO_CONFIG = {
  websiteName: 'HEAVEN Cloud Store',
  brandName: 'HEAVEN',
  websiteType: 'Digital Product Marketplace',
  defaultTitle: 'HEAVEN Cloud Store — Apps, Games, Books & Digital Assets',
  defaultDescription:
    'Discover and download apps, games, books, and digital assets from HEAVEN Cloud Store.',
  defaultKeywords:
    'HEAVEN Cloud Store, digital product marketplace, apps, games, books, digital assets, software downloads',
  siteBaseUrl: '',
  officialLogoUrl:
    'https://dmefngokavfhliyzxqjm.supabase.co/functions/v1/drive-media?brand=heaven-logo',
  faviconPath: '/assets/aistudio/b7246a73-a7b5-4c12-b2df-4c295f19e3d2_faa8d4eb.png',
  themeColorLight: '#FFFFFF',
  themeColorDark: '#090909',
  supportEmail: '',
} as const;

export const INDEXABLE_PUBLIC_PATHS = [
  '/',
  '/apps',
  '/games',
  '/books',
  '/assets',
  '/search',
  '/privacy-policy',
  '/terms-service',
  '/support',
  '/faq',
] as const;

export interface ResolvedRouteSeo {
  pathname: string;
  title: string;
  description: string;
  keywords: string;
  robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
  canonicalUrl: string;
  ogType: 'website' | 'product' | 'article';
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogSiteName: string;
  twitterCard: 'summary_large_image' | 'summary';
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  schemaOrg: Record<string, unknown> | null;
}

export interface ResolveRouteSeoOptions {
  product?: Product | null;
  searchQuery?: string;
  origin?: string;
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
  books: 'Books',
  assets: 'Digital Assets',
};

export function resolveSiteOrigin(runtimeOrigin?: string): string {
  const configured = SITE_SEO_CONFIG.siteBaseUrl.trim().replace(/\/+$/, '');
  if (configured) return configured;

  const explicit = (runtimeOrigin ?? '').trim().replace(/\/+$/, '');
  if (explicit) return explicit;

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return '';
}

export function resolveCanonicalUrl(pathname: string, runtimeOrigin?: string): string {
  const normalized = normalizePathname(pathname);
  const origin = resolveSiteOrigin(runtimeOrigin);
  if (!origin) return '';
  return normalized === '/' ? `${origin}/` : `${origin}${normalized}`;
}

export function resolveSocialImageUrl(
  candidateUrl?: string | null,
  runtimeOrigin?: string
): string {
  const clean = (candidateUrl ?? '').trim();
  if (clean && (clean.startsWith('https://') || clean.startsWith('http://'))) {
    return clean;
  }
  if (clean && clean.startsWith('/')) {
    const origin = resolveSiteOrigin(runtimeOrigin);
    return origin ? `${origin}${clean}` : SITE_SEO_CONFIG.officialLogoUrl;
  }
  return SITE_SEO_CONFIG.officialLogoUrl;
}

function buildProductSchema(
  product: Product,
  canonicalUrl: string,
  imageUrl: string
): Record<string, unknown> {
  const schemaType =
    product.category === 'games'
      ? 'VideoGame'
      : product.category === 'books'
      ? 'Book'
      : product.category === 'assets'
      ? 'CreativeWork'
      : 'SoftwareApplication';

  const safePriceCents = Number.isFinite(product.priceCents) ? Math.max(0, product.priceCents) : 0;
  const priceDollars = (safePriceCents / 100).toFixed(2);
  const availability =
    product.downloadAvailable !== false
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock';

  const baseSchema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': schemaType,
    name: product.name,
    description: product.shortDescription || product.about,
    image: imageUrl,
    ...(canonicalUrl ? { url: canonicalUrl } : {}),
    publisher: {
      '@type': 'Organization',
      name: product.publisherInfo || product.developerOrAuthor || SITE_SEO_CONFIG.brandName,
    },
    offers: {
      '@type': 'Offer',
      price: priceDollars,
      priceCurrency: 'USD',
      availability,
    },
  };

  if (schemaType === 'SoftwareApplication' || schemaType === 'VideoGame') {
    const supportedPlatforms = normalizeSupportedPlatforms(product.platforms);
    baseSchema.applicationCategory = product.subCategory || CATEGORY_DISPLAY[product.category];
    baseSchema.operatingSystem =
      supportedPlatforms.length > 0 ? supportedPlatforms.join(', ') : 'Android, Windows, macOS';
    baseSchema.softwareVersion = product.version;
  } else if (schemaType === 'Book') {
    baseSchema.author = {
      '@type': 'Person',
      name: product.developerOrAuthor,
    };
    baseSchema.bookFormat = 'https://schema.org/EBook';
    if (
      typeof product.pageCount === 'number' &&
      Number.isFinite(product.pageCount) &&
      product.pageCount > 0
    ) {
      baseSchema.numberOfPages = product.pageCount;
    }
  } else {
    baseSchema.creator = {
      '@type': 'Organization',
      name: product.developerOrAuthor,
    };
    if (product.formats.length > 0) {
      baseSchema.encodingFormat = product.formats.join(', ');
    }
  }

  return baseSchema;
}

function buildMarketplaceHomeSchema(
  origin: string,
  siteName: string,
  description: string,
  logoUrl: string,
  supportEmail: string
): Record<string, unknown> {
  const homeUrl = origin ? `${origin}/` : undefined;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: siteName,
        alternateName: SITE_SEO_CONFIG.brandName,
        ...(homeUrl ? { url: homeUrl } : {}),
        logo: logoUrl,
        ...(supportEmail ? { email: supportEmail } : {}),
      },
      {
        '@type': 'WebSite',
        name: siteName,
        description,
        ...(homeUrl ? { url: homeUrl } : {}),
      },
    ],
  };
}

function buildStaticResult(params: {
  pathname: string;
  title: string;
  description: string;
  keywords?: string;
  robots: ResolvedRouteSeo['robots'];
  ogType?: ResolvedRouteSeo['ogType'];
  ogImage?: string;
  ogSiteName?: string;
  canonicalUrl?: string;
  schemaOrg?: Record<string, unknown> | null;
}): ResolvedRouteSeo {
  const ogImage = params.ogImage || SITE_SEO_CONFIG.officialLogoUrl;
  return {
    pathname: params.pathname,
    title: params.title,
    description: params.description,
    keywords: params.keywords || SITE_SEO_CONFIG.defaultKeywords,
    robots: params.robots,
    canonicalUrl: params.canonicalUrl ?? '',
    ogType: params.ogType ?? 'website',
    ogTitle: params.title,
    ogDescription: params.description,
    ogImage,
    ogSiteName: params.ogSiteName || SITE_SEO_CONFIG.websiteName,
    twitterCard: 'summary_large_image',
    twitterTitle: params.title,
    twitterDescription: params.description,
    twitterImage: ogImage,
    schemaOrg: params.schemaOrg ?? null,
  };
}

export function resolveRouteSeo(
  pathname: string,
  options: ResolveRouteSeoOptions = {}
): ResolvedRouteSeo {
  const normalized = normalizePathname(pathname);
  const origin = resolveSiteOrigin(options.origin);
  const siteName = options.storeConfig?.storeName?.trim() || SITE_SEO_CONFIG.websiteName;
  const tagline = options.storeConfig?.storeTagline?.trim() || '';
  const supportEmail = options.storeConfig?.supportEmail?.trim() || '';
  const logoUrl = resolveSocialImageUrl(options.storeConfig?.logoUrl, origin);

  // 1. Admin routes — strictly non-indexable, never emit canonical or Schema.org
  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    return buildStaticResult({
      pathname: normalized,
      title: `Admin Console | ${siteName}`,
      description: `Restricted ${siteName} administration workspace.`,
      robots: 'noindex, nofollow',
      ogImage: logoUrl,
      ogSiteName: siteName,
    });
  }

  // 2. Authentication routes — strictly non-indexable
  if (normalized === '/auth' || normalized.startsWith('/auth/')) {
    const authTitles: Record<string, string> = {
      '/auth': `Sign In or Continue | ${siteName}`,
      '/auth/verify': `Verify Email Code | ${siteName}`,
      '/auth/getting-started': `Getting Started | ${siteName}`,
      '/auth/security': `Security Verification | ${siteName}`,
    };
    return buildStaticResult({
      pathname: normalized,
      title: authTitles[normalized] ?? `Authentication | ${siteName}`,
      description: `Secure email verification and account access for ${siteName}.`,
      robots: 'noindex, nofollow',
      ogImage: logoUrl,
      ogSiteName: siteName,
    });
  }

  // 3. Private user account & library routes — strictly non-indexable
  if (
    normalized === '/account' ||
    normalized === '/settings' ||
    normalized === '/downloads' ||
    normalized === '/purchases' ||
    normalized === '/wishlist'
  ) {
    const privateTitles: Record<string, string> = {
      '/account': 'Account | HEAVEN Cloud Store',
      '/settings': 'Settings | HEAVEN Cloud Store',
      '/downloads': 'Download History | HEAVEN Cloud Store',
      '/purchases': 'Purchases | HEAVEN Cloud Store',
      '/wishlist': 'Saved Wishlist | HEAVEN Cloud Store',
    };
    return buildStaticResult({
      pathname: normalized,
      title: privateTitles[normalized],
      description: 'Private account library and preferences on HEAVEN Cloud Store.',
      robots: 'noindex, nofollow',
      ogImage: logoUrl,
    });
  }

  // 4. Product Details route (/product/:id)
  if (normalized.startsWith('/product/')) {
    const product = options.product;
    if (!product || product.status !== 'published') {
      return buildStaticResult({
        pathname: normalized,
        title: 'Product Unavailable | HEAVEN Cloud Store',
        description:
          'This product listing is unavailable or not currently published on HEAVEN Cloud Store.',
        robots: 'noindex, nofollow',
        ogImage: logoUrl,
      });
    }

    const canonicalUrl = resolveCanonicalUrl(normalized, origin);
    const categoryLabel = CATEGORY_DISPLAY[product.category];
    const title = `${product.name} — ${categoryLabel} | HEAVEN Cloud Store`;
    const rawDesc =
      product.shortDescription?.trim() ||
      product.about?.trim() ||
      `Download ${product.name} by ${product.developerOrAuthor} on HEAVEN Cloud Store.`;
    const description = rawDesc.length > 160 ? `${rawDesc.slice(0, 157)}...` : rawDesc;
    const imageUrl = resolveSocialImageUrl(product.artworkUrl, origin);
    const keywords = [
      product.name,
      categoryLabel,
      product.subCategory,
      product.developerOrAuthor,
      ...product.formats,
      ...product.keywords,
    ]
      .filter(Boolean)
      .slice(0, 10)
      .join(', ');

    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords,
      robots: 'index, follow',
      canonicalUrl,
      ogType: 'product',
      ogImage: imageUrl,
      schemaOrg: buildProductSchema(product, canonicalUrl, imageUrl),
    });
  }

  // 5. Public Indexable Marketplace & Legal Pages
  const canonicalUrl = resolveCanonicalUrl(normalized, origin);

  if (normalized === '/') {
    const homeTitle = tagline ? `${siteName} — ${tagline}` : `${siteName} — Apps, Games, Books & Digital Assets`;
    const homeDesc = tagline || SITE_SEO_CONFIG.defaultDescription;
    return buildStaticResult({
      pathname: normalized,
      title: homeTitle,
      description: homeDesc,
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      ogSiteName: siteName,
      schemaOrg: buildMarketplaceHomeSchema(origin, siteName, homeDesc, logoUrl, supportEmail),
    });
  }

  if (normalized === '/apps') {
    const title = 'Apps | HEAVEN Cloud Store';
    const description =
      'Browse and download productivity, utility, and creative software applications from HEAVEN Cloud Store.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store, apps, desktop apps, mobile apps, software downloads',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      schemaOrg: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        ...(canonicalUrl ? { url: canonicalUrl } : {}),
      },
    });
  }

  if (normalized === '/games') {
    const title = 'Games | HEAVEN Cloud Store';
    const description =
      'Explore curated indie games, simulations, and interactive digital releases on HEAVEN Cloud Store.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store, games, indie games, digital game downloads',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      schemaOrg: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        ...(canonicalUrl ? { url: canonicalUrl } : {}),
      },
    });
  }

  if (normalized === '/books') {
    const title = 'Books & Monographs | HEAVEN Cloud Store';
    const description =
      'Discover and download digital books, technical manuals, and design monographs on HEAVEN Cloud Store.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store, digital books, EPUB, PDF, monographs, guides',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      schemaOrg: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        ...(canonicalUrl ? { url: canonicalUrl } : {}),
      },
    });
  }

  if (normalized === '/assets') {
    const title = 'Digital Assets | HEAVEN Cloud Store';
    const description =
      'Download 3D models, textures, UI kits, and creative production assets from HEAVEN Cloud Store.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store, digital assets, 3D models, GLB, textures, UI kits',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      schemaOrg: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        ...(canonicalUrl ? { url: canonicalUrl } : {}),
      },
    });
  }

  if (normalized === '/search') {
    const title = 'Search Catalog | HEAVEN Cloud Store';
    const description =
      'Search apps, games, books, and digital assets by title, creator, category, or file format on HEAVEN Cloud Store.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store search, find apps, games, books, digital assets',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      schemaOrg: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: title,
        description,
        ...(canonicalUrl ? { url: canonicalUrl } : {}),
      },
    });
  }

  if (normalized === '/search/results') {
    const query = options.searchQuery?.trim();
    const title = query
      ? `Search: "${query}" | HEAVEN Cloud Store`
      : 'Search Results | HEAVEN Cloud Store';
    const description = query
      ? `Filtered search results for "${query}" across apps, games, books, and digital assets on HEAVEN Cloud Store.`
      : 'Filter and browse search results across apps, games, books, and digital assets on HEAVEN Cloud Store.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      robots: 'noindex, follow',
      ogImage: logoUrl,
    });
  }

  if (normalized === '/privacy-policy') {
    const title = `Privacy Policy | ${siteName}`;
    const description =
      'Learn how HEAVEN Cloud Store collects, processes, stores, and protects account, download, and support request data.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store Privacy Policy, data protection, account privacy',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      ogSiteName: siteName,
      schemaOrg: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: title,
        description,
        ...(canonicalUrl ? { url: canonicalUrl } : {}),
      },
    });
  }

  if (normalized === '/terms-service') {
    const title = `Terms of Service | ${siteName}`;
    const description =
      'Review the Terms of Service governing account use, digital downloads, product licensing, and platform responsibilities on HEAVEN Cloud Store.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store Terms of Service, digital product license, marketplace terms',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      ogSiteName: siteName,
      schemaOrg: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: title,
        description,
        ...(canonicalUrl ? { url: canonicalUrl } : {}),
      },
    });
  }

  if (normalized === '/support') {
    const title = `Support | ${siteName}`;
    const description =
      'Get help with accounts, email OTP verification, downloads, installations, privacy requests, and legal concerns on HEAVEN Cloud Store.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store support, help center, account help, download support',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      ogSiteName: siteName,
      schemaOrg: {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        name: title,
        description,
        ...(canonicalUrl ? { url: canonicalUrl } : {}),
        mainEntity: {
          '@type': 'Organization',
          name: siteName,
          ...(supportEmail ? { email: supportEmail } : {}),
        },
      },
    });
  }

  if (normalized === '/faq') {
    const title = `FAQ | ${siteName}`;
    const description =
      'Frequently asked questions about HEAVEN Cloud Store accounts, email OTP verification, downloads, updates, and store policies.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store FAQ, frequently asked questions, help',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      ogSiteName: siteName,
      schemaOrg: {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        name: title,
        description,
        ...(canonicalUrl ? { url: canonicalUrl } : {}),
      },
    });
  }

  // Fallback 404
  return buildStaticResult({
    pathname: normalized,
    title: `Page Not Found | ${siteName}`,
    description: `The requested page could not be found on ${siteName}.`,
    robots: 'noindex, nofollow',
    ogImage: logoUrl,
    ogSiteName: siteName,
  });
}
