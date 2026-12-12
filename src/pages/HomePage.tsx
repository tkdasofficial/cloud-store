import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Box,
  Gamepad2,
  LayoutGrid,
  Sparkles,
  Star,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { ProductArtwork } from '../components/ProductArtwork';
import { CatalogStatePlaceholder, SectionHeader } from '../components/StorePrimitives';
import { chunkIntoTriples, formatPrice } from '../utils/catalog';
import { computeProductRankScore, getProductReleaseTimestamp } from '../utils/catalogFilters';

export const HomePage: React.FC = () => {
  const {
    publishedProducts,
    collections,
    downloads,
    purchases,
    activeDownloads,
    catalogLoading,
    catalogError,
    reloadCatalog,
    triggerDownload,
    navigate,
  } = useStore();
  const [showAllCharts, setShowAllCharts] = useState(false);
  const [heroImgError, setHeroImgError] = useState(false);
  const recScrollerRef = useRef<HTMLDivElement | null>(null);

  const heroCollection = collections.find((c) => c.featured) ?? collections[0];
  const heroSpotlightProduct =
    publishedProducts.find((p) => p.featured && p.artworkUrl) ?? publishedProducts[0];

  const rankedAll = useMemo(() => {
    return [...publishedProducts].sort((a, b) => {
      const diff =
        computeProductRankScore(b, downloads, purchases) -
        computeProductRankScore(a, downloads, purchases);
      if (diff !== 0) return diff;
      return getProductReleaseTimestamp(b) - getProductReleaseTimestamp(a);
    });
  }, [publishedProducts, downloads, purchases]);

  const rankedAppsAndGames = useMemo(() => {
    const filtered = rankedAll.filter(
      (p) => p.category === 'apps' || p.category === 'games'
    );
    return filtered.length > 0 ? filtered : rankedAll;
  }, [rankedAll]);

  const recommendedColumns = useMemo(
    () => chunkIntoTriples(rankedAppsAndGames.slice(0, 9)),
    [rankedAppsAndGames]
  );

  const spotlightCards = useMemo(
    () =>
      publishedProducts
        .filter((p) => p.featured && (p.category === 'apps' || p.category === 'games'))
        .slice(0, 6),
    [publishedProducts]
  );

  const topCharts = useMemo(
    () => (showAllCharts ? rankedAppsAndGames : rankedAppsAndGames.slice(0, 6)),
    [rankedAppsAndGames, showAllCharts]
  );

  const curatedBooks = useMemo(
    () => publishedProducts.filter((p) => p.category === 'books').slice(0, 12),
    [publishedProducts]
  );

  const curatedAssets = useMemo(
    () => publishedProducts.filter((p) => p.category === 'assets').slice(0, 12),
    [publishedProducts]
  );

  const scrollRecommendations = (dir: -1 | 1) => {
    const el = recScrollerRef.current;
    if (!el) return;
    const step = Math.max(300, Math.round(el.clientWidth * 0.46));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  const heroDownloading = heroSpotlightProduct
    ? activeDownloads[heroSpotlightProduct.id] !== undefined
    : false;
  const heroUnavailable = Boolean(
    heroSpotlightProduct &&
      heroSpotlightProduct.priceCents <= 0 &&
      heroSpotlightProduct.downloadAvailable === false
  );
  const heroPaidLocked = Boolean(
    heroSpotlightProduct &&
      heroSpotlightProduct.priceCents > 0 &&
      !purchases.some((p) => p.productId === heroSpotlightProduct.id)
  );

  const handleHeroGet = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!heroSpotlightProduct) return;
    const isPurchased = purchases.some((p) => p.productId === heroSpotlightProduct.id);
    if (heroSpotlightProduct.priceCents > 0 && !isPurchased) {
      navigate(`/product/${heroSpotlightProduct.id}`);
      return;
    }
    triggerDownload(heroSpotlightProduct);
  };

  if (catalogLoading) {
    return (
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-4 sm:px-6">
        <CatalogStatePlaceholder mode="loading" title="Loading Cloud Store catalog" />
      </main>
    );
  }

  if (catalogError) {
    return (
      <main className="mx-auto max-w-6xl px-4 pb-28 pt-4 sm:px-6">
        <CatalogStatePlaceholder
          mode="error"
          title="Unable to load Cloud Store"
          description={catalogError}
          actionLabel="Retry"
          onAction={reloadCatalog}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pb-28 pt-4 sm:px-6">
      {/* Quick Category Jump Pills */}
      <section aria-label="Store categories" className="pb-4">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {[
            { label: 'Apps', path: '/apps', icon: LayoutGrid },
            { label: 'Games', path: '/games', icon: Gamepad2 },
            { label: 'Books', path: '/books', icon: BookOpen },
            { label: 'Assets', path: '/assets', icon: Box },
          ].map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.label}
                type="button"
                onClick={() => navigate(cat.path)}
                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[13px] font-semibold text-[#090909] transition-colors hover:bg-[#090909] hover:text-white dark:border-[#242424] dark:bg-[#141414] dark:text-white dark:hover:bg-white dark:hover:text-[#090909]"
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={2} />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Hero Spotlight Banner + Integrated Product Lockup */}
      <section className="pb-5">
        {heroCollection && (
          <div className="overflow-hidden rounded-[28px] border border-[#E5E5E5] bg-[#F5F5F5] dark:border-[#242424] dark:bg-[#141414]">
            <div className="lg:grid lg:grid-cols-12 lg:items-stretch">
              <div className="relative aspect-[16/9] overflow-hidden bg-[#141414] lg:col-span-7 lg:aspect-auto lg:min-h-[286px]">
                {heroCollection.heroImageUrl && !heroImgError ? (
                  <img
                    src={heroCollection.heroImageUrl}
                    alt={heroCollection.title}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-8 text-white/90">
                    <Sparkles className="h-14 w-14 opacity-70" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent lg:hidden" />
                <div className="absolute left-4 top-4">
                  <span className="inline-flex items-center rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-[#090909] backdrop-blur-sm">
                    {heroCollection.subtitle || 'Featured Collection'}
                  </span>
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5 lg:hidden">
                  <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] text-white text-balance">
                    {heroCollection.title}
                  </h1>
                </div>
              </div>

              <div className="flex flex-col justify-center gap-4 p-4 sm:p-5 lg:col-span-5 lg:p-6">
                <div className="hidden lg:block">
                  <span className="inline-flex items-center rounded-full bg-[#090909] px-3 py-1 text-[11px] font-bold text-white dark:bg-white dark:text-[#090909]">
                    {heroCollection.subtitle || 'Editor’s Choice'}
                  </span>
                  <h1 className="mt-2.5 font-display text-[24px] font-bold leading-tight tracking-[-0.025em] text-[#090909] dark:text-white xl:text-[26px] text-balance">
                    {heroCollection.title}
                  </h1>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                    {heroCollection.description}
                  </p>
                </div>

                {heroSpotlightProduct && (
                  <div className="flex items-center justify-between gap-3 rounded-[22px] border border-[#E5E5E5] bg-white p-3.5 shadow-xs dark:border-[#242424] dark:bg-[#1E1E1E]">
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${heroSpotlightProduct.id}`)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
                    >
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[14px] ring-1 ring-black/5 dark:ring-white/10">
                        <ProductArtwork
                          product={heroSpotlightProduct}
                          aspect="square"
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-[14px] font-bold tracking-[-0.01em] text-[#090909] dark:text-white">
                          {heroSpotlightProduct.name}
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 truncate text-[12px] text-[#525252] dark:text-[#A3A3A3]">
                          <span>{heroSpotlightProduct.developerOrAuthor}</span>
                          <span aria-hidden="true">·</span>
                          {heroSpotlightProduct.popular ? (
                            <span className="inline-flex items-center gap-0.5 font-semibold text-[#090909] dark:text-white">
                              Top
                              <Star className="h-3 w-3 fill-current" />
                            </span>
                          ) : (
                            <span className="font-semibold text-[#090909] dark:text-white">
                              {heroSpotlightProduct.subCategory}
                            </span>
                          )}
                          {heroSpotlightProduct.priceCents > 0
                            ? ` · ${formatPrice(heroSpotlightProduct.priceCents)}`
                            : ''}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled={heroDownloading || heroUnavailable}
                      onClick={handleHeroGet}
                      aria-label={
                        heroPaidLocked && heroSpotlightProduct
                          ? `${heroSpotlightProduct.name} ${formatPrice(heroSpotlightProduct.priceCents)}`
                          : `Get ${heroSpotlightProduct.name}`
                      }
                      className={`font-mono-tabular min-h-[38px] min-w-[70px] shrink-0 rounded-full px-4 py-1.5 text-[12px] font-semibold transition-colors ${
                        heroUnavailable
                          ? 'bg-[#EBEBEB] text-[#737373] dark:bg-[#262626] dark:text-[#737373]'
                          : 'bg-[#090909] text-white hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]'
                      }`}
                    >
                      {heroUnavailable
                        ? 'Unavailable'
                        : heroPaidLocked
                        ? formatPrice(heroSpotlightProduct.priceCents)
                        : 'Get'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Recommended for you — Play Store 3-row columns */}
      <section className="py-5">
        <SectionHeader
          title="Recommended for you"
          rightSlot={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollRecommendations(-1)}
                aria-label="Previous recommendations"
                className="hidden h-9 w-9 min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#525252] transition-colors hover:bg-[#090909] hover:text-white dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-white dark:hover:text-[#090909] sm:flex"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={() => scrollRecommendations(1)}
                aria-label="Next recommendations"
                className="flex h-9 w-9 min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#525252] transition-colors hover:bg-[#090909] hover:text-white dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-white dark:hover:text-[#090909]"
              >
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          }
        />

        <div
          ref={recScrollerRef}
          data-testid="recommended-carousel"
          className="mt-2.5 flex gap-5 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar"
        >
          {recommendedColumns.map((col, colIdx) => (
            <div
              key={`rec-col-${colIdx}`}
              data-testid="recommended-column"
              className="w-[88%] shrink-0 snap-start sm:w-[47%] lg:w-[44%]"
            >
              {col.map((item) => (
                <ProductCard key={item.id} product={item} variant="app-row" />
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* Featured Spotlight */}
      {spotlightCards.length > 0 && (
        <section className="py-5">
          <SectionHeader
            title="Spotlight"
            actionLabel="Explore featured releases"
            onAction={() => navigate('/games')}
          />

          <div className="mt-3 flex gap-3.5 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar">
            {spotlightCards.map((item) => (
              <div key={item.id} className="w-[268px] shrink-0 snap-start sm:w-[300px]">
                <ProductCard product={item} variant="spotlight" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Top Charts Ranked Showcase */}
      <section className="py-5">
        <SectionHeader
          title="Top charts"
          actionLabel={showAllCharts ? 'Show compact top charts' : 'Show all top charts'}
          onAction={() => setShowAllCharts((v) => !v)}
          actionRotated={showAllCharts}
        />

        <div className="mt-2 grid grid-cols-1 gap-x-8 md:grid-cols-2">
          {topCharts.map((item, idx) => (
            <ProductCard key={item.id} product={item} variant="ranked" rank={idx + 1} />
          ))}
        </div>
      </section>

      {/* Books Shelf */}
      {curatedBooks.length > 0 && (
        <section className="py-5">
          <SectionHeader
            title="Books & monographs"
            actionLabel="Browse all books"
            onAction={() => navigate('/books')}
          />
          <div className="mt-3 flex gap-3.5 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar">
            {curatedBooks.map((book) => (
              <div key={book.id} className="w-[168px] shrink-0 snap-start sm:w-[196px]">
                <ProductCard product={book} variant="book" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Digital Assets */}
      {curatedAssets.length > 0 && (
        <section className="pt-5">
          <SectionHeader
            title="Digital assets"
            actionLabel="Browse all digital assets"
            onAction={() => navigate('/assets')}
          />
          <div className="mt-3 flex gap-3.5 overflow-x-auto pb-1 snap-x snap-mandatory no-scrollbar">
            {curatedAssets.map((asset) => (
              <div key={asset.id} className="w-[244px] shrink-0 snap-start sm:w-[272px]">
                <ProductCard product={asset} variant="asset" />
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
};
