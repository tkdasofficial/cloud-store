export type PrimaryNavTab = 'apps' | 'games' | 'search' | 'books' | 'assets';

const MAIN_BROWSING_PATHS = new Set(['/', '/apps', '/games', '/books', '/assets']);

export function normalizePathname(pathname: string): string {
  if (!pathname) return '/';
  const cleaned = pathname.split('?')[0].replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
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
