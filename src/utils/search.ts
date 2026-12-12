import type {
  Product,
  ProductCategory,
  ProductRatingSummary,
  SearchFilters,
} from '../types/store';
import { normalizeSupportedPlatforms, type SupportedPlatform } from './catalog';

const SINGULAR_CATEGORY_MAP: Record<string, string> = {
  app: 'apps',
  apps: 'apps',
  game: 'games',
  games: 'games',
  book: 'books',
  books: 'books',
  asset: 'assets',
  assets: 'assets',
};

function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[-_/.,:;!?()[\]{}'"]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenVariants(token: string): string[] {
  const variants = new Set<string>([token]);
  const mappedCategory = SINGULAR_CATEGORY_MAP[token];
  if (mappedCategory) {
    variants.add(mappedCategory);
  }
  if (token.length > 3 && token.endsWith('s')) {
    variants.add(token.slice(0, -1));
  }
  return Array.from(variants);
}

function fieldMatchesToken(field: string, variants: string[]): boolean {
  if (!field) return false;
  return variants.some((v) => field.includes(v));
}

export function inferProductNetworkModes(product: Product): Array<'offline' | 'online'> {
  const combined = normalizeSearchText(
    [
      product.name,
      product.subCategory,
      product.shortDescription,
      product.about,
      ...(product.keywords ?? []),
      ...(product.tags ?? []),
      ...(product.features ?? []),
      ...(product.requirements ?? []),
      ...(product.permissions ?? []),
    ].join(' ')
  );

  const hasOfflineCue =
    /\b(offline|offline first|no internet|local only|single player|standalone)\b/.test(combined);
  const hasOnlineCue =
    /\b(online|multiplayer|internet|cloud|server|network|co op|pvp|live service|real time|sync)\b/.test(
      combined
    );

  const modes = new Set<'offline' | 'online'>();
  if (hasOfflineCue) modes.add('offline');
  if (hasOnlineCue) modes.add('online');

  if (modes.size === 0) {
    const needsNetworkPerm = (product.permissions ?? []).some((p) =>
      /internet|network|wifi|wi-fi|cloud/i.test(p)
    );
    if (needsNetworkPerm) {
      modes.add('online');
    } else {
      modes.add('offline');
    }
  }

  return Array.from(modes);
}

export function matchesNetworkFilter(
  product: Product,
  network?: SearchFilters['network']
): boolean {
  if (!network || network === 'all') return true;
  return inferProductNetworkModes(product).includes(network);
}

function scoreProductMatch(product: Product, normalizedQuery: string, tokens: string[]): number {
  if (!normalizedQuery) return 1;
  const name = normalizeSearchText(product.name);
  const dev = normalizeSearchText(product.developerOrAuthor);
  const publisher = normalizeSearchText(product.publisherInfo ?? '');
  const subCat = normalizeSearchText(product.subCategory);
  const cat = normalizeSearchText(product.category);
  const mappedCategoryQuery = SINGULAR_CATEGORY_MAP[normalizedQuery] ?? normalizedQuery;
  const formats = product.formats.map((f) => normalizeSearchText(f));
  const keywords = product.keywords.map((k) => normalizeSearchText(k));
  const tags = (product.tags ?? []).map((t) => normalizeSearchText(t));
  const features = (product.features ?? []).map((f) => normalizeSearchText(f)).join(' ');
  const requirements = (product.requirements ?? []).map((r) => normalizeSearchText(r)).join(' ');
  const platforms = (product.platforms ?? []).map((p) => normalizeSearchText(p)).join(' ');
  const desc = normalizeSearchText(
    `${product.shortDescription} ${product.about} ${product.whatsNew ?? ''}`
  );

  let score = 0;

  // Full-phrase matches
  if (name === normalizedQuery) score += 120;
  else if (name.startsWith(normalizedQuery)) score += 85;
  else if (name.includes(normalizedQuery)) score += 60;

  if (dev.includes(normalizedQuery) || publisher.includes(normalizedQuery)) score += 45;
  if (cat === mappedCategoryQuery || subCat.includes(normalizedQuery)) score += 40;
  if (formats.some((f) => f === normalizedQuery || f.includes(normalizedQuery))) score += 40;
  if (keywords.some((k) => k.includes(normalizedQuery)) || tags.some((t) => t.includes(normalizedQuery))) {
    score += 35;
  }
  if (features.includes(normalizedQuery) || platforms.includes(normalizedQuery)) score += 20;
  if (desc.includes(normalizedQuery) || requirements.includes(normalizedQuery)) score += 18;

  // Token-level relevance scoring across all fields & categories
  if (tokens.length > 0) {
    const keywordsJoined = [...keywords, ...tags].join(' ');
    const formatsJoined = formats.join(' ');
    const fullHaystack = `${name} ${dev} ${publisher} ${cat} ${subCat} ${formatsJoined} ${keywordsJoined} ${features} ${platforms} ${requirements} ${desc}`;

    let matchedTokenCount = 0;
    for (const token of tokens) {
      const variants = tokenVariants(token);
      let tokenMatched = false;

      if (fieldMatchesToken(name, variants)) {
        score += tokens.length > 1 ? 26 : 12;
        tokenMatched = true;
      }
      if (fieldMatchesToken(subCat, variants) || variants.some((v) => cat === v)) {
        score += tokens.length > 1 ? 22 : 10;
        tokenMatched = true;
      }
      if (fieldMatchesToken(keywordsJoined, variants)) {
        score += tokens.length > 1 ? 18 : 8;
        tokenMatched = true;
      }
      if (
        fieldMatchesToken(dev, variants) ||
        fieldMatchesToken(publisher, variants) ||
        fieldMatchesToken(formatsJoined, variants)
      ) {
        score += tokens.length > 1 ? 14 : 6;
        tokenMatched = true;
      }
      if (
        fieldMatchesToken(desc, variants) ||
        fieldMatchesToken(features, variants) ||
        fieldMatchesToken(platforms, variants) ||
        fieldMatchesToken(requirements, variants)
      ) {
        score += tokens.length > 1 ? 10 : 4;
        tokenMatched = true;
      }

      if (tokenMatched || fieldMatchesToken(fullHaystack, variants)) {
        matchedTokenCount += 1;
      }
    }

    if (tokens.length > 1 && matchedTokenCount === tokens.length) {
      score += 40;
    }
  }

  return score;
}

export function getAvailableSubCategories(
  products: Product[],
  category: SearchFilters['category']
): string[] {
  const seen = new Set<string>();
  products.forEach((product) => {
    if (product.status !== 'published') return;
    if (category !== 'all' && product.category !== category) return;
    const clean = product.subCategory.trim();
    if (clean) seen.add(clean);
  });
  return Array.from(seen).sort((a, b) => a.localeCompare(b));
}

export interface DynamicSearchFilterConfig {
  showRating: boolean;
  ratingOptions: number[];
  showPricing: boolean;
  pricingOptions: Array<'all' | 'free' | 'paid'>;
  showCategory: boolean;
  categoryOptions: string[];
  showNetwork: boolean;
  networkOptions: Array<'all' | 'offline' | 'online'>;
  showPlatform: boolean;
  platformOptions: SupportedPlatform[];
  showFormat: boolean;
  formatOptions: string[];
  showSort: boolean;
  sortOptions: Array<'relevance' | 'rating' | 'newest' | 'name'>;
  detectedTypes: ProductCategory[];
}

export function getDynamicSearchFilters(
  baseMatches: Product[],
  query: string,
  ratingsMap: Record<string, ProductRatingSummary> = {}
): DynamicSearchFilterConfig {
  const normalizedQuery = normalizeSearchText(query);
  const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const typeSet = new Set<ProductCategory>();
  baseMatches.forEach((p) => typeSet.add(p.category));

  const queryMentionsAppsOrGames = queryTokens.some((t) =>
    [
      'app',
      'apps',
      'game',
      'games',
      'offline',
      'online',
      'android',
      'windows',
      'macos',
      'apk',
      'aab',
      'xapk',
      'apks',
      'apkm',
      'obb',
      'exe',
      'msi',
      'msix',
      'appx',
      'dmg',
      'pkg',
    ].includes(t)
  );
  const queryMentionsBooksOrAssets = queryTokens.some((t) =>
    [
      'book',
      'books',
      'asset',
      'assets',
      'pdf',
      'epub',
      'mobi',
      'azw',
      'azw3',
      'fb2',
      'djvu',
      'cbz',
      'cbr',
      'svg',
      'dxf',
      'dwg',
      'psd',
      'psb',
      'webp',
      'glb',
      'gltf',
      'fbx',
      'obj',
      'stl',
      'usdz',
      'vrm',
      'blend',
      'ply',
      'zip',
      '3d',
      '2d',
    ].includes(t)
  );

  const hasAppsOrGames =
    typeSet.has('apps') || typeSet.has('games') || queryMentionsAppsOrGames;
  const hasBooksOrAssets =
    typeSet.has('books') || typeSet.has('assets') || queryMentionsBooksOrAssets;

  const categoriesSet = new Set<string>();
  const formatsSet = new Set<string>();
  const platformsSet = new Set<SupportedPlatform>();
  const networkModesSet = new Set<'offline' | 'online'>();
  let hasFree = false;
  let hasPaid = false;

  baseMatches.forEach((p) => {
    if (p.subCategory?.trim()) categoriesSet.add(p.subCategory.trim());
    p.formats.forEach((f) => {
      if (f.trim()) formatsSet.add(f.trim());
    });
    normalizeSupportedPlatforms(p.platforms).forEach((plat) => platformsSet.add(plat));
    inferProductNetworkModes(p).forEach((mode) => networkModesSet.add(mode));
    if (p.priceCents === 0) hasFree = true;
    else hasPaid = true;
  });

  const categoryOptions = Array.from(categoriesSet).sort((a, b) => a.localeCompare(b));
  const formatOptions = Array.from(formatsSet).sort((a, b) => a.localeCompare(b));
  const platformOptions = (['Android', 'Windows', 'macOS'] as SupportedPlatform[]).filter((p) =>
    platformsSet.has(p)
  );

  const hasAnyRatings = baseMatches.some((p) => (ratingsMap[p.id]?.count ?? 0) > 0);
  const networkOptions: Array<'all' | 'offline' | 'online'> = ['all', 'offline', 'online'];

  return {
    showRating: baseMatches.length > 0 || hasAnyRatings,
    ratingOptions: [0, 3.5, 4.0, 4.5],
    showPricing: baseMatches.length > 0 && (hasFree || hasPaid),
    pricingOptions: ['all', 'free', 'paid'],
    showCategory: categoryOptions.length > 1 || (categoryOptions.length === 1 && baseMatches.length > 1),
    categoryOptions,
    showNetwork:
      baseMatches.length > 0 &&
      (hasAppsOrGames || (networkModesSet.has('offline') && networkModesSet.has('online'))),
    networkOptions,
    showPlatform:
      baseMatches.length > 0 &&
      (hasAppsOrGames ? platformOptions.length > 0 : platformOptions.length > 1),
    platformOptions,
    showFormat: false,
    formatOptions: [],
    showSort: baseMatches.length > 1,
    sortOptions: ['relevance', 'rating', 'newest', 'name'],
    detectedTypes: Array.from(typeSet),
  };
}

export function searchProducts(
  products: Product[],
  query: string,
  filters: SearchFilters,
  ratingsMap: Record<string, ProductRatingSummary> = {}
): Product[] {
  const normalizedQuery = normalizeSearchText(query);
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);

  const published = products.filter((p) => p.status === 'published');

  const filtered = published.filter((product) => {
    if (filters.category !== 'all' && product.category !== filters.category) {
      return false;
    }
    if (
      filters.subCategory &&
      filters.subCategory !== 'all' &&
      product.subCategory.toLowerCase() !== filters.subCategory.toLowerCase()
    ) {
      return false;
    }
    if (filters.pricing === 'free' && product.priceCents !== 0) {
      return false;
    }
    if (filters.pricing === 'paid' && product.priceCents === 0) {
      return false;
    }
    if (
      filters.format &&
      filters.format !== 'all' &&
      !product.formats.some((f) => f.toLowerCase() === filters.format.toLowerCase())
    ) {
      return false;
    }
    if (filters.minRating && filters.minRating > 0) {
      const avg = ratingsMap[product.id]?.average ?? 0;
      if (avg < filters.minRating) {
        return false;
      }
    }
    if (!matchesNetworkFilter(product, filters.network)) {
      return false;
    }
    if (filters.platform && filters.platform !== 'all') {
      const supported = normalizeSupportedPlatforms(product.platforms);
      if (!supported.includes(filters.platform)) {
        return false;
      }
    }
    return true;
  });

  const withScores = filtered
    .map((product) => ({
      product,
      score: scoreProductMatch(product, normalizedQuery, tokens),
    }))
    .filter((item) => (normalizedQuery ? item.score > 0 : true));

  withScores.sort((a, b) => {
    if (filters.sortBy === 'name') {
      return a.product.name.localeCompare(b.product.name);
    }
    if (filters.sortBy === 'newest') {
      return new Date(b.product.updatedAt).getTime() - new Date(a.product.updatedAt).getTime();
    }
    if (filters.sortBy === 'rating') {
      const avgA = ratingsMap[a.product.id]?.average ?? 0;
      const avgB = ratingsMap[b.product.id]?.average ?? 0;
      if (avgB !== avgA) return avgB - avgA;
      const countA = ratingsMap[a.product.id]?.count ?? 0;
      const countB = ratingsMap[b.product.id]?.count ?? 0;
      if (countB !== countA) return countB - countA;
      if (b.score !== a.score) return b.score - a.score;
      return a.product.name.localeCompare(b.product.name);
    }
    // Relevance default
    if (b.score !== a.score) return b.score - a.score;
    if (b.product.popular !== a.product.popular) return b.product.popular ? 1 : -1;
    return a.product.name.localeCompare(b.product.name);
  });

  return withScores.map((item) => item.product);
}

export function getLiveSuggestions(
  products: Product[],
  query: string,
  limit = 6
): Product[] {
  const trimmed = query.trim();
  if (!trimmed) return [];
  return searchProducts(products, trimmed, {
    category: 'all',
    sortBy: 'relevance',
    pricing: 'all',
    format: 'all',
  }).slice(0, limit);
}

export function normalizeSearchHistory(
  history: string[],
  nextQuery: string,
  max = 8
): string[] {
  const clean = nextQuery.trim();
  if (!clean) return history;
  const deduped = history.filter((item) => item.toLowerCase() !== clean.toLowerCase());
  return [clean, ...deduped].slice(0, max);
}
