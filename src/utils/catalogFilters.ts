import type { DownloadRecord, Product, ProductCategory, PurchaseRecord } from '../types/store';

export type CategoryFilterConfigMap = Record<ProductCategory, string[]>;

export const EMPTY_CATEGORY_FILTERS: CategoryFilterConfigMap = {
  apps: [],
  games: [],
  books: [],
  assets: [],
};

const FILTER_ALIASES: Record<string, string[]> = {
  tools: ['design tools', 'utilities', 'utility', 'audio & utilities', 'developer tools'],
  'developer resources': ['developer', 'design tokens', 'css', 'json', 'tokens'],
  'non-fiction': ['nonfiction', 'non-fiction', 'monograph', 'architecture'],
  'self-development': ['self-development', 'studio craft', 'career'],
  '3d models': ['3d models', '3d', 'glb', 'gltf', 'fbx', 'obj'],
  'ui kits': ['ui kits', 'ui kit', 'design systems'],
};

const COLLECTION_FILTERS = new Set(['for you', 'top charts', 'featured', 'latest', 'popular']);

export function getCategoryFilterOptions(
  category: ProductCategory,
  products: Product[],
  configuredFilters: string[] = []
): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];

  for (const item of configuredFilters) {
    const clean = item.trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      merged.push(clean);
    }
  }

  for (const product of products) {
    if (product.category !== category || product.status !== 'published') continue;
    const sub = product.subCategory?.trim();
    if (sub && !seen.has(sub.toLowerCase())) {
      const subLower = sub.toLowerCase();
      const coveredByExisting = merged.some((existing) => {
        const existingLower = existing.toLowerCase();
        return (
          existingLower === subLower ||
          (FILTER_ALIASES[existingLower]?.includes(subLower) ?? false)
        );
      });
      if (!coveredByExisting) {
        seen.add(subLower);
        merged.push(sub);
      }
    }
  }

  return merged;
}

export function getProductReleaseTimestamp(product: Product): number {
  const latestVersionDate = product.versionHistory?.[0]?.releaseDate;
  const candidate = latestVersionDate || product.updatedAt || product.createdAt;
  const parsed = new Date(candidate).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function computeProductRankScore(
  product: Product,
  downloads: DownloadRecord[] = [],
  purchases: PurchaseRecord[] = []
): number {
  const downloadHits = downloads.filter((d) => d.productId === product.id).length;
  const purchaseHits = purchases.filter((p) => p.productId === product.id).length;
  const versionDepth = Math.min(product.versionHistory?.length ?? 0, 5);
  const popularWeight = product.popular ? 40 : 0;
  const featuredWeight = product.featured ? 20 : 0;
  const freeAccessibilityBonus = product.priceCents === 0 ? 5 : 0;
  return (
    popularWeight +
    featuredWeight +
    downloadHits * 15 +
    purchaseHits * 20 +
    versionDepth * 2 +
    freeAccessibilityBonus
  );
}

export function matchesCategoryFilter(product: Product, filterLabel: string): boolean {
  const needle = filterLabel.trim().toLowerCase();
  if (!needle || needle === 'for you') return true;
  if (needle === 'featured') return Boolean(product.featured);
  if (needle === 'popular') return Boolean(product.popular);
  if (needle === 'top charts' || needle === 'latest') return true;

  const subLower = product.subCategory.trim().toLowerCase();
  if (subLower === needle) return true;

  const aliases = FILTER_ALIASES[needle] ?? [];
  if (aliases.includes(subLower)) return true;

  const keywordsLower = product.keywords.map((k) => k.trim().toLowerCase());
  if (keywordsLower.includes(needle)) return true;
  if (aliases.some((alias) => keywordsLower.includes(alias))) return true;

  return false;
}

export function isCollectionFilter(filterLabel: string): boolean {
  return COLLECTION_FILTERS.has(filterLabel.trim().toLowerCase());
}

export function filterAndSortCategoryProducts(
  products: Product[],
  category: ProductCategory,
  activeFilter: string,
  downloads: DownloadRecord[] = [],
  purchases: PurchaseRecord[] = []
): Product[] {
  const categoryItems = products.filter(
    (p) => p.status === 'published' && p.category === category
  );
  const needle = activeFilter.trim().toLowerCase();

  if (needle === 'top charts') {
    return [...categoryItems].sort((a, b) => {
      const diff =
        computeProductRankScore(b, downloads, purchases) -
        computeProductRankScore(a, downloads, purchases);
      if (diff !== 0) return diff;
      return getProductReleaseTimestamp(b) - getProductReleaseTimestamp(a);
    });
  }

  if (needle === 'latest') {
    return [...categoryItems].sort(
      (a, b) => getProductReleaseTimestamp(b) - getProductReleaseTimestamp(a)
    );
  }

  if (needle === 'popular') {
    const popularOnly = categoryItems.filter((p) => p.popular);
    return [...popularOnly].sort(
      (a, b) =>
        computeProductRankScore(b, downloads, purchases) -
        computeProductRankScore(a, downloads, purchases)
    );
  }

  if (needle === 'featured') {
    return categoryItems
      .filter((p) => p.featured)
      .sort((a, b) => getProductReleaseTimestamp(b) - getProductReleaseTimestamp(a));
  }

  if (!needle || needle === 'for you') {
    return categoryItems;
  }

  return categoryItems.filter((p) => matchesCategoryFilter(p, activeFilter));
}

const VALID_FILTER_CATEGORIES = new Set<ProductCategory>(['apps', 'games', 'books', 'assets']);

export function slugifyFilterName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getCategoryFilterPath(category: ProductCategory, filterName: string): string {
  const clean = filterName.trim();
  if (!clean || clean.toLowerCase() === 'for you') {
    return `/${category}`;
  }
  const slug = slugifyFilterName(clean) || encodeURIComponent(clean.toLowerCase());
  return `/${category}/category/${slug}`;
}

export function parseCategoryFilterRoute(
  pathname: string
): { category: ProductCategory; filterSlug: string; isLegacy: boolean } | null {
  const cleaned = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '');
  const match = cleaned.match(/^\/(apps|games|books|assets)\/(category|filter)\/([^/]+)$/i);
  if (!match) return null;
  const category = match[1].toLowerCase() as ProductCategory;
  if (!VALID_FILTER_CATEGORIES.has(category)) return null;
  const isLegacy = match[2].toLowerCase() === 'filter';
  let filterSlug = match[3];
  try {
    filterSlug = decodeURIComponent(filterSlug);
  } catch {
    // Keep raw segment if malformed percent encoding
  }
  if (!filterSlug.trim()) return null;
  return { category, filterSlug: filterSlug.trim().toLowerCase(), isLegacy };
}

export function resolveFilterNameFromSlug(slug: string, options: string[]): string {
  const normalizedSlug = slugifyFilterName(slug);
  const matched = options.find(
    (opt) =>
      slugifyFilterName(opt) === normalizedSlug || opt.trim().toLowerCase() === slug.toLowerCase()
  );
  if (matched) return matched;
  return slug
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
