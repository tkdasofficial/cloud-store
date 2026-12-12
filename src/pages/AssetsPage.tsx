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

  const featuredAssets = useMemo(
    () => publishedProducts.filter((p) => p.category === 'assets' && p.featured).slice(0, 12),
    [publishedProducts]
  );

  const filteredAssets = useMemo(
    () =>
      filterAndSortCategoryProducts(
        publishedProducts,
        'assets',
        activeType,
        downloads,
        purchases
      ).filter((p) => p.category === 'assets'),
    [publishedProducts, activeType, downloads, purchases]
  );

  return (
    <main className="mx-auto max-w-6xl px-4 pb-28 pt-3 sm:px-6 sm:pt-4">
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
          {activeType === 'For You' && featuredAssets.length > 0 && (
            <section className="py-4 sm:py-5">
              <SectionHeader title="Spotlight" />
              <div className="mt-3 flex gap-3.5 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar">
                {featuredAssets.map((asset) => (
                  <div key={asset.id} className="w-[244px] shrink-0 snap-start sm:w-[272px]">
                    <ProductCard product={asset} variant="asset" />
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="pt-4 sm:pt-5">
            <SectionHeader title={activeType === 'For You' ? 'All assets' : activeType} />
            {filteredAssets.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title={`No assets in ${activeType}`}
                description="No published digital assets match this category yet."
                actionLabel="Back to For You"
                onAction={() => setCategoryFilter('assets', 'For You')}
              />
            ) : (
              <div className="mt-3 flex gap-3.5 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar">
                {filteredAssets.map((asset) => (
                  <div key={asset.id} className="w-[244px] shrink-0 snap-start sm:w-[272px]">
                    <ProductCard product={asset} variant="asset" />
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
};
