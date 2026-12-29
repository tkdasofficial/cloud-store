import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { EditorialHeroGrid, ProductCard } from '../components/ProductCard';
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
    navigate,
  } = useStore();

  const activeType = categoryFilters.assets || 'For You';

  const filterOptions = useMemo(
    () => getCategoryFilterOptions('assets', publishedProducts, categoryConfig.assets),
    [publishedProducts, categoryConfig.assets]
  );

  const assets = useMemo(
    () => publishedProducts.filter((p) => p.category === 'assets'),
    [publishedProducts]
  );

  const featuredAssets = useMemo(() => {
    const explicit = assets.filter((p) => p.featured);
    if (explicit.length >= 2) return explicit.slice(0, 4);
    return [...explicit, ...assets.filter((p) => !p.featured)].slice(0, 4);
  }, [assets]);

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

  const showHero = activeType === 'For You' && featuredAssets.length > 0;

  return (
    <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-3 sm:px-6 sm:pt-4 lg:px-8">
      <h1 className="sr-only">Assets</h1>
      <div className="mb-4 sm:mb-5">
        <CategoryFilterBar
          options={filterOptions}
          activeFilter={activeType}
          onSelect={(type) => setCategoryFilter('assets', type)}
          ariaLabel="Filter digital assets by type"
          layoutId="assets-filter-indicator"
        />
      </div>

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
        <div className="space-y-10 sm:space-y-12">
          {showHero && <EditorialHeroGrid products={featuredAssets} label="Featured Asset" />}

          <section className={showHero ? 'border-t border-black/[0.06] pt-7 dark:border-white/[0.08]' : ''}>
            <SectionHeader
              title={activeType === 'For You' ? 'All Assets' : activeType}
              subtitle={
                filteredAssets.length > 0
                  ? `${filteredAssets.length} ${filteredAssets.length === 1 ? 'asset' : 'assets'}`
                  : undefined
              }
            />
            {filteredAssets.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title={
                  activeType === 'For You'
                    ? 'No assets published yet'
                    : `No assets in ${activeType}`
                }
                description={
                  activeType === 'For You'
                    ? '3D models, UI kits, textures, and design resources will appear here once published.'
                    : 'No published assets match this category yet.'
                }
                actionLabel={activeType === 'For You' ? 'Explore Apps' : 'Show All Assets'}
                onAction={
                  activeType === 'For You'
                    ? () => navigate('/apps')
                    : () => setCategoryFilter('assets', 'For You')
                }
              />
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredAssets.map((asset) => (
                  <ProductCard key={asset.id} product={asset} variant="asset" />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
};
