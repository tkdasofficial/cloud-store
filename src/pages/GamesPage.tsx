import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { CatalogStatePlaceholder, SectionHeader } from '../components/StorePrimitives';
import { CategoryFilterBar } from '../components/CategoryFilterBar';
import {
  filterAndSortCategoryProducts,
  getCategoryFilterOptions,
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
    categoryFilters,
    setCategoryFilter,
  } = useStore();

  const activeGenre = categoryFilters.games || 'For You';

  const filterOptions = useMemo(
    () => getCategoryFilterOptions('games', publishedProducts, categoryConfig.games),
    [publishedProducts, categoryConfig.games]
  );

  const games = useMemo(
    () => publishedProducts.filter((p) => p.category === 'games'),
    [publishedProducts]
  );

  const featuredGames = useMemo(() => games.filter((g) => g.featured), [games]);
  const popularGames = useMemo(() => games.filter((g) => g.popular), [games]);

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

  return (
    <main className="mx-auto max-w-6xl px-[18px] pb-28 pt-2.5 sm:px-5 sm:pt-3">
      <h1 className="sr-only">Games</h1>

      <CategoryFilterBar
        options={filterOptions}
        activeFilter={activeGenre}
        onSelect={(genre) => setCategoryFilter('games', genre)}
        ariaLabel="Filter games by category"
      />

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
        <>
          {activeGenre === 'For You' && featuredGames.length > 0 && (
            <section className="border-b border-[#E5E5E5] py-4 dark:border-[#252525] sm:py-5">
              <SectionHeader title="Spotlight" />
              <div
                className={`mt-3 flex gap-4 overflow-x-auto pb-1 no-scrollbar md:grid md:overflow-visible ${
                  featuredGames.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
                }`}
              >
                {featuredGames.map((game) => (
                  <div key={game.id} className="w-[280px] shrink-0 md:w-auto">
                    <ProductCard product={game} variant="spotlight" />
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeGenre === 'For You' && popularGames.length > 0 && (
            <section className="border-b border-[#E5E5E5] py-4 dark:border-[#252525] sm:py-5">
              <SectionHeader title="Recommended" />
              <div className="mt-2 grid grid-cols-1 gap-x-8 divide-y divide-[#E5E5E5] dark:divide-[#252525] md:grid-cols-2 md:divide-y-0">
                {popularGames.map((game) => (
                  <ProductCard key={game.id} product={game} variant="app-row" />
                ))}
              </div>
            </section>
          )}

          <section className="pt-4 sm:pt-5">
            <SectionHeader title={activeGenre === 'For You' ? 'All games' : activeGenre} />
            {filteredGames.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title={`No games in ${activeGenre}`}
                description="No published titles match this game genre yet."
                actionLabel="Back to For You"
                onAction={() => setCategoryFilter('games', 'For You')}
              />
            ) : activeGenre === 'Top Charts' ? (
              <div className="mt-2.5 divide-y divide-[#E5E5E5] border-t border-[#E5E5E5] dark:divide-[#252525] dark:border-[#252525]">
                {filteredGames.map((game, idx) => (
                  <ProductCard key={game.id} product={game} variant="ranked" rank={idx + 1} />
                ))}
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredGames.map((game) => (
                  <ProductCard key={game.id} product={game} variant="game" />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
};
