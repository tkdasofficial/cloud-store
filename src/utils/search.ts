import type { Product, SearchFilters } from '../types/store';

const SINGULAR_CATEGORY_MAP: Record<string, string> = {
  app: 'apps',
  game: 'games',
  book: 'books',
  asset: 'assets',
};

function scoreProductMatch(product: Product, normalizedQuery: string, tokens: string[]): number {
  if (!normalizedQuery) return 1;
  const name = product.name.toLowerCase();
  const dev = product.developerOrAuthor.toLowerCase();
  const subCat = product.subCategory.toLowerCase();
  const cat = product.category.toLowerCase();
  const mappedCategoryQuery = SINGULAR_CATEGORY_MAP[normalizedQuery] ?? normalizedQuery;
  const formats = product.formats.map((f) => f.toLowerCase());
  const keywords = product.keywords.map((k) => k.toLowerCase());
  const desc = `${product.shortDescription} ${product.about}`.toLowerCase();

  let score = 0;

  if (name === normalizedQuery) score += 120;
  else if (name.startsWith(normalizedQuery)) score += 85;
  else if (name.includes(normalizedQuery)) score += 60;

  if (dev.includes(normalizedQuery)) score += 45;
  if (cat === mappedCategoryQuery || subCat.includes(normalizedQuery)) score += 35;
  if (formats.some((f) => f === normalizedQuery || f.includes(normalizedQuery))) score += 40;
  if (keywords.some((k) => k.includes(normalizedQuery))) score += 30;
  if (desc.includes(normalizedQuery)) score += 15;

  // Token-level matching when multi-word queries are entered
  if (tokens.length > 1) {
    const haystack = `${name} ${dev} ${cat} ${subCat} ${formats.join(' ')} ${keywords.join(' ')} ${desc}`;
    const matchedTokens = tokens.filter((token) => {
      const mappedToken = SINGULAR_CATEGORY_MAP[token] ?? token;
      return haystack.includes(token) || (mappedToken !== token && cat === mappedToken);
    });
    if (matchedTokens.length === tokens.length) {
      score += 25;
    } else if (matchedTokens.length > 0 && score === 0) {
      score += matchedTokens.length * 8;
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

export function searchProducts(
  products: Product[],
  query: string,
  filters: SearchFilters
): Product[] {
  const normalizedQuery = query.trim().toLowerCase();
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
