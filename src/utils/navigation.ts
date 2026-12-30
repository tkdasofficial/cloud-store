import { parseCreatorRoute, parseProductRoute } from './productUrl';
import { parseCategoryFilterRoute } from './catalogFilters';

export type PrimaryNavTab = 'apps' | 'games' | 'search' | 'books' | 'assets';

export const LAST_ACTIVE_PAGE_STORAGE_KEY = 'heaven_store_last_active_page_v1';
export const DEFAULT_HOME_PATH = '/';
export const ADMIN_BASE_PATH = '/security';

const MAIN_BROWSING_PATHS = new Set(['/', '/apps', '/games', '/books', '/assets']);

export const PUBLIC_TRUST_PATHS = new Set([
  '/about',
  '/contact',
  '/privacy-policy',
  '/terms-service',
  '/refunds',
  '/licensing',
  '/copyright-takedown',
  '/support',
  '/faq',
]);

export function normalizePathname(pathname: string): string {
  if (!pathname) return '/';
  const cleaned = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

export function isAdminPath(pathname: string): boolean {
  const clean = normalizePathname(pathname);
  return clean === ADMIN_BASE_PATH || clean.startsWith(`${ADMIN_BASE_PATH}/`);
}

export function isRestorableActiveRoute(pathname: string): boolean {
  const clean = normalizePathname(pathname);
  if (
    clean === '/' ||
    clean === '/apps' ||
    clean === '/games' ||
    clean === '/books' ||
    clean === '/assets' ||
    clean === '/search' ||
    clean === '/search/results' ||
    clean === '/account' ||
    clean === '/settings' ||
    clean === '/downloads' ||
    clean === '/purchases' ||
    clean === '/wishlist' ||
    PUBLIC_TRUST_PATHS.has(clean)
  ) {
    return true;
  }
  if (parseProductRoute(clean) || parseCategoryFilterRoute(clean) || parseCreatorRoute(clean)) {
    return true;
  }
  return false;
}

export function sanitizeInternalPath(
  candidate: string | null | undefined,
  fallback = DEFAULT_HOME_PATH
): string {
  const raw = String(candidate ?? '').trim();
  if (!raw) return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//')) return fallback;
  if (/^[a-z]+:/i.test(raw) || raw.includes('\\')) return fallback;
  const normalized = normalizePathname(raw);
  if (isAuthPath(normalized)) return fallback;
  return normalized;
}

export function resolveLegacyRedirect(pathname: string): string | null {
  const clean = normalizePathname(pathname);
  if (
    clean === '/auth/login' ||
    clean === '/auth/signup' ||
    clean === '/auth/forgot-password' ||
    clean === '/auth/reset-password'
  ) {
    return '/auth';
  }
  if (clean === '/terms-of-service') return '/terms-service';
  if (clean === '/dmca' || clean === '/copyright') return '/copyright-takedown';
  if (clean === '/refund-policy') return '/refunds';
  if (clean === '/license' || clean === '/licenses') return '/licensing';
  if (clean === '/about-us') return '/about';

  // Legacy category filter URL: /{type}/filter/{slug} -> /{type}/category/{slug}
  const parsedFilter = parseCategoryFilterRoute(clean);
  if (parsedFilter?.isLegacy) {
    return `/${parsedFilter.category}/category/${parsedFilter.filterSlug}`;
  }

  return null;
}

export function resolveInitialActivePath(
  browserPathname: string,
  _savedLastActivePath?: string | null,
  _locationHash?: string
): string {
  const browserClean = normalizePathname(browserPathname || '/');
  const legacy = resolveLegacyRedirect(browserClean);
  if (legacy) {
    return legacy;
  }
  return browserClean;
}

export function shouldShowBottomNav(
  pathname: string,
  isExpandedSearch: boolean,
  isFullscreenViewer: boolean
): boolean {
  if (isExpandedSearch || isFullscreenViewer) {
    return false;
  }
  const normalized = normalizePathname(pathname);
  if (MAIN_BROWSING_PATHS.has(normalized)) {
    return true;
  }
  if (normalized === '/search') {
    return true;
  }
  return false;
}

export function shouldShowGlobalHeader(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return MAIN_BROWSING_PATHS.has(normalized);
}

export function getActiveNavTab(pathname: string): PrimaryNavTab | null {
  const normalized = normalizePathname(pathname);
  if (normalized === '/' || normalized === '/apps') return 'apps';
  if (normalized === '/games') return 'games';
  if (normalized === '/search' || normalized === '/search/results') return 'search';
  if (normalized === '/books') return 'books';
  if (normalized === '/assets') return 'assets';
  return null;
}

export function isAuthPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return normalized === '/auth' || normalized.startsWith('/auth/');
}

export function getDefaultBackFallback(pathname: string, productCategory?: string): string {
  const normalized = normalizePathname(pathname);
  if (normalized === '/search/results') return '/search';
  const parsedFilter = parseCategoryFilterRoute(normalized);
  if (parsedFilter) {
    return `/${parsedFilter.category}`;
  }
  const parsedCreator = parseCreatorRoute(normalized);
  if (parsedCreator) {
    return parsedCreator.kind === 'author' ? '/books' : '/apps';
  }
  const parsedProduct = parseProductRoute(normalized);
  if (parsedProduct) {
    const resolvedCategory = parsedProduct.category ?? productCategory;
    if (
      resolvedCategory === 'apps' ||
      resolvedCategory === 'games' ||
      resolvedCategory === 'books' ||
      resolvedCategory === 'assets'
    ) {
      return `/${resolvedCategory}`;
    }
    return DEFAULT_HOME_PATH;
  }
  if (
    normalized === '/settings' ||
    normalized === '/downloads' ||
    normalized === '/purchases' ||
    normalized === '/wishlist'
  ) {
    return '/account';
  }
  if (normalized === '/account') return DEFAULT_HOME_PATH;
  if (normalized === '/auth') return DEFAULT_HOME_PATH;
  if (normalized === '/auth/verify') return '/auth';
  if (normalized === '/auth/getting-started') return '/auth/verify';
  if (normalized === '/auth/security') return '/auth';
  if (normalized.startsWith(`${ADMIN_BASE_PATH}/products/`)) {
    return `${ADMIN_BASE_PATH}/products`;
  }
  if (normalized.startsWith(`${ADMIN_BASE_PATH}/`)) {
    return `${ADMIN_BASE_PATH}/dashboard`;
  }
  if (PUBLIC_TRUST_PATHS.has(normalized)) {
    return DEFAULT_HOME_PATH;
  }
  return DEFAULT_HOME_PATH;
}

export interface InAppHistoryState {
  entries: string[];
  index: number;
}

export function createInitialHistory(initialPath: string): InAppHistoryState {
  return {
    entries: [normalizePathname(initialPath)],
    index: 0,
  };
}

export function pushHistoryEntry(
  state: InAppHistoryState,
  target: string
): { state: InAppHistoryState; changed: boolean } {
  const clean = normalizePathname(target);
  if (clean === state.entries[state.index]) {
    return { state, changed: false };
  }
  const nextEntries = [...state.entries.slice(0, state.index + 1), clean];
  return {
    state: {
      entries: nextEntries,
      index: nextEntries.length - 1,
    },
    changed: true,
  };
}

export function replaceHistoryEntry(
  state: InAppHistoryState,
  target: string
): InAppHistoryState {
  const clean = normalizePathname(target);
  const nextEntries = [...state.entries];
  nextEntries[state.index] = clean;
  return {
    entries: nextEntries,
    index: state.index,
  };
}

export function syncPopHistoryEntry(
  state: InAppHistoryState,
  poppedPath: string,
  stateIndex?: number
): InAppHistoryState {
  const clean = normalizePathname(poppedPath);
  if (
    typeof stateIndex === 'number' &&
    Number.isInteger(stateIndex) &&
    stateIndex >= 0 &&
    stateIndex < state.entries.length
  ) {
    const nextEntries = [...state.entries];
    nextEntries[stateIndex] = clean;
    return {
      entries: nextEntries,
      index: stateIndex,
    };
  }
  if (state.index > 0 && state.entries[state.index - 1] === clean) {
    return {
      entries: state.entries,
      index: state.index - 1,
    };
  }
  if (state.index + 1 < state.entries.length && state.entries[state.index + 1] === clean) {
    return {
      entries: state.entries,
      index: state.index + 1,
    };
  }
  return createInitialHistory(clean);
}

export interface BackActionResult {
  type: 'history-back' | 'navigate';
  target: string;
  replace: boolean;
}

export function resolveBackAction(
  state: InAppHistoryState,
  currentPath: string,
  options?: { fallback?: string; preferTarget?: string; productCategory?: string }
): BackActionResult {
  const normalizedCurrent = normalizePathname(currentPath);
  const fallback = options?.fallback
    ? normalizePathname(options.fallback)
    : getDefaultBackFallback(normalizedCurrent, options?.productCategory);

  if (options?.preferTarget) {
    const preferred = normalizePathname(options.preferTarget);
    if (state.index > 0 && state.entries[state.index - 1] === preferred) {
      return { type: 'history-back', target: preferred, replace: false };
    }
    return { type: 'navigate', target: preferred, replace: true };
  }

  if (state.index > 0) {
    const prev = state.entries[state.index - 1];
    // Never bounce a user leaving a non-auth route backwards into an auth/login/OTP page
    if (!isAuthPath(normalizedCurrent) && isAuthPath(prev)) {
      for (let i = state.index - 1; i >= 0; i -= 1) {
        const candidate = state.entries[i];
        if (!isAuthPath(candidate) && candidate !== normalizedCurrent) {
          return { type: 'navigate', target: candidate, replace: true };
        }
      }
      return { type: 'navigate', target: fallback, replace: true };
    }

    if (prev !== normalizedCurrent) {
      return { type: 'history-back', target: prev, replace: false };
    }
  }

  return { type: 'navigate', target: fallback, replace: true };
}
