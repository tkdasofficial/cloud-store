import type { Product, ProductCategory } from '../types/store';

export const PRODUCT_CATEGORIES: readonly ProductCategory[] = [
  'apps',
  'games',
  'books',
  'assets',
] as const;

export const PRODUCT_PID_LENGTH = 12;

const PID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const PID_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const PID_DIGITS = '0123456789';
const PID_STRICT_REGEX = /^[A-Z0-9]{12}$/;
const CATEGORY_ID_ROUTE_REGEX = /^\/(apps|games|books|assets)\/id=([^/?#]+)$/i;
const CATEGORY_SLUG_ROUTE_REGEX = /^\/(apps|games|books|assets)\/([^/?#]+)$/i;
const RESERVED_CATEGORY_SEGMENTS = new Set(['category', 'filter']);

/**
 * Generates a clean URL slug from any title/name.
 */
export function slugifySegment(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Returns true if the candidate is a valid 12-character uppercase alphanumeric
 * Product Identity Code (PID) containing at least one letter and one digit.
 */
export function isValidProductPid(value: string | null | undefined): boolean {
  if (!value) return false;
  const clean = value.trim();
  return (
    PID_STRICT_REGEX.test(clean) &&
    /[A-Z]/.test(clean) &&
    /[0-9]/.test(clean)
  );
}

/**
 * Generates a cryptographically random 12-character uppercase alphanumeric PID
 * guaranteed to contain both letters and digits.
 */
export function generateProductPid(): string {
  const bytes = new Uint8Array(PRODUCT_PID_LENGTH + 4);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  const chars: string[] = [];
  for (let i = 0; i < PRODUCT_PID_LENGTH; i += 1) {
    chars.push(PID_CHARS[bytes[i] % PID_CHARS.length]);
  }

  if (!chars.some((c) => c >= 'A' && c <= 'Z')) {
    const pos = bytes[PRODUCT_PID_LENGTH] % PRODUCT_PID_LENGTH;
    chars[pos] = PID_LETTERS[bytes[PRODUCT_PID_LENGTH + 1] % PID_LETTERS.length];
  }

  if (!chars.some((c) => c >= '0' && c <= '9')) {
    const pos = bytes[PRODUCT_PID_LENGTH + 2] % PRODUCT_PID_LENGTH;
    chars[pos] = PID_DIGITS[bytes[PRODUCT_PID_LENGTH + 3] % PID_DIGITS.length];
  }

  return chars.join('');
}

/**
 * Deterministic 12-character uppercase alphanumeric fallback PID derived from a seed
 * (used only when a product object has not yet been assigned a database `productCode`).
 */
export function deriveFallbackPid(seed: string): string {
  const normalized = String(seed || 'CLOUDSTORE').trim() || 'CLOUDSTORE';
  let h1 = 2166136261;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 16777619) >>> 0;
    h2 ^= code + (i << 3);
    h2 = Math.imul(h2, 2246822507) >>> 0;
  }

  const chars: string[] = [];
  for (let i = 0; i < PRODUCT_PID_LENGTH; i += 1) {
    h1 = Math.imul(h1 ^ (h1 >>> 13), 1274126177) >>> 0;
    h2 = Math.imul(h2 ^ (h2 >>> 15), 2246822507) >>> 0;
    const mixed = (h1 ^ h2 ^ (i * 31)) >>> 0;
    chars.push(PID_CHARS[mixed % PID_CHARS.length]);
  }

  if (!chars.some((c) => c >= 'A' && c <= 'Z')) {
    chars[0] = PID_LETTERS[h1 % PID_LETTERS.length];
  }
  if (!chars.some((c) => c >= '0' && c <= '9')) {
    chars[11] = PID_DIGITS[h2 % PID_DIGITS.length];
  }

  return chars.join('');
}

/**
 * Returns the canonical 12-character uppercase PID for a product (used for metadata/support IDs).
 */
export function getProductPid(product: Pick<Product, 'id' | 'productCode'>): string {
  if (isValidProductPid(product.productCode)) {
    return product.productCode!.trim().toUpperCase();
  }
  return deriveFallbackPid(product.id);
}

/**
 * Returns the canonical SEO-friendly slug for a product.
 */
export function getProductSlug(product: Pick<Product, 'id' | 'slug' | 'name'>): string {
  const fromSlug = slugifySegment(product.slug);
  if (fromSlug && !RESERVED_CATEGORY_SEGMENTS.has(fromSlug)) return fromSlug;
  const fromName = slugifySegment(product.name);
  if (fromName && !RESERVED_CATEGORY_SEGMENTS.has(fromName)) return fromName;
  return slugifySegment(product.id) || 'item';
}

/**
 * Returns the canonical clean product URL:
 *   /apps/{slug}
 *   /games/{slug}
 *   /books/{slug}
 *   /assets/{slug}
 */
export function getProductPath(
  product: Pick<Product, 'id' | 'category' | 'slug' | 'name' | 'productCode'>
): string {
  const category = PRODUCT_CATEGORIES.includes(product.category)
    ? product.category
    : 'apps';
  return `/${category}/${getProductSlug(product)}`;
}

/**
 * Returns canonical developer or author profile URLs.
 */
export function getDeveloperPath(developerName: string): string {
  const slug = slugifySegment(developerName);
  return slug ? `/developers/${slug}` : '/apps';
}

export function getAuthorPath(authorName: string): string {
  const slug = slugifySegment(authorName);
  return slug ? `/authors/${slug}` : '/books';
}

export function getCreatorPath(
  product: Pick<Product, 'category' | 'developerOrAuthor'>
): string {
  return product.category === 'books'
    ? getAuthorPath(product.developerOrAuthor)
    : getDeveloperPath(product.developerOrAuthor);
}

export interface ParsedCreatorRoute {
  kind: 'developer' | 'author';
  slug: string;
}

export function parseCreatorRoute(pathname: string): ParsedCreatorRoute | null {
  if (!pathname) return null;
  const cleaned = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '');
  const match = cleaned.match(/^\/(developers|authors)\/([^/?#]+)$/i);
  if (!match) return null;
  let slug = match[2];
  try {
    slug = decodeURIComponent(slug);
  } catch {
    // keep raw segment
  }
  const cleanSlug = slugifySegment(slug);
  if (!cleanSlug) return null;
  return {
    kind: match[1].toLowerCase() === 'authors' ? 'author' : 'developer',
    slug: cleanSlug,
  };
}

export interface ParsedProductRoute {
  identifier: string;
  category?: ProductCategory;
  isLegacy: boolean;
  isCanonicalShape: boolean;
  legacyType?: 'pid' | 'product';
}

/**
 * Parses either:
 *   - Canonical SEO URL: `/(apps|games|books|assets)/{slug}`
 *   - Legacy PID URL:    `/(apps|games|books|assets)/id=[PID]`
 *   - Legacy ID URL:     `/product/:idOrSlug`
 */
export function parseProductRoute(pathname: string): ParsedProductRoute | null {
  if (!pathname) return null;
  const cleaned = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '');
  if (!cleaned) return null;

  let decoded = cleaned;
  try {
    decoded = decodeURIComponent(cleaned);
  } catch {
    decoded = cleaned;
  }

  // Legacy category PID format: /apps/id=ABC123DEF456
  const pidMatch = decoded.match(CATEGORY_ID_ROUTE_REGEX);
  if (pidMatch) {
    const rawCategory = pidMatch[1].toLowerCase() as ProductCategory;
    const rawPid = pidMatch[2].trim();
    if (!rawPid) return null;
    return {
      identifier: rawPid.toUpperCase(),
      category: rawCategory,
      isLegacy: true,
      isCanonicalShape: false,
      legacyType: 'pid',
    };
  }

  // Legacy /product/:idOrSlug
  if (cleaned.startsWith('/product/') && cleaned.length > '/product/'.length) {
    const rawId = cleaned.slice('/product/'.length).trim();
    if (!rawId) return null;
    return {
      identifier: rawId,
      isLegacy: true,
      isCanonicalShape: false,
      legacyType: 'product',
    };
  }

  // Canonical clean slug format: /(apps|games|books|assets)/{slug}
  const slugMatch = decoded.match(CATEGORY_SLUG_ROUTE_REGEX);
  if (slugMatch) {
    const rawCategory = slugMatch[1].toLowerCase() as ProductCategory;
    const rawSegment = slugMatch[2].trim();
    if (!rawSegment) return null;
    const lowerSegment = rawSegment.toLowerCase();
    if (RESERVED_CATEGORY_SEGMENTS.has(lowerSegment)) return null;
    if (lowerSegment.startsWith('id=')) return null;
    const cleanSlug = slugifySegment(lowerSegment);
    if (!cleanSlug) return null;
    return {
      identifier: cleanSlug,
      category: rawCategory,
      isLegacy: false,
      isCanonicalShape: decoded === `/${rawCategory}/${cleanSlug}`,
    };
  }

  return null;
}

export function isProductDetailsPath(pathname: string): boolean {
  return parseProductRoute(pathname) !== null;
}
