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
 * Returns the canonical 12-character uppercase PID for a product.
 */
export function getProductPid(product: Pick<Product, 'id' | 'productCode'>): string {
  if (isValidProductPid(product.productCode)) {
    return product.productCode!.trim().toUpperCase();
  }
  return deriveFallbackPid(product.id);
}

/**
 * Returns the canonical category-scoped product URL:
 *   /apps/id=[PID]
 *   /games/id=[PID]
 *   /books/id=[PID]
 *   /assets/id=[PID]
 */
export function getProductPath(
  product: Pick<Product, 'id' | 'category' | 'productCode'>
): string {
  const category = PRODUCT_CATEGORIES.includes(product.category)
    ? product.category
    : 'apps';
  return `/${category}/id=${getProductPid(product)}`;
}

export interface ParsedProductRoute {
  identifier: string;
  category?: ProductCategory;
  isLegacy: boolean;
  isCanonicalShape: boolean;
}

/**
 * Parses either a canonical product URL (`/(apps|games|books|assets)/id=[PID]`)
 * or a legacy URL (`/product/:idOrSlug`).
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

  const categoryMatch = decoded.match(CATEGORY_ID_ROUTE_REGEX);
  if (categoryMatch) {
    const rawCategory = categoryMatch[1].toLowerCase() as ProductCategory;
    const rawPid = categoryMatch[2].trim();
    if (!rawPid) return null;
    const isExact =
      decoded === `/${rawCategory}/id=${rawPid.toUpperCase()}` &&
      isValidProductPid(rawPid.toUpperCase());
    return {
      identifier: rawPid.toUpperCase(),
      category: rawCategory,
      isLegacy: false,
      isCanonicalShape: isExact,
    };
  }

  if (cleaned.startsWith('/product/') && cleaned.length > '/product/'.length) {
    const rawId = cleaned.slice('/product/'.length).trim();
    if (!rawId) return null;
    return {
      identifier: rawId,
      isLegacy: true,
      isCanonicalShape: false,
    };
  }

  return null;
}

export function isProductDetailsPath(pathname: string): boolean {
  return parseProductRoute(pathname) !== null;
}
