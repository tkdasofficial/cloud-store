import React from 'react';
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { CloudStoreShell } from '../components/CloudStoreShell';
import { JsonLdScript } from '../components/JsonLdScript';
import {
  fetchProductReviewsForSeo,
  fetchPublicStoreSnapshot,
  findProductInSnapshot,
  getRequestSiteInfo,
  resolveRouteSeo,
  toNextMetadata,
} from './seoServer';
import type { ProductCategory } from '../types/store';
import { getCategoryFilterOptions, resolveFilterNameFromSlug } from '../utils/catalogFilters';
import { getProductPath, slugifySegment } from '../utils/productUrl';

export async function generateStaticRouteMetadata(
  pathname: string,
  options?: { forceNoindex?: boolean; searchQuery?: string; pageNumber?: number }
): Promise<Metadata> {
  const [{ isPreview, originForSeo }, snapshot] = await Promise.all([
    getRequestSiteInfo(),
    fetchPublicStoreSnapshot(),
  ]);
  const seo = resolveRouteSeo(pathname, {
    origin: originForSeo,
    storeConfig: snapshot.storeConfig,
    searchQuery: options?.searchQuery,
    pageNumber: options?.pageNumber,
    forceNoindex: Boolean(options?.forceNoindex || isPreview),
  });
  return toNextMetadata(seo);
}

export async function renderStaticStoreRoute(
  pathname: string,
  options?: { forceNoindex?: boolean; searchQuery?: string; includeSchema?: boolean }
) {
  const [{ isPreview, originForSeo }, snapshot] = await Promise.all([
    getRequestSiteInfo(),
    fetchPublicStoreSnapshot(),
  ]);
  const seo = resolveRouteSeo(pathname, {
    origin: originForSeo,
    storeConfig: snapshot.storeConfig,
    searchQuery: options?.searchQuery,
    forceNoindex: Boolean(options?.forceNoindex || isPreview),
  });

  return (
    <>
      {options?.includeSchema !== false && !seo.isAdmin && (
        <JsonLdScript data={seo.schemaOrg} />
      )}
      <CloudStoreShell initialPathname={pathname} initialSnapshot={snapshot} />
    </>
  );
}

export async function generateProductRouteMetadata(
  category: ProductCategory,
  slug: string
): Promise<Metadata> {
  const cleanSlug = decodeURIComponent(slug || '');
  const pathname = `/${category}/${cleanSlug}`;
  const [{ isPreview, originForSeo }, snapshot] = await Promise.all([
    getRequestSiteInfo(),
    fetchPublicStoreSnapshot(),
  ]);
  const product = findProductInSnapshot(snapshot.products, cleanSlug);
  if (!product) {
    return toNextMetadata(
      resolveRouteSeo(pathname, {
        product: null,
        origin: originForSeo,
        storeConfig: snapshot.storeConfig,
        forceNoindex: true,
      })
    );
  }
  const canonicalPath = getProductPath(product);
  const reviewSummary = await fetchProductReviewsForSeo(product.id);
  const seo = resolveRouteSeo(canonicalPath, {
    product,
    reviewSummary,
    origin: originForSeo,
    storeConfig: snapshot.storeConfig,
    forceNoindex: isPreview,
  });
  return toNextMetadata(seo);
}

export async function renderProductStoreRoute(category: ProductCategory, slug: string) {
  const cleanSlug = decodeURIComponent(slug || '');
  const requestedPath = `/${category}/${cleanSlug}`;
  const [{ isPreview, originForSeo }, snapshot] = await Promise.all([
    getRequestSiteInfo(),
    fetchPublicStoreSnapshot(),
  ]);
  const product = findProductInSnapshot(snapshot.products, cleanSlug);
  if (!product) {
    notFound();
  }
  const canonicalPath = getProductPath(product);
  if (requestedPath !== canonicalPath) {
    permanentRedirect(canonicalPath);
  }
  const reviewSummary = await fetchProductReviewsForSeo(product.id);
  const seo = resolveRouteSeo(canonicalPath, {
    product,
    reviewSummary,
    origin: originForSeo,
    storeConfig: snapshot.storeConfig,
    forceNoindex: isPreview,
  });
  return (
    <>
      <JsonLdScript data={seo.schemaOrg} />
      <CloudStoreShell initialPathname={canonicalPath} initialSnapshot={snapshot} />
    </>
  );
}

export async function generateCategoryRouteMetadata(
  category: ProductCategory,
  filterSlug: string,
  pageParam?: string
): Promise<Metadata> {
  const cleanSlug = decodeURIComponent(filterSlug || '');
  const pathname = `/${category}/category/${cleanSlug}`;
  const [{ isPreview, originForSeo }, snapshot] = await Promise.all([
    getRequestSiteInfo(),
    fetchPublicStoreSnapshot(),
  ]);
  const opts = getCategoryFilterOptions(category, snapshot.products, snapshot.categoryConfig[category]);
  const label = resolveFilterNameFromSlug(cleanSlug, opts);
  const rawPage = Number(pageParam ?? '1');
  const pageNumber = Number.isInteger(rawPage) && rawPage > 1 ? rawPage : undefined;
  const seo = resolveRouteSeo(pathname, {
    categoryLabel: label,
    categoryOptions: opts,
    pageNumber,
    origin: originForSeo,
    storeConfig: snapshot.storeConfig,
    forceNoindex: isPreview,
  });
  return toNextMetadata(seo);
}

export async function renderCategoryStoreRoute(
  category: ProductCategory,
  filterSlug: string,
  pageParam?: string
) {
  const cleanSlug = decodeURIComponent(filterSlug || '');
  const pathname = `/${category}/category/${cleanSlug}`;
  const [{ isPreview, originForSeo }, snapshot] = await Promise.all([
    getRequestSiteInfo(),
    fetchPublicStoreSnapshot(),
  ]);
  const opts = getCategoryFilterOptions(category, snapshot.products, snapshot.categoryConfig[category]);
  const label = resolveFilterNameFromSlug(cleanSlug, opts);
  const rawPage = Number(pageParam ?? '1');
  const pageNumber = Number.isInteger(rawPage) && rawPage > 1 ? rawPage : undefined;
  const seo = resolveRouteSeo(pathname, {
    categoryLabel: label,
    categoryOptions: opts,
    pageNumber,
    origin: originForSeo,
    storeConfig: snapshot.storeConfig,
    forceNoindex: isPreview,
  });
  return (
    <>
      <JsonLdScript data={seo.schemaOrg} />
      <CloudStoreShell initialPathname={pathname} initialSnapshot={snapshot} />
    </>
  );
}

export async function generateCreatorRouteMetadata(
  kind: 'developers' | 'authors',
  slug: string
): Promise<Metadata> {
  const cleanSlug = decodeURIComponent(slug || '');
  const pathname = `/${kind}/${cleanSlug}`;
  const [{ isPreview, originForSeo }, snapshot] = await Promise.all([
    getRequestSiteInfo(),
    fetchPublicStoreSnapshot(),
  ]);
  const matched = snapshot.products.filter(
    (p) => slugifySegment(p.developerOrAuthor) === cleanSlug
  );
  if (matched.length === 0) {
    return toNextMetadata(
      resolveRouteSeo(pathname, {
        origin: originForSeo,
        storeConfig: snapshot.storeConfig,
        forceNoindex: true,
      })
    );
  }
  const seo = resolveRouteSeo(pathname, {
    creatorName: matched[0].developerOrAuthor,
    origin: originForSeo,
    storeConfig: snapshot.storeConfig,
    forceNoindex: isPreview,
  });
  return toNextMetadata(seo);
}

export async function renderCreatorStoreRoute(kind: 'developers' | 'authors', slug: string) {
  const cleanSlug = decodeURIComponent(slug || '');
  const pathname = `/${kind}/${cleanSlug}`;
  const [{ isPreview, originForSeo }, snapshot] = await Promise.all([
    getRequestSiteInfo(),
    fetchPublicStoreSnapshot(),
  ]);
  const matched = snapshot.products.filter(
    (p) => slugifySegment(p.developerOrAuthor) === cleanSlug
  );
  if (matched.length === 0) {
    notFound();
  }
  const seo = resolveRouteSeo(pathname, {
    creatorName: matched[0].developerOrAuthor,
    origin: originForSeo,
    storeConfig: snapshot.storeConfig,
    forceNoindex: isPreview,
  });
  return (
    <>
      <JsonLdScript data={seo.schemaOrg} />
      <CloudStoreShell initialPathname={pathname} initialSnapshot={snapshot} />
    </>
  );
}
