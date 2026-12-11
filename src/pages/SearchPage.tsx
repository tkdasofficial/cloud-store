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

  const popularSearches = useMemo(() => {
    const terms: string[] = [];
    const seen = new Set<string>();
    const add = (val: string) => {
      const clean = val.trim();
      if (!clean || seen.has(clean.toLowerCase())) return;
      seen.add(clean.toLowerCase());
      terms.push(clean);
    };

    for (const p of publishedProducts) {
      if (p.featured || p.popular) add(p.name);
      if (terms.length >= 3) break;
    }
    for (const p of publishedProducts) {
      add(p.subCategory);
      if (terms.length >= 6) break;
    }
    for (const p of publishedProducts) {
      for (const fmt of p.formats) {
        add(fmt);
        if (terms.length >= 8) break;
      }
      if (terms.length >= 8) break;
    }
    return terms.slice(0, 8);
  }, [publishedProducts]);

  const quickTopics = useMemo(() => {
    const seen = new Set<string>();
    const topics: Array<{ label: string; query: string }> = [];
    for (const p of publishedProducts) {
      const sub = p.subCategory.trim();
      if (!sub || seen.has(sub.toLowerCase())) continue;
      seen.add(sub.toLowerCase());
      topics.push({
        label: sub,
        query: sub,
      });
      if (topics.length >= 4) break;
    }
    return topics;
  }, [publishedProducts]);

  const trendingItems = useMemo(() => {
    const groups: Array<{
      term: string;
      subtitle: string;
      products: typeof publishedProducts;
    }> = [];

    const categoryMeta: Array<{
      category: 'apps' | 'games' | 'assets' | 'books';
      subtitle: string;
    }> = [
      { category: 'apps', subtitle: 'Featured & popular software releases' },
      { category: 'games', subtitle: 'Interactive worlds & releases' },
      { category: 'assets', subtitle: '3D meshes, textures & UI systems' },
      { category: 'books', subtitle: 'Monographs, guides & manuals' },
    ];

    for (const meta of categoryMeta) {
      const matches = publishedProducts
        .filter((p) => p.category === meta.category)
        .sort((a, b) => Number(b.popular) - Number(a.popular) || Number(b.featured) - Number(a.featured));
      if (matches.length === 0) continue;
      const lead = matches[0];
      groups.push({
        term: lead.subCategory || lead.name,
        subtitle: meta.subtitle,
        products: matches.slice(0, 2),
      });
      if (groups.length >= 3) break;
    }
    return groups;
  }, [publishedProducts]);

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
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-[54px] max-w-6xl items-center gap-2.5 px-[18px] sm:px-5">
          {isExpandedSearch && (
            <button
              type="button"
              onClick={exitExpandedMode}
              aria-label="Return to main search view"
              className="flex h-[38px] w-[38px] min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EAEAEA] dark:bg-[#191919] dark:text-white dark:hover:bg-[#252525]"
            >
              <ArrowLeft className="h-[15px] w-[15px]" strokeWidth={1.75} />
            </button>
          )}

          <form onSubmit={handleFormSubmit} className="flex-1" role="search">
            <label htmlFor="heaven-central-search" className="sr-only">
              Search Cloud Store
            </label>
            <div
              className={`flex h-[46px] items-center gap-2 rounded-full transition-all duration-200 ${
                isExpandedSearch
                  ? 'w-full bg-[#EFEFEF] px-4 dark:bg-[#222222]'
                  : 'max-w-[636px] bg-[#F5F5F5] px-4 dark:bg-[#191919]'
              }`}
            >
              <Search className="h-[15px] w-[15px] shrink-0 text-[#888888]" strokeWidth={1.75} />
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
                className="w-full bg-transparent text-[13px] text-[#090909] placeholder-[#888888] focus:outline-none dark:text-white"
              />
            </div>
          </form>

          {!isExpandedSearch && (
            <button
              type="button"
              onClick={() => navigate('/account')}
              aria-label={currentUser ? `Account: ${currentUser.fullName}` : 'Account and Sign In'}
              className="flex h-[38px] w-[38px] min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EAEAEA] dark:bg-[#1C1C1C] dark:text-white dark:hover:bg-[#252525]"
            >
              {currentUser ? (
                <span className="text-[12px] font-semibold">
                  {currentUser.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </span>
              ) : (
                <User className="h-4 w-4" strokeWidth={1.75} />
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
                          className="min-h-[38px] rounded-full bg-[#F5F5F5] px-4 py-1.5 text-xs font-medium text-[#090909] hover:bg-[#EAEAEA] dark:bg-[#191919] dark:text-white dark:hover:bg-[#252525]"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {popularSearches.length > 0 && (
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[#090909] dark:text-white">
                      Popular Searches
                    </h2>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {popularSearches.map((term) => (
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
                )}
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
              <div className="rounded-2xl bg-[#FAFAFA] p-10 text-center dark:bg-[#141414]">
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
                <div className="rounded-2xl bg-[#FAFAFA] px-4 dark:bg-[#141414]">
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
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl">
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
            {quickTopics.length > 0 && (
              <section>
                <h1 className="text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white sm:text-[20px]">
                  What are you looking for?
                </h1>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {quickTopics.map((topic) => (
                    <button
                      key={topic.label}
                      type="button"
                      onClick={() => submitSearch(topic.query)}
                      className="flex min-h-[48px] items-center justify-between gap-2.5 rounded-full bg-[#FAFAFA] pl-4 pr-2.5 py-2 text-left transition-colors hover:bg-[#F0F0F0] dark:bg-[#141414] dark:hover:bg-[#1E1E1E]"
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
            )}

            {/* Trending Searches (with miniature artwork stack on right) */}
            {trendingItems.length > 0 && (
              <section>
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-[#888888]" strokeWidth={1.75} />
                  <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white sm:text-[20px]">
                    Trending searches
                  </h2>
                </div>
                <div className="mt-3 overflow-hidden rounded-3xl bg-[#FAFAFA] dark:bg-[#141414]">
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
                      <div className="flex shrink-0 gap-1.5">
                        {trend.products.map((prod) => (
                          <div
                            key={prod.id}
                            className="h-10 w-10 overflow-hidden rounded-xl bg-[#141414]"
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
            )}

            {/* Explore Categories Grid — Capsule actions with circular icon badges */}
            <section>
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white sm:text-[20px]">
                Explore categories
              </h2>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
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
                  ...quickTopics.map((topic, idx) => ({
                    label: topic.label,
                    count: publishedProducts.filter(
                      (p) => p.subCategory.toLowerCase() === topic.label.toLowerCase()
                    ).length,
                    icon: [Cpu, Compass, Layers, Sparkles][idx % 4],
                    onClick: () => submitSearch(topic.query),
                  })),
                ].map((cat) => {
                  const Icon = cat.icon;
                  return (
                    <button
                      key={cat.label}
                      type="button"
                      onClick={cat.onClick}
                      className="flex min-h-[54px] items-center justify-between gap-2 rounded-full bg-[#FAFAFA] pl-4 pr-2.5 py-2 text-left transition-colors hover:bg-[#F0F0F0] dark:bg-[#141414] dark:hover:bg-[#1E1E1E]"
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
                      className="min-h-[38px] rounded-full bg-[#F5F5F5] px-4 py-1.5 text-xs font-medium text-[#090909] transition-colors hover:bg-[#EAEAEA] dark:bg-[#191919] dark:text-white dark:hover:bg-[#252525]"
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
