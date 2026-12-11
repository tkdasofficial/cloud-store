import React from 'react';
import type { Product } from '../types/store';
import { useStore } from '../context/StoreContext';
import { formatPrice, getProductActionState } from '../utils/catalog';
import { ProductArtwork } from './ProductArtwork';

interface ProductCardProps {
  product: Product;
  variant?: 'editorial' | 'app-row' | 'book' | 'asset' | 'game' | 'ranked' | 'spotlight';
  rank?: number;
  onActionClick?: (product: Product) => void;
}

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
    if (isPaidLocked) {
      navigate(`/product/${product.id}`);
      return;
    }
    if (isUnavailable) {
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
      aria-label={isUnavailable ? `${product.name} unavailable` : `Get ${product.name}`}
      className={`relative overflow-hidden shrink-0 rounded-full bg-[#090909] font-medium tracking-[-0.01em] text-white transition-all duration-150 hover:bg-[#252525] active:scale-[0.97] disabled:opacity-55 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5] whitespace-nowrap ${
        size === 'compact'
          ? 'min-h-[36px] min-w-[66px] px-4 py-1.5 text-[12px]'
          : 'min-h-[38px] min-w-[72px] px-4 py-1.5 text-[12px]'
      }`}
    >
      <span className="relative z-10">{isUnavailable ? 'Unavailable' : 'Get'}</span>
      {isDownloading && (
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 top-0 bg-white/25 dark:bg-black/20 transition-all duration-150"
          style={{ width: `${progress ?? 20}%` }}
        />
      )}
    </button>
  );

  // Ranked / App-row list item (3-row Store charts)
  if (variant === 'app-row' || variant === 'ranked') {
    return (
      <div className="group flex items-center justify-between gap-3.5 py-2.5">
        <button
          type="button"
          onClick={() => navigate(`/product/${product.id}`)}
          className="flex min-w-0 flex-1 items-center gap-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
        >
          {variant === 'ranked' && typeof rank === 'number' && (
            <span className="font-mono-tabular w-5 shrink-0 text-center text-[13px] font-medium text-[#888888]">
              {rank}
            </span>
          )}
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-[#FAFAFA] dark:bg-[#141414]">
            <ProductArtwork product={product} aspect="square" className="h-full w-full" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] font-medium tracking-[-0.01em] text-[#090909] transition-opacity group-hover:opacity-75 dark:text-white">
              {product.name}
            </h3>
            <p className="mt-0.5 truncate text-[12px] text-[#666666] dark:text-[#9A9A9A]">
              {product.developerOrAuthor}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[#888888] font-mono-tabular">
              {product.subCategory}
              <span aria-hidden="true"> · </span>
              {product.downloadSize}
              {product.priceCents > 0 ? (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-medium text-[#090909] dark:text-[#E5E5E5]">
                    {formatPrice(product.priceCents)}
                  </span>
                </>
              ) : null}
            </p>
          </div>
        </button>

        {renderGetButton('compact')}
      </div>
    );
  }

  // Spotlight Editorial Card (16:9 visual banner + bottom product lockup + Get CTA)
  if (variant === 'spotlight') {
    return (
      <article className="group flex flex-col overflow-hidden rounded-3xl bg-[#FAFAFA] transition-transform duration-200 hover:-translate-y-0.5 dark:bg-[#121212]">
        <button
          type="button"
          onClick={() => navigate(`/product/${product.id}`)}
          className="relative aspect-[16/9] w-full overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
        >
          <ProductArtwork product={product} aspect="wide" className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <p className="text-[11px] font-medium text-[#D4D4D4]">
              {product.subCategory} · {product.downloadSize}
            </p>
            <p className="mt-0.5 text-[14px] font-medium leading-snug text-white line-clamp-2">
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
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl">
              <ProductArtwork product={product} aspect="square" className="h-full w-full" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-[14px] font-semibold tracking-[-0.01em] text-[#090909] dark:text-white">
                {product.name}
              </h3>
              <p className="truncate text-[12px] text-[#888888]">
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
    <article className="group flex flex-col justify-between overflow-hidden rounded-2xl bg-[#FAFAFA] transition-transform duration-200 hover:-translate-y-0.5 dark:bg-[#121212]">
      <button
        type="button"
        onClick={() => navigate(`/product/${product.id}`)}
        className="flex flex-1 flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
      >
        <ProductArtwork product={product} aspect={aspect} className="w-full" />
        <div className="flex flex-1 flex-col px-3.5 pt-3 pb-1.5">
          <h3 className="text-[14px] font-semibold leading-snug tracking-[-0.01em] text-[#090909] dark:text-white line-clamp-2 sm:text-[15px]">
            {product.name}
          </h3>
          <p className="mt-0.5 text-[12px] text-[#666666] dark:text-[#9A9A9A] line-clamp-1">
            {product.developerOrAuthor}
          </p>
          <p className="mt-1 text-[12px] leading-snug text-[#555555] dark:text-[#B0B0B0] line-clamp-2">
            {product.shortDescription}
          </p>
          <p className="mt-1.5 truncate text-[11px] font-medium text-[#888888] font-mono-tabular">
            {product.subCategory}
            <span aria-hidden="true"> · </span>
            {variant === 'book' && product.pageCount
              ? `${product.pageCount} pp`
              : variant === 'asset'
              ? product.formats.slice(0, 3).join(' / ')
              : product.downloadSize}
          </p>
        </div>
      </button>

      <div className="flex items-center justify-between gap-2 px-3.5 pb-3 pt-1.5">
        <span className="font-mono-tabular truncate text-[12px] font-medium text-[#090909] dark:text-white">
          {formatPrice(product.priceCents)}
        </span>
        {renderGetButton('compact')}
      </div>
    </article>
  );
};
