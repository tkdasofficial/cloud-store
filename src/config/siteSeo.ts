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
  supportEmail: 'support@heaven.cloud',
} as const;

export const INDEXABLE_PUBLIC_PATHS = [
  '/',
  '/apps',
  '/games',
  '/books',
  '/assets',
  '/search',
  '/privacy-policy',
  '/terms-of-service',
  '/contact',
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

function buildMarketplaceHomeSchema(origin: string): Record<string, unknown> {
  const homeUrl = origin ? `${origin}/` : undefined;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: SITE_SEO_CONFIG.websiteName,
        alternateName: SITE_SEO_CONFIG.brandName,
        ...(homeUrl ? { url: homeUrl } : {}),
        logo: SITE_SEO_CONFIG.officialLogoUrl,
        email: SITE_SEO_CONFIG.supportEmail,
      },
      {
        '@type': 'WebSite',
        name: SITE_SEO_CONFIG.websiteName,
        description: SITE_SEO_CONFIG.defaultDescription,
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
    ogSiteName: SITE_SEO_CONFIG.websiteName,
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
  const logoUrl = SITE_SEO_CONFIG.officialLogoUrl;

  // 1. Admin routes — strictly non-indexable, never emit canonical or Schema.org
  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    return buildStaticResult({
      pathname: normalized,
      title: 'Admin Console | HEAVEN Cloud Store',
      description: 'Restricted HEAVEN Cloud Store administration workspace.',
      robots: 'noindex, nofollow',
      ogImage: logoUrl,
    });
  }

  // 2. Authentication routes — strictly non-indexable
  if (normalized === '/auth' || normalized.startsWith('/auth/')) {
    const authTitles: Record<string, string> = {
      '/auth': 'Sign In or Create Account | HEAVEN Cloud Store',
      '/auth/login': 'Sign In | HEAVEN Cloud Store',
      '/auth/signup': 'Create Account | HEAVEN Cloud Store',
      '/auth/verify': 'Verify Account | HEAVEN Cloud Store',
      '/auth/forgot-password': 'Forgot Password | HEAVEN Cloud Store',
      '/auth/reset-password': 'Reset Password | HEAVEN Cloud Store',
      '/auth/security': 'Security Verification | HEAVEN Cloud Store',
    };
    return buildStaticResult({
      pathname: normalized,
      title: authTitles[normalized] ?? 'Authentication | HEAVEN Cloud Store',
      description: 'Secure account authentication for HEAVEN Cloud Store.',
      robots: 'noindex, nofollow',
      ogImage: logoUrl,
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
    return buildStaticResult({
      pathname: normalized,
      title: SITE_SEO_CONFIG.defaultTitle,
      description: SITE_SEO_CONFIG.defaultDescription,
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      schemaOrg: buildMarketplaceHomeSchema(origin),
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
    const title = 'Privacy Policy | HEAVEN Cloud Store';
    const description =
      'Learn how HEAVEN Cloud Store collects, processes, stores, and protects account, download, and marketplace data.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store Privacy Policy, data protection, account privacy',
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

  if (normalized === '/terms-of-service') {
    const title = 'Terms of Service | HEAVEN Cloud Store';
    const description =
      'Review the Terms of Service governing digital downloads, product licensing, and account responsibilities on HEAVEN Cloud Store.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store Terms of Service, digital product license, marketplace terms',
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

  if (normalized === '/contact') {
    const title = 'Contact & Legal Support | HEAVEN Cloud Store';
    const description =
      'Reach HEAVEN Cloud Store support for account assistance, privacy requests, copyright notices, and security reports.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'HEAVEN Cloud Store contact, support, privacy requests, copyright, security',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      schemaOrg: {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        name: title,
        description,
        ...(canonicalUrl ? { url: canonicalUrl } : {}),
        mainEntity: {
          '@type': 'Organization',
          name: SITE_SEO_CONFIG.websiteName,
          email: SITE_SEO_CONFIG.supportEmail,
        },
      },
    });
  }

  // Fallback 404
  return buildStaticResult({
    pathname: normalized,
    title: 'Page Not Found | HEAVEN Cloud Store',
    description: 'The requested page could not be found on HEAVEN Cloud Store.',
    robots: 'noindex, nofollow',
    ogImage: logoUrl,
  });
}
