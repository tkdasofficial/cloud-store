'use client';

import React, { useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { resolveRouteSeo, SITE_SEO_CONFIG } from '../config/siteSeo';
import { normalizePathname } from '../utils/navigation';
import { parseProductRoute } from '../utils/productUrl';
import { parseCategoryFilterRoute, getCategoryFilterOptions, resolveFilterNameFromSlug } from '../utils/catalogFilters';
import { parseCreatorRoute } from '../utils/productUrl';
import { isAdminPath } from '../utils/navigation';
import { trackPageView } from '../utils/analytics';

const MANAGED_ATTR = 'data-heaven-seo';

function upsertMetaTag(
  selectorAttr: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  const existing = document.head.querySelector<HTMLMetaElement>(
    `meta[${selectorAttr}="${attrValue}"]`
  );
  if (!content) {
    if (existing) existing.remove();
    return;
  }
  const el = existing ?? document.createElement('meta');
  el.setAttribute(selectorAttr, attrValue);
  el.setAttribute(MANAGED_ATTR, 'true');
  el.setAttribute('content', content);
  if (!existing) {
    document.head.appendChild(el);
  }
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
  document
    .querySelectorAll('script[data-heaven-seo-schema="true"]')
    .forEach((node) => node.remove());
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

function removeSocialAndSeoTagsForAdmin(): void {
  const selectors = [
    'meta[name="description"]',
    'meta[name="keywords"]',
    'meta[name="author"]',
    'meta[property^="og:"]',
    'meta[name^="twitter:"]',
    'link[rel="canonical"]',
    '#heaven-route-jsonld',
  ];
  for (const sel of selectors) {
    document.head.querySelectorAll(sel).forEach((node) => node.remove());
  }
}

export const RouteSeoManager: React.FC = () => {
  const {
    pathname,
    getProductById,
    publishedProducts,
    categoryConfig,
    productRatings,
    searchState,
    resolvedTheme,
    storeConfig,
  } = useStore();

  const normalized = normalizePathname(pathname);
  const parsedProduct = parseProductRoute(normalized);
  const product = parsedProduct ? getProductById(parsedProduct.identifier) : undefined;
  const parsedFilter = parseCategoryFilterRoute(normalized);
  const parsedCreator = parseCreatorRoute(normalized);

  const categoryOptions = parsedFilter
    ? getCategoryFilterOptions(
        parsedFilter.category,
        publishedProducts,
        categoryConfig[parsedFilter.category] ?? []
      )
    : [];
  const categoryLabel = parsedFilter
    ? resolveFilterNameFromSlug(parsedFilter.filterSlug, categoryOptions)
    : undefined;

  const creatorName = parsedCreator
    ? publishedProducts.find((p) => {
        const clean = p.developerOrAuthor
          .trim()
          .toLowerCase()
          .replace(/&/g, ' and ')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        return clean === parsedCreator.slug;
      })?.developerOrAuthor
    : undefined;

  const ratingInfo = product ? productRatings[product.id] : undefined;

  const initialMountRef = useRef(true);
  const initialPathRef = useRef(normalized);

  useEffect(() => {
    upsertMetaTag(
      'name',
      'theme-color',
      resolvedTheme === 'dark'
        ? SITE_SEO_CONFIG.themeColorDark
        : SITE_SEO_CONFIG.themeColorLight
    );

    if (initialMountRef.current) {
      initialMountRef.current = false;
      if (!isAdminPath(normalized)) {
        trackPageView(normalized, document.title);
      }
      return;
    }

    // Only rewrite head metadata when navigating client-side to a different route
    if (normalized === initialPathRef.current) return;
    initialPathRef.current = '';

    const seo = resolveRouteSeo(normalized, {
      product,
      categoryLabel,
      categoryOptions,
      creatorName,
      reviewSummary:
        ratingInfo && ratingInfo.count > 0
          ? { average: ratingInfo.average, count: ratingInfo.count }
          : null,
      searchQuery: normalized === '/search/results' ? searchState.query : undefined,
      origin: typeof window !== 'undefined' ? window.location.origin : '',
      storeConfig,
    });

    document.title = seo.title;

    if (seo.isAdmin) {
      removeSocialAndSeoTagsForAdmin();
      upsertMetaTag('name', 'robots', 'noindex, nofollow');
      return;
    }

    // Optional Search Console & Bing Webmaster verification tags from env vars
    const googleVerify = String(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? '').trim();
    const bingVerify = String(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ?? '').trim();
    if (googleVerify) upsertMetaTag('name', 'google-site-verification', googleVerify);
    if (bingVerify) upsertMetaTag('name', 'msvalidate.01', bingVerify);

    upsertMetaTag('name', 'description', seo.description);
    upsertMetaTag('name', 'keywords', '');
    upsertMetaTag('name', 'author', SITE_SEO_CONFIG.brandName);
    upsertMetaTag('name', 'robots', seo.robots);

    if (seo.noSocialTags) {
      upsertMetaTag('property', 'og:type', '');
      upsertMetaTag('property', 'og:title', '');
      upsertMetaTag('property', 'og:description', '');
      upsertMetaTag('property', 'og:site_name', '');
      upsertMetaTag('property', 'og:image', '');
      upsertMetaTag('property', 'og:image:width', '');
      upsertMetaTag('property', 'og:image:height', '');
      upsertMetaTag('property', 'og:image:type', '');
      upsertMetaTag('property', 'og:image:alt', '');
      upsertMetaTag('property', 'og:url', '');
      upsertMetaTag('name', 'twitter:card', '');
      upsertMetaTag('name', 'twitter:title', '');
      upsertMetaTag('name', 'twitter:description', '');
      upsertMetaTag('name', 'twitter:image', '');
      upsertMetaTag('name', 'twitter:image:alt', '');
    } else {
      upsertMetaTag('property', 'og:type', seo.ogType);
      upsertMetaTag('property', 'og:locale', seo.ogLocale);
      upsertMetaTag('property', 'og:title', seo.ogTitle);
      upsertMetaTag('property', 'og:description', seo.ogDescription);
      upsertMetaTag('property', 'og:site_name', seo.ogSiteName);
      upsertMetaTag('property', 'og:image', seo.ogImage);
      upsertMetaTag('property', 'og:image:width', seo.ogImageWidth ? String(seo.ogImageWidth) : '');
      upsertMetaTag('property', 'og:image:height', seo.ogImageHeight ? String(seo.ogImageHeight) : '');
      upsertMetaTag('property', 'og:image:type', seo.ogImageType);
      upsertMetaTag('property', 'og:image:alt', seo.ogImageAlt);
      upsertMetaTag('property', 'og:url', seo.canonicalUrl);

      upsertMetaTag('name', 'twitter:card', seo.twitterCard);
      upsertMetaTag('name', 'twitter:title', seo.twitterTitle);
      upsertMetaTag('name', 'twitter:description', seo.twitterDescription);
      upsertMetaTag('name', 'twitter:image', seo.twitterImage);
      upsertMetaTag('name', 'twitter:image:alt', seo.twitterImageAlt);
    }

    upsertCanonicalLink(seo.canonicalUrl);
    upsertJsonLd(seo.schemaOrg);

    if (!isAdminPath(normalized)) {
      trackPageView(normalized, seo.title);
    }
  }, [
    normalized,
    product,
    categoryLabel,
    categoryOptions,
    creatorName,
    ratingInfo,
    searchState.query,
    resolvedTheme,
    storeConfig,
  ]);

  return null;
};
