import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { EditorialHeroGrid, ProductCard } from '../components/ProductCard';
import { CatalogStatePlaceholder, SectionHeader } from '../components/StorePrimitives';
import { CategoryFilterBar } from '../components/CategoryFilterBar';
import { PublicFooter } from '../components/PublicFooter';
import {
  filterAndSortCategoryProducts,
  getCategoryFilterOptions,
  getCategoryFilterPath,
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
    navigate,
  } = useStore();

  const activeType = 'For You';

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
    <div className="min-h-screen bg-white dark:bg-black">
    <main className="mx-auto max-w-[1200px] px-4 pb-8 pt-3 sm:px-6 sm:pt-4 lg:px-8">
      <h1 className="mb-3 font-display text-[24px] font-bold tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[28px]">
        Digital Assets
      </h1>
      <div className="mb-4 sm:mb-5">
        <CategoryFilterBar
          options={filterOptions}
          activeFilter={activeType}
          getHref={(type) => getCategoryFilterPath('assets', type)}
          onSelect={(type) => {
            if (type.trim().toLowerCase() === 'for you') return;
            navigate(getCategoryFilterPath('assets', type));
          }}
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
            {showHero && <SectionHeader title="All Assets" />}
            {filteredAssets.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title="No assets published yet"
                description="3D models, UI kits, textures, and design resources will appear here once published."
                actionLabel="Explore Apps"
                onAction={() => navigate('/apps')}
              />
            ) : (
              <div
                className={`grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 ${
                  showHero ? 'mt-4' : ''
                }`}
              >
                {filteredAssets.map((asset) => (
                  <ProductCard key={asset.id} product={asset} variant="asset" />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
    <PublicFooter />
    </div>
  );
};
