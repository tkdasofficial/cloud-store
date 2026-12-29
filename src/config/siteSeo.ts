import type { Product, ProductCategory } from '../types/store';
import { normalizeSupportedPlatforms } from '../utils/catalog';
import { normalizePathname } from '../utils/navigation';
import { getProductPath, parseProductRoute } from '../utils/productUrl';

/**
 * Centralized SEO & Brand Configuration for Cloud Store by HEAVEN.
 *
 * Official production website: https://heavencloudstore.vercel.app/
 */
export const SITE_SEO_CONFIG = {
  websiteName: 'Cloud Store',
  brandName: 'HEAVEN',
  websiteType: 'Digital Product Marketplace',
  defaultTitle: 'Cloud Store by HEAVEN — Apps, Games, Books & Digital Assets',
  defaultDescription:
    'Discover and download curated apps, games, books, and digital assets on Cloud Store by HEAVEN. Fast, direct releases across platforms.',
  defaultKeywords:
    'Cloud Store, HEAVEN, digital marketplace, apps, games, books, digital assets, software downloads, Android, Windows, macOS',
  siteBaseUrl: 'https://heavencloudstore.vercel.app',
  officialLogoUrl:
    '/cloud-store-icon.png',
  faviconPath: '/cloud-store-icon.png',
  themeColorLight: '#FFFFFF',
  themeColorDark: '#000000',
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
  ogImageAlt: string;
  ogLocale: string;
  ogSiteName: string;
  twitterCard: 'summary_large_image' | 'summary';
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  twitterImageAlt: string;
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
  const origin = resolveSiteOrigin(runtimeOrigin);
  if (clean && clean.startsWith('/')) {
    return origin ? `${origin}${clean}` : clean;
  }
  return origin && SITE_SEO_CONFIG.officialLogoUrl.startsWith('/')
    ? `${origin}${SITE_SEO_CONFIG.officialLogoUrl}`
    : SITE_SEO_CONFIG.officialLogoUrl;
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
        name: SITE_SEO_CONFIG.brandName,
        ...(homeUrl ? { url: homeUrl } : {}),
        logo: logoUrl,
        ...(supportEmail ? { email: supportEmail } : {}),
      },
      {
        '@type': 'WebSite',
        name: siteName,
        description,
        ...(homeUrl ? { url: homeUrl } : {}),
        publisher: {
          '@type': 'Organization',
          name: SITE_SEO_CONFIG.brandName,
        },
        ...(origin
          ? {
              potentialAction: {
                '@type': 'SearchAction',
                target: `${origin}/search/results?q={search_term_string}`,
                'query-input': 'required name=search_term_string',
              },
            }
          : {}),
      },
      {
        '@type': 'WebApplication',
        name: siteName,
        ...(homeUrl ? { url: homeUrl } : {}),
        applicationCategory: 'ShoppingApplication',
        operatingSystem: 'All',
        description,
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
  ogImageAlt?: string;
  ogSiteName?: string;
  canonicalUrl?: string;
  schemaOrg?: Record<string, unknown> | null;
}): ResolvedRouteSeo {
  const siteName = params.ogSiteName || SITE_SEO_CONFIG.websiteName;
  const fallbackLogo = resolveSocialImageUrl(SITE_SEO_CONFIG.officialLogoUrl);
  const ogImage = params.ogImage || fallbackLogo;
  const ogImageAlt = params.ogImageAlt || `${siteName} by ${SITE_SEO_CONFIG.brandName}`;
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
    ogImageAlt,
    ogLocale: 'en_US',
    ogSiteName: siteName,
    twitterCard: 'summary_large_image',
    twitterTitle: params.title,
    twitterDescription: params.description,
    twitterImage: ogImage,
    twitterImageAlt: ogImageAlt,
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
  const brandSuffix = `${siteName} by ${SITE_SEO_CONFIG.brandName}`;
  const tagline = options.storeConfig?.storeTagline?.trim() || '';
  const supportEmail = options.storeConfig?.supportEmail?.trim() || '';
  const logoUrl = resolveSocialImageUrl(options.storeConfig?.logoUrl, origin);

  // 1. Admin routes — strictly non-indexable, never emit canonical or Schema.org
  if (normalized === '/admin' || normalized.startsWith('/admin/')) {
    return buildStaticResult({
      pathname: normalized,
      title: `Admin Console | ${siteName}`,
      description: `Restricted ${brandSuffix} administration workspace.`,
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
      description: `Secure email verification and account access for ${brandSuffix}.`,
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
      '/account': `Account | ${siteName}`,
      '/settings': `Settings | ${siteName}`,
      '/downloads': `Download History | ${siteName}`,
      '/purchases': `Purchases | ${siteName}`,
      '/wishlist': `Saved Wishlist | ${siteName}`,
    };
    return buildStaticResult({
      pathname: normalized,
      title: privateTitles[normalized],
      description: `Private account library and preferences on ${brandSuffix}.`,
      robots: 'noindex, nofollow',
      ogImage: logoUrl,
      ogSiteName: siteName,
    });
  }

  // 4. Product Details route (/(apps|games|books|assets)/id=[PID] or legacy /product/:id)
  if (parseProductRoute(normalized)) {
    const product = options.product;
    if (!product || product.status !== 'published') {
      return buildStaticResult({
        pathname: normalized,
        title: `Product Unavailable | ${siteName}`,
        description: `This product listing is unavailable or not currently published on ${brandSuffix}.`,
        robots: 'noindex, nofollow',
        ogImage: logoUrl,
        ogSiteName: siteName,
      });
    }

    const canonicalPath = getProductPath(product);
    const canonicalUrl = resolveCanonicalUrl(canonicalPath, origin);
    const categoryLabel = CATEGORY_DISPLAY[product.category];
    const title = `${product.name} — ${categoryLabel} | ${siteName}`;
    const rawDesc =
      product.shortDescription?.trim() ||
      product.about?.trim() ||
      `Download ${product.name} by ${product.developerOrAuthor} on ${brandSuffix}.`;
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
      ogImageAlt: `${product.name} on ${siteName}`,
      ogSiteName: siteName,
      schemaOrg: buildProductSchema(product, canonicalUrl, imageUrl),
    });
  }

  // 5. Public Indexable Marketplace & Legal Pages
  const canonicalUrl = resolveCanonicalUrl(normalized, origin);

  if (normalized === '/') {
    const homeTitle = tagline
      ? `${brandSuffix} — ${tagline}`
      : `${brandSuffix} — Apps, Games, Books & Digital Assets`;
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
    const title = `Apps | ${brandSuffix}`;
    const description =
      'Browse and download curated productivity, utility, and creative software applications on Cloud Store by HEAVEN.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'Cloud Store, HEAVEN, apps, desktop apps, mobile apps, software downloads',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      ogSiteName: siteName,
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
    const title = `Games | ${brandSuffix}`;
    const description =
      'Explore curated indie games, simulations, and interactive digital releases on Cloud Store by HEAVEN.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'Cloud Store, HEAVEN, games, indie games, digital game downloads',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      ogSiteName: siteName,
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
    const title = `Books & Monographs | ${brandSuffix}`;
    const description =
      'Discover and download digital books, technical manuals, and design monographs on Cloud Store by HEAVEN.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'Cloud Store, HEAVEN, digital books, EPUB, PDF, monographs, guides',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      ogSiteName: siteName,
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
    const title = `Digital Assets | ${brandSuffix}`;
    const description =
      'Download 3D models, textures, UI kits, and creative production assets on Cloud Store by HEAVEN.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'Cloud Store, HEAVEN, digital assets, 3D models, GLB, textures, UI kits',
      robots: 'index, follow',
      canonicalUrl,
      ogImage: logoUrl,
      ogSiteName: siteName,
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
    const title = `Search Catalog | ${brandSuffix}`;
    const description =
      'Search apps, games, books, and digital assets by title, creator, category, or file format on Cloud Store by HEAVEN.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'Cloud Store search, HEAVEN, find apps, games, books, digital assets',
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

  if (normalized === '/search/results') {
    const query = options.searchQuery?.trim();
    const title = query
      ? `Search: "${query}" | ${siteName}`
      : `Search Results | ${siteName}`;
    const description = query
      ? `Filtered search results for "${query}" across apps, games, books, and digital assets on ${brandSuffix}.`
      : `Filter and browse search results across apps, games, books, and digital assets on ${brandSuffix}.`;
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      robots: 'noindex, follow',
      ogImage: logoUrl,
      ogSiteName: siteName,
    });
  }

  if (normalized === '/privacy-policy') {
    const title = `Privacy Policy | ${siteName}`;
    const description =
      'Learn how Cloud Store by HEAVEN collects, processes, stores, and protects account, download, and support request data.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'Cloud Store Privacy Policy, HEAVEN, data protection, account privacy',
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
      'Review the Terms of Service governing account use, digital downloads, product licensing, and responsibilities on Cloud Store by HEAVEN.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'Cloud Store Terms of Service, HEAVEN, digital product license, marketplace terms',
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
      'Get help with accounts, email OTP verification, downloads, installations, and legal inquiries on Cloud Store by HEAVEN.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'Cloud Store support, HEAVEN, help center, account help, download support',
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
          name: SITE_SEO_CONFIG.brandName,
          ...(supportEmail ? { email: supportEmail } : {}),
        },
      },
    });
  }

  if (normalized === '/faq') {
    const title = `FAQ | ${siteName}`;
    const description =
      'Frequently asked questions about Cloud Store by HEAVEN accounts, email OTP verification, downloads, updates, and store policies.';
    return buildStaticResult({
      pathname: normalized,
      title,
      description,
      keywords: 'Cloud Store FAQ, HEAVEN, frequently asked questions, help',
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
    description: `The requested page could not be found on ${brandSuffix}.`,
    robots: 'noindex, nofollow',
    ogImage: logoUrl,
    ogSiteName: siteName,
  });
}
