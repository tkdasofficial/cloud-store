import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { EditorialHeroGrid, ProductCard } from '../components/ProductCard';
import { CatalogStatePlaceholder, SectionHeader } from '../components/StorePrimitives';
import { CategoryFilterBar } from '../components/CategoryFilterBar';
import { PublicFooter } from '../components/PublicFooter';
import { chunkIntoTriples } from '../utils/catalog';
import {
  filterAndSortCategoryProducts,
  getCategoryFilterOptions,
  getCategoryFilterPath,
} from '../utils/catalogFilters';

interface AppsPageProps {
  isHome?: boolean;
}

export const AppsPage: React.FC<AppsPageProps> = ({ isHome = false }) => {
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

  const activeFilter = 'For You';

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

  const featuredIds = useMemo(() => new Set(featuredApps.slice(0, 2).map((p) => p.id)), [featuredApps]);

  const nonFeaturedApps = useMemo(
    () => apps.filter((p) => !featuredIds.has(p.id)),
    [apps, featuredIds]
  );

  const showTopCharts = activeFilter === 'For You' && nonFeaturedApps.length >= 4;

  const topChartColumns = useMemo(() => {
    if (!showTopCharts) return [];
    const popular = nonFeaturedApps.filter((p) => p.popular);
    const pool = popular.length > 0 ? popular : nonFeaturedApps;
    return chunkIntoTriples(pool.slice(0, 9));
  }, [showTopCharts, nonFeaturedApps]);

  const topChartIds = useMemo(() => {
    const ids = new Set<string>();
    for (const col of topChartColumns) {
      for (const item of col) ids.add(item.id);
    }
    return ids;
  }, [topChartColumns]);

  const remainingApps = useMemo(
    () =>
      activeFilter === 'For You'
        ? displayedApps.filter((p) => !featuredIds.has(p.id) && !topChartIds.has(p.id))
        : displayedApps,
    [activeFilter, displayedApps, featuredIds, topChartIds]
  );

  const showEditorial = activeFilter === 'For You' && featuredApps.length > 0;
  const showExploreAll = activeFilter !== 'For You' || remainingApps.length > 0;

  return (
    <div className="min-h-screen bg-white dark:bg-black">
    <main className="mx-auto max-w-[1200px] px-4 pb-8 pt-3 sm:px-6 sm:pt-4 lg:px-8">
      {isHome ? (
        <header className="mb-4 sm:mb-5">
          <h1 className="font-display text-[24px] font-bold leading-tight tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[28px]">
            Cloud Store by HEAVEN
          </h1>
          <p className="mt-1 max-w-[65ch] text-[14px] leading-snug text-[#6E6E73] dark:text-[#98989D]">
            Direct digital download store for free and paid apps, games, eBooks, and creative assets
            across Android, Windows, and macOS — not cloud storage.
          </p>
        </header>
      ) : (
        <h1 className="mb-3 font-display text-[24px] font-bold tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[28px]">
          Apps
        </h1>
      )}
      <div className="mb-4 sm:mb-5">
        <CategoryFilterBar
          options={filterOptions}
          activeFilter={activeFilter}
          getHref={(filter) => getCategoryFilterPath('apps', filter)}
          onSelect={(filter) => {
            if (filter.trim().toLowerCase() === 'for you') return;
            navigate(getCategoryFilterPath('apps', filter));
          }}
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
        <div className="space-y-9 sm:space-y-11">
          {showEditorial && (
            <EditorialHeroGrid products={featuredApps} label="Featured App" />
          )}

          {!showEditorial && apps.length === 0 && (
            <CatalogStatePlaceholder
              mode="empty"
              title="No apps published yet"
              description="New apps will appear here as soon as they are published."
            />
          )}

          {showTopCharts && (
            <section className="border-t border-black/[0.06] pt-7 dark:border-white/[0.08]">
              <SectionHeader
                title="Top Free Apps"
                actionLabel="See All"
                onAction={() => navigate(getCategoryFilterPath('apps', 'Top Charts'))}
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

          {showExploreAll && (
            <section className={showEditorial || showTopCharts ? 'border-t border-black/[0.06] pt-7 dark:border-white/[0.08]' : ''}>
              {activeFilter === 'For You' && (showEditorial || showTopCharts) && (
                <SectionHeader title="More Apps" />
              )}
              {remainingApps.length === 0 ? (
                <CatalogStatePlaceholder
                  mode="empty"
                  title="No apps published yet"
                  description="There are no published apps in this section yet."
                />
              ) : (
                <div
                  className={`grid grid-cols-1 gap-x-8 md:grid-cols-2 lg:grid-cols-3 ${
                    activeFilter === 'For You' && (showEditorial || showTopCharts) ? 'mt-4' : ''
                  }`}
                >
                  {remainingApps.map((app) => (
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
          )}
        </div>
      )}
    </main>
    <PublicFooter />
    </div>
  );
};
