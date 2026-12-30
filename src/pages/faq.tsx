import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, Loader2, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GlobalHeader } from '../components/GlobalHeader';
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
    <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      {searchOpen ? (
        <header className="store-glass sticky top-0 z-30 border-b border-black/[0.06] dark:border-white/[0.08] pt-safe">
          <div className="mx-auto flex h-[60px] max-w-4xl items-center gap-2.5 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={handleBackClick}
              aria-label="Close search"
              className="flex h-[44px] w-[44px] min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] transition-colors hover:bg-[#EBEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:hover:bg-[#2C2C2E] dark:focus-visible:outline-[#0A84FF]"
            >
              <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>

            <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-black/[0.08] bg-white px-4 transition-colors focus-within:border-[#0071E3] dark:border-white/[0.1] dark:bg-[#1C1C1E] dark:focus-within:border-[#0A84FF]">
              <Search className="h-4 w-4 shrink-0 text-[#6E6E73] dark:text-[#8E8E93]" />
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search questions..."
                aria-label="Search FAQ"
                className="min-w-0 flex-1 bg-transparent text-[14px] text-[#1D1D1F] placeholder-[#6E6E73] focus:outline-none dark:text-[#F5F5F7] dark:placeholder-[#8E8E93]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#6E6E73] transition-colors hover:bg-black/[0.06] dark:text-[#A1A1A6] dark:hover:bg-white/[0.1]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </header>
      ) : (
        <GlobalHeader
          title="FAQ"
          onBack={handleBackClick}
          backAriaLabel="Go back"
          maxWidthClassName="max-w-4xl"
          rightSlot={
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search FAQ"
              className="flex h-9 w-9 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full text-[#0071E3] transition-colors hover:bg-black/[0.05] dark:text-[#0A84FF] dark:hover:bg-white/[0.1]"
            >
              <Search className="h-[19px] w-[19px]" strokeWidth={2} />
            </button>
          }
        />
      )}

      <main className="page-enter mx-auto max-w-4xl px-4 pb-16 pt-4 sm:px-6">
        <h1 className="sr-only">FAQ</h1>
        <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
          {(['All', ...availableCategories] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0071E3] text-white shadow-sm dark:bg-[#0A84FF]'
                    : 'bg-white text-[#515154] hover:bg-black/[0.04] hover:text-[#1D1D1F] dark:bg-[#1C1C1E] dark:text-[#A1A1A6] dark:hover:bg-[#2C2C2E] dark:hover:text-[#F5F5F7]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {publicConfigLoading && publishedFaqs.length === 0 ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-5 w-5 animate-spin text-[#0071E3] dark:text-[#0A84FF]" />
          </div>
        ) : groupedFaqs.length === 0 ? (
          <div className="store-card-shadow mt-8 rounded-[24px] bg-white p-10 text-center dark:bg-[#1C1C1E]">
            <p className="font-display text-[17px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
              No matching questions found
            </p>
            <p className="mt-1 text-[13.5px] text-[#6E6E73] dark:text-[#98989D]">
              Try a different search term.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-7">
            {groupedFaqs.map((group) => (
              <section key={group.category}>
                <h2 className="px-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] dark:text-[#8E8E93]">
                  {group.category}
                </h2>
                <div className="store-card-shadow mt-2 divide-y divide-black/[0.06] overflow-hidden rounded-[22px] bg-white dark:divide-white/[0.08] dark:bg-[#1C1C1E]">
                  {group.items.map((item) => {
                    const isOpen = openId === item.id;
                    return (
                      <div key={item.id}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenId(isOpen ? null : item.id)}
                          className="flex min-h-[56px] w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                        >
                          <span className="font-display text-[14.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {item.question}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-[#0071E3] transition-transform duration-150 dark:text-[#0A84FF] ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="border-t border-black/[0.05] bg-[#F9F9FB] px-5 py-4 text-[14px] leading-relaxed text-[#515154] dark:border-white/[0.06] dark:bg-[#232326] dark:text-[#D1D1D6]">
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
