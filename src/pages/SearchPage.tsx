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
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isExpandedSearch, setExpandedSearch]);

  const enterExpandedMode = () => {
    if (!isExpandedSearch) {
      setExpandedSearch(true);
    }
  };

  const exitExpandedMode = () => {
    setDraftQuery('');
    setExpandedSearch(false);
    inputRef.current?.blur();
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
        .sort(
          (a, b) => Number(b.popular) - Number(a.popular) || Number(b.featured) - Number(a.featured)
        );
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

  const categoryColorChips = [
    'bg-[#EBEBEB] text-[#090909] dark:bg-[#262626] dark:text-white',
    'bg-[#090909] text-white dark:bg-white dark:text-[#090909]',
    'border border-[#E5E5E5] bg-white text-[#090909] dark:border-[#333333] dark:bg-[#1E1E1E] dark:text-white',
    'bg-[#E5E5E5] text-[#090909] dark:bg-[#333333] dark:text-white',
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-[#090909]">
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-[58px] max-w-6xl items-center gap-2.5 px-4 sm:px-6">
          {isExpandedSearch && (
            <button
              type="button"
              onClick={exitExpandedMode}
              aria-label="Return to main search view"
              className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#262626]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={2} />
            </button>
          )}

          <form onSubmit={handleFormSubmit} className="flex-1" role="search">
            <label htmlFor="heaven-central-search" className="sr-only">
              Search Cloud Store
            </label>
            <div
              className={`flex h-[46px] items-center gap-2.5 rounded-full transition-all duration-200 ${
                isExpandedSearch
                  ? 'w-full bg-[#EBEBEB] px-4 ring-2 ring-[#090909]/25 dark:bg-[#1E1E1E] dark:ring-white/25'
                  : 'max-w-[660px] bg-[#F5F5F5] px-4 hover:bg-[#EBEBEB] dark:bg-[#141414] dark:hover:bg-[#1E1E1E]'
              }`}
            >
              <Search
                className="h-4 w-4 shrink-0 text-[#090909] dark:text-white"
                strokeWidth={2}
              />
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
                className="w-full bg-transparent text-[14px] text-[#090909] placeholder-[#737373] focus:outline-none dark:text-white dark:placeholder-[#808080]"
              />
            </div>
          </form>

          {!isExpandedSearch && (
            <button
              type="button"
              onClick={() => navigate('/account')}
              aria-label={currentUser ? `Account: ${currentUser.fullName}` : 'Account and Sign In'}
              className={`flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full transition-colors ${
                currentUser
                  ? 'bg-[#090909] text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]'
                  : 'bg-[#F5F5F5] text-[#525252] hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#262626]'
              }`}
            >
              {currentUser ? (
                <span className="text-[12px] font-bold">
                  {currentUser.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </span>
              ) : (
                <User className="h-[18px] w-[18px]" strokeWidth={2} />
              )}
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6">
        {isExpandedSearch ? (
          <section aria-label="Live search suggestions" className="mx-auto max-w-3xl">
            {!draftQuery.trim() ? (
              <div className="space-y-6">
                {recentSearches.length > 0 && (
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-sm font-bold text-[#090909] dark:text-white">
                        Recent Searches
                      </h2>
                      <button
                        type="button"
                        onClick={clearRecentSearches}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#F5F5F5] px-3 text-xs font-semibold text-[#525252] hover:bg-[#EBEBEB] hover:text-[#090909] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#262626] dark:hover:text-white"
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
                          className="min-h-[38px] rounded-full bg-[#F5F5F5] px-4 py-1.5 text-xs font-semibold text-[#090909] transition-colors hover:bg-[#090909] hover:text-white dark:bg-[#141414] dark:text-white dark:hover:bg-white dark:hover:text-[#090909]"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {popularSearches.length > 0 && (
                  <div>
                    <h2 className="font-display text-sm font-bold text-[#090909] dark:text-white">
                      Popular Searches
                    </h2>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {popularSearches.map((term) => (
                        <button
                          key={term}
                          type="button"
                          onClick={() => submitSearch(term)}
                          className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 py-1.5 text-xs font-semibold text-[#525252] transition-colors hover:bg-[#090909] hover:text-white dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-white dark:hover:text-[#090909]"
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
                    className="h-16 animate-pulse rounded-[20px] bg-[#F5F5F5] dark:bg-[#141414]"
                  />
                ))}
              </div>
            ) : suggestions.length === 0 ? (
              <div className="rounded-[24px] bg-[#F5F5F5] p-10 text-center dark:bg-[#141414]">
                <p className="font-display text-base font-bold text-[#090909] dark:text-white">
                  No matching items for &ldquo;{draftQuery}&rdquo;
                </p>
                <p className="mt-1 text-xs text-[#737373] dark:text-[#B3B3B3]">
                  Try searching by product name, developer, author, category, or format like GLB or EPUB.
                </p>
              </div>
            ) : (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#737373] dark:text-[#B3B3B3]">
                    Matches across all categories
                  </p>
                  <button
                    type="button"
                    onClick={() => submitSearch(draftQuery)}
                    className="inline-flex min-h-[34px] items-center rounded-full bg-[#090909] px-4 text-xs font-bold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                  >
                    View all results
                  </button>
                </div>
                <div className="divide-y divide-[#E5E5E5] rounded-[24px] bg-[#F5F5F5] px-4 dark:divide-[#242424] dark:bg-[#141414]">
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
                        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-[14px]">
                          <ProductArtwork product={item} aspect="square" className="h-full w-full" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-bold text-[#090909] dark:text-white">
                            {item.name}
                          </p>
                          <p className="truncate text-xs text-[#737373] dark:text-[#B3B3B3]">
                            {item.category} · {item.developerOrAuthor} · {item.formats.join(', ')}
                          </p>
                        </div>
                      </div>
                      {item.priceCents > 0 && (
                        <span className="font-mono-tabular shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#090909] dark:bg-[#262626] dark:text-white">
                          {formatPrice(item.priceCents)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-7">
            {quickTopics.length > 0 && (
              <section>
                <h1 className="font-display text-[19px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white sm:text-[21px]">
                  What are you looking for?
                </h1>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {quickTopics.map((topic, idx) => (
                    <button
                      key={topic.label}
                      type="button"
                      onClick={() => submitSearch(topic.query)}
                      className="flex min-h-[48px] items-center justify-between gap-2.5 rounded-full bg-[#F5F5F5] py-2 pl-4 pr-2.5 text-left transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:hover:bg-[#262626]"
                    >
                      <span className="truncate text-[13px] font-semibold text-[#090909] dark:text-white">
                        {topic.label}
                      </span>
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          categoryColorChips[idx % categoryColorChips.length]
                        }`}
                      >
                        <Search className="h-3.5 w-3.5" strokeWidth={2} />
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {trendingItems.length > 0 && (
              <section>
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#090909] text-white dark:bg-white dark:text-[#090909]">
                    <TrendingUp className="h-3.5 w-3.5" strokeWidth={2.25} />
                  </span>
                  <h2 className="font-display text-[19px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white sm:text-[21px]">
                    Trending searches
                  </h2>
                </div>
                <div className="mt-3 divide-y divide-[#E5E5E5] overflow-hidden rounded-[24px] bg-[#F5F5F5] dark:divide-[#242424] dark:bg-[#141414]">
                  {trendingItems.map((trend) => (
                    <button
                      key={trend.term}
                      type="button"
                      onClick={() => submitSearch(trend.term)}
                      className="flex min-h-[64px] w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-[#EBEBEB] dark:hover:bg-[#1E1E1E]"
                    >
                      <div className="min-w-0">
                        <p className="font-display text-[14px] font-bold tracking-[-0.01em] text-[#090909] dark:text-white">
                          {trend.term}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#B3B3B3]">
                          {trend.subtitle}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        {trend.products.map((prod) => (
                          <div
                            key={prod.id}
                            className="h-10 w-10 overflow-hidden rounded-[12px] ring-1 ring-black/5 dark:ring-white/10"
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

            <section>
              <h2 className="font-display text-[19px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white sm:text-[21px]">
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
                ].map((cat, idx) => {
                  const Icon = cat.icon;
                  return (
                    <button
                      key={cat.label}
                      type="button"
                      onClick={cat.onClick}
                      className="flex min-h-[56px] items-center justify-between gap-2 rounded-full bg-[#F5F5F5] py-2 pl-4 pr-2.5 text-left transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:hover:bg-[#262626]"
                    >
                      <div className="min-w-0">
                        <span className="block truncate font-display text-[14px] font-bold text-[#090909] dark:text-white">
                          {cat.label}
                        </span>
                        <span className="font-mono-tabular block text-[11px] leading-tight text-[#737373] dark:text-[#808080]">
                          {cat.count}
                        </span>
                      </div>
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          categoryColorChips[idx % categoryColorChips.length]
                        }`}
                      >
                        <Icon className="h-4 w-4" strokeWidth={2} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {recentSearches.length > 0 && (
              <section>
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-[14px] font-bold text-[#525252] dark:text-[#B3B3B3]">
                    Recent searches
                  </h2>
                  <button
                    type="button"
                    onClick={clearRecentSearches}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#F5F5F5] px-3 text-xs font-semibold text-[#525252] hover:bg-[#EBEBEB] hover:text-[#090909] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#262626] dark:hover:text-white"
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
                      className="min-h-[38px] rounded-full bg-[#F5F5F5] px-4 py-1.5 text-xs font-semibold text-[#090909] transition-colors hover:bg-[#090909] hover:text-white dark:bg-[#141414] dark:text-white dark:hover:bg-white dark:hover:text-[#090909]"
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
