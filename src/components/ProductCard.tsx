import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Product } from '../types/store';
import { useStore } from '../context/StoreContext';
import { formatPrice, getProductActionState } from '../utils/catalog';
import { ProductArtwork } from './ProductArtwork';
import { getProductPath } from '../utils/productUrl';

interface ProductCardProps {
  product: Product;
  variant?: 'editorial' | 'app-row' | 'book' | 'asset' | 'game' | 'ranked' | 'spotlight';
  rank?: number;
  showDivider?: boolean;
  onActionClick?: (product: Product) => void;
}

interface GetButtonProps {
  product: Product;
  size?: 'compact' | 'dock' | 'normal' | 'hero';
  tone?: 'tonal' | 'solid' | 'glass';
  fullWidthPair?: boolean;
  onActionClick?: (product: Product) => void;
}

export const ProductActionButton: React.FC<GetButtonProps> = ({
  product,
  size = 'compact',
  tone = 'tonal',
  fullWidthPair = false,
  onActionClick,
}) => {
  const { navigate, downloads, purchases, activeDownloads, triggerDownload, cancelDownload } =
    useStore();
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

  const percentValue =
    typeof progress === 'number' && Number.isFinite(progress)
      ? Math.min(100, Math.max(0, Math.round(progress)))
      : 0;

  const handleAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isDownloading) return;
    if (onActionClick) {
      onActionClick(product);
      return;
    }
    if (isPaidLocked || isUnavailable) {
      navigate(getProductPath(product));
      return;
    }
    triggerDownload(product);
  };

  const handleCancel = (e: React.MouseEvent) => {
    e.stopPropagation();
    cancelDownload(product.id);
  };

  // STRICT rule: free actionable button displays strictly "GET" only.
  const buttonLabel = isUnavailable
    ? 'UNAVAILABLE'
    : isPaidLocked
    ? formatPrice(product.priceCents)
    : 'GET';

  // Exact matching dimensions for both percentage progress and CANCEL buttons
  const pairGapClass =
    size === 'hero'
      ? 'gap-2 sm:gap-2.5'
      : size === 'dock'
      ? 'gap-1.5 sm:gap-2'
      : size === 'normal'
      ? 'gap-2'
      : 'gap-1.5';

  const activePillSizeClass = fullWidthPair
    ? 'h-[30px] w-full min-w-0 text-[10.5px] sm:text-[11px]'
    : size === 'hero'
    ? 'h-[36px] w-full min-w-0 text-[12px] sm:h-[40px] sm:w-[112px] sm:flex-none sm:text-[13px]'
    : size === 'normal'
    ? 'h-[38px] w-[88px] text-[12px] sm:h-[40px] sm:w-[104px] sm:text-[13px]'
    : size === 'dock'
    ? 'h-[32px] w-[72px] text-[11px] sm:h-[34px] sm:w-[84px] sm:text-[12px]'
    : 'h-[30px] w-[68px] text-[11px] sm:w-[74px] sm:text-[11.5px]';

  const idlePillSizeClass =
    size === 'hero'
      ? 'h-[36px] min-w-[96px] px-6 text-[13.5px] sm:h-[40px] sm:min-w-[112px] sm:px-7 sm:text-[14px]'
      : size === 'normal'
      ? 'h-[38px] min-w-[96px] px-5 text-[13.5px] sm:h-[40px] sm:min-w-[110px] sm:px-6 sm:text-[14px]'
      : size === 'dock'
      ? 'h-[32px] min-w-[72px] px-4 text-[12.5px] sm:h-[34px] sm:min-w-[84px] sm:px-5 sm:text-[13px]'
      : 'h-[30px] min-w-[68px] px-3.5 text-[12.5px] sm:min-w-[74px] sm:px-4 sm:text-[13px]';

  const wrapperClass = isDownloading
    ? fullWidthPair
      ? 'relative flex w-full min-w-0 items-center justify-end'
      : size === 'hero'
      ? 'relative flex w-full max-w-[208px] min-w-0 items-center justify-start sm:inline-flex sm:w-auto sm:max-w-none'
      : 'relative inline-flex shrink-0 items-center justify-end'
    : 'relative inline-flex shrink-0 items-center justify-end';

  const pairLayoutClass = fullWidthPair
    ? `grid w-full min-w-0 grid-cols-2 items-center ${pairGapClass}`
    : size === 'hero'
    ? `grid w-full min-w-0 grid-cols-2 items-center sm:inline-flex sm:w-auto ${pairGapClass}`
    : `inline-flex shrink-0 items-center ${pairGapClass}`;

  const idleToneClass = isUnavailable
    ? 'bg-black/[0.06] text-[#8E8E93] dark:bg-white/[0.08] dark:text-[#636366]'
    : tone === 'solid'
    ? 'bg-[#0071E3] text-white shadow-[0_6px_16px_-4px_rgba(0,113,227,0.45)] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:shadow-[0_6px_18px_-4px_rgba(10,132,255,0.5)] dark:hover:bg-[#2D95FF]'
    : tone === 'glass'
    ? 'bg-white/25 text-white backdrop-blur-md ring-1 ring-white/30 hover:bg-white/35'
    : 'bg-[#F2F2F7] text-[#0071E3] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:text-[#0A84FF] dark:hover:bg-[#3A3A3C]';

  const progressTrackToneClass =
    tone === 'glass'
      ? 'bg-black/35 text-white ring-1 ring-white/35 backdrop-blur-md'
      : 'bg-[#F2F2F7] text-[#0071E3] ring-1 ring-[#0071E3]/20 dark:bg-[#2C2C2E] dark:text-[#0A84FF] dark:ring-[#0A84FF]/30';

  const progressFillToneClass =
    tone === 'glass'
      ? 'bg-white/35'
      : 'bg-[#0071E3]/18 dark:bg-[#0A84FF]/28';

  const cancelToneClass =
    tone === 'glass'
      ? 'bg-black/50 text-white ring-1 ring-white/35 backdrop-blur-md hover:bg-black/65'
      : 'bg-[#FEE2E2]/85 text-[#DC2626] hover:bg-[#FEE2E2] dark:bg-[#3A2224] dark:text-[#FF6B6B] dark:hover:bg-[#4A2A2D]';

  return (
    <div
      className={wrapperClass}
      onClick={(e) => {
        if (isDownloading) e.stopPropagation();
      }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDownloading ? (
          <motion.div
            key="downloading-pair"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className={`${size === 'hero' ? 'origin-left' : 'origin-right'} ${pairLayoutClass}`}
          >
            {/* Non-pausable live percentage progress pill */}
            <div
              role="progressbar"
              aria-label={`Downloading ${product.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percentValue}
              className={`font-mono-tabular relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full font-bold tracking-[0.02em] whitespace-nowrap ${activePillSizeClass} ${progressTrackToneClass}`}
            >
              <span
                aria-hidden="true"
                className={`absolute inset-0 origin-left transition-transform duration-150 ease-out ${progressFillToneClass}`}
                style={{ transform: `scaleX(${percentValue / 100})` }}
              />
              {percentValue < 100 && (
                <span
                  aria-hidden="true"
                  className="download-progress-shimmer pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent dark:via-white/15"
                />
              )}
              <span className="relative z-10 leading-none">{percentValue}%</span>
            </div>

            {/* Equal-sized CANCEL button directly on the right */}
            <motion.button
              type="button"
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -4 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1], delay: 0.02 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleCancel}
              aria-label={`Cancel ${product.name} download`}
              className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-[0.03em] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626] dark:focus-visible:outline-[#FF6B6B] ${activePillSizeClass} ${cancelToneClass}`}
            >
              <span className="leading-none">CANCEL</span>
            </motion.button>
          </motion.div>
        ) : (
          <motion.button
            key="idle-action"
            type="button"
            disabled={isUnavailable}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            whileTap={isUnavailable ? undefined : { scale: 0.95 }}
            onClick={handleAction}
            aria-label={
              isUnavailable
                ? `${product.name} unavailable`
                : isPaidLocked
                ? `Purchase ${product.name} for ${formatPrice(product.priceCents)}`
                : `Get ${product.name}`
            }
            className={`font-mono-tabular relative inline-flex shrink-0 ${size === 'hero' ? 'origin-left' : 'origin-right'} items-center justify-center overflow-hidden rounded-full font-bold tracking-[0.025em] transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:focus-visible:outline-[#0A84FF] ${idleToneClass} ${idlePillSizeClass}`}
          >
            <span className="relative z-10 leading-none">{buttonLabel}</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

interface EditorialHeroGridProps {
  products: Product[];
  label?: string;
}

/**
 * Apple App Store / Google Play Store editorial showcase cards.
 * Displays 2 rich full-bleed cards side-by-side on desktop and horizontal snap cards on mobile.
 */
export const EditorialHeroGrid: React.FC<EditorialHeroGridProps> = ({
  products,
  label = 'Featured',
}) => {
  const { navigate } = useStore();
  if (products.length === 0) return null;

  const cards = products.slice(0, 4);

  const visibleCards = cards.slice(0, 2);
  const isSingleCard = visibleCards.length === 1;

  return (
    <section aria-label={label}>
      <div
        className={
          isSingleCard
            ? 'pb-1 pt-1'
            : '-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-5 pt-1 no-scrollbar sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:scroll-px-0 md:px-0 md:pb-1'
        }
      >
        {visibleCards.map((product, idx) => {
          const href = getProductPath(product);
          const onNav = (e: React.MouseEvent<HTMLAnchorElement>) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            navigate(href);
          };
          return (
          <article
            key={product.id}
            className={`store-card-shadow group relative shrink-0 snap-start overflow-hidden rounded-[22px] transition-all duration-300 ease-out hover:-translate-y-1 ${
              isSingleCard
                ? 'w-full'
                : 'w-[calc(100vw-3.25rem)] max-w-[440px] md:w-auto md:max-w-none'
            }`}
          >
            {/* Full-bleed Studio Artwork */}
            <a
              href={href}
              onClick={onNav}
              aria-label={`Open ${product.name}`}
              className="relative block aspect-[4/3] w-full overflow-hidden text-left sm:aspect-[16/10] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white"
            >
              <ProductArtwork product={product} aspect="none" priority={idx === 0} className="h-full w-full" />

              {/* Cinematic editorial scrim for effortless contrast */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/75"
              />

              {/* Top Editorial Caption */}
              <div className="absolute left-5 right-5 top-5 sm:left-6 sm:right-6 sm:top-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/80 drop-shadow-xs">
                  {idx === 0 ? label : product.subCategory}
                </p>
                <h2 className="mt-1 font-display text-[22px] font-bold leading-[1.12] tracking-[-0.025em] text-white drop-shadow-sm sm:text-[26px] line-clamp-1">
                  {product.name}
                </h2>
                {product.shortDescription && (
                  <p className="mt-1 max-w-[38ch] text-[13.5px] leading-snug text-white/85 line-clamp-1 drop-shadow-xs">
                    {product.shortDescription}
                  </p>
                )}
              </div>
            </a>

            {/* Iconic Frosted Glass Bottom Dock Bar */}
            <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between gap-2.5 bg-black/30 px-3.5 py-3 backdrop-blur-xl sm:gap-3 sm:px-5 sm:py-3.5">
              <a
                href={href}
                onClick={onNav}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left sm:gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[11px] shadow-md ring-1 ring-white/25 sm:h-11 sm:w-11 sm:rounded-[12px]">
                  <ProductArtwork product={product} aspect="square" compact priority={idx === 0} className="h-full w-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[14px] font-semibold leading-tight text-white sm:text-[14.5px]">
                    {product.name}
                  </p>
                  <p className="mt-0.5 truncate text-[11.5px] text-white/75 sm:text-[12px]">
                    {product.developerOrAuthor}
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-tabular">{product.downloadSize}</span>
                  </p>
                </div>
              </a>

              <ProductActionButton product={product} size="compact" tone="glass" />
            </div>
          </article>
          );
        })}
      </div>
    </section>
  );
};

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  variant = 'editorial',
  rank,
  showDivider = false,
  onActionClick,
}) => {
  const { navigate, activeDownloads } = useStore();
  const isDownloading = activeDownloads[product.id] !== undefined;
  const href = getProductPath(product);
  const handleProductLink = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  };

  // Signature Apple App Store / Google Play Store List Row (no rank numbers)
  if (variant === 'app-row' || variant === 'ranked') {
    return (
      <div className="group relative flex items-center justify-between gap-2.5 py-2.5 sm:gap-3.5">
        <a
          href={href}
          onClick={handleProductLink}
          className="flex min-w-0 flex-1 items-center gap-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:focus-visible:outline-[#0A84FF]"
        >
          <div className="store-icon-shadow h-[60px] w-[60px] shrink-0 overflow-hidden rounded-[15px] transition-transform duration-200 ease-out group-hover:scale-[1.04]">
            <ProductArtwork product={product} aspect="square" compact className="h-full w-full" />
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display text-[15.5px] font-semibold leading-tight tracking-[-0.015em] text-[#1D1D1F] transition-colors group-hover:text-[#0071E3] dark:text-[#F5F5F7] dark:group-hover:text-[#0A84FF]">
              {product.name}
            </h3>
            <p className="mt-0.5 truncate text-[13px] leading-snug text-[#6E6E73] dark:text-[#98989D]">
              {product.subCategory}
              <span aria-hidden="true"> · </span>
              <span className="font-mono-tabular">{product.downloadSize}</span>
            </p>
          </div>
        </a>

        <ProductActionButton
          product={product}
          size="compact"
          tone="tonal"
          onActionClick={onActionClick}
        />

        {/* Signature indented App Store hairline divider */}
        {showDivider && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-[74px] right-0 h-px bg-black/[0.07] dark:bg-white/[0.09]"
          />
        )}
      </div>
    );
  }

  // Spotlight Card
  if (variant === 'spotlight') {
    return (
      <article className="store-card-shadow group flex h-full flex-col overflow-hidden rounded-[20px] bg-white transition-all duration-300 hover:-translate-y-1 dark:bg-[#1C1C1E]">
        <a
          href={href}
          onClick={handleProductLink}
          className="relative aspect-[16/9] w-full overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0071E3]"
        >
          <ProductArtwork product={product} aspect="none" className="h-full w-full" />
        </a>

        <div className="flex flex-1 items-center justify-between gap-3 p-4">
          <a
            href={href}
            onClick={handleProductLink}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <div className="store-icon-shadow h-11 w-11 shrink-0 overflow-hidden rounded-[11px]">
              <ProductArtwork product={product} aspect="square" compact className="h-full w-full" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-[14.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {product.name}
              </h3>
              <p className="truncate text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                {product.subCategory} · {product.downloadSize}
              </p>
            </div>
          </a>

          <ProductActionButton product={product} size="compact" tone="tonal" onActionClick={onActionClick} />
        </div>
      </article>
    );
  }

  // Uniform elevated card for Books, Assets, Games
  const aspect =
    variant === 'book' ? 'portrait' : variant === 'game' ? 'wide' : 'landscape';

  const metaDetail =
    variant === 'book' &&
    typeof product.pageCount === 'number' &&
    Number.isFinite(product.pageCount) &&
    product.pageCount > 0
      ? `${product.pageCount} pages`
      : product.downloadSize;

  return (
    <article className="store-card-shadow group flex h-full flex-col overflow-hidden rounded-[20px] bg-white transition-all duration-300 ease-out hover:-translate-y-1 dark:bg-[#1C1C1E]">
      <a
        href={href}
        onClick={handleProductLink}
        className="flex flex-1 flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0071E3]"
      >
        <div className="w-full overflow-hidden">
          <ProductArtwork product={product} aspect={aspect} className="w-full" />
        </div>
        <div className="flex flex-1 flex-col px-4 pt-3.5 pb-2">
          <p className="truncate text-[11px] font-bold uppercase tracking-[0.06em] text-[#0071E3] dark:text-[#0A84FF]">
            {product.subCategory}
          </p>
          <h3 className="mt-1 font-display text-[15.5px] font-semibold leading-snug tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] line-clamp-2">
            {product.name}
          </h3>
          <p className="mt-0.5 truncate text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
            {product.developerOrAuthor}
          </p>
        </div>
      </a>

      <div
        className={`mt-auto flex items-center justify-between gap-2 pt-2 ${
          variant === 'book' ? 'px-3 pb-3.5 sm:px-4 sm:pb-4' : 'px-4 pb-4'
        }`}
      >
        {!(variant === 'book' && isDownloading) && (
          <span className="font-mono-tabular truncate text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D] sm:text-[12.5px]">
            {metaDetail}
          </span>
        )}
        <ProductActionButton
          product={product}
          size="compact"
          tone="tonal"
          fullWidthPair={variant === 'book'}
          onActionClick={onActionClick}
        />
      </div>
    </article>
  );
};
