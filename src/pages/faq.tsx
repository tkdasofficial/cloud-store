import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, Loader2, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { FaqCategory } from '../types/store';

export const FaqPage: React.FC = () => {
  const { faqItems, publicConfigLoading, goBack } = useStore();
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<'All' | FaqCategory>('All');
  const [openId, setOpenId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setQuery('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  const handleBackClick = () => {
    if (searchOpen) {
      setSearchOpen(false);
      setQuery('');
      return;
    }
    goBack();
  };

  const publishedFaqs = useMemo(
    () => faqItems.filter((item) => item.isPublished),
    [faqItems]
  );

  const availableCategories = useMemo(() => {
    const seen = new Set<string>();
    const list: FaqCategory[] = [];
    for (const item of publishedFaqs) {
      const cat = String(item.category || '').trim();
      if (cat && !seen.has(cat)) {
        seen.add(cat);
        list.push(cat);
      }
    }
    return list;
  }, [publishedFaqs]);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return publishedFaqs.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [publishedFaqs, query, selectedCategory]);

  const groupedFaqs = useMemo(() => {
    const map = new Map<string, typeof filteredFaqs>();
    for (const item of filteredFaqs) {
      const cat = String(item.category || 'General Questions').trim() || 'General Questions';
      const existing = map.get(cat) ?? [];
      existing.push(item);
      map.set(cat, existing);
    }
    return Array.from(map.entries()).map(([category, items]) => ({
      category,
      items,
    }));
  }, [filteredFaqs]);

  return (
    <div className="min-h-screen bg-white text-[#090909] dark:bg-[#090909] dark:text-white">
      <header className="sticky top-0 z-30 border-b border-[#EBEBEB] bg-white/95 backdrop-blur-md dark:border-[#1E1E1E] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={handleBackClick}
            aria-label={searchOpen ? 'Close search' : 'Go back'}
            className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors duration-150 hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#222222]"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={2} />
          </button>

          {searchOpen ? (
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 h-10 transition-colors focus-within:border-[#090909] focus-within:bg-white dark:border-[#262626] dark:bg-[#141414] dark:focus-within:border-white dark:focus-within:bg-[#1C1C1C]">
              <Search className="h-4 w-4 shrink-0 text-[#737373] dark:text-[#8A8A8A]" />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search questions..."
                aria-label="Search FAQ"
                className="min-w-0 flex-1 bg-transparent text-[14px] text-[#090909] placeholder-[#737373] focus:outline-none dark:text-white dark:placeholder-[#808080]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#737373] transition-colors hover:bg-[#E5E5E5] hover:text-[#090909] dark:text-[#8A8A8A] dark:hover:bg-[#262626] dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <>
              <h1 className="min-w-0 flex-1 truncate font-display text-[17px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
                FAQ
              </h1>
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search FAQ"
                className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors duration-150 hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#222222]"
              >
                <Search className="h-4 w-4" strokeWidth={2} />
              </button>
            </>
          )}
        </div>
      </header>

      <main className="page-enter mx-auto max-w-4xl px-4 pb-16 pt-5 sm:px-6">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
          {(['All', ...availableCategories] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                    : 'bg-[#F5F5F5] text-[#525252] hover:bg-[#EBEBEB] hover:text-[#090909] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#262626] dark:hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {publicConfigLoading && publishedFaqs.length === 0 ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-5 w-5 animate-spin text-[#737373] dark:text-[#8A8A8A]" />
          </div>
        ) : groupedFaqs.length === 0 ? (
          <div className="mt-8 rounded-[24px] border border-[#E5E5E5] bg-[#F5F5F5] p-8 text-center dark:border-[#242424] dark:bg-[#141414]">
            <p className="font-display text-[16px] font-bold text-[#090909] dark:text-white">
              No matching questions found
            </p>
            <p className="mt-1 text-[13px] text-[#525252] dark:text-[#B3B3B3]">
              Try a different search term.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-8">
            {groupedFaqs.map((group) => (
              <section key={group.category}>
                <h2 className="font-display text-[15px] font-bold tracking-[-0.01em] text-[#090909] dark:text-white">
                  {group.category}
                </h2>
                <div className="mt-3 divide-y divide-[#E5E5E5] overflow-hidden rounded-[20px] border border-[#E5E5E5] bg-[#F5F5F5] dark:divide-[#242424] dark:border-[#242424] dark:bg-[#141414]">
                  {group.items.map((item) => {
                    const isOpen = openId === item.id;
                    return (
                      <div key={item.id}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenId(isOpen ? null : item.id)}
                          className="flex min-h-[54px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-[#EBEBEB] dark:hover:bg-[#1E1E1E]"
                        >
                          <span className="text-[14px] font-semibold text-[#090909] dark:text-white">
                            {item.question}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-[#525252] transition-transform duration-150 dark:text-[#B3B3B3] ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="border-t border-[#E5E5E5] bg-white px-5 py-4 text-[14px] leading-relaxed text-[#525252] dark:border-[#242424] dark:bg-[#090909] dark:text-[#B3B3B3]">
                            {item.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default FaqPage;
