import React, { useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { searchProducts } from '../utils/search';
import { ProductCard } from '../components/ProductCard';
import { CategoryFilterBar } from '../components/CategoryFilterBar';
import type { ProductCategory } from '../types/store';

export const SearchResultsPage: React.FC = () => {
  const {
    publishedProducts,
    searchState,
    setSearchState,
    addRecentSearch,
    navigate,
  } = useStore();

  const [localInput, setLocalInput] = useState(searchState.query);

  const availableFormats = useMemo(() => {
    const set = new Set<string>();
    publishedProducts.forEach((p) => {
      if (searchState.filters.category === 'all' || p.category === searchState.filters.category) {
        p.formats.forEach((f) => set.add(f));
      }
    });
    return ['all', ...Array.from(set).sort()];
  }, [publishedProducts, searchState.filters.category]);

  const results = useMemo(
    () => searchProducts(publishedProducts, searchState.query, searchState.filters),
    [publishedProducts, searchState.query, searchState.filters]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = localInput.trim();
    if (clean) addRecentSearch(clean);
    setSearchState((prev) => ({
      ...prev,
      query: clean,
      scrollY: 0,
    }));
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#090909]">
      {/* Sticky Secondary Header (Bottom Nav is hidden on Search Results) */}
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#252525] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-[18px] sm:px-5">
          <button
            type="button"
            onClick={() => navigate('/search')}
            aria-label="Back to Search"
            className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#252525]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <form onSubmit={handleSearchSubmit} className="flex-1" role="search">
            <label htmlFor="search-results-input" className="sr-only">
              Refine search query
            </label>
            <div className="flex h-11 items-center gap-2 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 dark:border-[#252525] dark:bg-[#191919]">
              <Search className="h-4 w-4 shrink-0 text-[#888888]" />
              <input
                id="search-results-input"
                type="search"
                value={localInput}
                onChange={(e) => setLocalInput(e.target.value)}
                placeholder="Search across all categories..."
                className="w-full bg-transparent text-sm text-[#090909] placeholder-[#888888] focus:outline-none dark:text-white"
              />
            </div>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-[18px] pb-16 pt-4 sm:px-5">
        <div className="flex flex-col gap-3 border-b border-[#E5E5E5] pb-4 dark:border-[#252525]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#090909] dark:text-white sm:text-[22px]">
              {searchState.query ? `Results for "${searchState.query}"` : 'All Results'}
            </h1>
            <span className="font-mono-tabular text-[12px] text-[#888888]">
              {results.length} {results.length === 1 ? 'result' : 'results'}
            </span>
          </div>

          <CategoryFilterBar
            options={[
              { id: 'all', label: 'All' },
              { id: 'apps', label: 'Apps' },
              { id: 'games', label: 'Games' },
              { id: 'books', label: 'Books' },
              { id: 'assets', label: 'Assets' },
            ]}
            activeFilter={searchState.filters.category}
            onSelect={(catId) =>
              setSearchState((prev) => ({
                ...prev,
                filters: {
                  ...prev.filters,
                  category: catId as 'all' | ProductCategory,
                  format: 'all',
                },
              }))
            }
            ariaLabel="Filter results by category"
          />

          {/* Sort & Attribute Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="sort-select" className="text-[12px] text-[#888888]">
                Sort
              </label>
              <select
                id="sort-select"
                value={searchState.filters.sortBy}
                onChange={(e) =>
                  setSearchState((prev) => ({
                    ...prev,
                    filters: {
                      ...prev.filters,
                      sortBy: e.target.value as 'relevance' | 'newest' | 'name',
                    },
                  }))
                }
                className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#090909] dark:border-[#252525] dark:bg-[#141414] dark:text-white"
              >
                <option value="relevance">Relevance</option>
                <option value="newest">Newest</option>
                <option value="name">Name</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="pricing-select" className="text-[12px] text-[#888888]">
                Pricing
              </label>
              <select
                id="pricing-select"
                value={searchState.filters.pricing}
                onChange={(e) =>
                  setSearchState((prev) => ({
                    ...prev,
                    filters: {
                      ...prev.filters,
                      pricing: e.target.value as 'all' | 'free' | 'paid',
                    },
                  }))
                }
                className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#090909] dark:border-[#252525] dark:bg-[#141414] dark:text-white"
              >
                <option value="all">All Prices</option>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="format-select" className="text-[12px] text-[#888888]">
                Format
              </label>
              <select
                id="format-select"
                value={searchState.filters.format}
                onChange={(e) =>
                  setSearchState((prev) => ({
                    ...prev,
                    filters: {
                      ...prev.filters,
                      format: e.target.value,
                    },
                  }))
                }
                className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#090909] dark:border-[#252525] dark:bg-[#141414] dark:text-white"
              >
                {availableFormats.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt === 'all' ? 'All Formats' : fmt}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Results */}
        {results.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-[#E5E5E5] p-12 text-center dark:border-[#252525]">
            <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
              No results found
            </h2>
            <p className="mt-1.5 text-[14px] text-[#888888]">
              Try broadening your search terms or clearing category and format filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setLocalInput('');
                setSearchState({
                  query: '',
                  filters: {
                    category: 'all',
                    sortBy: 'relevance',
                    pricing: 'all',
                    format: 'all',
                  },
                  scrollY: 0,
                });
              }}
              className="mt-5 min-h-[44px] rounded-full bg-[#090909] px-5 py-2 text-[12px] font-medium text-white dark:bg-white dark:text-[#090909]"
            >
              Reset Search &amp; Filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((item) => (
              <div
                key={item.id}
                onPointerDown={() =>
                  setSearchState((prev) => ({
                    ...prev,
                    scrollY: window.scrollY,
                  }))
                }
              >
                <ProductCard
                  product={item}
                  variant={
                    item.category === 'books'
                      ? 'book'
                      : item.category === 'games'
                      ? 'game'
                      : item.category === 'assets'
                      ? 'asset'
                      : 'editorial'
                  }
                />
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};
