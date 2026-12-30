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

export const GamesPage: React.FC = () => {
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

  const activeGenre = 'For You';

  const filterOptions = useMemo(
    () => getCategoryFilterOptions('games', publishedProducts, categoryConfig.games),
    [publishedProducts, categoryConfig.games]
  );

  const games = useMemo(
    () => publishedProducts.filter((p) => p.category === 'games'),
    [publishedProducts]
  );

  const featuredGames = useMemo(() => {
    const explicit = games.filter((g) => g.featured);
    if (explicit.length >= 2) return explicit.slice(0, 4);
    return [...explicit, ...games.filter((g) => !g.featured)].slice(0, 4);
  }, [games]);

  const filteredGames = useMemo(
    () =>
      filterAndSortCategoryProducts(
        publishedProducts,
        'games',
        activeGenre,
        downloads,
        purchases
      ),
    [publishedProducts, activeGenre, downloads, purchases]
  );

  const showHero = activeGenre === 'For You' && featuredGames.length > 0;

  return (
    <div className="min-h-screen bg-white dark:bg-black">
    <main className="mx-auto max-w-[1200px] px-4 pb-8 pt-3 sm:px-6 sm:pt-4 lg:px-8">
      <h1 className="mb-3 font-display text-[24px] font-bold tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[28px]">
        Games
      </h1>
      <div className="mb-4 sm:mb-5">
        <CategoryFilterBar
          options={filterOptions}
          activeFilter={activeGenre}
          getHref={(genre) => getCategoryFilterPath('games', genre)}
          onSelect={(genre) => {
            if (genre.trim().toLowerCase() === 'for you') return;
            navigate(getCategoryFilterPath('games', genre));
          }}
          ariaLabel="Filter games by category"
          layoutId="games-filter-indicator"
        />
      </div>

      {catalogLoading ? (
        <CatalogStatePlaceholder mode="loading" title="Loading games" />
      ) : catalogError ? (
        <CatalogStatePlaceholder
          mode="error"
          title="Unable to load games"
          description={catalogError}
          actionLabel="Retry"
          onAction={reloadCatalog}
        />
      ) : (
        <div className="space-y-10 sm:space-y-12">
          {showHero && <EditorialHeroGrid products={featuredGames} label="Featured Game" />}

          <section className={showHero ? 'border-t border-black/[0.06] pt-7 dark:border-white/[0.08]' : ''}>
            {showHero && <SectionHeader title="All Games" />}
            {filteredGames.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title="No games published yet"
                description="New games will appear here as soon as they are published."
                actionLabel="Explore Apps"
                onAction={() => navigate('/apps')}
              />
            ) : (
              <div
                className={`grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 ${
                  showHero ? 'mt-4' : ''
                }`}
              >
                {filteredGames.map((game) => (
                  <ProductCard key={game.id} product={game} variant="game" />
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
