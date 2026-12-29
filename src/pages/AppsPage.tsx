import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { EditorialHeroGrid, ProductCard } from '../components/ProductCard';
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

  const featuredApps = useMemo(() => {
    const explicit = apps.filter((p) => p.featured);
    if (explicit.length >= 2) return explicit.slice(0, 4);
    return [...explicit, ...apps.filter((p) => !p.featured)].slice(0, 4);
  }, [apps]);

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

  const topChartColumns = useMemo(() => {
    const popular = apps.filter((p) => p.popular);
    const pool = popular.length >= 6 ? popular : apps;
    return chunkIntoTriples(pool.slice(0, 9));
  }, [apps]);

  const showEditorial = activeFilter === 'For You' && featuredApps.length > 0;
  const showTopCharts = activeFilter === 'For You' && topChartColumns.length > 0;

  return (
    <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-3 sm:px-6 sm:pt-4 lg:px-8">
      <h1 className="sr-only">Apps</h1>
      <div className="mb-4 sm:mb-5">
        <CategoryFilterBar
          options={filterOptions}
          activeFilter={activeFilter}
          onSelect={(filter) => setCategoryFilter('apps', filter)}
          ariaLabel="Filter applications"
          layoutId="apps-filter-indicator"
        />
      </div>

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
        <div className="space-y-10 sm:space-y-12">
          {showEditorial && (
            <EditorialHeroGrid products={featuredApps} label="Featured App" />
          )}

          {showTopCharts && (
            <section className="border-t border-black/[0.06] pt-7 dark:border-white/[0.08]">
              <SectionHeader
                title="Top Free Apps"
                actionLabel="See All"
                onAction={() => setCategoryFilter('apps', 'Top Charts')}
              />
              <div className="mt-4 grid grid-cols-1 gap-x-8 md:grid-cols-2 lg:grid-cols-3">
                {topChartColumns.map((col, colIdx) => (
                  <div key={`top-col-${colIdx}`}>
                    {col.map((app, rowIdx) => (
                      <ProductCard
                        key={app.id}
                        product={app}
                        variant="app-row"
                        showDivider={rowIdx < col.length - 1}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="border-t border-black/[0.06] pt-7 dark:border-white/[0.08]">
            <SectionHeader
              title={activeFilter === 'For You' ? 'Explore All Apps' : activeFilter}
              subtitle={
                displayedApps.length > 0
                  ? `${displayedApps.length} ${displayedApps.length === 1 ? 'app' : 'apps'}`
                  : undefined
              }
            />
            {displayedApps.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title={`No apps in ${activeFilter}`}
                description="There are no published apps in this section yet."
                actionLabel={activeFilter !== 'For You' ? 'Show All Apps' : undefined}
                onAction={
                  activeFilter !== 'For You'
                    ? () => setCategoryFilter('apps', 'For You')
                    : undefined
                }
              />
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-x-8 md:grid-cols-2 lg:grid-cols-3">
                {displayedApps.map((app) => (
                  <ProductCard
                    key={app.id}
                    product={app}
                    variant="app-row"
                    showDivider
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
};
