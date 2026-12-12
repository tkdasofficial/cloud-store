import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Heart,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getAvailableSubCategories, searchProducts } from '../utils/search';
import { formatPrice, getProductActionState, normalizeSupportedPlatforms } from '../utils/catalog';
import { ProductArtwork } from '../components/ProductArtwork';
import type { Product, ProductCategory } from '../types/store';

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  apps: 'Apps',
  games: 'Games',
  books: 'Books',
  assets: 'Assets',
};

const CATEGORY_OPTIONS: Array<{ id: 'all' | ProductCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'apps', label: 'Apps' },
  { id: 'games', label: 'Games' },
  { id: 'books', label: 'Books' },
  { id: 'assets', label: 'Assets' },
];

export const SearchResultsPage: React.FC = () => {
  const {
    publishedProducts,
    searchState,
    setSearchState,
    addRecentSearch,
    navigate,
    goBack,
    downloads,
    purchases,
    activeDownloads,
    triggerDownload,
    wishlistIds,
    toggleWishlist,
  } = useStore();

  const [localInput, setLocalInput] = useState(searchState.query);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setLocalInput(searchState.query);
  }, [searchState.query]);

  const activeCategory = searchState.filters.category;
  const activeSubCategory = searchState.filters.subCategory ?? 'all';

  const availableSubCategories = useMemo(
    () => getAvailableSubCategories(publishedProducts, activeCategory),
    [publishedProducts, activeCategory]
  );

  const availableFormats = useMemo(() => {
    const set = new Set<string>();
    publishedProducts.forEach((p) => {
      if (activeCategory === 'all' || p.category === activeCategory) {
        if (
          activeSubCategory === 'all' ||
          p.subCategory.toLowerCase() === activeSubCategory.toLowerCase()
        ) {
          p.formats.forEach((f) => set.add(f));
        }
      }
    });
    return ['all', ...Array.from(set).sort()];
  }, [publishedProducts, activeCategory, activeSubCategory]);

  const results = useMemo(
    () => searchProducts(publishedProducts, searchState.query, searchState.filters),
    [publishedProducts, searchState.query, searchState.filters]
  );

  const topMatches = useMemo(() => results.slice(0, 3), [results]);
  const moreResults = useMemo(() => results.slice(3), [results]);

  const suggestedProducts = useMemo(() => {
    const topIds = new Set(topMatches.map((p) => p.id));
    const pool = publishedProducts.filter((p) => !topIds.has(p.id));

    if (!searchState.query.trim() && activeCategory === 'all' && activeSubCategory === 'all') {
      const byCat: Product[] = [];
      const categories: ProductCategory[] = ['apps', 'games', 'books', 'assets'];
      let round = 0;
      while (byCat.length < 8 && round < 4) {
        for (const cat of categories) {
          const candidates = pool.filter(
            (p) => p.category === cat && !byCat.some((picked) => picked.id === p.id)
          );
          const candidate =
            candidates.find((c) => c.popular || c.featured) ?? candidates[0];
          if (candidate && byCat.length < 8) {
            byCat.push(candidate);
          }
        }
        round += 1;
      }
      return byCat;
    }

    const sameCategory = pool.filter((p) =>
      activeCategory === 'all' ? true : p.category === activeCategory
    );
    const otherCategories = pool.filter((p) =>
      activeCategory === 'all' ? false : p.category !== activeCategory
    );

    const ordered = [
      ...moreResults,
      ...sameCategory.filter((p) => !moreResults.some((m) => m.id === p.id)),
      ...otherCategories.filter((p) => p.popular || p.featured),
    ];

    return ordered.slice(0, 8);
  }, [
    publishedProducts,
    topMatches,
    moreResults,
    searchState.query,
    activeCategory,
    activeSubCategory,
  ]);

  const hasActiveFilters =
    Boolean(searchState.query.trim()) ||
    activeCategory !== 'all' ||
    activeSubCategory !== 'all' ||
    searchState.filters.pricing !== 'all' ||
    searchState.filters.format !== 'all' ||
    searchState.filters.sortBy !== 'relevance';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = localInput.trim();
    if (clean) addRecentSearch(clean);
    setSearchState((prev) => ({
      ...prev,
      query: clean,
      scrollY: 0,
    }));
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

  const handleResetAll = () => {
    setLocalInput('');
    setExpandedIds({});
    setSearchState({
      query: '',
      filters: {
        category: 'all',
        subCategory: 'all',
        sortBy: 'relevance',
        pricing: 'all',
        format: 'all',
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

  const toggleExpanded = (productId: string) => {
    setExpandedIds((prev) => ({
      ...prev,
      [productId]: !prev[productId],
    }));
  };

  const renderResultRow = (product: Product, showTagline: boolean) => {
    const isExpanded = Boolean(expandedIds[product.id]);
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
    const isSaved = wishlistIds.includes(product.id);
    const isDownloaded = downloads.some((d) => d.productId === product.id);

    const handleQuickAction = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (isPaidLocked || isUnavailable) {
        handleOpenProduct(product.id);
        return;
      }
      triggerDownload(product);
    };

    return (
      <article
        key={product.id}
        className="rounded-[22px] p-2 transition-colors hover:bg-[#F5F5F5] dark:hover:bg-[#141414]"
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleOpenProduct(product.id)}
            className="group flex min-w-0 flex-1 items-center gap-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
          >
            <div className="flex h-[58px] w-[58px] shrink-0 items-center justify-center">
              {product.category === 'books' ? (
                <div className="h-[58px] w-[44px] overflow-hidden rounded-[12px] bg-[#EBEBEB] ring-1 ring-black/5 dark:bg-[#1E1E1E] dark:ring-white/10">
                  <ProductArtwork product={product} aspect="portrait" className="h-full w-full" />
                </div>
              ) : (
                <div className="h-[58px] w-[58px] overflow-hidden rounded-[18px] bg-[#EBEBEB] ring-1 ring-black/5 dark:bg-[#1E1E1E] dark:ring-white/10">
                  <ProductArtwork product={product} aspect="square" className="h-full w-full" />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-[15px] font-bold tracking-[-0.01em] text-[#090909] transition-colors group-hover:underline dark:text-white">
                {product.name}
              </h3>

              <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#B3B3B3]">
                {product.developerOrAuthor}
                <span aria-hidden="true"> · </span>
                {CATEGORY_LABELS[product.category]}
                <span aria-hidden="true"> · </span>
                {product.subCategory}
              </p>

              {showTagline && (
                <p className="mt-0.5 line-clamp-1 text-[12px] text-[#525252] dark:text-[#B3B3B3]">
                  {product.shortDescription}
                </p>
              )}

              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {product.popular && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#090909] px-2 py-0.5 text-[11px] font-bold text-white dark:bg-white dark:text-[#090909]">
                    Top
                    <Star className="h-3 w-3 fill-current" />
                  </span>
                )}
                <span className="font-mono-tabular text-[11px] text-[#737373] dark:text-[#808080]">
                  {product.downloadSize}
                  {product.pageCount ? ` · ${product.pageCount} pp` : ''}
                </span>
                <span className="font-mono-tabular inline-flex items-center gap-1 rounded-full bg-[#F5F5F5] px-2.5 py-0.5 text-[11px] font-medium text-[#525252] dark:bg-[#1E1E1E] dark:text-[#B3B3B3]">
                  {isDownloaded ? (
                    <>
                      <Check className="h-3 w-3 text-[#090909] dark:text-white" strokeWidth={2.25} />
                      <span>In Library</span>
                    </>
                  ) : (
                    <span>{product.formats.slice(0, 2).join(' · ')}</span>
                  )}
                </span>
              </div>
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
            className={`font-mono-tabular relative overflow-hidden shrink-0 rounded-full min-h-[36px] min-w-[64px] px-4 py-1.5 text-[12px] font-semibold transition-all active:scale-[0.97] ${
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
                className="absolute bottom-0 left-0 top-0 bg-white/30 dark:bg-black/20 transition-all duration-150"
                style={{ width: `${progress ?? 20}%` }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => toggleExpanded(product.id)}
            aria-expanded={isExpanded}
            aria-label={
              isExpanded
                ? `Collapse quick actions for ${product.name}`
                : `Expand quick actions for ${product.name}`
            }
            className="flex h-9 w-9 min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#525252] transition-colors hover:bg-[#EBEBEB] hover:text-[#090909] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#262626] dark:hover:text-white"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                isExpanded ? 'rotate-180' : ''
              }`}
              strokeWidth={2}
            />
          </button>
        </div>

        {isExpanded && (
          <div className="mt-2.5 rounded-[20px] bg-[#F5F5F5] p-4 dark:bg-[#141414]">
            <p className="text-[12px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
              {product.shortDescription}
            </p>
            <p className="font-mono-tabular mt-1.5 text-[11px] text-[#737373] dark:text-[#808080]">
              v{product.version}
              {normalizeSupportedPlatforms(product.platforms).length > 0
                ? ` · ${normalizeSupportedPlatforms(product.platforms).join(', ')}`
                : ''}
              {` · ${product.formats.join(', ')}`}
              {product.polygonCount ? ` · ${product.polygonCount}` : ''}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isDownloading || isUnavailable}
                onClick={handleQuickAction}
                className={`font-mono-tabular relative inline-flex min-h-[36px] items-center justify-center overflow-hidden rounded-full px-5 py-1.5 text-[12px] font-semibold transition-all active:scale-[0.98] ${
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
                    style={{ width: `${progress ?? 20}%` }}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-semibold transition-colors ${
                  isSaved
                    ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                    : 'bg-white text-[#525252] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]'
                }`}
              >
                <Heart
                  className="h-3.5 w-3.5"
                  strokeWidth={2}
                  fill={isSaved ? 'currentColor' : 'none'}
                />
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenProduct(product.id)}
                className="inline-flex min-h-[36px] items-center rounded-full bg-white px-4 py-1.5 text-[12px] font-semibold text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
              >
                View details
              </button>
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#090909]">
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-[58px] max-w-6xl items-center gap-2 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => goBack({ preferTarget: '/search' })}
            aria-label="Back to Search"
            className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#262626]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
          </button>

          <form onSubmit={handleSearchSubmit} className="flex min-w-0 flex-1 items-center gap-2" role="search">
            <label htmlFor="search-results-input" className="sr-only">
              Search across all categories and product types
            </label>
            <div className="flex h-[46px] min-w-0 flex-1 items-center gap-2 rounded-full bg-[#F5F5F5] px-4 focus-within:ring-2 focus-within:ring-[#090909]/25 dark:bg-[#141414] dark:focus-within:ring-white/25">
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
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#737373] hover:bg-[#EBEBEB] hover:text-[#090909] dark:text-[#B3B3B3] dark:hover:bg-[#262626] dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              )}
            </div>

            <button
              type="submit"
              aria-label="Run search"
              className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#090909] text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
            >
              <Search className="h-4 w-4" strokeWidth={2} />
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-2.5 sm:px-6">
        <div className="space-y-2">
          <div
            role="tablist"
            aria-label="Filter by category and attributes"
            className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1 no-scrollbar sm:mx-0 sm:px-0"
          >
            {CATEGORY_OPTIONS.map((opt) => {
              const isSelected = activeCategory === opt.id;
              return (
                <button
                  key={opt.id}
                  role="tab"
                  aria-selected={isSelected}
                  type="button"
                  onClick={() =>
                    setSearchState((prev) => ({
                      ...prev,
                      filters: {
                        ...prev.filters,
                        category: opt.id,
                        subCategory: 'all',
                        format: 'all',
                      },
                      scrollY: 0,
                    }))
                  }
                  className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1 text-[12px] font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                      : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#262626]'
                  }`}
                >
                  {isSelected && <Check className="h-3.5 w-3.5" strokeWidth={2.25} />}
                  <span>{opt.label}</span>
                </button>
              );
            })}

            <div className="relative shrink-0">
              <label htmlFor="pricing-select" className="sr-only">
                Filter by pricing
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
                    scrollY: 0,
                  }))
                }
                className={`min-h-[34px] appearance-none rounded-full pl-3.5 pr-7 text-[12px] font-semibold focus:outline-none ${
                  searchState.filters.pricing !== 'all'
                    ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                    : 'border border-[#E5E5E5] bg-white text-[#525252] dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3]'
                }`}
              >
                <option value="all">Price: All</option>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
              </select>
              <ChevronDown
                className={`pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
                  searchState.filters.pricing !== 'all'
                    ? 'text-white dark:text-[#090909]'
                    : 'text-[#737373]'
                }`}
                strokeWidth={2}
              />
            </div>

            <div className="relative shrink-0">
              <label htmlFor="format-select" className="sr-only">
                Filter by file format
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
                    scrollY: 0,
                  }))
                }
                className={`min-h-[34px] appearance-none rounded-full pl-3.5 pr-7 text-[12px] font-semibold focus:outline-none ${
                  searchState.filters.format !== 'all'
                    ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                    : 'border border-[#E5E5E5] bg-white text-[#525252] dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3]'
                }`}
              >
                {availableFormats.map((fmt) => (
                  <option key={fmt} value={fmt}>
                    {fmt === 'all' ? 'Format: All' : fmt}
                  </option>
                ))}
              </select>
              <ChevronDown
                className={`pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
                  searchState.filters.format !== 'all'
                    ? 'text-white dark:text-[#090909]'
                    : 'text-[#737373]'
                }`}
                strokeWidth={2}
              />
            </div>

            <div className="relative shrink-0">
              <label htmlFor="sort-select" className="sr-only">
                Sort results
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
                    scrollY: 0,
                  }))
                }
                className="min-h-[34px] appearance-none rounded-full border border-[#E5E5E5] bg-white pl-3.5 pr-7 text-[12px] font-semibold text-[#525252] focus:outline-none dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3]"
              >
                <option value="relevance">Sort: Relevance</option>
                <option value="newest">Newest</option>
                <option value="name">Name</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737373]"
                strokeWidth={2}
              />
            </div>
          </div>

          {availableSubCategories.length > 0 && (
            <div
              role="group"
              aria-label="Filter by product type"
              className="-mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:px-0"
            >
              <button
                type="button"
                onClick={() =>
                  setSearchState((prev) => ({
                    ...prev,
                    filters: {
                      ...prev.filters,
                      subCategory: 'all',
                    },
                    scrollY: 0,
                  }))
                }
                className={`min-h-[30px] shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  activeSubCategory === 'all'
                    ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                    : 'bg-[#F5F5F5] text-[#525252] hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#262626]'
                }`}
              >
                All types
              </button>
              {availableSubCategories.map((subCat) => {
                const isSelected = activeSubCategory.toLowerCase() === subCat.toLowerCase();
                return (
                  <button
                    key={subCat}
                    type="button"
                    onClick={() =>
                      setSearchState((prev) => ({
                        ...prev,
                        filters: {
                          ...prev.filters,
                          subCategory: isSelected ? 'all' : subCat,
                        },
                        scrollY: 0,
                      }))
                    }
                    className={`min-h-[30px] shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                      isSelected
                        ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                        : 'bg-[#F5F5F5] text-[#525252] hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#262626]'
                    }`}
                  >
                    {subCat}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <p className="font-mono-tabular text-[12px] font-medium text-[#737373] dark:text-[#B3B3B3]">
            {results.length} {results.length === 1 ? 'result' : 'results'}
            {searchState.query.trim() ? ` for "${searchState.query.trim()}"` : ''}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetAll}
              className="rounded-full bg-[#F5F5F5] px-3 py-1 text-[12px] font-semibold text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#262626]"
            >
              Reset
            </button>
          )}
        </div>

        {results.length === 0 ? (
          <div className="mt-6 rounded-[28px] bg-[#F5F5F5] p-10 text-center dark:bg-[#141414]">
            <h1 className="font-display text-[19px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
              No results found
            </h1>
            <p className="mt-1.5 text-[14px] text-[#737373] dark:text-[#B3B3B3]">
              Try broadening your search terms or clearing category, type, and format filters.
            </p>
            <button
              type="button"
              onClick={handleResetAll}
              className="mt-5 min-h-[42px] rounded-full bg-[#090909] px-6 py-2 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
            >
              Reset Search &amp; Filters
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-7">
            <section aria-label="Top matches">
              <h2 className="mb-2 font-display text-[16px] font-bold tracking-[-0.01em] text-[#090909] dark:text-white">
                {searchState.query.trim() ? 'Top matches' : 'Featured & Top picks'}
              </h2>
              <div className="space-y-1.5">
                {topMatches.map((product) => renderResultRow(product, true))}
              </div>
            </section>

            {suggestedProducts.length > 0 && (
              <section aria-label="Suggested for you">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
                    Suggested for you
                  </h2>
                  <span className="rounded-full bg-[#F5F5F5] px-3 py-1 text-[11px] font-semibold text-[#737373] dark:bg-[#141414] dark:text-[#B3B3B3]">
                    Apps · Games · Books · Assets
                  </span>
                </div>
                <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:px-0">
                  {suggestedProducts.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenProduct(item.id)}
                      className="group flex w-[124px] shrink-0 flex-col rounded-[20px] bg-[#F5F5F5] p-2.5 text-left transition-colors hover:bg-[#EBEBEB] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:bg-[#141414] dark:hover:bg-[#1E1E1E] dark:focus-visible:outline-white sm:w-[138px]"
                    >
                      <div className="aspect-square w-full overflow-hidden rounded-[16px] bg-white dark:bg-[#262626]">
                        <ProductArtwork product={item} aspect="square" className="h-full w-full" />
                      </div>
                      <h3 className="mt-2 line-clamp-2 font-display text-[13px] font-bold leading-snug tracking-[-0.01em] text-[#090909] group-hover:underline dark:text-white">
                        {item.name}
                      </h3>
                      <p className="mt-0.5 truncate text-[11px] text-[#737373] dark:text-[#B3B3B3]">
                        {CATEGORY_LABELS[item.category]} · {item.subCategory}
                      </p>
                      <span className="font-mono-tabular mt-1.5 inline-flex w-fit items-center rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#090909] dark:bg-[#262626] dark:text-white">
                        {item.priceCents > 0
                          ? `${formatPrice(item.priceCents)} · ${item.downloadSize}`
                          : item.downloadSize}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {moreResults.length > 0 && (
              <section aria-label="More results">
                <h2 className="mb-2 font-display text-[17px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
                  More results
                </h2>
                <div className="space-y-1.5">
                  {moreResults.map((product) => renderResultRow(product, false))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
