import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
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

  const featuredBooks = useMemo(() => books.filter((b) => b.featured), [books]);

  const filteredBooks = useMemo(
    () =>
      filterAndSortCategoryProducts(
        publishedProducts,
        'books',
        activeCategory,
        downloads,
        purchases
      ),
    [publishedProducts, activeCategory, downloads, purchases]
  );

  return (
    <main className="mx-auto max-w-6xl px-[18px] pb-28 pt-2.5 sm:px-5 sm:pt-3">
      <h1 className="sr-only">Books</h1>

      <CategoryFilterBar
        options={filterOptions}
        activeFilter={activeCategory}
        onSelect={(cat) => setCategoryFilter('books', cat)}
        ariaLabel="Filter books by category"
      />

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
        <>
          {activeCategory === 'For You' && featuredBooks.length > 0 && (
            <section className="border-b border-[#E5E5E5] py-4 dark:border-[#252525] sm:py-5">
              <SectionHeader title="Featured reads" />
              <div className="mt-3 flex gap-3.5 overflow-x-auto pb-1 no-scrollbar md:grid md:grid-cols-3 md:overflow-visible lg:grid-cols-4">
                {featuredBooks.map((book) => (
                  <div key={book.id} className="w-[178px] shrink-0 sm:w-[205px] md:w-auto">
                    <ProductCard product={book} variant="book" />
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="pt-4 sm:pt-5">
            <SectionHeader title={activeCategory === 'For You' ? 'Catalog' : activeCategory} />
            {filteredBooks.length === 0 ? (
              <CatalogStatePlaceholder
                mode="empty"
                title={`No books in ${activeCategory}`}
                description="No published monographs or guides match this category yet."
                actionLabel="Back to For You"
                onAction={() => setCategoryFilter('books', 'For You')}
              />
            ) : activeCategory === 'Popular' ? (
              <div className="mt-2.5 divide-y divide-[#E5E5E5] border-t border-[#E5E5E5] dark:divide-[#252525] dark:border-[#252525]">
                {filteredBooks.map((book, idx) => (
                  <ProductCard key={book.id} product={book} variant="ranked" rank={idx + 1} />
                ))}
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
                {filteredBooks.map((book) => (
                  <ProductCard key={book.id} product={book} variant="book" />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
};
