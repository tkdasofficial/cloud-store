import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { CatalogStatePlaceholder, SectionHeader } from '../components/StorePrimitives';
import { CategoryFilterBar } from '../components/CategoryFilterBar';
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

  const featuredApps = useMemo(() => apps.filter((p) => p.featured), [apps]);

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

  return (
    <main className="mx-auto max-w-6xl px-[18px] pb-28 pt-2.5 sm:px-5 sm:pt-3">
      <h1 className="sr-only">Applications</h1>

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
            <section className="border-b border-[#E5E5E5] py-4 dark:border-[#252525] sm:py-5">
              <SectionHeader title="Spotlight" />
              <div
                className={`mt-3 flex gap-4 overflow-x-auto pb-1 no-scrollbar md:grid md:overflow-visible ${
                  featuredApps.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
                }`}
              >
                {featuredApps.map((app) => (
                  <div key={app.id} className="w-[280px] shrink-0 md:w-auto">
                    <ProductCard product={app} variant="spotlight" />
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="pt-4 sm:pt-5">
            <SectionHeader title={activeFilter === 'For You' ? 'Recommended' : activeFilter} />
            {displayedApps.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title={`No apps in ${activeFilter}`}
                description="No published applications match this category yet."
                actionLabel="Back to For You"
                onAction={() => setCategoryFilter('apps', 'For You')}
              />
            ) : (
              <div className="mt-2.5 divide-y divide-[#E5E5E5] border-t border-[#E5E5E5] dark:divide-[#252525] dark:border-[#252525]">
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
