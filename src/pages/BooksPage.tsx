import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { EditorialHeroGrid, ProductCard } from '../components/ProductCard';
import { CatalogStatePlaceholder, SectionHeader } from '../components/StorePrimitives';
import { CategoryFilterBar } from '../components/CategoryFilterBar';
import {
  filterAndSortCategoryProducts,
  getCategoryFilterOptions,
} from '../utils/catalogFilters';

export const BooksPage: React.FC = () => {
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

  const activeCategory = categoryFilters.books || 'For You';

  const filterOptions = useMemo(
    () => getCategoryFilterOptions('books', publishedProducts, categoryConfig.books),
    [publishedProducts, categoryConfig.books]
  );

  const books = useMemo(
    () => publishedProducts.filter((p) => p.category === 'books'),
    [publishedProducts]
  );

  const featuredBooks = useMemo(() => {
    const explicit = books.filter((b) => b.featured);
    if (explicit.length >= 2) return explicit.slice(0, 4);
    return [...explicit, ...books.filter((b) => !b.featured)].slice(0, 4);
  }, [books]);

  const filteredBooks = useMemo(
    () =>
      filterAndSortCategoryProducts(
        publishedProducts,
        'books',
        activeCategory,
        downloads,
        purchases
      ).filter((p) => p.category === 'books'),
    [publishedProducts, activeCategory, downloads, purchases]
  );

  const showHero = activeCategory === 'For You' && featuredBooks.length > 0;

  return (
    <main className="mx-auto max-w-[1200px] px-4 pb-28 pt-3 sm:px-6 sm:pt-4 lg:px-8">
      <h1 className="sr-only">Books</h1>
      <div className="mb-4 sm:mb-5">
        <CategoryFilterBar
          options={filterOptions}
          activeFilter={activeCategory}
          onSelect={(cat) => setCategoryFilter('books', cat)}
          ariaLabel="Filter books by category"
          layoutId="books-filter-indicator"
        />
      </div>

      {catalogLoading ? (
        <CatalogStatePlaceholder mode="loading" title="Loading books" />
      ) : catalogError ? (
        <CatalogStatePlaceholder
          mode="error"
          title="Unable to load books"
          description={catalogError}
          actionLabel="Retry"
          onAction={reloadCatalog}
        />
      ) : (
        <div className="space-y-10 sm:space-y-12">
          {showHero && <EditorialHeroGrid products={featuredBooks} label="Featured Read" />}

          <section className={showHero ? 'border-t border-black/[0.06] pt-7 dark:border-white/[0.08]' : ''}>
            <SectionHeader
              title={activeCategory === 'For You' ? 'All Books' : activeCategory}
              subtitle={
                filteredBooks.length > 0
                  ? `${filteredBooks.length} ${filteredBooks.length === 1 ? 'book' : 'books'}`
                  : undefined
              }
            />
            {filteredBooks.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title={
                  activeCategory === 'For You'
                    ? 'No books published yet'
                    : `No books in ${activeCategory}`
                }
                description={
                  activeCategory === 'For You'
                    ? 'Books, guides, and digital publications will appear here once published.'
                    : 'No published books match this category yet.'
                }
                actionLabel={activeCategory === 'For You' ? 'Explore Apps' : 'Show All Books'}
                onAction={
                  activeCategory === 'For You'
                    ? () => navigate('/apps')
                    : () => setCategoryFilter('books', 'For You')
                }
              />
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5">
                {filteredBooks.map((book) => (
                  <ProductCard key={book.id} product={book} variant="book" />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
};
