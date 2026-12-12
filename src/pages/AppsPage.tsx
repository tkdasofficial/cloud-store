import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { CatalogStatePlaceholder, SectionHeader } from '../components/StorePrimitives';
import { CategoryFilterBar } from '../components/CategoryFilterBar';
import { chunkIntoTriples } from '../utils/catalog';
import {
  filterAndSortCategoryProducts,
  getCategoryFilterOptions,
} from '../utils/catalogFilters';

export const AppsPage: React.FC = () => {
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

  const activeFilter = categoryFilters.apps || 'For You';

  const filterOptions = useMemo(
    () => getCategoryFilterOptions('apps', publishedProducts, categoryConfig.apps),
    [publishedProducts, categoryConfig.apps]
  );

  const apps = useMemo(
    () => publishedProducts.filter((p) => p.category === 'apps'),
    [publishedProducts]
  );

  const featuredApps = useMemo(() => apps.filter((p) => p.featured).slice(0, 6), [apps]);

  const displayedApps = useMemo(
    () =>
      filterAndSortCategoryProducts(
        publishedProducts,
        'apps',
        activeFilter,
        downloads,
        purchases
      ),
    [publishedProducts, activeFilter, downloads, purchases]
  );

  const recommendedColumns = useMemo(
    () => chunkIntoTriples(displayedApps),
    [displayedApps]
  );

  return (
    <main className="mx-auto max-w-6xl px-4 pb-28 pt-3 sm:px-6 sm:pt-4">
      <CategoryFilterBar
        options={filterOptions}
        activeFilter={activeFilter}
        onSelect={(filter) => setCategoryFilter('apps', filter)}
        ariaLabel="Filter applications"
      />

      {catalogLoading ? (
        <CatalogStatePlaceholder mode="loading" title="Loading applications" />
      ) : catalogError ? (
        <CatalogStatePlaceholder
          mode="error"
          title="Unable to load applications"
          description={catalogError}
          actionLabel="Retry"
          onAction={reloadCatalog}
        />
      ) : (
        <>
          {activeFilter === 'For You' && featuredApps.length > 0 && (
            <section className="py-4 sm:py-5">
              <SectionHeader title="Spotlight" />
              <div className="mt-3 flex gap-3.5 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar">
                {featuredApps.map((app) => (
                  <div key={app.id} className="w-[268px] shrink-0 snap-start sm:w-[300px]">
                    <ProductCard product={app} variant="spotlight" />
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeFilter === 'For You' && recommendedColumns.length > 0 && (
            <section className="py-4 sm:py-5">
              <SectionHeader title="Recommended" />
              <div className="mt-2.5 flex gap-5 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar">
                {recommendedColumns.map((col, colIdx) => (
                  <div
                    key={`app-rec-col-${colIdx}`}
                    className="w-[88%] shrink-0 snap-start sm:w-[47%] lg:w-[44%]"
                  >
                    {col.map((app) => (
                      <ProductCard key={app.id} product={app} variant="app-row" />
                    ))}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="pt-4 sm:pt-5">
            <SectionHeader title={activeFilter === 'For You' ? 'All apps' : activeFilter} />
            {displayedApps.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title={`No apps in ${activeFilter}`}
                description="No published applications match this category yet."
                actionLabel="Back to For You"
                onAction={() => setCategoryFilter('apps', 'For You')}
              />
            ) : (
              <div className="mt-2.5 grid grid-cols-1 gap-x-8 md:grid-cols-2">
                {displayedApps.map((app, idx) => (
                  <ProductCard
                    key={app.id}
                    product={app}
                    variant={activeFilter === 'Top Charts' ? 'ranked' : 'app-row'}
                    rank={activeFilter === 'Top Charts' ? idx + 1 : undefined}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
};
