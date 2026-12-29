import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { EditorialHeroGrid, ProductCard } from '../components/ProductCard';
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
    navigate,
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
    <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-3 sm:px-6 sm:pt-4 lg:px-8">
      <h1 className="sr-only">Games</h1>
      <div className="mb-4 sm:mb-5">
        <CategoryFilterBar
          options={filterOptions}
          activeFilter={activeGenre}
          onSelect={(genre) => setCategoryFilter('games', genre)}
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
            <SectionHeader
              title={activeGenre === 'For You' ? 'All Games' : activeGenre}
              subtitle={
                filteredGames.length > 0
                  ? `${filteredGames.length} ${filteredGames.length === 1 ? 'game' : 'games'}`
                  : undefined
              }
            />
            {filteredGames.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title={
                  activeGenre === 'For You'
                    ? 'No games published yet'
                    : `No games in ${activeGenre}`
                }
                description={
                  activeGenre === 'For You'
                    ? 'New games will appear here as soon as they are published.'
                    : 'No published titles match this genre yet.'
                }
                actionLabel={activeGenre === 'For You' ? 'Explore Apps' : 'Show All Games'}
                onAction={
                  activeGenre === 'For You'
                    ? () => navigate('/apps')
                    : () => setCategoryFilter('games', 'For You')
                }
              />
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {filteredGames.map((game) => (
                  <ProductCard key={game.id} product={game} variant="game" />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
};
