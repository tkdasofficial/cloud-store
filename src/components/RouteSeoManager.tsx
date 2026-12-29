import React, { useEffect } from 'react';
import { useStore } from '../context/StoreContext';
import { resolveRouteSeo, SITE_SEO_CONFIG } from '../config/siteSeo';
import { normalizePathname } from '../utils/navigation';
import { parseProductRoute } from '../utils/productUrl';

const MANAGED_ATTR = 'data-heaven-seo';

function upsertMetaTag(
  selectorAttr: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  if (!content) {
    const existing = document.head.querySelector(`meta[${selectorAttr}="${attrValue}"]`);
    if (existing && existing.hasAttribute(MANAGED_ATTR)) {
      existing.remove();
    }
    return;
  }

  let el = document.head.querySelector<HTMLMetaElement>(
    `meta[${selectorAttr}="${attrValue}"]`
  );
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(selectorAttr, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute(MANAGED_ATTR, 'true');
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  const existing = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!href) {
    if (existing) existing.remove();
    return;
  }
  const link = existing ?? document.createElement('link');
  link.setAttribute('rel', 'canonical');
  link.setAttribute(MANAGED_ATTR, 'true');
  link.setAttribute('href', href);
  if (!existing) {
    document.head.appendChild(link);
  }
}

function upsertJsonLd(schema: Record<string, unknown> | null): void {
  const id = 'heaven-route-jsonld';
  const existing = document.getElementById(id);
  if (!schema) {
    if (existing) existing.remove();
    return;
  }
  const script = existing ?? document.createElement('script');
  script.id = id;
  script.setAttribute('type', 'application/ld+json');
  script.setAttribute(MANAGED_ATTR, 'true');
  script.textContent = JSON.stringify(schema);
  if (!existing) {
    document.head.appendChild(script);
  }
}

export const RouteSeoManager: React.FC = () => {
  const { pathname, getProductById, searchState, resolvedTheme, storeConfig } = useStore();
  const normalized = normalizePathname(pathname);
  const parsedProduct = parseProductRoute(normalized);
  const product = parsedProduct ? getProductById(parsedProduct.identifier) : undefined;

  useEffect(() => {
    const seo = resolveRouteSeo(normalized, {
      product,
      searchQuery: normalized === '/search/results' ? searchState.query : undefined,
      origin: typeof window !== 'undefined' ? window.location.origin : '',
      storeConfig,
    });

    document.title = seo.title;

    upsertMetaTag('name', 'description', seo.description);
    upsertMetaTag('name', 'keywords', seo.keywords);
    upsertMetaTag('name', 'author', SITE_SEO_CONFIG.brandName);
    upsertMetaTag('name', 'robots', seo.robots);
    upsertMetaTag(
      'name',
      'theme-color',
      resolvedTheme === 'dark'
        ? SITE_SEO_CONFIG.themeColorDark
        : SITE_SEO_CONFIG.themeColorLight
    );

    upsertMetaTag('property', 'og:type', seo.ogType);
    upsertMetaTag('property', 'og:locale', seo.ogLocale);
    upsertMetaTag('property', 'og:title', seo.ogTitle);
    upsertMetaTag('property', 'og:description', seo.ogDescription);
    upsertMetaTag('property', 'og:site_name', seo.ogSiteName);
    upsertMetaTag('property', 'og:image', seo.ogImage);
    upsertMetaTag('property', 'og:image:alt', seo.ogImageAlt);
    upsertMetaTag('property', 'og:url', seo.canonicalUrl);

    upsertMetaTag('name', 'twitter:card', seo.twitterCard);
    upsertMetaTag('name', 'twitter:title', seo.twitterTitle);
    upsertMetaTag('name', 'twitter:description', seo.twitterDescription);
    upsertMetaTag('name', 'twitter:image', seo.twitterImage);
    upsertMetaTag('name', 'twitter:image:alt', seo.twitterImageAlt);

    upsertCanonicalLink(seo.canonicalUrl);
    upsertJsonLd(seo.schemaOrg);
  }, [normalized, product, searchState.query, resolvedTheme, storeConfig]);

  return null;
};
