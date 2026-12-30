import { NextResponse, type NextRequest } from 'next/server';
import { isPreviewHost } from './config/siteSeo';
import { isAdminPath, normalizePathname, resolveLegacyRedirect } from './utils/navigation';

const PRIVATE_NOINDEX_PATHS = new Set([
  '/account',
  '/settings',
  '/downloads',
  '/purchases',
  '/wishlist',
]);

const SEARCH_NOINDEX_PATHS = new Set(['/search', '/search/results']);

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/_static/') ||
    pathname === '/favicon.ico' ||
    pathname === '/og-default.jpg' ||
    pathname === '/cloud-store-icon.png' ||
    pathname === '/manifest.webmanifest'
  ) {
    return NextResponse.next();
  }

  const reqHost = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(',')[0]
    .trim();
  const isPreview = isPreviewHost(reqHost);

  // 1. Canonical trailing-slash normalization (301 redirect non-root paths ending in '/')
  if (pathname.length > 1 && pathname.endsWith('/') && !pathname.startsWith('/api/')) {
    const cleanTarget = pathname.replace(/\/+$/, '');
    const targetUrl = new URL(`${cleanTarget}${search}`, req.url);
    const res = NextResponse.redirect(targetUrl, 301);
    if (isPreview) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return res;
  }

  const normalized = normalizePathname(pathname);

  // 2. Legacy static redirects & /{type}/filter/{slug} -> /{type}/category/{slug}
  if (!normalized.startsWith('/api/')) {
    const legacyTarget = resolveLegacyRedirect(normalized);
    if (legacyTarget && legacyTarget !== normalized) {
      const targetUrl = new URL(legacyTarget, req.url);
      const res = NextResponse.redirect(targetUrl, 301);
      if (isPreview || legacyTarget.startsWith('/auth')) {
        res.headers.set('X-Robots-Tag', 'noindex, nofollow');
      }
      return res;
    }
  }

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('x-heaven-pathname', normalized);

  const res = NextResponse.next({ request: { headers: requestHeaders } });

  // 3. Enforce X-Robots-Tag headers dynamically
  if (
    isPreview ||
    isAdminPath(normalized) ||
    normalized === '/admin' ||
    normalized.startsWith('/admin/') ||
    normalized.startsWith('/api/') ||
    normalized === '/auth' ||
    normalized.startsWith('/auth/') ||
    PRIVATE_NOINDEX_PATHS.has(normalized)
  ) {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  } else if (SEARCH_NOINDEX_PATHS.has(normalized)) {
    res.headers.set('X-Robots-Tag', 'noindex, follow');
  }

  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|assets/).*)'],
};
