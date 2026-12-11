import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { CatalogStatePlaceholder, SectionHeader } from '../components/StorePrimitives';
import { CategoryFilterBar } from '../components/CategoryFilterBar';
import {
  filterAndSortCategoryProducts,
  getCategoryFilterOptions,
} from '../utils/catalogFilters';

export const AssetsPage: React.FC = () => {
  const {
    publishedProducts,
    collections,
    downloads,
    purchases,
    catalogLoading,
    catalogError,
    reloadCatalog,
    categoryConfig,
    categoryFilters,
    setCategoryFilter,
  } = useStore();

  const activeType = categoryFilters.assets || 'For You';

  const filterOptions = useMemo(
    () => getCategoryFilterOptions('assets', publishedProducts, categoryConfig.assets),
    [publishedProducts, categoryConfig.assets]
  );

  const assetCollection = collections.find((c) => c.category === 'assets');

  const filteredAssets = useMemo(
    () =>
      filterAndSortCategoryProducts(
        publishedProducts,
        'assets',
        activeType,
        downloads,
        purchases
      ),
    [publishedProducts, activeType, downloads, purchases]
  );

  return (
    <main className="mx-auto max-w-6xl px-[18px] pb-28 pt-2.5 sm:px-5 sm:pt-3">
      <h1 className="sr-only">Digital Assets</h1>

      <CategoryFilterBar
        options={filterOptions}
        activeFilter={activeType}
        onSelect={(type) => setCategoryFilter('assets', type)}
        ariaLabel="Filter digital assets by type"
      />

      {catalogLoading ? (
        <CatalogStatePlaceholder mode="loading" title="Loading digital assets" />
      ) : catalogError ? (
        <CatalogStatePlaceholder
          mode="error"
          title="Unable to load digital assets"
          description={catalogError}
          actionLabel="Retry"
          onAction={reloadCatalog}
        />
      ) : (
        <>
          {activeType === 'For You' && assetCollection && (
            <section className="border-b border-[#E5E5E5] py-4 dark:border-[#252525] sm:py-5">
              <div className="overflow-hidden rounded-3xl border border-[#E5E5E5] bg-[#111111] text-white dark:border-[#252525] md:grid md:grid-cols-12">
                <div className="aspect-[16/9] md:col-span-6 md:aspect-auto md:min-h-[228px]">
                  <img
                    src={assetCollection.heroImageUrl}
                    alt={assetCollection.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-col justify-center p-4 sm:p-6 md:col-span-6">
                  <p className="text-[12px] font-medium text-[#A3A3A3]">
                    {assetCollection.subtitle}
                  </p>
                  <h2 className="mt-1 text-[21px] font-semibold leading-tight tracking-[-0.02em] text-white sm:text-[22px]">
                    {assetCollection.title}
                  </h2>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#CCCCCC]">
                    {assetCollection.description}
                  </p>
                </div>
              </div>
            </section>
          )}

          <section className="pt-4 sm:pt-5">
            <SectionHeader title={activeType === 'For You' ? 'Catalog' : activeType} />
            {filteredAssets.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title={`No assets in ${activeType}`}
                description="No published digital assets match this category yet."
                actionLabel="Back to For You"
                onAction={() => setCategoryFilter('assets', 'For You')}
              />
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredAssets.map((asset) => (
                  <ProductCard key={asset.id} product={asset} variant="asset" />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
};
