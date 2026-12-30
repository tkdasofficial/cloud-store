import { isAdminPath } from './navigation';
import { isPreviewHost } from '../config/siteSeo';

type AnalyticsProvider = 'ga4' | 'plausible' | 'none';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    plausible?: (eventName: string, options?: { props?: Record<string, string | number> }) => void;
    __heavenAnalyticsInitialized?: boolean;
  }
}

function getAnalyticsConfig(): { provider: AnalyticsProvider; gaId: string; plausibleDomain: string } {
  const providerRaw = String(process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER ?? 'none')
    .trim()
    .toLowerCase();
  const gaId = String(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '').trim();
  const plausibleDomain = String(process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? '').trim();

  if (providerRaw === 'ga4' && gaId) {
    return { provider: 'ga4', gaId, plausibleDomain: '' };
  }
  if (providerRaw === 'plausible' && plausibleDomain) {
    return { provider: 'plausible', gaId: '', plausibleDomain };
  }
  return { provider: 'none', gaId: '', plausibleDomain: '' };
}

function ensureInitialized(): AnalyticsProvider {
  if (typeof window === 'undefined') return 'none';
  if (isPreviewHost(window.location.host)) return 'none';
  if (isAdminPath(window.location.pathname)) return 'none';

  const cfg = getAnalyticsConfig();
  if (cfg.provider === 'none') return 'none';

  if (!window.__heavenAnalyticsInitialized) {
    window.__heavenAnalyticsInitialized = true;
    if (cfg.provider === 'ga4') {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer?.push(args);
      };
      window.gtag('js', new Date());
      window.gtag('config', cfg.gaId, { send_page_view: false });

      const script = document.createElement('script');
      script.async = true;
      script.defer = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cfg.gaId)}`;
      document.head.appendChild(script);
    } else if (cfg.provider === 'plausible') {
      const script = document.createElement('script');
      script.defer = true;
      script.setAttribute('data-domain', cfg.plausibleDomain);
      script.src = 'https://plausible.io/js/script.js';
      document.head.appendChild(script);
    }
  }

  return cfg.provider;
}

export function trackPageView(path: string, title?: string): void {
  if (typeof window === 'undefined' || isAdminPath(path)) return;
  const provider = ensureInitialized();
  if (provider === 'ga4' && window.gtag) {
    window.gtag('event', 'page_view', {
      page_path: path,
      page_title: title || document.title,
    });
  } else if (provider === 'plausible' && window.plausible) {
    window.plausible('pageview');
  }
}

export function trackStoreEvent(
  eventName: 'search' | 'download' | 'purchase' | 'view_item',
  props: Record<string, string | number>
): void {
  if (typeof window === 'undefined' || isAdminPath(window.location.pathname)) return;
  const provider = ensureInitialized();
  if (provider === 'ga4' && window.gtag) {
    window.gtag('event', eventName, props);
  } else if (provider === 'plausible' && window.plausible) {
    window.plausible(eventName, { props });
  }
}
