import React from 'react';
import { Star } from 'lucide-react';
import type { Product, ProductCategory } from '../types/store';
import { useStore } from '../context/StoreContext';
import { formatPrice, getProductActionState } from '../utils/catalog';
import { ProductArtwork } from './ProductArtwork';

interface ProductCardProps {
  product: Product;
  variant?: 'editorial' | 'app-row' | 'book' | 'asset' | 'game' | 'ranked' | 'spotlight';
  rank?: number;
  onActionClick?: (product: Product) => void;
}

const CATEGORY_BADGE_STYLES: Record<ProductCategory, string> = {
  apps: 'bg-white/95 text-[#090909] dark:bg-[#141414]/90 dark:text-white',
  games: 'bg-white/95 text-[#090909] dark:bg-[#141414]/90 dark:text-white',
  books: 'bg-white/95 text-[#090909] dark:bg-[#141414]/90 dark:text-white',
  assets: 'bg-white/95 text-[#090909] dark:bg-[#141414]/90 dark:text-white',
};

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  variant = 'editorial',
  rank,
  onActionClick,
}) => {
  const { navigate, downloads, purchases, activeDownloads, triggerDownload } = useStore();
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

  const handleAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onActionClick) {
      onActionClick(product);
      return;
    }
    if (isPaidLocked || isUnavailable) {
      navigate(`/product/${product.id}`);
      return;
    }
    triggerDownload(product);
  };

  const renderGetButton = (size: 'compact' | 'normal' = 'normal') => (
    <button
      type="button"
      disabled={isDownloading || isUnavailable}
      onClick={handleAction}
      aria-label={
        isUnavailable
          ? `${product.name} unavailable`
          : isPaidLocked
          ? `${product.name} ${formatPrice(product.priceCents)}`
          : `Get ${product.name}`
      }
      className={`font-mono-tabular relative overflow-hidden shrink-0 rounded-full font-semibold tracking-[-0.01em] transition-all duration-150 active:scale-[0.97] whitespace-nowrap ${
        isUnavailable
          ? 'bg-[#EBEBEB] text-[#737373] dark:bg-[#1E1E1E] dark:text-[#737373]'
          : 'bg-[#090909] text-white hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]'
      } ${
        size === 'compact'
          ? 'min-h-[36px] min-w-[68px] px-4 py-1.5 text-[12px]'
          : 'min-h-[38px] min-w-[74px] px-4.5 py-1.5 text-[12px]'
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
  );

  // Ranked / App-row list item
  if (variant === 'app-row' || variant === 'ranked') {
    return (
      <div className="group flex items-center justify-between gap-3.5 rounded-[20px] px-2 py-2.5 transition-colors hover:bg-[#F5F5F5] dark:hover:bg-[#141414]">
        <button
          type="button"
          onClick={() => navigate(`/product/${product.id}`)}
          className="flex min-w-0 flex-1 items-center gap-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
        >
          {variant === 'ranked' && typeof rank === 'number' && (
            <span className="font-mono-tabular w-5 shrink-0 text-center text-[13px] font-bold text-[#737373] dark:text-[#A3A3A3]">
              {rank}
            </span>
          )}
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[18px] bg-[#EBEBEB] ring-1 ring-black/5 dark:bg-[#1E1E1E] dark:ring-white/10">
            <ProductArtwork product={product} aspect="square" className="h-full w-full" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display text-[15px] font-semibold tracking-[-0.01em] text-[#090909] transition-colors group-hover:text-[#525252] dark:text-white dark:group-hover:text-[#D4D4D4]">
              {product.name}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#525252] dark:text-[#A3A3A3]">
              {product.developerOrAuthor}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#737373] dark:text-[#808080] font-mono-tabular">
              {product.popular ? (
                <span className="inline-flex items-center gap-0.5 font-semibold text-[#090909] dark:text-white">
                  Top
                  <Star className="h-3 w-3 fill-current" />
                </span>
              ) : (
                <span className="font-semibold text-[#090909] dark:text-white">
                  {product.subCategory}
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span className="truncate">{product.downloadSize}</span>
              {product.priceCents > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#090909] dark:text-white">
                    {formatPrice(product.priceCents)}
                  </span>
                </>
              )}
            </div>
          </div>
        </button>

        {renderGetButton('compact')}
      </div>
    );
  }

  // Spotlight Editorial Card
  if (variant === 'spotlight') {
    return (
      <article className="group flex flex-col overflow-hidden rounded-[24px] bg-[#F5F5F5] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EBEBEB] dark:bg-[#141414] dark:hover:bg-[#1E1E1E]">
        <button
          type="button"
          onClick={() => navigate(`/product/${product.id}`)}
          className="relative aspect-[16/9] w-full overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
        >
          <ProductArtwork product={product} aspect="wide" className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          <div className="absolute left-3.5 top-3.5">
            <span className="inline-flex items-center rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[#090909] backdrop-blur-sm">
              {product.subCategory}
            </span>
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <p className="text-[11px] font-medium text-[#E5E5E5]">
              {product.downloadSize}
            </p>
            <p className="mt-0.5 font-display text-[14px] font-semibold leading-snug text-white line-clamp-2">
              {product.shortDescription}
            </p>
          </div>
        </button>

        <div className="flex items-center justify-between gap-3 px-4 py-3.5">
          <button
            type="button"
            onClick={() => navigate(`/product/${product.id}`)}
            className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
          >
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-[14px] ring-1 ring-black/5 dark:ring-white/10">
              <ProductArtwork product={product} aspect="square" className="h-full w-full" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate font-display text-[14px] font-bold tracking-[-0.01em] text-[#090909] dark:text-white">
                {product.name}
              </h3>
              <p className="truncate text-[12px] text-[#525252] dark:text-[#A3A3A3]">
                {product.developerOrAuthor}
                {product.priceCents > 0 ? ` · ${formatPrice(product.priceCents)}` : ''}
              </p>
            </div>
          </button>

          {renderGetButton('compact')}
        </div>
      </article>
    );
  }

  const aspect =
    variant === 'book' ? 'portrait' : variant === 'game' ? 'wide' : 'landscape';

  return (
    <article className="group flex flex-col justify-between overflow-hidden rounded-[22px] bg-[#F5F5F5] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#EBEBEB] dark:bg-[#141414] dark:hover:bg-[#1E1E1E]">
      <button
        type="button"
        onClick={() => navigate(`/product/${product.id}`)}
        className="flex flex-1 flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
      >
        <div className="relative w-full overflow-hidden">
          <ProductArtwork product={product} aspect={aspect} className="w-full" />
          <span
            className={`absolute left-2.5 top-2.5 inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold shadow-xs ${
              CATEGORY_BADGE_STYLES[product.category]
            }`}
          >
            {product.subCategory}
          </span>
        </div>
        <div className="flex flex-1 flex-col px-3.5 pt-3 pb-1.5">
          <h3 className="font-display text-[14px] font-bold leading-snug tracking-[-0.01em] text-[#090909] dark:text-white line-clamp-2 sm:text-[15px]">
            {product.name}
          </h3>
          <p className="mt-0.5 text-[12px] text-[#525252] dark:text-[#A3A3A3] line-clamp-1">
            {product.developerOrAuthor}
          </p>
          <p className="mt-1 text-[12px] leading-snug text-[#525252] dark:text-[#B3B3B3] line-clamp-2">
            {product.shortDescription}
          </p>
          <div className="mt-2 flex items-center gap-1.5 truncate text-[11px] font-medium text-[#737373] dark:text-[#808080] font-mono-tabular">
            {product.popular ? (
              <span className="inline-flex items-center gap-0.5 font-semibold text-[#090909] dark:text-white">
                Top
                <Star className="h-3 w-3 fill-current" />
              </span>
            ) : (
              <span className="font-semibold text-[#090909] dark:text-white">
                {product.subCategory}
              </span>
            )}
            <span aria-hidden="true">·</span>
            <span className="truncate">
              {variant === 'book' && product.pageCount
                ? `${product.pageCount} pp`
                : variant === 'asset'
                ? product.formats.slice(0, 3).join(' / ')
                : product.downloadSize}
            </span>
          </div>
        </div>
      </button>

      <div className="flex items-center justify-end gap-2 px-3.5 pb-3.5 pt-1.5">
        {renderGetButton('compact')}
      </div>
    </article>
  );
};
