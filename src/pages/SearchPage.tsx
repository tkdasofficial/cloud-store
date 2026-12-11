import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Box,
  Compass,
  Cpu,
  Gamepad2,
  Layers,
  LayoutGrid,
  Search,
  Sparkles,
  Trash2,
  TrendingUp,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getLiveSuggestions } from '../utils/search';
import { ProductArtwork } from '../components/ProductArtwork';
import { formatPrice } from '../utils/catalog';

const POPULAR_SEARCHES = [
  'Monolith',
  'GLB',
  'Void Horizon',
  'EPUB',
  'UI Kits',
  'Racing',
  'PDF',
];

const QUICK_TOPICS = [
  { label: 'Productivity apps', query: 'Productivity' },
  { label: 'Racing & strategy', query: 'Racing' },
  { label: '3D & GLB meshes', query: 'GLB' },
  { label: 'Architecture monographs', query: 'EPUB' },
];

export const SearchPage: React.FC = () => {
  const {
    navigate,
    currentUser,
    isExpandedSearch,
    setExpandedSearch,
    publishedProducts,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
    setSearchState,
  } = useStore();

  const [draftQuery, setDraftQuery] = useState('');
  const [isSuggesting, setIsSuggesting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isExpandedSearch) {
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [isExpandedSearch]);

  useEffect(() => {
    if (!isExpandedSearch) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpandedSearch(false);
        inputRef.current?.blur();
      }
    };
    const onHashOrPop = () => {
      setExpandedSearch(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('popstate', onHashOrPop);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('popstate', onHashOrPop);
    };
  }, [isExpandedSearch, setExpandedSearch]);

  const enterExpandedMode = () => {
    if (!isExpandedSearch) {
      if (!window.history.state?.expandedSearch) {
        window.history.pushState({ expandedSearch: true }, '', '/search');
      }
      setExpandedSearch(true);
    }
  };

  const exitExpandedMode = () => {
    setDraftQuery('');
    setExpandedSearch(false);
    inputRef.current?.blur();
    if (window.history.state?.expandedSearch) {
      window.history.back();
    }
  };

  useEffect(() => {
    if (!draftQuery.trim()) {
      setIsSuggesting(false);
      return;
    }
    setIsSuggesting(true);
    const t = window.setTimeout(() => setIsSuggesting(false), 120);
    return () => window.clearTimeout(t);
  }, [draftQuery]);

  const suggestions = useMemo(
    () => getLiveSuggestions(publishedProducts, draftQuery, 7),
    [publishedProducts, draftQuery]
  );

  const trendingItems = useMemo(
    () =>
      [
        {
          term: 'Monolith',
          subtitle: 'Productivity & offline knowledge vaults',
          products: publishedProducts.filter((p) => p.category === 'apps').slice(0, 2),
        },
        {
          term: 'Void Horizon',
          subtitle: 'Action, racing & monochrome worlds',
          products: publishedProducts.filter((p) => p.category === 'games').slice(0, 2),
        },
        {
          term: 'GLB',
          subtitle: 'Spatial 3D models & design systems',
          products: publishedProducts.filter((p) => p.category === 'assets').slice(0, 2),
        },
      ],
    [publishedProducts]
  );

  const submitSearch = (queryToSubmit: string) => {
    const clean = queryToSubmit.trim();
    if (!clean) return;
    addRecentSearch(clean);
    setSearchState({
      query: clean,
      filters: {
        category: 'all',
        sortBy: 'relevance',
        pricing: 'all',
        format: 'all',
      },
      scrollY: 0,
    });
    setExpandedSearch(false);
    navigate('/search/results');
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitSearch(draftQuery);
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#090909]">
      {/* Search Header: Pill Search + Profile in default; Circle Back + Full-width Search in expanded */}
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#252525] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-[18px] sm:px-5">
          {isExpandedSearch && (
            <button
              type="button"
              onClick={exitExpandedMode}
              aria-label="Return to main search view"
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:border-[#252525] dark:bg-[#191919] dark:text-white dark:hover:bg-[#252525]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )}

          <form onSubmit={handleFormSubmit} className="flex-1" role="search">
            <label htmlFor="heaven-central-search" className="sr-only">
              Search Cloud Store
            </label>
            <div
              className={`flex h-11 items-center gap-2.5 rounded-full border transition-all duration-200 ${
                isExpandedSearch
                  ? 'w-full border-[#090909] bg-[#F5F5F5] px-4 dark:border-white dark:bg-[#191919]'
                  : 'max-w-xl border-[#E5E5E5] bg-[#F5F5F5] px-4 dark:border-[#252525] dark:bg-[#191919]'
              }`}
            >
              <Search className="h-4 w-4 shrink-0 text-[#888888]" strokeWidth={1.75} />
              <input
                ref={inputRef}
                id="heaven-central-search"
                type="search"
                value={draftQuery}
                onFocus={enterExpandedMode}
                onClick={enterExpandedMode}
                onChange={(e) => setDraftQuery(e.target.value)}
                placeholder="Search apps, games, books & assets"
                autoComplete="off"
                className="w-full bg-transparent text-sm text-[#090909] placeholder-[#888888] focus:outline-none dark:text-white"
              />
            </div>
          </form>

          {!isExpandedSearch && (
            <button
              type="button"
              onClick={() => navigate('/account')}
              aria-label={currentUser ? `Account: ${currentUser.fullName}` : 'Account and Sign In'}
              className="flex h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#E5E5E5] dark:border-[#252525] dark:bg-[#1C1C1C] dark:text-white dark:hover:bg-[#252525]"
            >
              {currentUser ? (
                <span className="text-[13px] font-semibold">
                  {currentUser.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </span>
              ) : (
                <User className="h-[19px] w-[19px]" strokeWidth={1.75} />
              )}
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-[18px] pb-28 pt-4 sm:px-5 sm:pt-5">
        {isExpandedSearch ? (
          <section aria-label="Live search suggestions" className="mx-auto max-w-3xl">
            {!draftQuery.trim() ? (
              <div className="space-y-6">
                {recentSearches.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-sm font-semibold text-[#090909] dark:text-white">
                        Recent Searches
                      </h2>
                      <button
                        type="button"
                        onClick={clearRecentSearches}
                        className="inline-flex min-h-[36px] items-center gap-1.5 text-xs text-[#888888] hover:text-[#090909] dark:hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Clear</span>
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {recentSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => submitSearch(term)}
                          className="min-h-[38px] rounded-full border border-[#E5E5E5] px-4 py-1.5 text-xs font-medium text-[#090909] hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#252525]"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h2 className="font-display text-sm font-semibold text-[#090909] dark:text-white">
                    Popular Searches
                  </h2>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {POPULAR_SEARCHES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => submitSearch(term)}
                        className="min-h-[38px] rounded-full bg-[#F5F5F5] px-4 py-1.5 text-xs font-medium text-[#252525] hover:bg-[#E5E5E5] dark:bg-[#191919] dark:text-[#E5E5E5] dark:hover:bg-[#252525]"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : isSuggesting ? (
              <div className="space-y-3" aria-busy="true">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-16 animate-pulse rounded-2xl bg-[#F5F5F5] dark:bg-[#191919]"
                  />
                ))}
              </div>
            ) : suggestions.length === 0 ? (
              <div className="rounded-2xl border border-[#E5E5E5] p-10 text-center dark:border-[#252525]">
                <p className="font-display text-base font-semibold text-[#090909] dark:text-white">
                  No matching items for &ldquo;{draftQuery}&rdquo;
                </p>
                <p className="mt-1 text-xs text-[#888888]">
                  Try searching by product name, developer, author, category, or format like GLB or EPUB.
                </p>
              </div>
            ) : (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-medium text-[#888888]">
                    Matches across all categories
                  </p>
                  <button
                    type="button"
                    onClick={() => submitSearch(draftQuery)}
                    className="min-h-[36px] text-xs font-semibold text-[#090909] hover:underline dark:text-white"
                  >
                    View all results
                  </button>
                </div>
                <div className="divide-y divide-[#E5E5E5] rounded-2xl border border-[#E5E5E5] px-4 dark:divide-[#252525] dark:border-[#252525]">
                  {suggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        addRecentSearch(draftQuery);
                        setExpandedSearch(false);
                        navigate(`/product/${item.id}`);
                      }}
                      className="flex w-full items-center justify-between gap-3 py-3 text-left transition-opacity hover:opacity-80"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#E5E5E5] dark:border-[#252525]">
                          <ProductArtwork product={item} aspect="square" className="h-full w-full" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-semibold text-[#090909] dark:text-white">
                            {item.name}
                          </p>
                          <p className="truncate text-xs text-[#888888]">
                            {item.category} · {item.developerOrAuthor} · {item.formats.join(', ')}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-xs font-medium text-[#090909] dark:text-white">
                        {formatPrice(item.priceCents)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-6">
            {/* What are you looking for? — Capsule quick-topic actions */}
            <section>
              <h1 className="text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white sm:text-[20px]">
                What are you looking for?
              </h1>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {QUICK_TOPICS.map((topic) => (
                  <button
                    key={topic.label}
                    type="button"
                    onClick={() => submitSearch(topic.query)}
                    className="flex min-h-[48px] items-center justify-between gap-2.5 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] pl-4 pr-2.5 py-2 text-left transition-colors hover:bg-[#F0F0F0] dark:border-[#252525] dark:bg-[#141414] dark:hover:bg-[#1E1E1E]"
                  >
                    <span className="truncate text-[13px] font-medium text-[#090909] dark:text-white">
                      {topic.label}
                    </span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EFEFEF] text-[#090909] dark:bg-[#222222] dark:text-white">
                      <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Trending Searches (with miniature artwork stack on right) */}
            <section>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#888888]" strokeWidth={1.75} />
                <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white sm:text-[20px]">
                  Trending searches
                </h2>
              </div>
              <div className="mt-3 divide-y divide-[#E5E5E5] overflow-hidden rounded-3xl border border-[#E5E5E5] bg-[#FAFAFA] dark:divide-[#252525] dark:border-[#252525] dark:bg-[#141414]">
                {trendingItems.map((trend) => (
                  <button
                    key={trend.term}
                    type="button"
                    onClick={() => submitSearch(trend.term)}
                    className="flex min-h-[60px] w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-[#F0F0F0] dark:hover:bg-[#1D1D1D]"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#090909] dark:text-white">
                        {trend.term}
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-[#888888]">{trend.subtitle}</p>
                    </div>
                    <div className="flex shrink-0 -space-x-2">
                      {trend.products.map((prod) => (
                        <div
                          key={prod.id}
                          className="h-10 w-10 overflow-hidden rounded-xl border border-white bg-[#141414] dark:border-[#090909]"
                        >
                          <ProductArtwork
                            product={prod}
                            aspect="square"
                            className="h-full w-full"
                          />
                        </div>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Explore Categories Grid — Capsule actions with circular icon badges */}
            <section>
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white sm:text-[20px]">
                Explore categories
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {(
                  [
                    {
                      label: 'Apps',
                      count: publishedProducts.filter((p) => p.category === 'apps').length,
                      icon: LayoutGrid,
                      onClick: () => navigate('/apps'),
                    },
                    {
                      label: 'Games',
                      count: publishedProducts.filter((p) => p.category === 'games').length,
                      icon: Gamepad2,
                      onClick: () => navigate('/games'),
                    },
                    {
                      label: 'Books',
                      count: publishedProducts.filter((p) => p.category === 'books').length,
                      icon: BookOpen,
                      onClick: () => navigate('/books'),
                    },
                    {
                      label: 'Assets',
                      count: publishedProducts.filter((p) => p.category === 'assets').length,
                      icon: Box,
                      onClick: () => navigate('/assets'),
                    },
                    {
                      label: 'Productivity',
                      count: null,
                      icon: Cpu,
                      onClick: () => submitSearch('Productivity'),
                    },
                    {
                      label: 'Adventure',
                      count: null,
                      icon: Compass,
                      onClick: () => submitSearch('Adventure'),
                    },
                    {
                      label: 'UI Kits',
                      count: null,
                      icon: Layers,
                      onClick: () => submitSearch('UI Kits'),
                    },
                    {
                      label: '3D Models',
                      count: null,
                      icon: Sparkles,
                      onClick: () => submitSearch('3D Models'),
                    },
                  ] as const
                ).map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <button
                      key={cat.label}
                      type="button"
                      onClick={cat.onClick}
                      className="flex min-h-[54px] items-center justify-between gap-2 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] pl-4 pr-2.5 py-2 text-left transition-colors hover:bg-[#F0F0F0] dark:border-[#252525] dark:bg-[#141414] dark:hover:bg-[#1E1E1E]"
                    >
                      <div className="min-w-0">
                        <span className="block truncate text-[14px] font-medium text-[#090909] dark:text-white">
                          {cat.label}
                        </span>
                        {cat.count !== null && (
                          <span className="font-mono-tabular block text-[11px] leading-tight text-[#888888]">
                            {cat.count}
                          </span>
                        )}
                      </div>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EFEFEF] text-[#090909] dark:bg-[#222222] dark:text-white">
                        <Icon className="h-4 w-4" strokeWidth={1.75} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Recent Searches */}
            {recentSearches.length > 0 && (
              <section>
                <div className="flex items-center justify-between">
                  <h2 className="text-[14px] font-medium text-[#888888]">
                    Recent searches
                  </h2>
                  <button
                    type="button"
                    onClick={clearRecentSearches}
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[#888888] hover:text-[#090909] dark:hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {recentSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => submitSearch(term)}
                      className="min-h-[38px] rounded-full border border-[#E5E5E5] px-4 py-1.5 text-xs font-medium text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#252525]"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
