export type PrimaryNavTab = 'apps' | 'games' | 'search' | 'books' | 'assets';

export const LAST_ACTIVE_PAGE_STORAGE_KEY = 'heaven_store_last_active_page_v1';

const MAIN_BROWSING_PATHS = new Set(['/', '/apps', '/games', '/books', '/assets']);

export function normalizePathname(pathname: string): string {
  if (!pathname) return '/';
  const cleaned = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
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
    clean === '/privacy-policy' ||
    clean === '/terms-of-service' ||
    clean === '/contact'
  ) {
    return true;
  }
  if (clean.startsWith('/product/') && clean.length > '/product/'.length) {
    return true;
  }
  return false;
}

export function resolveInitialActivePath(
  browserPathname: string,
  savedLastActivePath: string | null | undefined,
  locationHash?: string
): string {
  const browserClean = normalizePathname(browserPathname || '/');
  if (locationHash && locationHash.includes('type=recovery')) {
    return browserClean;
  }
  if (browserClean === '/' && savedLastActivePath) {
    const savedClean = normalizePathname(savedLastActivePath);
    if (isRestorableActiveRoute(savedClean)) {
      return savedClean;
    }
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
  if (normalized === '/apps') return 'apps';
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
  if (normalized.startsWith('/product/')) {
    if (
      productCategory === 'apps' ||
      productCategory === 'games' ||
      productCategory === 'books' ||
      productCategory === 'assets'
    ) {
      return `/${productCategory}`;
    }
    return '/';
  }
  if (
    normalized === '/settings' ||
    normalized === '/downloads' ||
    normalized === '/purchases' ||
    normalized === '/wishlist'
  ) {
    return '/account';
  }
  if (normalized === '/account') return '/';
  if (normalized === '/auth') return '/account';
  if (normalized === '/auth/login' || normalized === '/auth/signup') return '/auth';
  if (normalized === '/auth/verify') return '/auth/signup';
  if (normalized === '/auth/forgot-password') return '/auth/login';
  if (normalized === '/auth/reset-password') return '/auth/forgot-password';
  if (normalized === '/auth/security') return '/auth';
  if (normalized.startsWith('/admin/products/')) return '/admin/products';
  if (normalized.startsWith('/admin/')) return '/admin/dashboard';
  if (
    normalized === '/privacy-policy' ||
    normalized === '/terms-of-service' ||
    normalized === '/contact'
  ) {
    return '/';
  }
  return '/';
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
