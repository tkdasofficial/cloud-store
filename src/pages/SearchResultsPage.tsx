import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getDynamicSearchFilters, searchProducts } from '../utils/search';
import { formatPrice, getProductActionState } from '../utils/catalog';
import { ProductArtwork } from '../components/ProductArtwork';
import type { Product, ProductCategory, SearchFilters } from '../types/store';

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  apps: 'Apps',
  games: 'Games',
  books: 'Books',
  assets: 'Assets',
};

type DynamicFilterKey =
  | 'rating'
  | 'pricing'
  | 'category'
  | 'network'
  | 'platform'
  | 'sort';

export const SearchResultsPage: React.FC = () => {
  const {
    publishedProducts,
    productRatings,
    catalogLoading,
    searchState,
    setSearchState,
    addRecentSearch,
    navigate,
    goBack,
    downloads,
    purchases,
    activeDownloads,
    triggerDownload,
  } = useStore();

  const [localInput, setLocalInput] = useState(searchState.query);
  const [activePicker, setActivePicker] = useState<DynamicFilterKey | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLocalInput(searchState.query);
  }, [searchState.query]);

  useEffect(() => {
    if (!activePicker) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActivePicker(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePicker]);

  const activePricing = searchState.filters.pricing;
  const rawMinRating = searchState.filters.minRating ?? 0;
  const activeMinRating = Number.isFinite(rawMinRating) ? rawMinRating : 0;
  const activeSubCategory = searchState.filters.subCategory ?? 'all';
  const activeNetwork = searchState.filters.network ?? 'all';
  const activePlatform = searchState.filters.platform ?? 'all';
  const activeSortBy = searchState.filters.sortBy;

  const baseMatches = useMemo(
    () =>
      searchProducts(
        publishedProducts,
        searchState.query,
        {
          category: 'all',
          subCategory: 'all',
          sortBy: 'relevance',
          pricing: 'all',
          format: 'all',
        },
        productRatings
      ),
    [publishedProducts, searchState.query, productRatings]
  );

  const dynamicFilters = useMemo(
    () => getDynamicSearchFilters(baseMatches, searchState.query, productRatings),
    [baseMatches, searchState.query, productRatings]
  );

  const effectiveFilters = useMemo<SearchFilters>(
    () => ({
      category: 'all',
      subCategory:
        activeSubCategory !== 'all' && dynamicFilters.categoryOptions.includes(activeSubCategory)
          ? activeSubCategory
          : 'all',
      sortBy: activeSortBy,
      pricing: activePricing,
      format: 'all',
      minRating: activeMinRating,
      network: dynamicFilters.showNetwork ? activeNetwork : 'all',
      platform:
        activePlatform !== 'all' && dynamicFilters.platformOptions.includes(activePlatform)
          ? activePlatform
          : 'all',
    }),
    [
      activeSubCategory,
      activeSortBy,
      activePricing,
      activeMinRating,
      activeNetwork,
      activePlatform,
      dynamicFilters,
    ]
  );

  const results = useMemo(
    () => searchProducts(publishedProducts, searchState.query, effectiveFilters, productRatings),
    [publishedProducts, searchState.query, effectiveFilters, productRatings]
  );

  const hasFilterSelections =
    activePricing !== 'all' ||
    activeMinRating > 0 ||
    activeSubCategory !== 'all' ||
    activeNetwork !== 'all' ||
    activePlatform !== 'all' ||
    activeSortBy !== 'relevance';

  const updateFilter = (patch: Partial<SearchFilters>) => {
    setSearchState((prev) => ({
      ...prev,
      filters: {
        ...prev.filters,
        category: 'all',
        ...patch,
      },
      scrollY: 0,
    }));
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = localInput.trim();
    if (clean) addRecentSearch(clean);
    setActivePicker(null);
    setSearchState({
      query: clean,
      filters: {
        category: 'all',
        subCategory: 'all',
        sortBy: 'relevance',
        pricing: 'all',
        format: 'all',
        minRating: 0,
        network: 'all',
        platform: 'all',
      },
      scrollY: 0,
    });
    inputRef.current?.blur();
  };

  const handleClearInput = () => {
    setLocalInput('');
    setSearchState((prev) => ({
      ...prev,
      query: '',
      scrollY: 0,
    }));
    inputRef.current?.focus();
  };

  const handleResetFiltersOnly = () => {
    setActivePicker(null);
    setSearchState((prev) => ({
      ...prev,
      filters: {
        category: 'all',
        subCategory: 'all',
        sortBy: 'relevance',
        pricing: 'all',
        format: 'all',
        minRating: 0,
        network: 'all',
        platform: 'all',
      },
      scrollY: 0,
    }));
  };

  const handleResetAll = () => {
    setLocalInput('');
    setActivePicker(null);
    setSearchState({
      query: '',
      filters: {
        category: 'all',
        subCategory: 'all',
        sortBy: 'relevance',
        pricing: 'all',
        format: 'all',
        minRating: 0,
        network: 'all',
        platform: 'all',
      },
      scrollY: 0,
    });
  };

  const handleOpenProduct = (productId: string) => {
    setSearchState((prev) => ({
      ...prev,
      scrollY: window.scrollY,
    }));
    navigate(`/product/${productId}`);
  };

  const filterChips = useMemo(() => {
    const chips: Array<{
      key: DynamicFilterKey;
      label: string;
      active: boolean;
    }> = [];

    if (dynamicFilters.showRating) {
      chips.push({
        key: 'rating',
        label: activeMinRating > 0 ? `${activeMinRating.toFixed(1)}+ ★` : 'Rating',
        active: activeMinRating > 0,
      });
    }

    if (dynamicFilters.showPricing) {
      chips.push({
        key: 'pricing',
        label:
          activePricing === 'free'
            ? 'Free'
            : activePricing === 'paid'
            ? 'Paid'
            : 'Pricing',
        active: activePricing !== 'all',
      });
    }

    if (dynamicFilters.showCategory) {
      chips.push({
        key: 'category',
        label: activeSubCategory !== 'all' ? activeSubCategory : 'Category',
        active: activeSubCategory !== 'all',
      });
    }

    if (dynamicFilters.showNetwork) {
      chips.push({
        key: 'network',
        label:
          activeNetwork === 'offline'
            ? 'Offline'
            : activeNetwork === 'online'
            ? 'Online'
            : 'Network',
        active: activeNetwork !== 'all',
      });
    }

    if (dynamicFilters.showPlatform) {
      chips.push({
        key: 'platform',
        label: activePlatform !== 'all' ? activePlatform : 'Platform',
        active: activePlatform !== 'all',
      });
    }

    if (dynamicFilters.showSort) {
      const sortLabel =
        activeSortBy === 'rating'
          ? 'Top Rated'
          : activeSortBy === 'newest'
          ? 'Newest'
          : activeSortBy === 'name'
          ? 'A–Z'
          : 'Sort';
      chips.push({
        key: 'sort',
        label: sortLabel,
        active: activeSortBy !== 'relevance',
      });
    }

    return chips;
  }, [
    dynamicFilters,
    activeMinRating,
    activePricing,
    activeSubCategory,
    activeNetwork,
    activePlatform,
    activeSortBy,
  ]);

  const pickerConfig = useMemo(() => {
    if (!activePicker) return null;
    if (activePicker === 'rating') {
      return {
        title: 'Minimum rating',
        options: [
          {
            id: '0',
            label: 'All ratings',
            selected: activeMinRating === 0,
            onSelect: () => updateFilter({ minRating: 0 }),
          },
          {
            id: '3.5',
            label: '3.5 & Above',
            selected: activeMinRating === 3.5,
            onSelect: () => updateFilter({ minRating: 3.5 }),
          },
          {
            id: '4.0',
            label: '4.0 & Above',
            selected: activeMinRating === 4.0,
            onSelect: () => updateFilter({ minRating: 4.0 }),
          },
          {
            id: '4.5',
            label: '4.5 & Above',
            selected: activeMinRating === 4.5,
            onSelect: () => updateFilter({ minRating: 4.5 }),
          },
        ],
      };
    }
    if (activePicker === 'pricing') {
      return {
        title: 'Pricing',
        options: [
          {
            id: 'all',
            label: 'All pricing',
            selected: activePricing === 'all',
            onSelect: () => updateFilter({ pricing: 'all' }),
          },
          {
            id: 'free',
            label: 'Free',
            selected: activePricing === 'free',
            onSelect: () => updateFilter({ pricing: 'free' }),
          },
          {
            id: 'paid',
            label: 'Paid',
            selected: activePricing === 'paid',
            onSelect: () => updateFilter({ pricing: 'paid' }),
          },
        ],
      };
    }
    if (activePicker === 'category') {
      return {
        title: 'Category',
        options: [
          {
            id: 'all',
            label: 'All categories',
            selected: activeSubCategory === 'all',
            onSelect: () => updateFilter({ subCategory: 'all' }),
          },
          ...dynamicFilters.categoryOptions.map((cat) => ({
            id: cat,
            label: cat,
            selected: activeSubCategory.toLowerCase() === cat.toLowerCase(),
            onSelect: () => updateFilter({ subCategory: cat }),
          })),
        ],
      };
    }
    if (activePicker === 'network') {
      return {
        title: 'Network mode',
        options: [
          {
            id: 'all',
            label: 'All modes',
            selected: activeNetwork === 'all',
            onSelect: () => updateFilter({ network: 'all' }),
          },
          {
            id: 'offline',
            label: 'Offline',
            selected: activeNetwork === 'offline',
            onSelect: () => updateFilter({ network: 'offline' }),
          },
          {
            id: 'online',
            label: 'Online',
            selected: activeNetwork === 'online',
            onSelect: () => updateFilter({ network: 'online' }),
          },
        ],
      };
    }
    if (activePicker === 'platform') {
      return {
        title: 'Platform',
        options: [
          {
            id: 'all',
            label: 'All platforms',
            selected: activePlatform === 'all',
            onSelect: () => updateFilter({ platform: 'all' }),
          },
          ...dynamicFilters.platformOptions.map((plat) => ({
            id: plat,
            label: plat,
            selected: activePlatform === plat,
            onSelect: () => updateFilter({ platform: plat }),
          })),
        ],
      };
    }
    return {
      title: 'Sort by',
      options: [
        {
          id: 'relevance',
          label: 'Relevance',
          selected: activeSortBy === 'relevance',
          onSelect: () => updateFilter({ sortBy: 'relevance' }),
        },
        {
          id: 'rating',
          label: 'Top Rated',
          selected: activeSortBy === 'rating',
          onSelect: () => updateFilter({ sortBy: 'rating' }),
        },
        {
          id: 'newest',
          label: 'Newest',
          selected: activeSortBy === 'newest',
          onSelect: () => updateFilter({ sortBy: 'newest' }),
        },
        {
          id: 'name',
          label: 'Name (A–Z)',
          selected: activeSortBy === 'name',
          onSelect: () => updateFilter({ sortBy: 'name' }),
        },
      ],
    };
  }, [
    activePicker,
    activeMinRating,
    activePricing,
    activeSubCategory,
    activeNetwork,
    activePlatform,
    activeSortBy,
    dynamicFilters,
  ]);

  const renderResultCard = (product: Product) => {
    const progress = activeDownloads[product.id];
    const actionState = getProductActionState(
      product,
      downloads,
      purchases,
      progress !== undefined
    );
    const isDownloading = actionState === 'DOWNLOADING';
    const isPaidLocked = actionState === 'PURCHASE';
    const isUnavailable = actionState === 'UNAVAILABLE';
    const categoryLabel = product.subCategory?.trim() || CATEGORY_LABELS[product.category];

    const handleQuickAction = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (isPaidLocked || isUnavailable) {
        handleOpenProduct(product.id);
        return;
      }
      triggerDownload(product);
    };

    return (
      <article key={product.id} className="py-3.5">
        <div className="flex items-center justify-between gap-3.5">
          <button
            type="button"
            onClick={() => handleOpenProduct(product.id)}
            className="group flex min-w-0 flex-1 items-center gap-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
          >
            <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center">
              {product.category === 'books' ? (
                <div className="h-[58px] w-[44px] overflow-hidden rounded-[10px] bg-[#EBEBEB] ring-1 ring-black/5 dark:bg-[#1E1E1E] dark:ring-white/10">
                  <ProductArtwork product={product} aspect="portrait" className="h-full w-full" />
                </div>
              ) : (
                <div className="h-[58px] w-[58px] overflow-hidden rounded-[16px] bg-[#EBEBEB] ring-1 ring-black/5 dark:bg-[#1E1E1E] dark:ring-white/10">
                  <ProductArtwork product={product} aspect="square" className="h-full w-full" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="truncate font-display text-[15px] font-bold tracking-[-0.01em] text-[#090909] group-hover:underline dark:text-white">
                {product.name}
              </h2>
              <p className="font-mono-tabular mt-0.5 truncate text-[12.5px] font-medium text-[#737373] dark:text-[#A3A3A3]">
                {categoryLabel}
                <span aria-hidden="true"> · </span>
                {product.downloadSize}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={isDownloading || isUnavailable}
            onClick={handleQuickAction}
            aria-label={
              isUnavailable
                ? `${product.name} unavailable`
                : isPaidLocked
                ? `${product.name} ${formatPrice(product.priceCents)}`
                : `Get ${product.name}`
            }
            className={`font-mono-tabular relative overflow-hidden shrink-0 rounded-full min-h-[38px] min-w-[72px] px-4 text-[12.5px] font-semibold transition-transform active:scale-[0.97] whitespace-nowrap ${
              isUnavailable
                ? 'bg-[#EBEBEB] text-[#737373] dark:bg-[#262626] dark:text-[#808080]'
                : 'bg-[#090909] text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]'
            }`}
          >
            <span className="relative z-10">
              {isUnavailable
                ? 'Unavailable'
                : isPaidLocked
                ? formatPrice(product.priceCents)
                : 'Get'}
            </span>
            {isDownloading && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 top-0 bg-white/30 transition-all duration-150 dark:bg-black/20"
                style={{
                  width: `${
                    typeof progress === 'number' && Number.isFinite(progress) ? progress : 20
                  }%`,
                }}
              />
            )}
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#090909]">
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-[56px] max-w-6xl items-center gap-2 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => goBack({ preferTarget: '/search' })}
            aria-label="Back to Search"
            className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#222222]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
          </button>

          <form
            onSubmit={handleSearchSubmit}
            className="flex min-w-0 flex-1 items-center gap-2"
            role="search"
          >
            <label htmlFor="search-results-input" className="sr-only">
              Search across apps, games, books, and assets
            </label>
            <div className="flex h-[42px] min-w-0 flex-1 items-center gap-2 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] pl-4 pr-2 transition-colors focus-within:border-[#A3A3A3] dark:border-[#242424] dark:bg-[#141414] dark:focus-within:border-[#404040]">
              <input
                ref={inputRef}
                id="search-results-input"
                type="text"
                value={localInput}
                onChange={(e) => setLocalInput(e.target.value)}
                placeholder="Search apps, games, books & assets"
                autoComplete="off"
                className="w-full min-w-0 bg-transparent text-[14px] font-medium text-[#090909] placeholder-[#737373] focus:outline-none dark:text-white dark:placeholder-[#808080]"
              />
              {localInput && (
                <button
                  type="button"
                  onClick={handleClearInput}
                  aria-label="Clear search query"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#737373] transition-colors hover:bg-[#EBEBEB] hover:text-[#090909] dark:text-[#A3A3A3] dark:hover:bg-[#262626] dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              )}
            </div>

            <button
              type="submit"
              aria-label="Search"
              className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:border-[#242424] dark:bg-[#141414] dark:text-white dark:hover:bg-[#222222]"
            >
              <Search className="h-4 w-4" strokeWidth={2} />
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-3 sm:px-6 sm:pt-4">
        {filterChips.length > 0 && (
          <div
            role="toolbar"
            aria-label="Dynamic search filters"
            className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-2 no-scrollbar sm:mx-0 sm:px-0"
          >
            {filterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setActivePicker(chip.key)}
                aria-expanded={activePicker === chip.key}
                className={`inline-flex h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${
                  chip.active
                    ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                    : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] hover:text-[#090909] dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E] dark:hover:text-white'
                }`}
              >
                <span>{chip.label}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-75" strokeWidth={2} />
              </button>
            ))}

            {hasFilterSelections && (
              <button
                type="button"
                onClick={handleResetFiltersOnly}
                className="inline-flex h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 text-[12.5px] font-semibold text-[#525252] transition-colors hover:bg-[#F5F5F5] hover:text-[#090909] dark:text-[#A3A3A3] dark:hover:bg-[#141414] dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Clear</span>
              </button>
            )}
          </div>
        )}

        {catalogLoading && publishedProducts.length === 0 ? (
          <div className="mt-3 space-y-3" aria-busy="true">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-[76px] animate-pulse rounded-[18px] bg-[#F5F5F5] dark:bg-[#141414]"
              />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="mx-auto mt-10 max-w-md rounded-[24px] bg-[#F5F5F5] px-6 py-12 text-center dark:bg-[#141414]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EBEBEB] text-[#090909] dark:bg-[#222222] dark:text-white">
              <Search className="h-5 w-5" strokeWidth={2} />
            </div>
            <h1 className="mt-4 font-display text-[19px] font-bold tracking-[-0.015em] text-[#090909] text-balance dark:text-white">
              No matching items
            </h1>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#737373] dark:text-[#A3A3A3]">
              {hasFilterSelections
                ? 'No items match your active filters. Try widening your filter choices.'
                : 'Try searching with another title, category, or platform.'}
            </p>
            <button
              type="button"
              onClick={hasFilterSelections ? handleResetFiltersOnly : handleResetAll}
              className="mt-6 inline-flex min-h-[42px] items-center justify-center rounded-full bg-[#090909] px-6 text-[13px] font-semibold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
            >
              {hasFilterSelections ? 'Clear filters' : 'Reset search'}
            </button>
          </div>
        ) : (
          <section aria-label="Matched catalog items" className="mt-1">
            <div className="divide-y divide-[#E5E5E5] dark:divide-[#242424] lg:grid lg:grid-cols-2 lg:gap-x-8 lg:divide-y-0">
              {results.map((product) => (
                <div
                  key={product.id}
                  className="lg:border-b lg:border-[#E5E5E5] dark:lg:border-[#242424]"
                >
                  {renderResultCard(product)}
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {pickerConfig && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Filter by ${pickerConfig.title}`}
          onClick={() => setActivePicker(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] border border-[#E5E5E5] bg-white px-5 pb-8 pt-3 dark:border-[#242424] dark:bg-[#141414] sm:rounded-[28px] sm:py-5"
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D4D4D4] dark:bg-[#333333] sm:hidden"
            />
            <div className="flex items-center justify-between pb-3">
              <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-[#090909] dark:text-white">
                {pickerConfig.title}
              </h2>
              <button
                type="button"
                onClick={() => setActivePicker(null)}
                aria-label="Close filter menu"
                className="flex h-9 w-9 min-h-[36px] min-w-[36px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#525252] transition-colors hover:bg-[#EBEBEB] hover:text-[#090909] dark:bg-[#1E1E1E] dark:text-[#B3B3B3] dark:hover:bg-[#2A2A2A] dark:hover:text-white"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            <div className="max-h-[58vh] space-y-1.5 overflow-y-auto pt-1 no-scrollbar">
              {pickerConfig.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    opt.onSelect();
                    setActivePicker(null);
                  }}
                  className={`flex min-h-[46px] w-full items-center justify-between rounded-full px-4 text-left text-[13.5px] font-semibold transition-colors ${
                    opt.selected
                      ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                      : 'bg-[#F5F5F5] text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]'
                  }`}
                >
                  <span>{opt.label}</span>
                  {opt.selected && <Check className="h-4 w-4 shrink-0" strokeWidth={2.25} />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
