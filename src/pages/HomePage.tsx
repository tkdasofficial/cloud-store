import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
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

  // 9 products -> 3 columns of 3 stacked apps (Up/Down) scrolling horizontally
  const recommendedColumns = useMemo(
    () => chunkIntoTriples(rankedAll.slice(0, 9)),
    [rankedAll]
  );

  const spotlightCards = useMemo(
    () =>
      publishedProducts
        .filter((p) => p.featured && (p.category === 'apps' || p.category === 'games'))
        .slice(0, 3),
    [publishedProducts]
  );

  const topCharts = useMemo(
    () => (showAllCharts ? rankedAll : rankedAll.slice(0, 6)),
    [rankedAll, showAllCharts]
  );

  const curatedBooks = useMemo(
    () => publishedProducts.filter((p) => p.category === 'books').slice(0, 3),
    [publishedProducts]
  );

  const curatedAssets = useMemo(
    () => publishedProducts.filter((p) => p.category === 'assets').slice(0, 3),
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
      <main className="mx-auto max-w-6xl px-[18px] pb-28 pt-3.5 sm:px-5 sm:pt-4">
        <CatalogStatePlaceholder mode="loading" title="Loading Cloud Store catalog" />
      </main>
    );
  }

  if (catalogError) {
    return (
      <main className="mx-auto max-w-6xl px-[18px] pb-28 pt-3.5 sm:px-5 sm:pt-4">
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
    <main className="mx-auto max-w-6xl px-[18px] pb-28 pt-3.5 sm:px-5 sm:pt-4">
      {/* Hero Spotlight Banner + Integrated Product Lockup */}
      <section className="border-b border-[#E5E5E5] pb-5 dark:border-[#252525]">
        {heroCollection && (
          <div className="overflow-hidden rounded-3xl border border-[#E5E5E5] bg-[#FAFAFA] dark:border-[#252525] dark:bg-[#121212]">
            <div className="lg:grid lg:grid-cols-12 lg:items-stretch">
              <div className="relative aspect-[16/9] lg:col-span-7 lg:aspect-auto lg:min-h-[276px]">
                <img
                  src={heroCollection.heroImageUrl}
                  alt={heroCollection.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent lg:hidden" />
                <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5 lg:hidden">
                  <p className="text-[12px] font-medium text-[#E5E5E5]">
                    {heroCollection.subtitle}
                  </p>
                  <h1 className="mt-1 text-[21px] font-semibold leading-tight tracking-[-0.02em] text-white text-balance">
                    {heroCollection.title}
                  </h1>
                </div>
              </div>

              <div className="flex flex-col justify-center gap-3.5 p-4 sm:p-5 lg:col-span-5 lg:p-6">
                <div className="hidden lg:block">
                  <p className="text-[12px] font-medium text-[#888888]">
                    {heroCollection.subtitle}
                  </p>
                  <h1 className="mt-1 text-[24px] font-semibold leading-tight tracking-[-0.025em] text-[#090909] dark:text-white xl:text-[26px] text-balance">
                    {heroCollection.title}
                  </h1>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#555555] dark:text-[#AAAAAA]">
                    {heroCollection.description}
                  </p>
                </div>

                {heroSpotlightProduct && (
                  <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5E5E5] bg-white p-3 dark:border-[#252525] dark:bg-[#191919]">
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${heroSpotlightProduct.id}`)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
                    >
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-[#E5E5E5] dark:border-[#252525]">
                        <ProductArtwork
                          product={heroSpotlightProduct}
                          aspect="square"
                          className="h-full w-full"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold tracking-[-0.01em] text-[#090909] dark:text-white">
                          {heroSpotlightProduct.name}
                        </p>
                        <p className="mt-0.5 truncate text-[12px] text-[#888888]">
                          {heroSpotlightProduct.developerOrAuthor} ·{' '}
                          {heroSpotlightProduct.downloadSize}
                          {heroSpotlightProduct.priceCents > 0
                            ? ` · ${formatPrice(heroSpotlightProduct.priceCents)}`
                            : ''}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled={heroDownloading}
                      onClick={handleHeroGet}
                      aria-label={`Get ${heroSpotlightProduct.name}`}
                      className="min-h-[36px] min-w-[66px] shrink-0 rounded-full bg-[#090909] px-4 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#252525] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                    >
                      Get
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Recommended for you — 3 vertical rows (Up/Down) per column, horizontal scrolling between columns */}
      <section className="border-b border-[#E5E5E5] py-5 dark:border-[#252525]">
        <SectionHeader
          title="Recommended for you"
          rightSlot={
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollRecommendations(-1)}
                aria-label="Previous recommendations"
                className="hidden h-9 w-9 min-h-[38px] min-w-[38px] items-center justify-center rounded-full border border-[#E5E5E5] text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#191919] sm:flex"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => scrollRecommendations(1)}
                aria-label="Next recommendations"
                className="flex h-9 w-9 min-h-[38px] min-w-[38px] items-center justify-center rounded-full border border-[#E5E5E5] text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#191919]"
              >
                <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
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
              className="w-[88%] shrink-0 snap-start divide-y divide-[#E5E5E5] dark:divide-[#252525] sm:w-[47%] lg:w-[44%]"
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
        <section className="border-b border-[#E5E5E5] py-5 dark:border-[#252525]">
          <SectionHeader
            title="Spotlight"
            actionLabel="Explore featured releases"
            onAction={() => navigate('/games')}
          />

          <div
            className={`mt-3 flex gap-4 overflow-x-auto pb-1 no-scrollbar md:grid md:overflow-visible ${
              spotlightCards.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
            }`}
          >
            {spotlightCards.map((item) => (
              <div key={item.id} className="w-[280px] shrink-0 md:w-auto">
                <ProductCard product={item} variant="spotlight" />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Top Charts Ranked Showcase */}
      <section className="border-b border-[#E5E5E5] py-5 dark:border-[#252525]">
        <SectionHeader
          title="Top charts"
          actionLabel={showAllCharts ? 'Show compact top charts' : 'Show all top charts'}
          onAction={() => setShowAllCharts((v) => !v)}
          actionRotated={showAllCharts}
        />

        <div className="mt-2 grid grid-cols-1 gap-x-8 divide-y divide-[#E5E5E5] dark:divide-[#252525] md:grid-cols-2 md:divide-y-0">
          {topCharts.map((item, idx) => (
            <ProductCard key={item.id} product={item} variant="ranked" rank={idx + 1} />
          ))}
        </div>
      </section>

      {/* Books Shelf */}
      {curatedBooks.length > 0 && (
        <section className="border-b border-[#E5E5E5] py-5 dark:border-[#252525]">
          <SectionHeader
            title="Books & monographs"
            actionLabel="Browse all books"
            onAction={() => navigate('/books')}
          />
          <div className="mt-3 flex gap-3.5 overflow-x-auto pb-1 no-scrollbar md:grid md:grid-cols-3 md:overflow-visible lg:grid-cols-4">
            {curatedBooks.map((book) => (
              <div key={book.id} className="w-[178px] shrink-0 sm:w-[205px] md:w-auto">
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
          <div
            className={`mt-3 flex gap-4 overflow-x-auto pb-1 no-scrollbar md:grid md:overflow-visible ${
              curatedAssets.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
            }`}
          >
            {curatedAssets.map((asset) => (
              <div key={asset.id} className="w-[250px] shrink-0 md:w-auto">
                <ProductCard product={asset} variant="asset" />
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
};
