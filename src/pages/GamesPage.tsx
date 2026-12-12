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

  const featuredGames = useMemo(() => games.filter((g) => g.featured).slice(0, 6), [games]);
  const popularGameColumns = useMemo(() => {
    const popular = games.filter((g) => g.popular);
    return chunkIntoTriples(popular.length > 0 ? popular : games);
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

  return (
    <main className="mx-auto max-w-6xl px-4 pb-28 pt-3 sm:px-6 sm:pt-4">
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
            <section className="py-4 sm:py-5">
              <SectionHeader title="Spotlight" />
              <div className="mt-3 flex gap-3.5 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar">
                {featuredGames.map((game) => (
                  <div key={game.id} className="w-[268px] shrink-0 snap-start sm:w-[300px]">
                    <ProductCard product={game} variant="spotlight" />
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeGenre === 'For You' && popularGameColumns.length > 0 && (
            <section className="py-4 sm:py-5">
              <SectionHeader title="Recommended" />
              <div className="mt-2.5 flex gap-5 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar">
                {popularGameColumns.map((col, colIdx) => (
                  <div
                    key={`game-rec-col-${colIdx}`}
                    className="w-[88%] shrink-0 snap-start sm:w-[47%] lg:w-[44%]"
                  >
                    {col.map((game) => (
                      <ProductCard key={game.id} product={game} variant="app-row" />
                    ))}
                  </div>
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
              <div className="mt-2.5 grid grid-cols-1 gap-x-8 md:grid-cols-2">
                {filteredGames.map((game, idx) => (
                  <ProductCard key={game.id} product={game} variant="ranked" rank={idx + 1} />
                ))}
              </div>
            ) : (
              <div className="mt-2.5 grid grid-cols-1 gap-x-8 md:grid-cols-2">
                {filteredGames.map((game) => (
                  <ProductCard key={game.id} product={game} variant="app-row" />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
};
